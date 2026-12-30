import HotelType from "../models/HotelType.js";
import RoomCategory from "../models/RoomCategory.js";
import Facility from "../models/Facility.js";
import HotelFacility from "../models/HotelFacility.js";
import RoomFacility from "../models/RoomFacility.js";
import HotelService from "../models/HotelService.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";

import { CANONICAL_ROLES, normalizeRole } from "../constants/roles.js";
import { getOrSetCache, invalidateCache } from "../utils/cache.js";

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const pickAllowed = (body, fields) => {
  const out = {};
  if (!body || typeof body !== "object") return out;
  for (const key of fields) {
    if (Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined) {
      out[key] = body[key];
    }
  }
  return out;
};

const assertCanManageHotel = async (req, hotelId) => {
  const user = req.user;
  if (!user || !hotelId) return false;
  if (normalizeRole(user.role) === CANONICAL_ROLES.SUPER_ADMIN) return true;
  if (user.assignedHotelId && String(user.assignedHotelId) === String(hotelId)) return true;
  if (Array.isArray(user.assignedHotels) && user.assignedHotels.map(String).includes(String(hotelId))) {
    return true;
  }
  const owned = await Hotel.findOne({ _id: hotelId, owner: user._id }).select("_id").lean();
  return Boolean(owned);
};

// ─── HOTEL TYPES ──────────────────────────────────────────────────────────────
export const listHotelTypes = async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === "true";
    const cacheKey = includeInactive ? "cache:hotel-types:all" : "cache:hotel-types:active";
    const enriched = await getOrSetCache(cacheKey, 300, async () => {
      const filter = includeInactive ? {} : { isActive: true };
      const types = await HotelType.find(filter).sort({ displayOrder: 1, name: 1 }).lean();

      // Aggregate real hotel counts per hotelType code
      const counts = await Hotel.aggregate([
        { $match: { approvalStatus: "approved" } },
        { $unwind: { path: "$hotelTypes", preserveNullAndEmptyArrays: false } },
        { $group: { _id: "$hotelTypes", count: { $sum: 1 } } },
      ]);
      const countMap = new Map(counts.map((c) => [c._id, c.count]));

      return types.map((t) => ({
        ...t,
        hotelCount: countMap.get(t.code) || 0,
      }));
    });

    res.json({ success: true, hotelTypes: enriched });
  } catch (err) {
    next(err);
  }
};

export const getHotelType = async (req, res, next) => {
  try {
    const type = await HotelType.findById(req.params.id).lean();
    if (!type) return res.status(404).json({ success: false, message: "Hotel type not found" });
    res.json({ success: true, hotelType: type });
  } catch (err) {
    next(err);
  }
};

export const createHotelType = async (req, res, next) => {
  try {
    const { name, code, description = "", image = "", displayOrder = 0, isActive = true } = req.body;
    if (!name) return res.status(400).json({ success: false, message: "name is required" });
    const cleanCode = (code || name).toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/(^_|_$)/g, "");
    const hotelType = await HotelType.create({
      name: String(name).trim(),
      slug: slugify(name),
      code: cleanCode,
      description,
      image,
      displayOrder: Number(displayOrder) || 0,
      isActive: Boolean(isActive),
    });
    await invalidateCache("cache:hotel-types:*");
    res.status(201).json({ success: true, hotelType });
  } catch (err) {
    next(err);
  }
};

const HOTEL_TYPE_FIELDS = ["name", "code", "description", "image", "displayOrder", "isActive"];
const ROOM_CATEGORY_FIELDS = ["name", "description", "basePricePerNight", "maxGuests", "bedType", "sizeSqFt", "images", "displayOrder", "isActive"];

const pickAllowedFields = (source = {}, allowed = []) => {
  const out = {};
  for (const key of allowed) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
};

export const updateHotelType = async (req, res, next) => {
  try {
    const updates = pickAllowedFields(req.body, HOTEL_TYPE_FIELDS);
    if (updates.name) {
      updates.name = String(updates.name).trim();
      updates.slug = slugify(updates.name);
    }
    const hotelType = await HotelType.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
    if (!hotelType) return res.status(404).json({ success: false, message: "Hotel type not found" });
    await invalidateCache("cache:hotel-types:*");
    res.json({ success: true, hotelType });
  } catch (err) {
    next(err);
  }
};

