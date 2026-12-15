// BOOKING_STATUS — Booking lifecycle status constants
// Keep in sync with backend BOOKING_STATUS enum in bookingStatuses.js
export const BOOKING_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  CHECKED_IN: 'checked_in',
  CHECKED_OUT: 'checked_out',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
}

// PAYMENT_STATUS — Boolean payment status constants
export const PAYMENT_STATUS = {
  PAID: true,
  UNPAID: false,
}

// CANCELLABLE_STATUSES — Booking statuses that allow cancellation
export const CANCELLABLE_STATUSES = [BOOKING_STATUS.PENDING]
// PAYABLE_STATUSES — Booking statuses that allow payment
export const PAYABLE_STATUSES = [BOOKING_STATUS.PENDING]
// SERVICE_ELIGIBLE_STATUSES — Booking statuses eligible for room service requests
export const SERVICE_ELIGIBLE_STATUSES = [BOOKING_STATUS.CONFIRMED]
