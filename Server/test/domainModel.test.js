import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import Room from '../models/Room.js'
import Hotel from '../models/Hotel.js'
import Booking from '../models/Booking.js'
import {
  derivePaymentStatus,
  buildPricingBreakdown,
  sanitizeAddOns,
  buildBookingBackfill,
} from '../utils/domainModel.js'
import { createBookingBody } from '../validators/bookingValidators.js'
import { createRoomBody, updateRoomBody } from '../validators/roomValidators.js'

const objectId = () => new mongoose.Types.ObjectId()

const validBooking = (overrides = {}) => ({
  user: 'user_1',
  room: objectId(),
  hotel: objectId(),
  checkInDate: new Date('2027-01-10'),
  checkOutDate: new Date('2027-01-12'),
  totalPrice: 200,
  guests: 2,
  ...overrides,
})

test('Room accepts legacy records and applies operational defaults', () => {
  const room = new Room({
    hotel: objectId(),
    roomType: 'Deluxe',
    pricePerNight: 100,
    amenities: [],
  })
  assert.equal(room.validateSync(), undefined)
  assert.equal(room.roomNumber, '')
  assert.equal(room.bedType, 'unknown')
  assert.equal(room.housekeepingStatus, 'clean')
  assert.equal(room.maintenanceStatus, 'operational')
  assert.equal(room.maxGuests, undefined)
})

test('Room validates new inventory fields', () => {
  const good = new Room({
    hotel: objectId(),
    roomType: 'Suite',
    pricePerNight: 100,
    amenities: [],
    roomNumber: '402',
    bedType: 'king',
    maxGuests: 4,
    sizeSqFt: 420,
    floor: 4,
    housekeepingStatus: 'inspection',
    maintenanceStatus: 'needs_attention',
  })
  assert.equal(good.validateSync(), undefined)

  const bad = new Room({
    hotel: objectId(),
    roomType: 'Suite',
    pricePerNight: 100,
    amenities: [],
    bedType: 'sofa',
    maxGuests: 0,
    housekeepingStatus: 'sparkling',
    maintenanceStatus: 'broken',
  })
  const errors = bad.validateSync()?.errors || {}
  for (const field of ['bedType', 'maxGuests', 'housekeepingStatus', 'maintenanceStatus']) {
    assert.ok(errors[field], `expected ${field} to fail validation`)
  }
})

test('Hotel keeps null pricing rules for legacy inheritance and validates policies', () => {
  const legacy = new Hotel({ name: 'H', address: 'A', contact: 'C', owner: 'o1', city: 'X' })
  assert.equal(legacy.validateSync(), undefined)
  assert.equal(legacy.pricingRules.holdMinutes, null)
  assert.equal(legacy.operationalSettings.checkInTime, '15:00')
  assert.equal(legacy.operationalSettings.checkOutTime, '11:00')
  assert.equal(legacy.operationalSettings.cancellation.penaltyPercent, null)

  const configured = new Hotel({
    name: 'H', address: 'A', contact: 'C', owner: 'o1', city: 'X',
    timezone: 'Africa/Johannesburg',
    operationalSettings: { checkInTime: '14:30', checkOutTime: '10:00', cancellation: { freeCancellationHours: 24, penaltyPercent: 50 } },
  })
  assert.equal(configured.validateSync(), undefined)

  const bad = new Hotel({
    name: 'H', address: 'A', contact: 'C', owner: 'o1', city: 'X',
    operationalSettings: { checkInTime: '25:00', cancellation: { penaltyPercent: 101 } },
  })
  const errors = bad.validateSync()?.errors || {}
  assert.ok(errors['operationalSettings.checkInTime'])
  assert.ok(errors['operationalSettings.cancellation.penaltyPercent'])
})