export const deleteHotelType = async (req, res, next) => {
  try {
    const existing = await HotelType.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Hotel type not found" });
    const inUse = await Hotel.countDocuments({ hotelTypes: existing.code });
    if (inUse > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete: ${inUse} hotel(s) currently use this hotel type. Deactivate it instead.`,
      });
    }
    await existing.deleteOne();
    await invalidateCache("cache:hotel-types:*");
    res.json({ success: true, message: "Hotel type deleted" });
  } catch (err) {
    next(err);
  }
};

// ─── ROOM CATEGORIES ──────────────────────────────────────────────────────────
export const listRoomCategories = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.hotelId) filter.hotel = req.query.hotelId;
    if (req.query.includeInactive !== "true") filter.isActive = true;
    const categories = await RoomCategory.find(filter).populate("hotel", "name city country").sort({ basePricePerNight: 1 }).lean();
    res.json({ success: true, roomCategories: categories });
  } catch (err) {
    next(err);
  }
};

export const getRoomCategory = async (req, res, next) => {
  try {
    const category = await RoomCategory.findById(req.params.id).populate("hotel", "name city country").lean();
    if (!category) return res.status(404).json({ success: false, message: "Room category not found" });
    res.json({ success: true, roomCategory: category });
  } catch (err) {
    next(err);
  }
};

export const createRoomCategory = async (req, res, next) => {
  try {
    const { hotel, name, basePricePerNight } = req.body;
    if (!hotel || !name || basePricePerNight == null) {
      return res.status(400).json({ success: false, message: "hotel, name, and basePricePerNight are required" });
    }
    if (!(await assertCanManageHotel(req, hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const safeFields = pickAllowedFields(req.body, ROOM_CATEGORY_FIELDS);
    const category = await RoomCategory.create({
      ...safeFields,
      hotel,
      name: String(name).trim(),
      slug: slugify(name),
      basePricePerNight: Number(basePricePerNight),
    });
    res.status(201).json({ success: true, roomCategory: category });
  } catch (err) {
    next(err);
  }
};

export const updateRoomCategory = async (req, res, next) => {
  try {
    const existing = await RoomCategory.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Room category not found" });
    if (!(await assertCanManageHotel(req, existing.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const updates = pickAllowedFields(req.body, ROOM_CATEGORY_FIELDS);
    if (updates.name) {
      updates.name = String(updates.name).trim();
      updates.slug = slugify(updates.name);
    }
    if (updates.basePricePerNight !== undefined) {
      updates.basePricePerNight = Number(updates.basePricePerNight);
    }
    const category = await RoomCategory.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
    res.json({ success: true, roomCategory: category });
  } catch (err) {
    next(err);
  }
};

export const deleteRoomCategory = async (req, res, next) => {
  try {
    const existing = await RoomCategory.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Room category not found" });
    if (!(await assertCanManageHotel(req, existing.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const inUse = await Room.countDocuments({ roomCategory: req.params.id });
    if (inUse > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete: ${inUse} physical room(s) reference this category. Deactivate it instead.`,
      });
    }
    const deleted = await RoomCategory.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: "Room category not found" });
    res.json({ success: true, message: "Room category deleted" });
  } catch (err) {
    next(err);
  }
};

// ─── FACILITIES ───────────────────────────────────────────────────────────────
export const listFacilities = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.scope) filter.scope = String(req.query.scope).toUpperCase();
    if (req.query.category) filter.category = req.query.category;
    if (req.query.includeInactive !== "true") filter.isActive = true;
    const facilities = await Facility.find(filter).sort({ scope: 1, category: 1, name: 1 }).lean();
    res.json({ success: true, facilities });
  } catch (err) {
    next(err);
  }
};

export const createFacility = async (req, res, next) => {
  try {
    const { name, scope, category, icon = "CheckCircle2", description = "", isPaidDefault = false } = req.body;
    if (!name || !scope || !category) {
      return res.status(400).json({ success: false, message: "name, scope, and category are required" });
    }
    const facility = await Facility.create({
      name: String(name).trim(),
      slug: `${String(scope).toLowerCase()}-${slugify(name)}`,
      scope: String(scope).toUpperCase(),
      category: String(category).trim(),
      icon,
      description,
      isPaidDefault: Boolean(isPaidDefault),
    });
    res.status(201).json({ success: true, facility });
  } catch (err) {
    next(err);
  }
};

export const updateFacility = async (req, res, next) => {
  try {
    const patch = pickAllowed(req.body, [
      "name",
      "category",
      "icon",
      "description",
      "isPaidDefault",
      "isActive",
    ]);
    const facility = await Facility.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!facility) return res.status(404).json({ success: false, message: "Facility not found" });
    res.json({ success: true, facility });
  } catch (err) {
    next(err);
  }
};

