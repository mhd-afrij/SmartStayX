// backfillDomainModel.js — Expand-first backfill for the additive Phase 5 fields.
// Dry-run by default; pass --apply to write. Only missing fields are set, so retries are safe.
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import connectDB from '../configs/db.js'
import User from '../models/User.js'
import Hotel from '../models/Hotel.js'
import Room from '../models/Room.js'
import Booking from '../models/Booking.js'
import {
  ROOM_DEFAULTS,
  HOTEL_OPERATIONAL_DEFAULTS,
  buildBookingBackfill,
} from '../utils/domainModel.js'

dotenv.config()

const apply = process.argv.includes('--apply')
const BATCH = 500

const setMissing = async (Model, field, value, scope = {}) => {
  const filter = { ...scope, [field]: { $exists: false } }
  if (!apply) return Model.countDocuments(filter)
  const result = await Model.updateMany(filter, { $set: { [field]: value } })
  return result.matchedCount || 0
}

const backfillRooms = async () => {
  let updated = 0
  for (const [field, value] of Object.entries(ROOM_DEFAULTS)) {
    updated += await setMissing(Room, field, value)
  }
  return updated
}

const backfillHotels = async () => {
  let updated = 0
  for (const [field, value] of Object.entries(HOTEL_OPERATIONAL_DEFAULTS)) {
    updated += await setMissing(Hotel, field, value)
  }
  return updated
}

const backfillBookings = async () => {
  let updated = 0
  let dangling = 0
  let cursor = null

  while (true) {
    const filter = cursor ? { _id: { $gt: cursor } } : {}
    const bookings = await Booking.find(filter).lean().sort({ _id: 1 }).limit(BATCH)
    if (!bookings.length) break

    const userIds = [...new Set(bookings.map((b) => String(b.user)).filter(Boolean))]
    const roomIds = [...new Set(bookings.map((b) => String(b.room)).filter(Boolean))]
    const hotelIds = [...new Set(bookings.map((b) => String(b.hotel)).filter(Boolean))]

    const [users, rooms, hotels] = await Promise.all([
      User.find({ _id: { $in: userIds } }).lean(),
      Room.find({ _id: { $in: roomIds } }).lean(),
      Hotel.find({ _id: { $in: hotelIds } }).lean(),
    ])
    const byId = (rows) => new Map(rows.map((row) => [String(row._id), row]))
    const userMap = byId(users)
    const roomMap = byId(rooms)
    const hotelMap = byId(hotels)

    const operations = []
    for (const booking of bookings) {
      const room = roomMap.get(String(booking.room))
      const hotel = hotelMap.get(String(booking.hotel))
      if (!room || !hotel) dangling++

      const patch = buildBookingBackfill({
        booking,
        user: userMap.get(String(booking.user)),
        room,
        hotel,
      })
      const keys = Object.keys(patch)
      if (!keys.length) continue

      // Never overwrite a field another writer added since this batch was read.
      operations.push({
        updateOne: {
          filter: {
            _id: booking._id,
            $and: keys.map((key) => ({ [key]: { $exists: false } })),
          },
          update: { $set: patch },
        },
      })
    }

    if (operations.length && apply) {
      const result = await Booking.bulkWrite(operations, { ordered: false })
      updated += result.matchedCount || 0
    } else {
      updated += operations.length
    }

    cursor = bookings[bookings.length - 1]._id
  }

  return { updated, dangling }
}

const main = async () => {
  await connectDB()
  try {
    const rooms = await backfillRooms()
    const hotels = await backfillHotels()
    const bookings = await backfillBookings()

    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'dry-run',
      roomsUpdated: rooms,
      hotelsUpdated: hotels,
      bookingsUpdated: typeof bookings === 'number' ? bookings : bookings.updated,
      danglingBookingReferences: typeof bookings === 'number' ? 0 : bookings.dangling,
    }, null, 2))
    if (!apply) console.log('Dry run only. Re-run with --apply to write.')
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((error) => {
  console.error('Domain backfill failed:', error)
  process.exit(1)
})