test('Booking stores additive snapshots and derives paymentStatus as a virtual', () => {
  const booking = new Booking(validBooking({
    priceMultiplier: 0.9,
    paymentState: 'succeeded',
    ratePlan: 'member',
    addOns: [{ code: 'breakfast', label: 'Breakfast', amount: 12 }],
    guestPhone: '+27123456789',
    specialRequests: 'Quiet room',
    assignedRoomNumber: '402',
    cancellationPolicySnapshot: { freeCancellationHours: 24, penaltyPercent: 10, capturedAt: new Date() },
    pricingBreakdown: buildPricingBreakdown({ pricing: { nights: 2, totalPrice: 180 } }),
  }))
  assert.equal(booking.validateSync(), undefined)
  assert.equal(booking.paymentStatus, 'succeeded')
  assert.equal(booking.addOns[0].amount, 12)
  assert.equal(booking.pricingBreakdown.totalPrice, 180)
  assert.equal(Object.hasOwn(booking.toObject(), 'paymentStatus'), false, 'paymentStatus must not be persisted')
  assert.equal(booking.toJSON().paymentStatus, 'succeeded')
  assert.equal(Object.hasOwn(booking.toJSON(), 'id'), false)
})

test('paymentStatus falls back to legacy payment fields', () => {
  assert.equal(derivePaymentStatus({ isPaid: true }), 'succeeded')
  assert.equal(derivePaymentStatus({ isPaid: false }), 'unpaid')
  assert.equal(derivePaymentStatus({ isPaid: true, refundStatus: 'pending' }), 'partially_refunded')
  assert.equal(derivePaymentStatus({ isPaid: true, refundStatus: 'refunded' }), 'refunded')
  assert.equal(derivePaymentStatus({ paymentState: 'failed', isPaid: true }), 'failed')
})

test('sanitizeAddOns caps and normalizes client input', () => {
  const result = sanitizeAddOns(['Breakfast', { code: 'late', label: 'Late checkout', amount: -5 }, null])
  assert.equal(result.length, 3)
  assert.equal(result[0].label, 'Breakfast')
  assert.equal(result[0].amount, 0)
  assert.equal(result[1].amount, 0)
})

test('buildBookingBackfill only fills missing fields', () => {
  const booking = {
    _id: objectId(),
    user: 'u1',
    room: objectId(),
    hotel: objectId(),
    createdAt: new Date('2026-01-01'),
    totalPrice: 100,
    pricingBreakdown: { totalPrice: 100 },
    cancellationPolicySnapshot: { freeCancellationHours: 12 },
  }
  const patch = buildBookingBackfill({
    booking,
    user: { profile: { phone: '+27000000000', preferences: { specialRequests: 'High floor' } } },
    room: { roomNumber: '101' },
    hotel: { currency: 'ZAR', operationalSettings: { cancellation: { freeCancellationHours: 24, penaltyPercent: 20 } } },
  })
  assert.equal(patch.ratePlan, 'standard')
  assert.equal(patch.guestPhone, '+27000000000')
  assert.equal(patch.specialRequests, 'High floor')
  assert.equal(patch.assignedRoomNumber, '101')
  assert.deepEqual(patch.addOns, [])
  assert.equal(patch.cancellationPolicySnapshot, undefined, 'existing snapshot must not be overwritten')
  assert.equal(patch.pricingBreakdown, undefined, 'existing breakdown must not be overwritten')

  const second = buildBookingBackfill({ booking: { ...booking, ...patch }, room: {}, hotel: {} })
  assert.deepEqual(second, {})
})

test('request validators keep the new snapshot fields', () => {
  const payload = createBookingBody.parse({
    room: String(objectId()),
    checkInDate: '2027-01-10',
    checkOutDate: '2027-01-12',
    guests: 2,
    guestEmail: 'guest@example.com',
    guestPhone: '+27123456789',
    specialRequests: 'Quiet room',
    ratePlan: 'member',
    addOns: [{ code: 'breakfast', label: 'Breakfast', amount: 12 }],
    paymentMethod: 'Stripe',
    ignored: 'stripped',
  })
  assert.equal(payload.guestPhone, '+27123456789')
  assert.equal(payload.ratePlan, 'member')
  assert.equal(payload.addOns[0].amount, 12)
  assert.equal(payload.ignored, undefined)

  const room = createRoomBody.parse({
    hotelId: String(objectId()),
    roomType: 'Suite',
    pricePerNight: 100,
    amenities: '[]',
    roomNumber: '402',
    bedType: 'king',
    maxGuests: '4',
    housekeepingStatus: 'clean',
  })
  assert.equal(room.maxGuests, 4)
  assert.equal(room.roomNumber, '402')
  assert.equal(updateRoomBody.parse({ maintenanceStatus: 'out_of_service' }).maintenanceStatus, 'out_of_service')
})
