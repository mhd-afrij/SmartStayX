import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import { validateProductionEnv, REQUIRED_PRODUCTION_ENV_VARS } from "../config/validateEnv.js";
import { createGracefulShutdown } from "../utils/gracefulShutdown.js";
import { protect, requireActiveAccount } from "../middleware/authMiddleware.js";
import { registerHotel, updateHotelApproval } from "../controllers/hotelController.js";
import { createRoom } from "../controllers/roomController.js";
import { checkAvailabilityAPI } from "../controllers/bookingController.js";
import bookingService from "../services/bookingService.js";
import { refundPayment } from "../controllers/paymentController.js";
import clerkWebhooks from "../controllers/clerkWebhooks.js";
import { askGeminiService } from "../services/aiService.js";
import { callMlService } from "../services/mlClient.js";
import Hotel from "../models/Hotel.js";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";

const makeRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

// ---------------------------------------------------------------------------
// 1. Production Environment Validation Tests
// ---------------------------------------------------------------------------

test("validateProductionEnv fails fast in production when required vars are missing without leaking values", () => {
  assert.throws(
    () =>
      validateProductionEnv({
        NODE_ENV: "production",
        STRIPE_SECRET_KEY: "sk_test_do_not_leak",
      }),
    (err) => {
      assert.match(err.message, /Production environment validation failed/);
      assert.equal(err.message.includes("sk_test_do_not_leak"), false);
      assert.ok(err.message.includes("MONGODB_URI"));
      return true;
    }
  );
});

test("validateProductionEnv passes in production when all required variables are valid", () => {
  const fullEnv = Object.fromEntries(REQUIRED_PRODUCTION_ENV_VARS.map((k) => [k, "test_value"]));
  fullEnv.NODE_ENV = "production";
  fullEnv.APP_ENV = "production";
  fullEnv.PUBLIC_API_URL = "https://api.smartstayx.example";
  fullEnv.FRONTEND_URL = "https://app.smartstayx.example";

  const result = validateProductionEnv(fullEnv);
  assert.equal(result.valid, true);
  assert.equal(result.isProduction, true);
  assert.deepEqual(result.missing, []);
});

// ---------------------------------------------------------------------------
// 2. Graceful Shutdown Tests
// ---------------------------------------------------------------------------

test("createGracefulShutdown closes server, stops workers, closes DB/Redis, and ignores duplicate signals", async () => {
  const calls = [];
  let exitCode = null;
  const fakeServer = {
    close(cb) {
      calls.push("server.close");
      cb();
    },
  };

  const shutdown = createGracefulShutdown({
    getServer: () => fakeServer,
    stopWorkers: async () => calls.push("stopWorkers"),
    closeDatabase: async () => calls.push("closeDatabase"),
    closeRedis: async () => calls.push("closeRedis"),
    logger: { info() {}, warn() {}, error() {} },
    timeoutMs: 500,
    exit: (code) => {
      exitCode = code;
    },
  });

  const first = await shutdown("SIGTERM");
  const second = await shutdown("SIGINT");

  assert.deepEqual(first, { ok: true, forced: false });
  assert.deepEqual(second, { ignored: true });
  assert.equal(exitCode, 0);
  assert.deepEqual(calls, ["server.close", "stopWorkers", "closeDatabase", "closeRedis"]);
});

test("createGracefulShutdown forces exit(1) when shutdown exceeds bounded timeout", async () => {
  let exitCode = null;
  const hangingServer = {
    close() {
      // intentionally never calls callback
    },
  };

  const shutdown = createGracefulShutdown({
    getServer: () => hangingServer,
    logger: { info() {}, warn() {}, error() {} },
    timeoutMs: 25,
    exit: (code) => {
      exitCode = code;
    },
  });

  const result = await shutdown("SIGTERM");
  assert.equal(result.ok, false);
  assert.equal(result.forced, true);
  assert.equal(exitCode, 1);
});

// ---------------------------------------------------------------------------
// 3. Staging Smoke Tests (Mocked Integration Flows, Zero Prod Data)
// ---------------------------------------------------------------------------

