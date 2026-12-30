import test, { mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

import Hotel from "../models/Hotel.js";
import User from "../models/User.js";
import Destination from "../models/Destination.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";
import { registerHotel, updateHotelApproval } from "../controllers/hotelController.js";
import { updateDestination, deleteDestination } from "../controllers/destinationController.js";
import { createRoom, deleteRoom } from "../controllers/roomController.js";
import { refundPayment } from "../controllers/paymentController.js";
import bookingService from "../services/bookingService.js";
import { askGeminiService } from "../services/aiService.js";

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
  };
  return res;
};

test("registerHotel submits pending hotel without immediate role escalation", async (t) => {
  let createdDoc = null;
  let userUpdated = false;
  t.mock.method(Hotel, "create", async (doc) => {
    createdDoc = { _id: "hotel_1", ...doc };
    return createdDoc;
  });
  t.mock.method(User, "findByIdAndUpdate", async () => {
    userUpdated = true;
  });

  const req = {
    user: { _id: "user_guest_1", role: "user" },
    body: {
      name: "Ocean Breeze",
      address: "10 Beach Rd",
      contact: "+94112223344",
      city: "Galle",
    },
  };
  const res = makeRes();
  await registerHotel(req, res);

  assert.equal(res.body.success, true);
  assert.equal(res.body.approvalStatus, "pending");
  assert.equal(createdDoc.approvalStatus, "pending");
  assert.equal(userUpdated, false, "Guest must not be promoted to owner before admin approval");
});

test("updateHotelApproval promotes guest owner only when SUPER_ADMIN approves", async (t) => {
  const hotelDoc = {
    _id: "hotel_1",
    owner: "user_guest_1",
    approvalStatus: "pending",
    async save() {
      return this;
    },
  };
  let updatedUser = null;
  t.mock.method(Hotel, "findById", async () => hotelDoc);
  t.mock.method(User, "findById", () => ({
    select: async () => ({ _id: "user_guest_1", role: "user" }),
  }));
  t.mock.method(User, "findByIdAndUpdate", async (id, update) => {
    updatedUser = { id, update };
  });

  const req = {
    params: { id: "hotel_1" },
    body: { approvalStatus: "approved" },
  };
  const res = makeRes();
  await updateHotelApproval(req, res);

  assert.equal(res.body.success, true);
  assert.equal(hotelDoc.approvalStatus, "approved");
  assert.deepEqual(updatedUser, { id: "user_guest_1", update: { role: "owner" } });
});

test("destinationController blocks cross-owner and global destination modification", async (t) => {
  t.mock.method(Destination, "findById", async () => ({
    _id: "dest_1",
    name: "Kandy",
    owner: "owner_A",
    async save() {
      return this;
    },
  }));

  const reqOtherOwner = {
    params: { id: "dest_1" },
    user: { _id: "owner_B", role: "HOTEL_OWNER" },
    body: { name: "Hijacked" },
  };
  const res1 = makeRes();
  await updateDestination(reqOtherOwner, res1);
  assert.equal(res1.statusCode, 403);
  assert.equal(res1.body.success, false);

  const res2 = makeRes();
  await deleteDestination(reqOtherOwner, res2);
  assert.equal(res2.statusCode, 403);
  assert.equal(res2.body.success, false);
});

