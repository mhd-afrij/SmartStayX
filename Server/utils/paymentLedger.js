// paymentLedger.js — Pure money/event rules shared by checkout, webhooks and tests.
// No I/O here: everything in this file can be tested without Stripe or MongoDB.

export const PAYMENT_STATE = Object.freeze({
  UNPAID: 'unpaid',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
})

export const PAYMENT_OUTCOME = Object.freeze({
  ...PAYMENT_STATE,
  IGNORED: 'ignored',
  EXPIRED: 'expired',
  REFUND_FAILED: 'refund_failed',
})

// Stripe reports these currencies in whole units, not cents.
const ZERO_DECIMAL_CURRENCIES = new Set([
  'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga',
  'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf',
])

// Normalizes a currency code to the lowercase 3-letter form Stripe expects.
export const normalizeCurrency = (currency) => {
  const code = String(currency ?? process.env.STRIPE_CURRENCY ?? 'usd').trim().toLowerCase()
  if (!/^[a-z]{3}$/.test(code)) {
    throw Object.assign(new Error('Unsupported currency'), { status: 400 })
  }
  return code
}

// Shifting the decimal exponent before rounding avoids binary-float errors like 10.075 -> 1007.
const roundDecimal = (value, digits) => {
  const [mantissa, exponent = '0'] = String(value).toLowerCase().split('e')
  return Math.round(Number(`${mantissa}e${Number(exponent) + digits}`))
}

// Converts a major-unit amount to Stripe's integer minor units with half-up rounding.
export const toMinorUnits = (amount, currency = 'usd') => {
  const value = Number(amount)
  const code = normalizeCurrency(currency)
  if (!Number.isFinite(value) || value < 0) {
    throw Object.assign(new Error('Invalid payment amount'), { status: 400 })
  }
  const units = roundDecimal(value, ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : 2)
  if (!Number.isSafeInteger(units)) {
    throw Object.assign(new Error('Payment amount is too large'), { status: 400 })
  }
  return units
}

// Rejects zero/negative amounts below Stripe's minimum chargeable value.
export const assertChargeableAmount = (amount, currency = 'usd') => {
  const units = toMinorUnits(amount, currency)
  if (units < 50) {
    throw Object.assign(new Error('Amount is below the minimum charge'), { status: 400 })
  }
  return units
}

// An older event must not overwrite state written by a newer event for the same booking.
export const isStalePaymentEvent = (eventCreated, lastEventAt) => {
  if (!lastEventAt || !Number.isFinite(Number(eventCreated))) return false
  const eventAt = new Date(Number(eventCreated) * 1000)
  if (Number.isNaN(eventAt.getTime())) return false
  return eventAt.getTime() < new Date(lastEventAt).getTime()
}

// State machine: only these transitions are allowed to reach MongoDB.
export const canApplyPaymentState = (currentState, outcome, stale = false) => {
  if (stale) return false
  const state = currentState || PAYMENT_STATE.UNPAID
  switch (outcome) {
    case PAYMENT_OUTCOME.SUCCEEDED:
      return ![PAYMENT_STATE.SUCCEEDED, PAYMENT_STATE.PARTIALLY_REFUNDED, PAYMENT_STATE.REFUNDED].includes(state)
    case PAYMENT_OUTCOME.FAILED:
      return [PAYMENT_STATE.UNPAID, PAYMENT_STATE.FAILED].includes(state)
    case PAYMENT_OUTCOME.PARTIALLY_REFUNDED:
      return [PAYMENT_STATE.SUCCEEDED, PAYMENT_STATE.PARTIALLY_REFUNDED].includes(state)
    case PAYMENT_OUTCOME.REFUNDED:
      return ![PAYMENT_STATE.UNPAID, PAYMENT_STATE.FAILED, PAYMENT_STATE.REFUNDED].includes(state)
    default:
      return false
  }
}

// Maps one signed Stripe event to the fields the ledger needs. Client-supplied
// data never reaches this function — only verified event payloads do.
export const resolvePaymentEvent = (event) => {
  const type = event?.type || ''
  const object = event?.data?.object || {}
  const common = {
    eventId: event?.id,
    eventType: type,
    eventCreated: event?.created,
    bookingId: object.metadata?.bookingId || object.client_reference_id || null,
    paymentIntentId: null,
    amount: null,
    currency: null,
    outcome: PAYMENT_OUTCOME.IGNORED,
    reason: '',
  }

  if (type.startsWith('checkout.session.')) {
    common.paymentIntentId = typeof object.payment_intent === 'string' ? object.payment_intent : null
    common.amount = object.amount_total ?? null
    common.currency = object.currency ?? null
    if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
      common.outcome = object.payment_status === 'paid' ? PAYMENT_OUTCOME.SUCCEEDED : PAYMENT_OUTCOME.IGNORED
    } else if (type === 'checkout.session.async_payment_failed') {
      common.outcome = PAYMENT_OUTCOME.FAILED
      common.reason = 'async_payment_failed'
    } else if (type === 'checkout.session.expired') {
      common.outcome = PAYMENT_OUTCOME.EXPIRED
    }
    return common
  }

  if (type === 'payment_intent.payment_failed') {
    common.paymentIntentId = object.id || null
    common.amount = object.amount ?? null
    common.currency = object.currency ?? null
    common.outcome = PAYMENT_OUTCOME.FAILED
    common.reason = object.last_payment_error?.code || 'payment_failed'
    return common
  }

  if (type === 'charge.refunded') {
    common.paymentIntentId = typeof object.payment_intent === 'string' ? object.payment_intent : null
    common.amount = object.amount_refunded ?? null
    common.currency = object.currency ?? null
    const isFull = object.refunded === true ||
      (Number(object.amount) > 0 && Number(object.amount_refunded) >= Number(object.amount))
    common.outcome = isFull ? PAYMENT_OUTCOME.REFUNDED : PAYMENT_OUTCOME.PARTIALLY_REFUNDED
    return common
  }

  if (type === 'refund.failed' || type === 'charge.refund.updated') {
    common.paymentIntentId = typeof object.payment_intent === 'string' ? object.payment_intent : null
    if (object.status === 'failed') common.outcome = PAYMENT_OUTCOME.REFUND_FAILED
    return common
  }

  return common
}

// Stores only non-sensitive identifiers in WebhookLog — never card or customer PII.
export const summarizeStripeEvent = (event, context = {}) => ({
  id: event?.id,
  type: event?.type,
  created: event?.created,
  livemode: event?.livemode,
  outcome: context.outcome || PAYMENT_OUTCOME.IGNORED,
  bookingId: context.bookingId || null,
  paymentIntentId: context.paymentIntentId || null,
  amount: context.amount ?? null,
  currency: context.currency || null,
})
