import test from "node:test";
import assert from "node:assert/strict";
import { clearMemoryCache, getOrSetCache, invalidateCache } from "../utils/cache.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import { findAvailableStays } from "../services/conciergeService.js";

test("getOrSetCache caches values and invalidateCache clears exact and prefix keys", async () => {
  clearMemoryCache();
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return [{ id: "1" }];
  };

  const first = await getOrSetCache("cache:hotel-types:active", 60, fetcher);
  const second = await getOrSetCache("cache:hotel-types:active", 60, fetcher);
  assert.equal(calls, 1);
  assert.deepEqual(first, second);

  await invalidateCache("cache:hotel-types:*");
  await getOrSetCache("cache:hotel-types:active", 60, fetcher);
  assert.equal(calls, 2);
});

test("findAvailableStays batches room availability with Booking.distinct instead of N+1 countDocuments", async () => {
  const origFind = Room.find;
  const origDistinct = Booking.distinct;
  const origCount = Booking.countDocuments;

  let distinctCalls = 0;
  let countCalls = 0;

  Room.find = () => ({
    populate: () => ({
      sort: () => ({
        limit: () => ({
          lean: async () => [
            { _id: "r1", roomType: "Suite", pricePerNight: 200, hotel: { _id: "h1", name: "Sea View", city: "Galle", currency: "USD" } },
            { _id: "r2", roomType: "Deluxe", pricePerNight: 150, hotel: { _id: "h1", name: "Sea View", city: "Galle", currency: "USD" } },
          ],
        }),
      }),
    }),
  });
  Booking.distinct = async () => {
    distinctCalls += 1;
    return ["r1"];
  };
  Booking.countDocuments = async () => {
    countCalls += 1;
    return 0;
  };

  try {
    const stays = await findAvailableStays({
      city: "Galle",
      checkInDate: "2027-01-10",
      checkOutDate: "2027-01-12",
      limit: 3,
    });
    assert.equal(distinctCalls, 1);
    assert.equal(countCalls, 0);
    assert.equal(stays.length, 1);
    assert.equal(stays[0].roomId, "r2");
  } finally {
    Room.find = origFind;
    Booking.distinct = origDistinct;
    Booking.countDocuments = origCount;
  }
});
