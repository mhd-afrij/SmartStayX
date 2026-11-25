// Regression tests for booking date validation (past check-ins used to be accepted).
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeBookingWindow } from '../services/bookingService.js'

const isoDaysFromNow = (days) => {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString()
}

test('rejects an unparseable date', () => {
  assert.equal(normalizeBookingWindow('not-a-date', isoDaysFromNow(2)), null)
})

test('rejects check-out on or before check-in', () => {
  assert.equal(normalizeBookingWindow(isoDaysFromNow(2), isoDaysFromNow(2)), null)
  assert.equal(normalizeBookingWindow(isoDaysFromNow(3), isoDaysFromNow(2)), null)
})

test('rejects a check-in before today', () => {
  assert.equal(normalizeBookingWindow(isoDaysFromNow(-1), isoDaysFromNow(2)), null)
})

test('accepts a future one-night stay', () => {
  const window = normalizeBookingWindow(isoDaysFromNow(1), isoDaysFromNow(2))
  assert.ok(window)
  assert.equal(window.nights, 1)
  assert.ok(window.checkIn < window.checkOut)
})

test('counts calendar nights when check-in and check-out times drift by milliseconds', () => {
  const window = normalizeBookingWindow('2030-01-02T12:00:00.000Z', '2030-01-03T12:00:00.001Z');
  assert.ok(window);
  assert.equal(window.nights, 1);
  assert.equal(normalizeBookingWindow('2030-01-02T12:00:00.000Z', '2030-01-02T18:00:00.000Z'), null);
});

test('accepts a check-in at the start of today', () => {
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const window = normalizeBookingWindow(today.toISOString(), isoDaysFromNow(1))
  assert.ok(window)
})
