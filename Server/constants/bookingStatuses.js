// bookingStatuses.js — Enum-like constants for booking lifecycle statuses
// Booking lifecycle statuses: pending → confirmed → checked_in → checked_out
export const BOOKING_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  CHECKED_IN: 'checked_in',
  CHECKED_OUT: 'checked_out',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
}

// Statuses representing an active booking (still in progress)
export const ACTIVE_STATUSES = [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN]
// Statuses that block the same date range from being re-booked
export const BLOCKING_STATUSES = [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN]
// Statuses from which a booking can be cancelled
export const CANCELLABLE_STATUSES = [BOOKING_STATUS.PENDING]
// Statuses from which a booking can be modified
export const MODIFIABLE_STATUSES = [BOOKING_STATUS.PENDING]
// Statuses from which a booking can be paid
export const PAYABLE_STATUSES = [BOOKING_STATUS.PENDING]
// Statuses representing a completed booking (no further action possible)
export const COMPLETED_STATUSES = [BOOKING_STATUS.CHECKED_OUT, BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED]
