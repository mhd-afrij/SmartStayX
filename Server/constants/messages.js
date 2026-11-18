// messages.js — Shared response messages and error strings
// Error message strings for booking-related failures
export const BOOKING_ERRORS = {
  NOT_FOUND: 'Booking not found',
  NOT_AUTHORIZED: 'Not authenticated',
  NOT_AUTHORIZED_DELETE: 'Not authorized to delete this booking',
  NOT_AUTHORIZED_UPDATE: 'Not authorized to update this booking',
  BOOKING_ID_REQUIRED: 'bookingId is required',
  BOOKING_ID_AND_PAYMENT_REQUIRED: 'bookingId and isPaid are required',
  BOOKING_ID_AND_METHOD_REQUIRED: 'bookingId and paymentMethod are required',
  ALREADY_CANCELLED: 'Booking is already cancelled',
  ALREADY_PAID: 'Booking is already paid',
  PAID_CANNOT_CANCEL: 'Paid bookings cannot be cancelled online. Please contact support.',
  PAID_CANNOT_MODIFY: 'Paid bookings cannot be modified online',
  CANCELLED_CANNOT_MODIFY: 'Cancelled booking cannot be modified',
  CANCELLED_ON_AFTER_CHECKIN: 'Booking cannot be cancelled on or after check-in date',
  MODIFY_ON_AFTER_CHECKIN: 'Booking cannot be modified on or after check-in date',
  NOT_PENDING: 'Booking is not pending and cannot be paid',
  HOLD_EXPIRED: 'Booking hold has expired',
  ROOM_NOT_AVAILABLE: 'Room is not available for selected dates',
  ROOM_NOT_FOUND: 'Room not found',
  PRICING_FAILED: 'Unable to calculate updated booking',
  STRIPE_NOT_CONFIGURED: 'Stripe is not configured',
  FRONTEND_URL_NOT_CONFIGURED: 'FRONTEND_URL is not configured',
  SESSION_NOT_FOUND: 'Booking not found for this session',
  NOT_AUTHORIZED_PAYMENT: 'You are not authorized for this payment',
  PAYMENT_NOT_COMPLETED: 'Payment is not completed yet',
  GUESTS_MINIMUM: 'Guests must be at least 1',
  FAILED_FETCH: 'Failed to fetch bookings',
  FAILED_CANCEL: 'Failed to cancel booking',
  FAILED_MODIFY: 'Failed to modify booking',
  FAILED_PAYMENT: 'Failed to process payment',
  FAILED_UPDATE_PAYMENT: 'Failed to update payment method',
  FAILED_DELETE: 'Failed to delete booking',
  FAILED_OWNER_UPDATE: 'Failed to update payment',
}

// Success message strings for booking operations
export const BOOKING_SUCCESS = {
  CREATED: 'Booking created successfully',
  CANCELLED: 'Booking cancelled successfully',
  MODIFIED: 'Booking modified successfully',
  PAYMENT_UPDATED: 'Payment updated successfully',
  BOOKING_DELETED: 'Booking deleted successfully',
  REFUND_REQUESTED: 'Refund request submitted. The property owner will review it shortly.',
  REFUND_HANDLED: 'Refund status updated successfully.',
}

// Error message strings for refund-related failures
export const REFUND_ERRORS = {
  NOT_PAID: 'Only paid bookings can request a refund',
  ALREADY_REQUESTED: 'A refund request is already pending for this booking',
  ALREADY_REFUNDED: 'This booking has already been refunded',
  NOT_FOUND: 'Booking not found',
  NOT_AUTHORIZED: 'Not authorized to handle this refund',
  NOT_REQUESTED: 'No refund request exists for this booking',
}
