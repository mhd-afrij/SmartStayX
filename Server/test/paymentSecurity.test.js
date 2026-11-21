// Payment hardening regression tests: amounts, event mapping, idempotency and refunds.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import {
  PAYMENT_OUTCOME, PAYMENT_STATE, assertChargeableAmount, canApplyPaymentState,
  isStalePaymentEvent, normalizeCurrency, resolvePaymentEvent, toMinorUnits,
  summarizeStripeEvent,
} from '../utils/paymentLedger.js'
import bookingValidators from '../validators/bookingValidators.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = (file) => readFileSync(path.join(root, file), 'utf8')

const event = (type, object, overrides = {}) => ({
  id: 'evt_test_1',
  type,
  created: 1700000000,
  data: { object },
  ...overrides,
})

test('currency and rounding use Stripe minor units', () => {
  assert.equal(toMinorUnits(123.45, 'usd'), 12345)
  assert.equal(toMinorUnits(1.005, 'usd'), 101)
  assert.equal(toMinorUnits(10.075, 'usd'), 1008)
  assert.equal(toMinorUnits(100, 'jpy'), 100, 'zero-decimal currencies must not be multiplied')
  assert.equal(normalizeCurrency(' USD '), 'usd')
  assert.throws(() => normalizeCurrency('dollars'))
  assert.throws(() => toMinorUnits(-1, 'usd'))
  assert.throws(() => toMinorUnits(Number.NaN, 'usd'))
  assert.equal(assertChargeableAmount(0.5, 'usd'), 50)
  assert.throws(() => assertChargeableAmount(0, 'usd'))
})

test('session amount_total is compared, never re-scaled', () => {
  const payload = { amount_total: 12345, currency: 'usd' }
  assert.equal(toMinorUnits(123.45, 'usd'), payload.amount_total)
  assert.notEqual(toMinorUnits(123.45, 'usd'), payload.amount_total * 100)
})

// Simulates the booking ledger with the same transition rules the service uses.
const reduce = (state, events) => {
  let current = state
  for (const item of events) {
    if (canApplyPaymentState(current.state, item.outcome, item.stale)) {
      current = { state: item.outcome, lastAt: item.created }
    }
  }
  return current
}

test('successful payment, async failure and refund events map correctly', () => {
  const completed = resolvePaymentEvent(event('checkout.session.completed', {
    payment_status: 'paid', amount_total: 5000, currency: 'usd',
    payment_intent: 'pi_1', metadata: { bookingId: 'b1' },
  }))
  assert.equal(completed.outcome, PAYMENT_OUTCOME.SUCCEEDED)
  assert.equal(completed.bookingId, 'b1')
  assert.equal(completed.amount, 5000)

  assert.equal(resolvePaymentEvent(event('checkout.session.completed', {
    payment_status: 'unpaid',
  })).outcome, PAYMENT_OUTCOME.IGNORED, 'async methods must not be fulfilled early')

  assert.equal(resolvePaymentEvent(event('checkout.session.async_payment_succeeded', {
    payment_status: 'paid',
  })).outcome, PAYMENT_OUTCOME.SUCCEEDED)
  assert.equal(resolvePaymentEvent(event('checkout.session.async_payment_failed', {})).outcome, PAYMENT_OUTCOME.FAILED)
  assert.equal(resolvePaymentEvent(event('payment_intent.payment_failed', {
    id: 'pi_2', amount: 5000, last_payment_error: { code: 'card_declined' },
  })).outcome, PAYMENT_OUTCOME.FAILED)
  assert.equal(resolvePaymentEvent(event('checkout.session.expired', {})).outcome, PAYMENT_OUTCOME.EXPIRED)

  const fullRefund = resolvePaymentEvent(event('charge.refunded', {
    payment_intent: 'pi_1', amount: 5000, amount_refunded: 5000, refunded: true,
  }))
  assert.equal(fullRefund.outcome, PAYMENT_OUTCOME.REFUNDED)
  const partialRefund = resolvePaymentEvent(event('charge.refunded', {
    payment_intent: 'pi_1', amount: 5000, amount_refunded: 2000, refunded: false,
  }))
  assert.equal(partialRefund.outcome, PAYMENT_OUTCOME.PARTIALLY_REFUNDED)
  assert.equal(resolvePaymentEvent(event('refund.failed', { status: 'failed' })).outcome, PAYMENT_OUTCOME.REFUND_FAILED)
  assert.equal(resolvePaymentEvent(event('customer.created', {})).outcome, PAYMENT_OUTCOME.IGNORED)
})

test('duplicate and out-of-order webhook events cannot move state backwards', () => {
  const s = PAYMENT_OUTCOME.SUCCEEDED
  const f = PAYMENT_OUTCOME.FAILED
  const r = PAYMENT_OUTCOME.REFUNDED

  assert.equal(canApplyPaymentState(PAYMENT_STATE.UNPAID, s), true)
  assert.equal(canApplyPaymentState(PAYMENT_STATE.SUCCEEDED, s), false, 'replayed success is a no-op')
  assert.equal(canApplyPaymentState(PAYMENT_STATE.SUCCEEDED, f), false, 'late decline cannot undo a payment')
  assert.equal(canApplyPaymentState(PAYMENT_STATE.REFUNDED, s), false, 'refund cannot be reactivated')
  assert.equal(canApplyPaymentState(PAYMENT_STATE.FAILED, s), true, 'a retry after failure is allowed')
  assert.equal(canApplyPaymentState(PAYMENT_STATE.PARTIALLY_REFUNDED, r), true)

  assert.equal(isStalePaymentEvent(100, new Date(101 * 1000)), true)
  assert.equal(isStalePaymentEvent(101, new Date(101 * 1000)), false)
  assert.equal(isStalePaymentEvent(100, null), false)

  const result = reduce({ state: PAYMENT_STATE.UNPAID }, [
    { outcome: s, created: 100 },
    { outcome: s, created: 101 },              // duplicate success
    { outcome: f, created: 102, stale: true }, // out-of-order failure
    { outcome: r, created: 103 },
    { outcome: s, created: 104 },              // late success after refund
  ])
  assert.equal(result.state, PAYMENT_OUTCOME.REFUNDED)
})

