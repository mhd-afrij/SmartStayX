// bookingValidators.js — Zod schemas for booking request validation
import { z } from 'zod';

// Validates check-availability request: room, checkInDate, checkOutDate
export const checkAvailabilityBody = z.object({
  room: z.string().min(1),
  checkInDate: z.string().min(1),
  checkOutDate: z.string().min(1),
});

// Validates booking creation request: room, dates, guests, optional offerId
export const createBookingBody = z.object({
  room: z.string().min(1),
  checkInDate: z.string().min(1),
  checkOutDate: z.string().min(1),
  guests: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().positive()),
  offerId: z.string().optional(),
});

// Validates a request that only requires a bookingId
export const bookingIdBody = z.object({
  bookingId: z.string().min(1),
});

// Validates a request that only requires a Stripe sessionId
export const sessionIdBody = z.object({
  sessionId: z.string().min(1),
});

// Validates booking modification request: bookingId + optional date/guest changes
export const modifyBookingBody = z.object({
  bookingId: z.string().min(1),
  checkInDate: z.string().optional(),
  checkOutDate: z.string().optional(),
  guests: z.preprocess((v) => (v === undefined ? undefined : Number(v)), z.number().int().positive().optional()),
});

// Validates payment method update request: bookingId + paymentMethod
export const paymentMethodBody = z.object({
  bookingId: z.string().min(1),
  paymentMethod: z.string().min(1),
});

// Validates price calculation request: roomId, dates, optional guests/offerId
export const calculatePriceBody = z.object({
  roomId: z.string().min(1),
  checkInDate: z.string().min(1),
  checkOutDate: z.string().min(1),
  guests: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().positive()).optional(),
  offerId: z.string().optional(),
});

export default { checkAvailabilityBody, createBookingBody, bookingIdBody, modifyBookingBody, paymentMethodBody, sessionIdBody, calculatePriceBody };
