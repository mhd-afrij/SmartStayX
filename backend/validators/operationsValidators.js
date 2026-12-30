// operationsValidators.js — Zod schemas for the owner operations cockpit.
import { z } from 'zod'

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id')
const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date')
const fraction = z.number().min(0).max(1)
const surcharge = z.number().min(0).max(2)
const nullable = (schema) => schema.nullable().optional()

// Shared hotel / date-range query used by front desk, reports and analytics.
const operationsQuery = z.object({
  hotelId: z.string().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
})

const guestSearchQuery = z.object({
  hotelId: z.string().optional(),
  q: z.string().trim().min(1).max(100),
})

const qrLookupQuery = z.object({
  hotelId: z.string().optional(),
  code: z.string().trim().min(1).max(200),
})

const bookingActionBody = z.object({
  bookingId: objectId,
  markPaid: z.boolean().optional(),
})

const assignRoomBody = z.object({
  bookingId: objectId,
  roomId: objectId,
})

const bookingStatusBody = z.object({
  status: z.enum(['pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'expired']),
})

const walkInBody = z.object({
  hotelId: objectId,
  roomId: objectId,
  guestName: z.string().trim().min(1).max(120),
  guestEmail: z.union([z.string().trim().email().max(160), z.literal('')]).default(''),
  guests: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().min(1).max(20)),
  checkInDate: isoDate,
  checkOutDate: isoDate,
  paymentMethod: z.string().trim().min(1).max(60).default('Pay At Hotel'),
  isPaid: z.boolean().default(false),
})

// Housekeeping board: all five operational states, legacy values retained for old rooms.
const housekeepingStatusBody = z.object({
  status: z.enum(['dirty', 'cleaning', 'inspected', 'ready', 'maintenance']),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  assignedStaff: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
})

const housekeepingRoomParams = z.object({ roomId: objectId })

// Every rule is validated here; null means "inherit bookingConfig default".
const pricingBody = z.object({
  hotelId: objectId,
  weekendSurcharge: nullable(surcharge),
  highOccupancyThreshold: nullable(fraction),
  highOccupancySurcharge: nullable(surcharge),
  holdMinutes: nullable(z.number().int().min(1).max(1440)),
  seasonalOverrides: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    start: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Use MM-DD'),
    end: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Use MM-DD'),
    multiplier: z.number().min(0.1).max(10),
  })).max(20).optional(),
  lengthOfStayDiscounts: z.array(z.object({
    minNights: z.number().int().min(1).max(365),
    discount: fraction,
  })).max(20).optional(),
  lastMinuteDiscount: nullable(fraction),
  earlyBirdWindowDays: nullable(z.number().int().min(0).max(365)),
  earlyBirdDiscount: nullable(fraction),
  repeatGuestDiscount: nullable(fraction),
})

const reportQuery = operationsQuery.extend({
  type: z.enum(['revenue', 'occupancy', 'bookings', 'payments', 'tax']).default('revenue'),
  format: z.enum(['json', 'csv']).default('json'),
})

export default {
  operationsQuery,
  guestSearchQuery,
  qrLookupQuery,
  bookingActionBody,
  assignRoomBody,
  bookingStatusBody,
  walkInBody,
  housekeepingStatusBody,
  housekeepingRoomParams,
  pricingBody,
  reportQuery,
}
