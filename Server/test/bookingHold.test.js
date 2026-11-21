import test from 'node:test';
import assert from 'node:assert/strict';
import { isHoldExpired } from '../utils/bookingHold.js';

const now = new Date('2026-11-22T12:00:00Z');

test('isHoldExpired rejects a past hold deadline', () => {
  assert.equal(isHoldExpired({ holdExpiresAt: '2026-11-22T11:59:59Z' }, now), true);
});

test('isHoldExpired accepts a future or missing deadline', () => {
  assert.equal(isHoldExpired({ holdExpiresAt: '2026-11-22T12:00:01Z' }, now), false);
  assert.equal(isHoldExpired({}, now), false);
});
