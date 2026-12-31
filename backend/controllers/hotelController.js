// hotelController.js — Hotel CRUD operations and owner hotel management
import Hotel from "../models/Hotel.js";
import User from "../models/User.js";
import Room from "../models/Room.js";
import Offer from "../models/Offer.js";
import Booking from "../models/Booking.js";
import ServiceRequest from "../models/ServiceRequest.js";
import Staff from "../models/Staff.js";
import { v2 as cloudinary } from "cloudinary";
import { syncRoleToClerk } from "./clerkWebhooks.js";
import { isValidRole, normalizeRole, ROLES } from "../constants/roles.js";
import { invalidateCache } from "../utils/cache.js";

// Hotel CRUD, search, and owner operations — includes cascading delete.
// Escape special regex characters for safe search queries
const escapeRegex = (value = "") =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const extractHotelMetadata = (body = {}) => {
  const meta = {};
  if (body.country !== undefined) meta.country = String(body.country).trim();
  if (body.currency !== undefined && String(body.currency).trim()) {
    meta.currency = String(body.currency).trim().toUpperCase().slice(0, 5);
  }
  if (body.starRating !== undefined && body.starRating !== "") {
    const parsed = Math.round(Number(body.starRating));
    if (!Number.isNaN(parsed)) meta.starRating = Math.min(5, Math.max(1, parsed));
  }
  const rawTypes = body.hotelTypes ?? body.category;
  if (rawTypes !== undefined) {
    let list = rawTypes;
    if (typeof rawTypes === "string") {
      try {
        list = rawTypes.trim().startsWith("[") ? JSON.parse(rawTypes) : [rawTypes];
      } catch {
        list = [rawTypes];
      }
    }
    if (Array.isArray(list)) {
      meta.hotelTypes = list.map((t) => String(t).trim().toUpperCase()).filter(Boolean);
    }
  }
  if (body.amenities !== undefined) {
    let list = body.amenities;
    if (typeof list === "string") {
      try {
        list = list.trim().startsWith("[") ? JSON.parse(list) : list.split(",");
      } catch {
        list = [];
      }
    }
    if (Array.isArray(list)) {
      meta.amenities = list.map((a) => String(a).trim()).filter(Boolean);
    }
  }
  if (body.checkInTime !== undefined || body.checkOutTime !== undefined) {
    meta.operationalSettings = {};
    if (body.checkInTime && TIME_RE.test(String(body.checkInTime).trim())) {
      meta.operationalSettings.checkInTime = String(body.checkInTime).trim();
    }
    if (body.checkOutTime && TIME_RE.test(String(body.checkOutTime).trim())) {
      meta.operationalSettings.checkOutTime = String(body.checkOutTime).trim();
    }
  }
  if (body.isActive !== undefined) {
    meta.isActive = body.isActive === true || body.isActive === "true";
  }
  return meta;
};