test('client cannot submit an amount, currency or payment state', () => {
  const parsed = bookingValidators.bookingIdBody.parse({
    bookingId: '507f1f77bcf86cd799439011',
    amount: 1, unit_amount: 1, totalPrice: 1, isPaid: true, currency: 'jpy',
  })
  assert.deepEqual(Object.keys(parsed), ['bookingId'])
  assert.throws(() => bookingValidators.bookingIdBody.parse({ bookingId: 'not-an-id' }))
  assert.deepEqual(Object.keys(bookingValidators.sessionIdBody.parse({ sessionId: 'cs_1', amount: 1 })), ['sessionId'])
  assert.deepEqual(Object.keys(bookingValidators.refundActionBody.parse({
    bookingId: '507f1f77bcf86cd799439011', action: 'approved', amount: 1,
  })).sort(), ['action', 'bookingId'])
})

test('checkout amount comes from the stored booking and is validated', () => {
  const controller = source('controllers/bookingController.js')
  const service = source('services/bookingService.js')
  assert.match(controller, /assertChargeableAmount\(booking\.totalPrice, currency\)/)
  assert.match(controller, /amount: session\.amount_total/)
  assert.match(service, /minorUnits !== expectedMinorUnits/)
  assert.match(service, /toMinorUnits\(booking\.totalPrice, currency\)/)
  assert.doesNotMatch(controller, /req\.body\.(amount|totalPrice|unit_amount)/)
})

test('webhook keeps the raw body, verifies the signature and claims events atomically', () => {
  const server = source('server.js')
  const controller = source('controllers/bookingController.js')
  const stripeUtil = source('utils/stripeUtil.js')

  assert.ok(server.indexOf("app.post('/api/bookings/stripe-webhook'") < server.indexOf('app.use(express.json())'),
    'raw webhook route must be registered before the JSON parser')
  assert.ok(server.indexOf("express.raw({ type: 'application/json' })") < server.indexOf('app.use(express.json())'))
  assert.match(stripeUtil, /stripe\.webhooks\.constructEvent\(rawBody, sigHeader, process\.env\.STRIPE_WEBHOOK_SECRET\)/)
  assert.match(controller, /constructEvent\(req\.body, sig\)/, 'verify the original Buffer')
  assert.match(controller, /err\.code === 11000/, 'duplicate event IDs are handled as success')
  assert.match(source('models/WebhookLog.js'), /eventId: \{ type: String, required: true, unique: true \}/)
  assert.ok(server.indexOf('Webhook retries must not be throttled') > server.indexOf('/api/bookings/stripe-webhook'),
    'webhook retries must bypass the browser rate limiter')
})

test('refunds and paid-after-hold-expiry never reopen a booking', () => {
  const service = source('services/bookingService.js')
  const controller = source('controllers/bookingController.js')
  assert.match(service, /if \(!holdExpired && !bookingCancelled\) update\.status = BOOKING_STATUS\.CONFIRMED/)
  assert.match(service, /if \(!bookingCancelled\) update\.status = BOOKING_STATUS\.CANCELLED/)
  assert.match(controller, /if \(!\[BOOKING_STATUS\.CANCELLED, BOOKING_STATUS\.EXPIRED\]\.includes\(booking\.status\)\)/)
  assert.match(controller, /idempotencyKey: `refund_\$\{booking\._id\}`/)
})

test('every financial transition writes an idempotent audit record', () => {
  const model = source('models/FinancialAuditLog.js')
  const service = source('services/bookingService.js')
  const controller = source('controllers/bookingController.js')
  assert.match(model, /eventKey: \{ type: String, required: true, unique: true \}/)
  assert.match(service, /await audit\(outcome,/)
  assert.match(service, /await audit\('amount_mismatch'/)
  assert.match(controller, /recordFinancialAudit\(\{[\s\S]*?action: `refund\.\$\{action\}`/)
  assert.match(controller, /recordFinancialAudit\(\{[\s\S]*?action: 'owner\.payment\.update'/)
})

test('redacted webhook payloads never store customer or card data', () => {
  const raw = event('checkout.session.completed', {
    metadata: { bookingId: 'b1' },
    customer_details: { email: 'guest@example.com' },
    payment_method_details: { card: { last4: '4242' } },
  })
  const summary = summarizeStripeEvent(raw, { outcome: PAYMENT_OUTCOME.SUCCEEDED, bookingId: 'b1' })
  assert.deepEqual(Object.keys(summary).sort(), [
    'amount', 'bookingId', 'created', 'currency', 'id', 'livemode',
    'outcome', 'paymentIntentId', 'type',
  ])
  assert.doesNotMatch(JSON.stringify(summary), /guest@example\.com|4242|customer_details|billing_details/)
  assert.match(source('controllers/bookingController.js'), /payload: summarizeStripeEvent\(event, context\)/)
})
