// frontDeskService.js — check-in, check-out, walk-in and room assignment.
// Every write first proves the room belongs to the owner AND is free for the stay.
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import Room from '../models/Room.js'
import { BOOKING_STATUS } from '../constants/bookingStatuses.js'
import { acquireLock, releaseLock } from '../utils/redisClient.js'
import { getOwnedHotelIds } from '../utils/ownerScope.js'
import { notifyPaymentReceived } from '../utils/notificationHelper.js'
import { normalizeCurrency } from '../utils/paymentLedger.js'
import bookingService from './bookingService.js'

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status })
}

const blockingStatuses = {
  $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED, BOOKING_STATUS.CHECKED_OUT],
}

// Availability gate shared by walk-in creation and room assignment.
// A room is assignable only when it is live, operational, capacity fits, and no
// active booking overlaps the requested window.
const assertRoomAssignable = async ({ roomId, checkIn, checkOut, guests, excludeBookingId }) => {
  const room = await Room.findById(roomId).populate('hotel').lean()
  if (!room) fail('Room not found', 404)
  if (!room.isAvailable) fail('Room is not available for booking', 409)
  if (room.maintenanceStatus === 'out_of_service') fail('Room is out of service', 409)
  if (room.maxGuests && guests && Number(guests) > room.maxGuests) {
    fail(`Room capacity is ${room.maxGuests} guests`, 409)
  }

  const query = {
    room: new mongoose.Types.ObjectId(String(roomId)),
    checkInDate: { $lt: new Date(checkOut) },
    checkOutDate: { $gt: new Date(checkIn) },
    status: blockingStatuses,
  }
  if (excludeBookingId) query._id = { $ne: new mongoose.Types.ObjectId(String(excludeBookingId)) }

  if (await Booking.exists(query)) fail('Room is already booked for these dates', 409)
  return room
}

const assertOwnedRoom = async (ownerId, roomId) => {
  const owned = await getOwnedHotelIds(ownerId)
  const room = await Room.findById(roomId).select('hotel').lean()
  if (!room || !owned.includes(String(room.hotel))) fail('Not authorized for this room', 403)
  return room
}

const assertOwnedBooking = async (ownerId, bookingId) => {
  const owned = await getOwnedHotelIds(ownerId)
  const booking = await Booking.findById(bookingId)
  if (!booking || !owned.includes(String(booking.hotel))) fail('Booking not found', 404)
  return booking
}

// Walk-in bookings are created directly as checked_in — no payment hold or Stripe step.
const createWalkIn = async ({ ownerId, hotelId, roomId, guestName, guestEmail, guests, checkInDate, checkOutDate, paymentMethod, isPaid }) => {
  const owned = await getOwnedHotelIds(ownerId)
  if (!owned.includes(String(hotelId))) fail('Not authorized for this hotel', 403)

  const room = await Room.findById(roomId).populate('hotel').lean()
  if (!room || String(room.hotel?._id || room.hotel) !== String(hotelId)) {
    fail('Room does not belong to this hotel', 403)
  }

  const window = bookingService.normalizeBookingWindow(checkInDate, checkOutDate)
  if (!window) fail('Invalid stay dates', 400)

  const lock = await acquireLock(String(roomId))
  const session = await mongoose.startSession()
  session.startTransaction()

  try {
    await assertRoomAssignable({ roomId, checkIn: window.checkIn, checkOut: window.checkOut, guests })

    // No repeat-guest discount for a walk-in: the guest has no authenticated account here.
    const pricing = await bookingService.calculateBookingPricing({
      roomData: room,
      checkInDate,
      checkOutDate,
      guests,
      offerId: undefined,
      userId: null,
    })

    const [booking] = await Booking.create([{
      user: ownerId,
      room: new mongoose.Types.ObjectId(String(roomId)),
      hotel: new mongoose.Types.ObjectId(String(hotelId)),
      guests: pricing.guests,
      checkInDate: window.checkIn,
      checkOutDate: window.checkOut,
      nights: pricing.nights,
      basePricePerNight: pricing.basePricePerNight,
      dynamicPricePerNight: pricing.dynamicPricePerNight,
      priceMultiplier: pricing.priceMultiplier,
      totalPrice: pricing.totalPrice,
      guestDisplayName: guestName,
      guestEmail: guestEmail || '',
      paymentMethod,
      isPaid: Boolean(isPaid),
      status: BOOKING_STATUS.CHECKED_IN,
      checkedInAt: new Date(),
      source: 'walk_in',
      assignedRoomNumber: room.roomNumber || '',
      pricingBreakdown: {
        nights: pricing.nights,
        basePerNight: pricing.basePricePerNight,
        dynamicPerNight: pricing.dynamicPricePerNight,
        multiplier: pricing.priceMultiplier,
        baseTotal: pricing.baseTotal,
        totalPrice: pricing.totalPrice,
        totalSavingsPercent: pricing.totalSavingsPercent,
        currency: 'USD',
        adjustments: pricing.adjustments,
        capturedAt: new Date(),
      },
    }], { session })

    await session.commitTransaction()
    return booking
  } catch (error) {
    await session.abortTransaction()
    throw error
  } finally {
    if (lock) await releaseLock(lock.lockKey, lock.lockValue)
    session.endSession()
  }
}

