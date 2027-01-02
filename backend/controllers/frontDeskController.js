// frontDeskController.js — arrivals, departures, in-house guests and front-desk actions.
import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import Room from '../models/Room.js'
import { BOOKING_STATUS } from '../constants/bookingStatuses.js'
import { resolveHotelFilter, getOwnedHotelIds } from '../utils/ownerScope.js'
import frontDeskService from '../services/frontDeskService.js'

const dayBounds = (date = new Date()) => {
  const start = new Date(date)
  start.setUTCHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)
  return { start, end }
}

const ownerIdOf = (req) => req.user?._id

// Today's board plus the current in-house list, strictly inside owned hotels.
export const getFrontDesk = async (req, res) => {
  try {
    const ownerId = ownerIdOf(req)
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const hotelIds = await resolveHotelFilter(ownerId, req.query.hotelId)
    const { start, end } = dayBounds()
    const base = { hotel: { $in: hotelIds } }
    const active = { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] }

    const [arrivals, departures, inHouse, rooms] = await Promise.all([
      Booking.find({ ...base, status: active, checkInDate: { $gte: start, $lt: end } })
        .populate('room', 'roomType roomNumber').sort({ checkInDate: 1 }).lean(),
      Booking.find({ ...base, status: BOOKING_STATUS.CHECKED_IN, checkOutDate: { $gte: start, $lt: end } })
        .populate('room', 'roomType roomNumber').sort({ checkOutDate: 1 }).lean(),
      Booking.find({ ...base, status: BOOKING_STATUS.CHECKED_IN, checkInDate: { $lte: end }, checkOutDate: { $gt: start } })
        .populate('room', 'roomType roomNumber').sort({ checkInDate: 1 }).lean(),
      Room.find({ hotel: { $in: hotelIds } }).select('hotel roomNumber roomType isAvailable housekeepingStatus').lean(),
    ])

    return res.json({
      success: true,
      frontDesk: {
        arrivals,
        departures,
        inHouse,
        rooms,
        stats: { arrivals: arrivals.length, departures: departures.length, inHouse: inHouse.length },
      },
    })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

const extractBookingCode = (raw) => {
  const trimmed = String(raw || '').trim()
  if (trimmed.toUpperCase().startsWith('SMARTSTAYX:BOOKING:')) {
    return trimmed.slice('SMARTSTAYX:BOOKING:'.length).trim()
  }
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed)
      if (parsed?.bookingId) return String(parsed.bookingId).trim()
      if (parsed?.id) return String(parsed.id).trim()
    } catch {
      // Treat malformed JSON as a literal reference string.
    }
  }
  return trimmed
}

// Guest lookup never crosses the owner's hotel boundary.
export const searchGuests = async (req, res) => {
  try {
    const ownerId = ownerIdOf(req)
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const hotelIds = await resolveHotelFilter(ownerId, req.query.hotelId)
    const term = extractBookingCode(req.query.q)
    const safeTerm = String(term || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const orFilters = [
      { guestDisplayName: { $regex: safeTerm, $options: 'i' } },
      { guestEmail: { $regex: safeTerm, $options: 'i' } },
      { idempotencyKey: { $regex: safeTerm, $options: 'i' } },
    ]
    if (mongoose.Types.ObjectId.isValid(term)) {
      orFilters.push({ _id: term })
    }

    const guests = await Booking.find({
      hotel: { $in: hotelIds },
      $or: orFilters,
    })
      .select('guestDisplayName guestEmail status checkInDate checkOutDate room hotel source idempotencyKey totalPrice isPaid paymentMethod')
      .populate('room', 'roomType roomNumber')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean()

    return res.json({ success: true, guests })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

// QR / reference-code lookup for front-desk check-in verification.
export const lookupBookingByCode = async (req, res) => {
  try {
    const ownerId = ownerIdOf(req)
    if (!ownerId) return res.status(401).json({ success: false, message: 'Not authorized' })

    const hotelIds = await resolveHotelFilter(ownerId, req.query.hotelId)
    const code = extractBookingCode(req.query.code)
    if (!code) {
      return res.status(400).json({ success: false, message: 'Reservation code is required' })
    }

    const matchClauses = [{ idempotencyKey: code }]
    if (mongoose.Types.ObjectId.isValid(code)) {
      matchClauses.unshift({ _id: code })
    }

    const booking = await Booking.findOne({
      hotel: { $in: hotelIds },
      $or: matchClauses,
    })
      .populate('room', 'roomType roomNumber pricePerNight')
      .populate('hotel', 'name city address')
      .lean()

    if (!booking) {
      return res.status(404).json({ success: false, message: 'No matching reservation found for this property' })
    }

    return res.json({ success: true, booking })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

export const walkIn = async (req, res) => {
  try {
    const booking = await frontDeskService.createWalkIn({ ownerId: ownerIdOf(req), ...req.body })
    return res.json({ success: true, message: 'Walk-in checked in', booking })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

export const assignRoom = async (req, res) => {
  try {
    const booking = await frontDeskService.assignRoom({ ownerId: ownerIdOf(req), ...req.body })
    return res.json({ success: true, message: 'Room assigned', booking })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

export const checkIn = async (req, res) => {
  try {
    const booking = await frontDeskService.checkIn({ ownerId: ownerIdOf(req), ...req.body })
    return res.json({ success: true, message: 'Guest checked in', booking })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

export const checkOut = async (req, res) => {
  try {
    const booking = await frontDeskService.checkOut({ ownerId: ownerIdOf(req), ...req.body })
    return res.json({ success: true, message: 'Guest checked out', booking })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

// Generic status management with an explicit enum — the legacy endpoint accepted anything.
export const updateBookingStatus = async (req, res) => {
  try {
    const ownerId = ownerIdOf(req)
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const { bookingId } = req.params
    const { status } = req.body
    if (!Object.values(BOOKING_STATUS).includes(status)) {
      return res.json({ success: false, message: 'Invalid booking status' })
    }

    const booking = await Booking.findById(bookingId)
    const owned = await getOwnedHotelIds(ownerId)
    if (!booking || !owned.includes(String(booking.hotel))) {
      return res.json({ success: false, message: 'Booking not found' })
    }

    // A generic status change to checked_in is still a room assignment: it must pass
    // the same availability gate as the dedicated check-in action.
    if (status === BOOKING_STATUS.CHECKED_IN) {
      await frontDeskService.assertRoomAssignable({
        roomId: booking.room,
        checkIn: booking.checkInDate,
        checkOut: booking.checkOutDate,
        guests: booking.guests,
        excludeBookingId: bookingId,
      })
      booking.checkedInAt = new Date()
    }
    booking.status = status
    if (status === BOOKING_STATUS.CHECKED_OUT) booking.checkedOutAt = new Date()
    await booking.save()
    return res.json({ success: true, message: 'Booking status updated', booking })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}
