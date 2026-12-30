// roomController.js — Room CRUD, availability, and search with filtering
import Hotel from "../models/Hotel.js";
import { v2 as cloudinary } from "cloudinary";
import Room from "../models/Room.js";
import roomService from "../services/roomService.js";
import { invalidateCache } from "../utils/cache.js";
import { canAccessHotel } from "../utils/tenantAccess.js";

// Room CRUD, listing, trending — both public and owner-scoped.
// Extract authenticated user ID from Clerk auth
const getAuthUserId = (req) => {
  const auth = typeof req.auth === "function" ? req.auth() : req.auth;
  return auth?.userId;
};

// Check if the authenticated user can manage the room's hotel (tenant-isolated)
const isRoomOwnedByUser = async (room, reqOrUserId) => {
  if (!room?.hotel) return false;
  const hotelId = room.hotel._id || room.hotel;
  if (reqOrUserId && typeof reqOrUserId === "object") {
    return canAccessHotel(reqOrUserId, hotelId);
  }
  const ownerHotels = await Hotel.find({ owner: reqOrUserId }).select("_id").lean();
  const ownerHotelIds = ownerHotels.map((h) => h._id.toString());
  return ownerHotelIds.includes(String(hotelId));
};

const INVENTORY_FIELDS = [
  'roomNumber', 'bedType', 'maxGuests', 'sizeSqFt', 'floor', 'housekeepingStatus', 'maintenanceStatus',
];
const pickInventory = (body = {}) => Object.fromEntries(
  INVENTORY_FIELDS.filter((key) => body[key] !== undefined).map((key) => [key, body[key]])
);

const nextRoomNumberForHotel = async (hotelId) => {
  const existing = await Room.find({ hotel: hotelId }).select("roomNumber").lean();
  const used = new Set(existing.map((r) => String(r.roomNumber || "").trim()).filter(Boolean));
  const numericMax = existing.reduce((max, r) => {
    const n = Number.parseInt(String(r.roomNumber || "").trim(), 10);
    return Number.isFinite(n) && n >= 100 ? Math.max(max, n) : max;
  }, 100);
  let candidate = Math.max(numericMax + 1, 100 + existing.length + 1);
  while (used.has(String(candidate))) {
    candidate += 1;
  }
  return String(candidate);
};

