import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const readSrc = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("classification routes use ROLES object instead of CANONICAL_ROLES array", () => {
  for (const rel of [
    "routes/roomCategoryRoutes.js",
    "routes/hotelTypeRoutes.js",
    "routes/classificationRoutes.js",
  ]) {
    const src = readSrc(rel);
    assert.equal(src.includes("CANONICAL_ROLES."), false, `${rel} must not index CANONICAL_ROLES array`);
    assert.ok(src.includes("ROLES."), `${rel} should use ROLES.* constants`);
  }
});

test("classificationController enforces assertCanManageHotel and field allowlists on RoomCategory", () => {
  const src = readSrc("controllers/classificationController.js");
  assert.ok(src.includes("pickAllowedFields(req.body, ROOM_CATEGORY_FIELDS)"));
  assert.ok(src.includes("pickAllowedFields(req.body, HOTEL_TYPE_FIELDS)"));
  assert.equal(src.includes("...rest"), false);
  const matches = src.match(/assertCanManageHotel\(/g) || [];
  assert.ok(matches.length >= 8, "assertCanManageHotel should guard RoomCategory create/update/delete too");
});

test("clerkWebhooks verifies signature before WebhookLog and block-scopes switch cases", () => {
  const src = readSrc("controllers/clerkWebhooks.js");
  const verifyIdx = src.indexOf("wh.verify(");
  const createLogIdx = src.indexOf("WebhookLog.create(");
  assert.ok(verifyIdx > 0 && createLogIdx > verifyIdx, "wh.verify must run before WebhookLog.create");
  assert.ok(src.includes('case "user.updated": {'));
});

test("bookingRoutes, operationsRoutes, and userRoutes enforce requireActiveAccount", () => {
  for (const rel of [
    "routes/bookingRoutes.js",
    "routes/operationsRoutes.js",
    "routes/userRoutes.js",
  ]) {
    const src = readSrc(rel);
    assert.ok(src.includes("requireActiveAccount"), `${rel} must enforce requireActiveAccount`);
  }
});

test("paymentController refundPayment sets Stripe idempotencyKey and syncs Booking", () => {
  const src = readSrc("controllers/paymentController.js");
  assert.ok(src.includes("idempotencyKey:"));
  assert.ok(src.includes("Booking.updateOne("));
});