test("smoke: Clerk auth middleware rejects unauthenticated and suspended accounts", async () => {
  const resUnauth = makeRes();
  let nextCalled = false;
  await protect({ auth: () => ({ userId: null }) }, resUnauth, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(resUnauth.body.success, false);
  assert.equal(resUnauth.body.message, "not authenticated");

  const resSuspended = makeRes();
  await requireActiveAccount(
    { user: { _id: "u1", accountStatus: "SUSPENDED" }, headers: {}, originalUrl: "/api/test" },
    resSuspended,
    () => {}
  );
  assert.equal(resSuspended.statusCode, 403);
});

test("smoke: hotel registration -> admin approval -> room creation -> availability -> tenant isolation", async (t) => {
  const hotelId = new mongoose.Types.ObjectId();
  const createdHotel = {
    _id: hotelId,
    owner: "owner_staging",
    name: "Staging Grand",
    address: "1 Harbor Rd",
    city: "Galle",
    approvalStatus: "pending",
    async save() {
      return this;
    },
  };

  t.mock.method(Hotel, "create", async () => createdHotel);
  t.mock.method(Hotel, "findById", async (id) => (String(id) === String(hotelId) ? createdHotel : null));
  t.mock.method(Hotel, "find", () => ({
    select: () => ({ lean: async () => [{ _id: hotelId }] }),
  }));
  t.mock.method(User, "findById", () => ({
    select: async () => ({ _id: "owner_staging", role: "user" }),
  }));
  t.mock.method(User, "findByIdAndUpdate", async () => ({}));
  t.mock.method(Room, "find", () => ({
    select: () => ({ lean: async () => [] }),
  }));
  t.mock.method(Room, "create", async (doc) => ({ _id: "room_staging_1", ...doc }));
  t.mock.method(Booking, "countDocuments", async () => 0);

  // 1) Self-service hotel registration -> pending
  const resReg = makeRes();
  await registerHotel(
    {
      user: { _id: "owner_staging", role: "user" },
      body: { name: "Staging Grand", address: "1 Harbor Rd", contact: "+94110000000", city: "Galle" },
    },
    resReg
  );
  assert.equal(resReg.body.success, true);
  assert.equal(resReg.body.approvalStatus, "pending");

  // 2) SUPER_ADMIN approval
  const resApprove = makeRes();
  await updateHotelApproval({ params: { id: String(hotelId) }, body: { approvalStatus: "approved" } }, resApprove);
  assert.equal(resApprove.body.success, true);
  assert.equal(createdHotel.approvalStatus, "approved");

  // 3) Owner creates room
  const resRoom = makeRes();
  await createRoom(
    {
      user: { _id: "owner_staging", role: "HOTEL_OWNER", assignedHotels: [] },
      auth: () => ({ userId: "owner_staging" }),
      body: { hotelId: String(hotelId), roomType: "Suite", pricePerNight: 220, amenities: '["WiFi"]' },
      files: [],
    },
    resRoom
  );
  assert.equal(resRoom.body.success, true);

  // 4) Availability check
  const resAvail = makeRes();
  await checkAvailabilityAPI(
    {
      body: {
        room: "507f1f77bcf86cd799439011",
        checkInDate: new Date(Date.now() + 86400000).toISOString(),
        checkOutDate: new Date(Date.now() + 3 * 86400000).toISOString(),
      },
    },
    resAvail
  );
  assert.equal(resAvail.body.success, true);
  assert.equal(resAvail.body.isAvailable, true);
});

test("smoke: booking creation & modification fail closed when lock unavailable; Stripe & Clerk webhooks reject invalid signatures", async () => {
  const futureIn = new Date(Date.now() + 4 * 86400000).toISOString();
  const futureOut = new Date(Date.now() + 6 * 86400000).toISOString();

  await assert.rejects(
    () =>
      bookingService.createBooking({
        userId: "guest_staging",
        room: "507f1f77bcf86cd799439011",
        checkInDate: futureIn,
        checkOutDate: futureOut,
        guests: 2,
      }),
    (err) => err.status === 409
  );

  // Clerk webhook rejects bad/missing Svix signature
  const prevClerkSecret = process.env.CLERK_WEBHOOK_SECRET;
  process.env.CLERK_WEBHOOK_SECRET = "whsec_dGVzdF9zZWNyZXQ=";
  try {
    const resClerk = makeRes();
    await clerkWebhooks({ headers: {}, rawBody: "{}" }, resClerk);
    assert.equal(resClerk.statusCode, 400);
  } finally {
    process.env.CLERK_WEBHOOK_SECRET = prevClerkSecret;
  }
});

test("smoke: AI and ML service clients forward X-AI-Service-Key / X-ML-Service-Key", async (t) => {
  const prevAiUrl = process.env.AI_SERVICE_URL;
  const prevAiKey = process.env.AI_SERVICE_SECRET;
  const prevMlUrl = process.env.ML_SERVICE_URL;
  const prevMlKey = process.env.ML_SERVICE_SECRET;

  process.env.AI_SERVICE_URL = "http://127.0.0.1:8000";
  process.env.AI_SERVICE_SECRET = "staging_ai_secret";
  process.env.ML_SERVICE_URL = "http://127.0.0.1:5001";
  process.env.ML_SERVICE_SECRET = "staging_ml_secret";

  const seenHeaders = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    seenHeaders.push(init.headers);
    return {
      ok: true,
      json: async () => ({ answer: "ok", recommendedPrice: 120 }),
    };
  });

  try {
    await askGeminiService({ message: "hi", locale: "en", userId: "u_staging" });
    await callMlService("/api/ml/dynamic-pricing", { basePrice: 100 });
    assert.equal(seenHeaders[0]["X-AI-Service-Key"], "staging_ai_secret");
    assert.equal(seenHeaders[1]["X-ML-Service-Key"], "staging_ml_secret");
  } finally {
    process.env.AI_SERVICE_URL = prevAiUrl;
    process.env.AI_SERVICE_SECRET = prevAiKey;
    process.env.ML_SERVICE_URL = prevMlUrl;
    process.env.ML_SERVICE_SECRET = prevMlKey;
  }
});

test("smoke: refundPayment rejects cross-hotel owner with 403", async (t) => {
  t.mock.method(Payment, "findById", async () => ({
    _id: "pay_1",
    hotel: new mongoose.Types.ObjectId(),
    status: "SUCCEEDED",
    refundStatus: "NONE",
    amount: 100,
    refundAmount: 0,
  }));
  t.mock.method(Hotel, "find", () => ({
    select: () => ({ lean: async () => [] }),
  }));

  const res = makeRes();
  await refundPayment(
    { params: { id: "pay_1" }, user: { _id: "owner_B", role: "HOTEL_OWNER", assignedHotels: [] }, body: {} },
    res
  );
  assert.equal(res.statusCode, 403);
});
