// ownerScope.js — single place for hotel-ownership boundaries used by the operations cockpit.
// Uses req.user._id (set by protect) rather than Clerk claims so scoping works without Clerk keys.
import Hotel from '../models/Hotel.js'
import Room from '../models/Room.js'
import Booking from '../models/Booking.js'

// All hotel IDs an owner or assigned staff/manager may access.
export const getOwnedHotelIds = async (ownerOrUser) => {
  if (!ownerOrUser) return []
  const isUserObj = typeof ownerOrUser === 'object' && ownerOrUser._id
  const userId = isUserObj ? ownerOrUser._id : ownerOrUser
  const role = isUserObj ? ownerOrUser.role : null

  if (role === 'SUPER_ADMIN' || role === 'admin') {
    const allHotels = await Hotel.find({}).select('_id').lean()
    return allHotels.map((hotel) => String(hotel._id))
  }

  const hotels = await Hotel.find({ owner: userId }).select('_id').lean()
  const ids = new Set(hotels.map((hotel) => String(hotel._id)))

  if (isUserObj && Array.isArray(ownerOrUser.assignedHotels)) {
    for (const hId of ownerOrUser.assignedHotels) {
      if (hId) ids.add(String(hId))
    }
  }
  return Array.from(ids)
}

// Resolve a requested hotel filter. An unowned ID yields an empty list — never a fallback
// to all owned hotels, because that would answer a query the caller is not entitled to.
export const resolveHotelFilter = async (ownerOrUser, requested) => {
  const owned = await getOwnedHotelIds(ownerOrUser)
  if (!requested || requested === 'all') return owned
  return owned.includes(String(requested)) ? [String(requested)] : []
}

// Return a room only when it belongs to one of the user's accessible hotels.
export const ownsRoom = async (ownerOrUser, roomId) => {
  const room = await Room.findById(roomId).lean()
  if (!room) return null
  const owned = await getOwnedHotelIds(ownerOrUser)
  return owned.includes(String(room.hotel)) ? room : null
}

// Return a booking only when it belongs to one of the owner's hotels.
const ownsBooking = async (ownerOrUser, bookingId) => {
  const booking = await Booking.findById(bookingId).lean()
  if (!booking) return null
  const owned = await getOwnedHotelIds(ownerOrUser)
  return owned.includes(String(booking.hotel)) ? booking : null
}
