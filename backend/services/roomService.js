// roomService.js — Business logic for room search, filtering, and recommendation
import Room from '../models/Room.js';
import Booking from '../models/Booking.js';
import Hotel from '../models/Hotel.js';
import logger from '../utils/logger.js';
import getRedis from '../utils/redisClient.js';
import { BOOKING_STATUS } from '../constants/bookingStatuses.js';

// Room listing, owner room retrieval, availability toggle, trending aggregation.
// All public endpoints are cached in Redis (TTL: 60s for listings, 5min for trending).
const CACHE_TTL = 60;
const TRENDING_CACHE_KEY = 'rooms:trending';
const TRENDING_CACHE_TTL = 300; // 5 min

// Builds a deterministic Redis cache key from pagination params and filter
const buildCacheKey = (page, limit, filter) =>
  `rooms:page:${page}:limit:${limit}:f:${JSON.stringify(filter || {})}`;

// Retrieves a paginated, filtered list of available rooms with Redis caching
const getRooms = async ({ page = 1, limit = 10, filter = {} } = {}) => {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 10));
  const cacheKey = buildCacheKey(p, l, filter);

  // Try returning cached result from Redis first
  const redis = getRedis();
  if (redis) {
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        logger.info('rooms: cache hit %s', cacheKey);
        return JSON.parse(cached);
      }
    } catch (err) {
      logger.warn('redis get failed: %o', err.message);
    }
  }

  const skip = (p - 1) * l;
  const query = { isAvailable: true, ...filter };

  // Fetch rooms and total count in parallel
  const [rooms, total] = await Promise.all([
    Room.find(query).populate('hotel').sort({ createdAt: -1 }).skip(skip).limit(l),
    Room.countDocuments(query),
  ]);

  const hydratedRooms = rooms.map((room) => {
    const plain = room.toObject();
    const hotel = plain.hotel || {};
    return {
      ...plain,
      hotelName: plain.hotelName || hotel.name || '',
      hotelAddress: plain.hotelAddress || hotel.address || '',
      hotelCity: plain.hotelCity || hotel.city || '',
    };
  });

  const result = { rooms: hydratedRooms, page: p, limit: l, total };

  // Store result in Redis cache for subsequent requests
  if (redis) {
    try {
      await redis.set(cacheKey, JSON.stringify(result), 'EX', CACHE_TTL);
    } catch (err) {
      logger.warn('redis set failed: %o', err.message);
    }
  }

  return result;
};

// Retrieves all rooms belonging to hotels owned by the given user
const getOwnerRooms = async ({ userId }) => {
  const hotels = await Hotel.find({ owner: userId }).select('_id');
  const hotelIds = hotels.map((h) => h._id);
  if (hotelIds.length === 0) return [];

  const rooms = await Room.find({ hotel: { $in: hotelIds } }).populate('hotel');
  return rooms.map((room) => {
    const plain = room.toObject();
    const hotel = plain.hotel || {};
    return {
      ...plain,
      hotelName: plain.hotelName || hotel.name || '',
      hotelAddress: plain.hotelAddress || hotel.address || '',
      hotelCity: plain.hotelCity || hotel.city || '',
    };
  });
};

// Toggles a room's isAvailable flag; only the owning hotel owner can perform this
const toggleAvailability = async ({ roomId, userId }) => {
  if (typeof roomId !== 'string') throw Object.assign(new Error('Invalid room ID'), { status: 400 });
  const room = await Room.findById(roomId).populate('hotel');
  if (!room) throw Object.assign(new Error('Room not found'), { status: 404 });
  if (String(room.hotel.owner) !== String(userId)) {
    throw Object.assign(new Error('Not authorized'), { status: 403 });
  }

  // Toggle the flag and persist
  room.isAvailable = !room.isAvailable;
  if (room.isAvailable && room.maintenanceStatus === 'out_of_service') {
    room.maintenanceStatus = 'operational';
  }
  await room.save();

  // Invalidate all cached room listings after availability change
  const redis = getRedis();
  if (redis) {
    try {
      const keys = await redis.keys('rooms:page:*');
      if (keys.length > 0) await redis.del(...keys);
    } catch (err) {
      logger.warn('redis cache invalidation failed: %o', err.message);
    }
  }

  return room;
};

// ── Trending rooms — aggregate booking count in the last 30 days, sorted desc ──
// Returns the most-booked rooms in the last 30 days, sorted by booking count
const getTrendingRooms = async ({ limit = 10 } = {}) => {
  // Try returning cached trending results first
  const redis = getRedis();
  if (redis) {
    try {
      const cached = await redis.get(TRENDING_CACHE_KEY);
      if (cached) return JSON.parse(cached);
    } catch (err) {
      logger.warn('redis trending get failed: %o', err.message);
    }
  }

  // Aggregate booking counts per room over the last 30 days
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const trending = await Booking.aggregate([
    {
      $match: {
        createdAt: { $gte: thirtyDaysAgo },
        status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED] },
      },
    },
    { $group: { _id: '$room', bookingCount: { $sum: 1 } } },
    { $sort: { bookingCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'rooms',
        localField: '_id',
        foreignField: '_id',
        as: 'room',
      },
    },
    { $unwind: '$room' },
    {
      $lookup: {
        from: 'hotels',
        localField: 'room.hotel',
        foreignField: '_id',
        as: 'hotel',
      },
    },
    { $unwind: { path: '$hotel', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: '$room._id',
        roomType: '$room.roomType',
        pricePerNight: '$room.pricePerNight',
        amenities: '$room.amenities',
        images: '$room.images',
        hotelName: { $ifNull: ['$room.hotelName', '$hotel.name', ''] },
        hotelAddress: { $ifNull: ['$room.hotelAddress', '$hotel.address', ''] },
        hotelCity: { $ifNull: ['$room.hotelCity', '$hotel.city', ''] },
        bookingCount: 1,
      },
    },
  ]);

  // Cache the trending results
  if (redis) {
    try {
      await redis.set(TRENDING_CACHE_KEY, JSON.stringify(trending), 'EX', TRENDING_CACHE_TTL);
    } catch (err) {
      logger.warn('redis trending set failed: %o', err.message);
    }
  }

  return trending;
};

// ── Cache warming — pre-populate first page and trending on server start ──
// Pre-populates Redis cache with the first page of rooms and trending data on startup
const warmCache = async () => {
  const redis = getRedis();
  if (!redis) return;

  try {
    const firstPage = await getRooms({ page: 1, limit: 10 });
    const trending = await getTrendingRooms({ limit: 10 });
    logger.info('room cache warmed: %d rooms, %d trending', firstPage.rooms.length, trending.length);
  } catch (err) {
    logger.warn('cache warm failed: %o', err.message);
  }
};

export default { getRooms, getOwnerRooms, toggleAvailability, getTrendingRooms, warmCache };