test("roomRoutes enforces requireActiveAccount and permissions, and roomController blocks cross-hotel create/delete", async (t) => {
  const routesSrc = fs.readFileSync(path.resolve(process.cwd(), "routes/roomRoutes.js"), "utf8");
  assert.ok(routesSrc.includes("requireActiveAccount"));
  assert.ok(routesSrc.includes("PERMISSIONS.ROOMS_CREATE"));
  assert.ok(routesSrc.includes("PERMISSIONS.ROOMS_UPDATE"));
  assert.ok(routesSrc.includes("PERMISSIONS.ROOMS_DELETE"));

  t.mock.method(Hotel, "findById", async () => ({
    _id: new mongoose.Types.ObjectId(),
    owner: "owner_A",
    name: "Hotel A",
    address: "Addr",
    city: "Colombo",
  }));
  t.mock.method(Hotel, "find", () => ({
    select: () => ({ lean: async () => [] }),
  }));

  const req = {
    user: { _id: "owner_B", role: "HOTEL_OWNER", assignedHotels: [] },
    auth: () => ({ userId: "owner_B" }),
    body: { hotelId: "507f1f77bcf86cd799439011", roomType: "Deluxe", pricePerNight: 100, amenities: "[]" },
    files: [],
  };
  const res = makeRes();
  await createRoom(req, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);

  t.mock.method(Room, "findById", () => ({
    populate: async () => ({
      _id: "room_1",
      hotel: { _id: new mongoose.Types.ObjectId() },
    }),
  }));
  const resDel = makeRes();
  await deleteRoom({ params: { id: "room_1" }, user: req.user, auth: req.auth }, resDel);
  assert.equal(resDel.statusCode, 403);
});

test("modifyBooking fails closed with 409 when Redis lock is contended", async (t) => {
  const futureIn = new Date(Date.now() + 5 * 86400000).toISOString();
  const futureOut = new Date(Date.now() + 7 * 86400000).toISOString();

  t.mock.method(Booking, "findOne", () => ({
    populate: async () => ({
      _id: "booking_1",
      user: "user_1",
      room: { _id: "507f1f77bcf86cd799439011" },
      hotel: { _id: "507f1f77bcf86cd799439012" },
      status: "pending",
      isPaid: false,
      checkInDate: futureIn,
      checkOutDate: futureOut,
      guests: 2,
    }),
  }));

  // Without Redis initialized, acquireLock returns null (fail closed)
  await assert.rejects(
    () =>
      bookingService.modifyBooking({
        userId: "user_1",
        bookingId: "booking_1",
        checkInDate: futureIn,
        checkOutDate: futureOut,
        guests: 2,
      }),
    (err) => err.status === 409 && err.code === "LOCK_CONTENTION"
  );
});

test("concurrent createBooking attempts fail closed when Redis lock is contended", async (t) => {
  const futureIn = new Date(Date.now() + 10 * 86400000).toISOString();
  const futureOut = new Date(Date.now() + 12 * 86400000).toISOString();
  t.mock.method(mongoose, "startSession", async () => ({
    startTransaction() {},
    async commitTransaction() {},
    async abortTransaction() {},
    endSession() {},
  }));
  const attempts = Array.from({ length: 5 }, (_, i) =>
    bookingService
      .createBooking({
        userId: `user_${i}`,
        room: "507f1f77bcf86cd799439011",
        checkInDate: futureIn,
        checkOutDate: futureOut,
        guests: 2,
      })
      .then(() => "ok")
      .catch((err) => err.status)
  );
  const results = await Promise.all(attempts);
  assert.deepEqual(results, [409, 409, 409, 409, 409]);
});

test("refundPayment uses distinct idempotencyKey per partial refund offset", () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), "controllers/paymentController.js"), "utf8");
  assert.ok(src.includes("priorRefundMinor"));
  assert.ok(src.includes("refund_${payment._id}_${minorAmount}_${priorRefundMinor}"));
  // Ensure refundPayment handler is exported and callable
  assert.equal(typeof refundPayment, "function");
});

test("askGeminiService forwards user_id when provided", async (t) => {
  const prevUrl = process.env.AI_SERVICE_URL;
  process.env.AI_SERVICE_URL = "http://127.0.0.1:8000";
  let capturedBody = null;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return { ok: true, json: async () => ({ answer: "Hello!" }) };
  });

  try {
    const reply = await askGeminiService({
      message: "Hi",
      locale: "en",
      conversationId: "conv_1",
      userId: "user_abc",
    });
    assert.equal(reply, "Hello!");
    assert.equal(capturedBody.user_id, "user_abc");
    assert.equal(capturedBody.conversation_id, "conv_1");
  } finally {
    process.env.AI_SERVICE_URL = prevUrl;
  }
});
