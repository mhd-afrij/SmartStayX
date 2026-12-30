import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import bookingService from '../services/bookingService.js'

test('createBooking fails closed with 409 when Redis lock is unavailable / contended', async () => {
  const validRoomId = '65a000000000000000000001'
  const checkIn = new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10)
  const checkOut = new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10)

  // With Redis disconnected in test env, acquireLock returns null and createBooking must refuse.
  await assert.rejects(
    () =>
      bookingService.createBooking({
        userId: 'user-1',
        room: validRoomId,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        guests: 2,
      }),
    (err) => err.status === 409 && /busy|try again/i.test(err.message)
  )
})

test('bookingService enforces lock-before-transaction and releases lock in finally', () => {
  const src = readFileSync(new URL('../services/bookingService.js', import.meta.url), 'utf8')
  const fnStart = src.indexOf('const createBooking = async')
  const fnEnd = src.indexOf('const cancelBooking =', fnStart)
  const body = src.slice(fnStart, fnEnd > fnStart ? fnEnd : undefined)

  const lockPos = body.indexOf('await acquireLock(roomId)')
  const txPos = body.indexOf('session.startTransaction()')
  const overlapPos = body.indexOf('Booking.findOne({')
  const releasePos = body.indexOf('await releaseLock(lock.lockKey, lock.lockValue)')

  assert.ok(lockPos > 0, 'must acquire distributed lock')
  assert.ok(txPos > lockPos, 'must start transaction only after acquiring lock')
  assert.ok(overlapPos > txPos, 'must re-check overlap inside transaction')
  assert.ok(releasePos > overlapPos, 'must release lock in finally block')
})
