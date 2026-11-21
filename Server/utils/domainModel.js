// domainModel.js — Pure helpers shared by schema hooks and the domain backfill.
// New fields are additive: the existing fields stay authoritative.

import { PAYMENT_STATE } from './paymentLedger.js'

export const ROOM_DEFAULTS = {
  roomNumber: '',
  bedType: 'unknown',
  housekeepingStatus: 'clean',
  maintenanceStatus: 'operational',
}

// `null` keeps the legacy "use the global bookingConfig value" behavior.
export const HOTEL_OPERATIONAL_DEFAULTS = {
  'operationalSettings.checkInTime': '15:00',
  'operationalSettings.checkOutTime': '11:00',
  'operationalSettings.cancellation.freeCancellationHours': null,
  'operationalSettings.cancellation.penaltyPercent': null,
}

// Read-only projection: paymentState is authoritative; the isPaid/refundStatus
// branch only serves bookings written before paymentState existed.
export const derivePaymentStatus = ({ paymentState, isPaid, refundStatus }) => {
  if (paymentState) return paymentState
  if (refundStatus === 'refunded') return PAYMENT_STATE.REFUNDED
  if (refundStatus === 'pending' || refundStatus === 'approved' || refundStatus === 'partially_refunded') {
    return PAYMENT_STATE.PARTIALLY_REFUNDED
  }
  return isPaid ? PAYMENT_STATE.SUCCEEDED : PAYMENT_STATE.UNPAID
}

// Snapshot only data the pricing engine already returned; top-level price fields stay authoritative.
export const buildPricingBreakdown = ({ pricing = {}, currency = 'USD', capturedAt = new Date() }) => ({
  nights: pricing.nights,
  basePerNight: pricing.basePricePerNight,
  dynamicPerNight: pricing.dynamicPricePerNight,
  multiplier: pricing.priceMultiplier,
  baseTotal: pricing.baseTotal,
  totalPrice: pricing.totalPrice,
  totalSavingsPercent: pricing.totalSavingsPercent,
  currency,
  adjustments: Array.isArray(pricing.adjustments) ? pricing.adjustments.slice(0, 20) : [],
  capturedAt,
})

// Historical add-ons have no reliable source; cap and normalize whatever a caller supplies.
export const sanitizeAddOns = (value) => {
  if (!Array.isArray(value)) return []
  return value.slice(0, 20).map((item) => {
    const source = typeof item === 'string' ? { label: item } : (item || {})
    const amount = Number(source.amount)
    return {
      code: String(source.code || '').trim().slice(0, 40),
      label: String(source.label || '').trim().slice(0, 100),
      amount: Number.isFinite(amount) && amount >= 0 ? amount : 0,
    }
  })
}

// Builds only missing snapshot fields, so an idempotent re-run never overwrites captured data.
export const buildBookingBackfill = ({ booking, user, room, hotel }) => {
  const patch = {}
  const missing = (field) => booking[field] === undefined || booking[field] === null || booking[field] === ''

  if (missing('ratePlan')) patch.ratePlan = 'standard'
  if (missing('guestPhone')) patch.guestPhone = String(user?.profile?.phone || '')
  if (missing('specialRequests')) {
    patch.specialRequests = String(user?.profile?.preferences?.specialRequests || '').slice(0, 500)
  }
  if (missing('assignedRoomNumber')) patch.assignedRoomNumber = String(room?.roomNumber || '')
  if (missing('addOns')) patch.addOns = []

  const cancellation = hotel?.operationalSettings?.cancellation
  if (booking.cancellationPolicySnapshot === undefined && cancellation) {
    patch.cancellationPolicySnapshot = {
      freeCancellationHours: cancellation.freeCancellationHours ?? null,
      penaltyPercent: cancellation.penaltyPercent ?? null,
      capturedAt: new Date(),
    }
  }

  if (booking.pricingBreakdown === undefined) {
    patch.pricingBreakdown = buildPricingBreakdown({
      pricing: booking,
      currency: hotel?.currency || 'USD',
      capturedAt: booking.createdAt || new Date(),
    })
  }

  return patch
}
