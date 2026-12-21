// bookingValidators.js — Zod schemas for booking request validation
import { z } from 'zod';

// Validates check-availability request: room, checkInDate, checkOutDate
const checkAvailabilityBody = z.object({
  room: z.string().min(1),
  checkInDate: z.string().min(1),
  checkOutDate: z.string().min(1),
});

// Validates booking creation request: room, dates, guests and guest snapshots.
// Snapshot fields are capped to match the Booking schema; unknown keys are stripped.
const addOnInput = z.object({
  code: z.string().max(40).optional(),
  label: z.string().max(100).optional(),
  amount: z.preprocess((v) => (v === undefined ? 0 : Number(v)), z.number().nonnegative()),
});

export const createBookingBody = z.object({
  room: z.string().min(1),
  checkInDate: z.string().min(1),
  checkOutDate: z.string().min(1),
  guests: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().positive()),
  offerId: z.string().optional(),
  guestDisplayName: z.string().max(100).optional(),
  guestEmail: z.string().max(200).optional(),
  guestPhone: z.string().max(30).optional(),
  specialRequests: z.string().max(500).optional(),
  ratePlan: z.string().max(60).optional(),
  addOns: z.array(addOnInput).max(20).optional(),
  paymentMethod: z.string().max(60).optional(),
});

// Booking IDs are MongoDB ObjectIds — reject anything else before it reaches a query.
const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid booking ID');

// Validates a request that only requires a bookingId
const bookingIdBody = z.object({
  bookingId: objectId,
});

// Validates checkout session creation (supports hosted and embedded uiMode)
const checkoutSessionBody = z.object({
  bookingId: objectId,
  uiMode: z.enum(['hosted', 'embedded']).optional(),
});

// Validates an owner's refund decision
const refundActionBody = z.object({
  bookingId: objectId,
  action: z.enum(['approved', 'denied']),
});

// Validates a request that only requires a Stripe sessionId
const sessionIdBody = z.object({
  sessionId: z.string().min(1),
});

// Validates booking modification request: bookingId + optional date/guest changes
const modifyBookingBody = z.object({
  bookingId: objectId,
  checkInDate: z.string().optional(),
  checkOutDate: z.string().optional(),
  guests: z.preprocess((v) => (v === undefined ? undefined : Number(v)), z.number().int().positive().optional()),
});

// Validates payment method update request: bookingId + paymentMethod
const paymentMethodBody = z.object({
  bookingId: objectId,
  paymentMethod: z.enum(['Stripe', 'Pay At Hotel']),
});

// Validates price calculation request: roomId, dates, optional guests/offerId
const calculatePriceBody = z.object({
  roomId: z.string().min(1),
  checkInDate: z.string().min(1),
  checkOutDate: z.string().min(1),
  guests: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().positive()).optional(),
  offerId: z.string().optional(),
});

export default { checkAvailabilityBody, createBookingBody, bookingIdBody, checkoutSessionBody, refundActionBody, modifyBookingBody, paymentMethodBody, sessionIdBody, calculatePriceBody };