// Create a room for an owned hotel with Cloudinary image upload
export const createRoom = async (req, res) => {
  try {
    const { roomType, pricePerNight, amenities, hotelId } = req.body;
    const userId = getAuthUserId(req);

    if (typeof hotelId !== 'string') {
      return res.json({ success: false, message: "Please select a hotel" });
    }

    const hotel = await Hotel.findById(hotelId);
    if (!hotel) return res.json({ success: false, message: "No Hotel Found" });

    const allowed = req.user ? await canAccessHotel(req.user, hotel._id) : hotel.owner === userId;
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Not authorized to add room to this hotel" });
    }

    let parsedAmenities = [];
    if (Array.isArray(amenities)) {
      parsedAmenities = amenities;
    } else if (typeof amenities === "string" && amenities.trim()) {
      try {
        parsedAmenities = JSON.parse(amenities);
      } catch {
        return res.status(400).json({ success: false, message: "Invalid amenities format" });
      }
    }

    const uploadImages = (req.files || []).map(async (file) => {
      const response = await cloudinary.uploader.upload(file.path);
      return response.secure_url;
    });

    const images = await Promise.all(uploadImages);
    const inventory = pickInventory(req.body);
    if (!String(inventory.roomNumber || "").trim()) {
      inventory.roomNumber = await nextRoomNumberForHotel(hotel._id);
    }

    await Room.create({
      hotel: hotel._id,
      hotelName: hotel.name,
      hotelAddress: hotel.address,
      hotelCity: hotel.city,
      roomType,
      pricePerNight: +pricePerNight,
      amenities: parsedAmenities,
      images,
      ...inventory,
    });

    await invalidateCache("rooms:page:*", "rooms:trending");
    res.json({ success: true, message: "Room Created successfully" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Public room listing with pagination and filters (delegates to roomService)
export const getRooms = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, roomType, minPrice, maxPrice, destination, minRating } = req.query;
    const filter = {};
    if (roomType) filter.roomType = roomType;
    if (minPrice || maxPrice) {
      filter.pricePerNight = {};
      if (minPrice) filter.pricePerNight.$gte = Number(minPrice);
      if (maxPrice) filter.pricePerNight.$lte = Number(maxPrice);
    }
    if (destination) {
      // Escape user input before building a regex to avoid ReDoS.
      filter.hotelCity = { $regex: destination.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }
    const data = await roomService.getRooms({ page, limit, filter });
    res.json({ success: true, ...data });
  } catch (error) {
    next(error);
  }
};

// Get rooms managed by the current owner for dashboard display
export const getOwnerRooms = async (req, res) => {
  try {
    const userId = getAuthUserId(req);
    if (!userId) return res.json({ success: false, message: "Not authenticated" });

    const rooms = await roomService.getOwnerRooms({ userId });
    return res.json({ success: true, rooms });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Toggle room availability on/off (owner only, invalidates Redis cache)
export const toggleRoomAvailability = async (req, res) => {
  try {
    const { roomId } = req.body;
    const userId = getAuthUserId(req);
    const room = await roomService.toggleAvailability({ roomId, userId });
    res.json({ success: true, room, message: "Room availability updated" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Delete a room (owner only, verifies ownership via hotel)
export const deleteRoom = async (req, res) => {
  try {
    const userId = getAuthUserId(req);
    const { id } = req.params;

    const room = await Room.findById(id).populate("hotel");
    if (!room) {
      return res.json({ success: false, message: "Room not found" });
    }

    if (!(await isRoomOwnedByUser(room, req.user || userId))) {
      return res.status(403).json({ success: false, message: "Not authorized to delete this room" });
    }

    await Room.findByIdAndDelete(id);
    await invalidateCache("rooms:page:*", "rooms:trending");
    res.json({ success: true, message: "Room deleted" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Get a single room by ID with populated hotel and owner details
export const getRoomById = async (req, res) => {
  try {
    const { id } = req.params;
    const room = await Room.findById(id).populate({
      path: "hotel",
      populate: { path: "owner", select: "image name username" },
    });

    if (!room) return res.json({ success: false, message: "Room not found" });

    res.json({ success: true, room });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Get trending rooms based on booking activity (delegates to roomService)
export const getTrendingRooms = async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 25);
    const rooms = await roomService.getTrendingRooms({ limit });
    res.json({ success: true, rooms });
  } catch (error) {
    next(error);
  }
};

// Update room fields (owner only, validates ownership)
export const updateRoom = async (req, res) => {
  try {
    const userId = getAuthUserId(req);
    const { id } = req.params;
    const { roomType, pricePerNight, amenities, isAvailable } = req.body;

    const room = await Room.findById(id).populate("hotel");
    if (!room) {
      return res.json({ success: false, message: "Room not found" });
    }

    if (!(await isRoomOwnedByUser(room, req.user || userId))) {
      return res.status(403).json({ success: false, message: "Not authorized to edit this room" });
    }

    if (roomType !== undefined) {
      room.roomType = roomType;
    }

    if (pricePerNight !== undefined) {
      const parsedPrice = Number(pricePerNight);
      if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
        return res.json({ success: false, message: "Price per night must be a valid number" });
      }
      room.pricePerNight = parsedPrice;
    }

    if (amenities !== undefined) {
      if (!Array.isArray(amenities)) {
        return res.json({ success: false, message: "Amenities must be an array" });
      }
      room.amenities = amenities;
    }

    if (isAvailable !== undefined) {
      room.isAvailable = Boolean(isAvailable);
    }

    Object.assign(room, pickInventory(req.body));

    await room.save();
    await invalidateCache("rooms:page:*", "rooms:trending");
    return res.json({ success: true, message: "Room updated successfully", room });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};