// Register a new hotel (self-service onboarding requires admin approval before role promotion)
export const registerHotel = async (req, res) => {
  try {
    const { name, address, contact, city, description } = req.body;
    const owner = req.user?._id;

    if (!owner) {
      return res.json({ success: false, message: "User not authenticated" });
    }

    if (!name || !address || !contact || !city) {
      return res.json({ success: false, message: "All hotel fields are required" });
    }

    const callerRole = normalizeRole(req.user?.role);
    const isAdmin = callerRole === ROLES.SUPER_ADMIN;
    const approvalStatus = isAdmin ? "approved" : "pending";
    const meta = extractHotelMetadata(req.body);
    let image = "";
    if (req.file) {
      const uploadRes = await cloudinary.uploader.upload(req.file.path);
      image = uploadRes.secure_url;
    }

    const hotel = await Hotel.create({
      name: String(name).trim(),
      address: String(address).trim(),
      contact: String(contact).trim(),
      city: String(city).trim(),
      description: description ? String(description).trim() : "",
      owner,
      approvalStatus,
      ...(image ? { image } : {}),
      ...meta,
    });

    await invalidateCache("cache:hotel-types:*", "cache:hotels:locations");

    res.json({
      success: true,
      message: isAdmin
        ? "Hotel Registered Successfully"
        : "Hotel registration submitted for admin approval",
      approvalStatus,
      hotel,
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Approve or reject a self-service hotel registration (SUPER_ADMIN only)
export const updateHotelApproval = async (req, res) => {
  try {
    const { id } = req.params;
    const { approvalStatus } = req.body || {};

    if (!["approved", "rejected"].includes(approvalStatus)) {
      return res.status(400).json({
        success: false,
        message: "approvalStatus must be 'approved' or 'rejected'",
      });
    }

    const hotel = await Hotel.findById(id);
    if (!hotel) {
      return res.status(404).json({ success: false, message: "Hotel not found" });
    }

    hotel.approvalStatus = approvalStatus;
    await hotel.save();

    if (approvalStatus === "approved" && hotel.owner) {
      const ownerDoc = await User.findById(hotel.owner).select("role");
      const ownerRole = normalizeRole(ownerDoc?.role);
      if (ownerRole === ROLES.GUEST && isValidRole("owner")) {
        await User.findByIdAndUpdate(hotel.owner, { role: "owner" });
        await syncRoleToClerk(hotel.owner, "owner");
      }
    }

    await invalidateCache("cache:hotel-types:*", "cache:hotels:locations");
    return res.json({
      success: true,
      message: `Hotel ${approvalStatus}`,
      hotel,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Fetch hotels owned by the current user
export const getOwnerHotel = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.json({ success: false, message: "User not authenticated" });
    }

    const hotels = await Hotel.find({ owner: userId });

    if (!hotels || hotels.length === 0) {
      return res.json({ success: true, hotel: null, hotels: [] });
    }

    res.json({ success: true, hotel: hotels[0], hotels });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Return all approved hotels (public listing)
export const getAllHotels = async (_req, res) => {
  try {
    const hotels = await Hotel.find({
      isActive: { $ne: false },
      $or: [{ approvalStatus: "approved" }, { approvalStatus: { $exists: false } }],
    }).lean();

    const hotelIds = hotels.map((h) => h._id);
    const roomSummaries = hotelIds.length
      ? await Room.aggregate([
          { $match: { hotel: { $in: hotelIds }, isAvailable: true } },
          {
            $group: {
              _id: "$hotel",
              availableRooms: { $sum: 1 },
              minPrice: { $min: "$pricePerNight" },
            },
          },
        ])
      : [];
    const summaryMap = new Map(roomSummaries.map((s) => [String(s._id), s]));

    const enrichedHotels = hotels.map((h) => {
      const summary = summaryMap.get(String(h._id));
      return {
        ...h,
        availableRooms: summary?.availableRooms ?? 0,
        minPrice: summary?.minPrice ?? null,
      };
    });

    res.json({ success: true, hotels: enrichedHotels });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Update hotel details with optional Cloudinary image upload (owner only)
export const updateOwnerHotel = async (req, res) => {
  try {
    const ownerId = String(req.user?._id || "");
    const { id } = req.params;
    const { name, address, contact, city, description } = req.body;

    if (!ownerId) {
      return res.json({ success: false, message: "Not authenticated" });
    }

    const hotel = await Hotel.findById(id);
    if (!hotel) {
      return res.json({ success: false, message: "Hotel not found" });
    }

    if (String(hotel.owner) !== ownerId) {
      return res.json({ success: false, message: "Not authorized to update this hotel" });
    }

    if (name) hotel.name = String(name).trim();
    if (address) hotel.address = String(address).trim();
    if (contact) hotel.contact = String(contact).trim();
    if (city) hotel.city = String(city).trim();
    if (description !== undefined) hotel.description = description ? String(description).trim() : "";

    const meta = extractHotelMetadata(req.body);
    if (meta.country !== undefined) hotel.country = meta.country;
    if (meta.currency !== undefined) hotel.currency = meta.currency;
    if (meta.starRating !== undefined) hotel.starRating = meta.starRating;
    if (meta.hotelTypes !== undefined) hotel.hotelTypes = meta.hotelTypes;
    if (meta.amenities !== undefined) hotel.amenities = meta.amenities;
    if (meta.isActive !== undefined) hotel.isActive = meta.isActive;
    if (meta.operationalSettings) {
      hotel.operationalSettings = {
        ...(hotel.operationalSettings?.toObject?.() || hotel.operationalSettings || {}),
        ...meta.operationalSettings,
      };
    }

    if (req.file) {
      const uploadRes = await cloudinary.uploader.upload(req.file.path);
      hotel.image = uploadRes.secure_url;
    }

    await hotel.save();
    await invalidateCache("cache:hotel-types:*", "cache:hotels:locations");
    return res.json({ success: true, message: "Hotel updated successfully", hotel });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// Get a single hotel by its ID
export const getHotelById = async (req, res) => {
  try {
    const { id } = req.params;
    const hotel = await Hotel.findById(id);

    if (!hotel) {
      return res.json({ success: false, message: "Hotel not found" });
    }

    return res.json({ success: true, hotel });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// Search hotels by name and/or city with regex matching
export const searchHotels = async (req, res) => {
  try {
    const { query = "", city = "" } = req.query;
    const filters = [
      { $or: [{ approvalStatus: "approved" }, { approvalStatus: { $exists: false } }] },
    ];

    if (String(query).trim()) {
      const regex = new RegExp(escapeRegex(String(query).trim()), "i");
      filters.push({ name: regex });
    }

    if (String(city).trim()) {
      const cityRegex = new RegExp(escapeRegex(String(city).trim()), "i");
      filters.push({ city: cityRegex });
    }

    const searchFilter = filters.length > 0 ? { $and: filters } : {};
    const hotels = await Hotel.find(searchFilter).sort({ createdAt: -1 });

    return res.json({ success: true, hotels, count: hotels.length });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// Delete a hotel and all its related records (rooms, offers, bookings, staff)
export const deleteOwnerHotel = async (req, res) => {
  try {
    const ownerId = String(req.user?._id || "");
    const { id } = req.params;

    if (!ownerId) {
      return res.json({ success: false, message: "Not authenticated" });
    }

    const hotel = await Hotel.findById(id);
    if (!hotel) {
      return res.json({ success: false, message: "Hotel not found" });
    }

    if (String(hotel.owner) !== ownerId) {
      return res.json({ success: false, message: "Not authorized to delete this hotel" });
    }

    // Cascade delete: rooms, offers, bookings, service requests, and staff
    const roomIds = (await Room.find({ hotel: hotel._id }).select("_id")).map((r) => r._id);

    await Promise.all([
      Offer.deleteMany({ hotel: String(hotel._id) }),
      Booking.deleteMany({ hotel: hotel._id }),
      ServiceRequest.deleteMany({ hotel: hotel._id }),
      Staff.deleteMany({ hotel: hotel._id }),
      roomIds.length > 0 ? Offer.deleteMany({ room: { $in: roomIds.map((id) => String(id)) } }) : Promise.resolve(),
      roomIds.length > 0 ? Booking.deleteMany({ room: { $in: roomIds } }) : Promise.resolve(),
      roomIds.length > 0 ? ServiceRequest.deleteMany({ room: { $in: roomIds } }) : Promise.resolve(),
      Room.deleteMany({ hotel: hotel._id }),
    ]);

    await Hotel.findByIdAndDelete(hotel._id);

    return res.json({ success: true, message: "Hotel and related records deleted" });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};
