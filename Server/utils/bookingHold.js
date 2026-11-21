// bookingHold.js — Shared guard for expired booking holds.
// A hold cannot be paid for once its stored deadline has passed.
export const isHoldExpired = (booking, now = new Date()) =>
  Boolean(booking?.holdExpiresAt && new Date(booking.holdExpiresAt) <= now);