// Reassign a booking to another room. Ownership of BOTH hotels is checked and the
// availability gate runs for the booking's own stay window, excluding itself.
const assignRoom = async ({ ownerId, bookingId, roomId }) => {
  const booking = await assertOwnedBooking(ownerId, bookingId)
  await assertOwnedRoom(ownerId, roomId)

  if (booking.status === BOOKING_STATUS.CANCELLED || booking.status === BOOKING_STATUS.EXPIRED) {
    fail('Cannot assign a room to a closed booking', 409)
  }

  await assertRoomAssignable({
    roomId,
    checkIn: booking.checkInDate,
    checkOut: booking.checkOutDate,
    guests: booking.guests,
    excludeBookingId: bookingId,
  })

  const room = await Room.findById(roomId).select('roomNumber').lean()
  booking.room = new mongoose.Types.ObjectId(String(roomId))
  booking.assignedRoomNumber = room.roomNumber || ''
  await booking.save()
  return booking
}

const checkIn = async ({ ownerId, bookingId, markPaid = false }) => {
  const booking = await assertOwnedBooking(ownerId, bookingId)
  if (![BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.PENDING].includes(booking.status)) {
    fail(`Cannot check in a ${booking.status} booking`, 409)
  }
  if (booking.status === BOOKING_STATUS.PENDING && !booking.isPaid && !markPaid) {
    fail('Confirm the booking or mark it paid before check-in', 409)
  }
  if (new Date(booking.checkOutDate).getTime() <= Date.now()) {
    fail('This stay has already ended', 409)
  }
  if (new Date(booking.checkInDate).getTime() > Date.now() + 24 * 3600 * 1000) {
    fail('Check-in is only available within 24 hours of arrival', 409)
  }

  await assertRoomAssignable({
    roomId: booking.room,
    checkIn: booking.checkInDate,
    checkOut: booking.checkOutDate,
    guests: booking.guests,
    excludeBookingId: bookingId,
  })

  const collectPayment = Boolean(markPaid) && !booking.isPaid
  if (collectPayment) {
    if (booking.paymentMethod === 'Stripe' || booking.paymentIntentId || booking.paymentState !== 'unpaid') {
      fail('Stripe payments can only be updated by Stripe', 409)
    }
    booking.isPaid = true
  }

  booking.status = BOOKING_STATUS.CHECKED_IN
  booking.checkedInAt = new Date()
  await booking.save()

  if (collectPayment) {
    await bookingService.recordFinancialAudit({
      eventKey: `owner_payment:${randomUUID()}`,
      action: 'owner.payment.update',
      outcome: 'marked_paid',
      booking,
      currency: normalizeCurrency(),
      actor: String(ownerId),
      reason: 'pay_at_hotel_checkin',
    })
    notifyPaymentReceived(booking)
  }

  return booking
}

const checkOut = async ({ ownerId, bookingId }) => {
  const booking = await assertOwnedBooking(ownerId, bookingId)
  if (booking.status !== BOOKING_STATUS.CHECKED_IN) fail('Only in-house guests can check out', 409)

  booking.status = BOOKING_STATUS.CHECKED_OUT
  booking.checkedOutAt = new Date()
  await booking.save()

  // Check-out always creates dirty work for housekeeping.
  const room = await Room.findById(booking.room)
  if (room) {
    room.housekeepingStatus = 'dirty'
    room.housekeeping.lastUpdated = new Date()
    room.housekeeping.history.push({ status: 'dirty', changedBy: String(ownerId), note: 'Auto-created on check-out' })
    await room.save()
  }

  return booking
}

export default { createWalkIn, assignRoom, checkIn, checkOut, assertRoomAssignable }