export const deleteFacility = async (req, res, next) => {
  try {
    const usedHotel = await HotelFacility.countDocuments({ facility: req.params.id });
    const usedRoom = await RoomFacility.countDocuments({ facility: req.params.id });
    if (usedHotel > 0 || usedRoom > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete facility currently assigned to hotels or rooms. Deactivate it instead.",
      });
    }
    const deleted = await Facility.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: "Facility not found" });
    res.json({ success: true, message: "Facility deleted" });
  } catch (err) {
    next(err);
  }
};

// ─── HOTEL & ROOM FACILITY ASSIGNMENTS ────────────────────────────────────────
export const getHotelFacilities = async (req, res, next) => {
  try {
    const items = await HotelFacility.find({ hotel: req.params.hotelId, isActive: true })
      .populate("facility")
      .lean();
    res.json({ success: true, facilities: items });
  } catch (err) {
    next(err);
  }
};

export const setHotelFacilities = async (req, res, next) => {
  try {
    const { hotelId } = req.params;
    if (!(await assertCanManageHotel(req, hotelId))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const { facilities = [] } = req.body;
    await HotelFacility.deleteMany({ hotel: hotelId });
    const docs = [];
    for (const item of facilities) {
      const facilityId = typeof item === "string" ? item : item.facility;
      if (!facilityId) continue;
      docs.push({
        hotel: hotelId,
        facility: facilityId,
        isFree: item.isFree !== undefined ? Boolean(item.isFree) : true,
        price: Number(item.price) || 0,
        operatingHours: item.operatingHours || "",
        notes: item.notes || "",
        isActive: true,
      });
    }
    const inserted = docs.length ? await HotelFacility.insertMany(docs) : [];
    res.json({ success: true, facilities: inserted });
  } catch (err) {
    next(err);
  }
};

export const getRoomFacilities = async (req, res, next) => {
  try {
    const items = await RoomFacility.find({ room: req.params.roomId, isActive: true })
      .populate("facility")
      .lean();
    res.json({ success: true, facilities: items });
  } catch (err) {
    next(err);
  }
};

export const setRoomFacilities = async (req, res, next) => {
  try {
    const { roomId } = req.params;
    const room = await Room.findById(roomId).select("hotel").lean();
    if (!room) return res.status(404).json({ success: false, message: "Room not found" });
    if (!(await assertCanManageHotel(req, room.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const { facilities = [] } = req.body;
    await RoomFacility.deleteMany({ room: roomId });
    const docs = facilities
      .map((item) => {
        const facilityId = typeof item === "string" ? item : item.facility;
        if (!facilityId) return null;
        return { room: roomId, facility: facilityId, notes: item.notes || "", isActive: true };
      })
      .filter(Boolean);
    const inserted = docs.length ? await RoomFacility.insertMany(docs) : [];
    res.json({ success: true, facilities: inserted });
  } catch (err) {
    next(err);
  }
};

// ─── HOTEL SERVICES ───────────────────────────────────────────────────────────
export const getHotelServices = async (req, res, next) => {
  try {
    const services = await HotelService.find({ hotel: req.params.hotelId }).sort({ name: 1 }).lean();
    res.json({ success: true, services });
  } catch (err) {
    next(err);
  }
};

export const createHotelService = async (req, res, next) => {
  try {
    const { hotelId } = req.params;
    if (!(await assertCanManageHotel(req, hotelId))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const { name, description = "", isFree = false, price = 0, operatingHours = "24 Hours", advanceBookingRequired = false } = req.body;
    if (!name) return res.status(400).json({ success: false, message: "name is required" });
    const service = await HotelService.create({
      hotel: hotelId,
      name: String(name).trim(),
      slug: slugify(name),
      description,
      isFree: Boolean(isFree),
      price: isFree ? 0 : Number(price) || 0,
      operatingHours,
      advanceBookingRequired: Boolean(advanceBookingRequired),
    });
    res.status(201).json({ success: true, service });
  } catch (err) {
    next(err);
  }
};

export const updateHotelService = async (req, res, next) => {
  try {
    const existing = await HotelService.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Service not found" });
    if (!(await assertCanManageHotel(req, existing.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const patch = pickAllowed(req.body, [
      "name",
      "description",
      "isFree",
      "price",
      "operatingHours",
      "advanceBookingRequired",
      "isActive",
    ]);
    if (patch.isFree === true) patch.price = 0;
    const service = await HotelService.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { new: true, runValidators: true }
    );
    res.json({ success: true, service });
  } catch (err) {
    next(err);
  }
};

export const deleteHotelService = async (req, res, next) => {
  try {
    const existing = await HotelService.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Service not found" });
    if (!(await assertCanManageHotel(req, existing.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    await HotelService.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "Service deleted" });
  } catch (err) {
    next(err);
  }
};
