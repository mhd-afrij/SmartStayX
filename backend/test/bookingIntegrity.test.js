// Regression guards for the Phase 0 booking blockers (C1–C6).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = (file) => readFileSync(path.join(root, file), 'utf8')

test('discounted price multipliers pass schema validation', () => {
  assert.match(source('models/Booking.js'), /priceMultiplier:\s*\{[^}]*min:\s*0/)
})

test('booking modification, owner scoping and hold checks stay in place', () => {
  const controller = source('controllers/bookingController.js')
  assert.ok(controller.includes('bookingService.modifyBooking('), 'modifyBooking must delegate to locked bookingService.modifyBooking')
  assert.ok(controller.includes('ownedHotelIds.some('), 'owner dashboard must verify hotel ownership')
  assert.ok(controller.includes('isHoldExpired(booking)'), 'session confirmation must re-check the hold')

  const service = source('services/bookingService.js')
  assert.ok(service.includes('acquireLock(roomId)'), 'bookingService must acquire Redis lock before transaction')
  assert.ok(service.includes('isHoldExpired(booking)'), 'webhook confirmation must re-check the hold')
})

test('webhook claims an event before processing and releases it on failure', () => {
  const controller = source('controllers/bookingController.js')
  const webhook = controller.slice(controller.indexOf('export const stripeWebhook'))
  const claim = webhook.indexOf('await WebhookLog.create({')
  const confirm = webhook.indexOf('bookingService.confirmPayment(')
  const processed = webhook.indexOf("status: 'processed'")
  const release = webhook.indexOf('await WebhookLog.deleteOne({ eventId: event.id })')
  assert.ok(claim > 0 && confirm > claim, 'the event must be claimed before payment processing')
  assert.ok(processed > confirm, 'an event is marked processed only after confirmation')
  assert.ok(release > confirm, 'failed processing releases the claim so Stripe can retry')
  assert.ok(controller.includes('err.code === 11000'), 'duplicate event IDs must be tolerated')
})

test('guest notifications are scoped to the authenticated guest', () => {
  const controller = source('controllers/notificationController.js')
  assert.ok(controller.includes('{ _id: req.params.notificationId, user: userId }'))
  assert.ok(controller.includes('{ user: userId, isRead: false }'))
})
