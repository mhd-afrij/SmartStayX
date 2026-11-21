// ownerScope.js — single place for hotel-ownership boundaries used by the operations cockpit.
// Uses req.user._id (set by protect) rather than Clerk claims so scoping works without Clerk keys.
import Hotel from '../models/Hotel.js'
import Room from '../models/Room.js'
import Booking from '../models/Booking.js'

// All hotel IDs an owner may access.
export const getOwnedHotelIds = async (ownerId) => {
  if (!ownerId) return []
  const hotels = await Hotel.find({ owner: ownerId }).select('_id').lean()
  return hotels.map((hotel) => String(hotel._id))
}

// Resolve a requested hotel filter. An unowned ID yields an empty list — never a fallback
// to all owned hotels, because that would answer a query the caller is not entitled to.
export const resolveHotelFilter = async (ownerId, requested) => {
  const owned = await getOwnedHotelIds(ownerId)
  if (!requested || requested === 'all') return owned
  return owned.includes(String(requested)) ? [String(requested)] : []
}

// Return a room only when it belongs to one of the owner's hotels.
export const ownsRoom = async (ownerId, roomId) => {
  const room = await Room.findById(roomId).lean()
  if (!room) return null
  const owned = await getOwnedHotelIds(ownerId)
  return owned.includes(String(room.hotel)) ? room : null
}

// Return a booking only when it belongs to one of the owner's hotels.
export const ownsBooking = async (ownerId, bookingId) => {
  const booking = await Booking.findById(bookingId).lean()
  if (!booking) return null
  const owned = await getOwnedHotelIds(ownerId)
  return owned.includes(String(booking.hotel)) ? booking : null
}
