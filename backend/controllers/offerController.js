// offerController.js — Offer CRUD and eligibility logic
import { v2 as cloudinary } from "cloudinary";
import Offer from "../models/Offer.js";
import Room from "../models/Room.js";
import Hotel from "../models/Hotel.js";
import { getOrSetCache, invalidateCache } from "../utils/cache.js";

const OFFERS_PUBLIC_CACHE_KEY = "cache:offers:public";

// Offer CRUD — owners manage offers for their rooms; public lists active offers.
// Extract authenticated user ID from Clerk auth
const getAuthUserId = (req) => {
  const auth = typeof req.auth === "function" ? req.auth() : req.auth;
  return auth?.userId;
};

// Create a new offer for a room in an owned hotel
export const createOffer = async (req, res) => {
  try {
    const ownerId = getAuthUserId(req);
    const { title, description, discountPercent, expiryDate, roomId } = req.body;

    if (!ownerId) return res.json({ success: false, message: "Not authenticated" });
    if (!title || !description || discountPercent === undefined || discountPercent === "" || !expiryDate || typeof roomId !== 'string') {
      return res.json({ success: false, message: "All fields are required" });
    }

    const room = await Room.findById(roomId);
    if (!room) return res.json({ success: false, message: "Room not found" });

    const hotel = await Hotel.findById(room.hotel);
    if (!hotel || hotel.owner !== ownerId) {
      return res.json({ success: false, message: "Not authorized for this hotel" });
    }

    let imageUrl = null;
    if (req.file) {
      const uploadRes = await cloudinary.uploader.upload(req.file.path);
      imageUrl = uploadRes.secure_url;
    }

    const offer = await Offer.create({
      title,
      description,
      discountPercent: Number(discountPercent),
      expiryDate,
      image: imageUrl,
      room: room._id,
      hotel: hotel._id,
      owner: ownerId,
      isActive: true,
    });

    await invalidateCache(OFFERS_PUBLIC_CACHE_KEY);
    res.json({ success: true, message: "Offer created", offer });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Return active, non-expired offers for the public homepage
export const getOffers = async (_req, res) => {
  try {
    const offers = await getOrSetCache(OFFERS_PUBLIC_CACHE_KEY, 120, () =>
      Offer.find({
        isActive: true,
        expiryDate: { $gte: new Date() },
      })
        .sort({ createdAt: -1 })
        .populate("room")
        .populate("hotel")
        .lean()
    );

    res.json({ success: true, offers });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Return offers scoped to hotels owned by the current user
export const getOwnerOffers = async (req, res) => {
  try {
    const ownerId = getAuthUserId(req);
    const hotels = await Hotel.find({ owner: ownerId });
    const hotelIds = hotels.map((h) => h._id.toString());

    const offers = await Offer.find({ hotel: { $in: hotelIds } })
      .sort({ createdAt: -1 })
      .populate("room")
      .populate("hotel");

    res.json({ success: true, offers });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Update an existing owner offer
export const updateOffer = async (req, res) => {
  try {
    const ownerId = getAuthUserId(req);
    const { id } = req.params;
    const { title, description, discountPercent, expiryDate, roomId, isActive } = req.body;

    const offer = await Offer.findById(id);
    if (!offer) return res.json({ success: false, message: "Offer not found" });

    const hotel = await Hotel.findById(offer.hotel);
    if (!hotel || hotel.owner !== ownerId) {
      return res.json({ success: false, message: "Not authorized to update" });
    }

    if (typeof roomId === 'string') {
      const room = await Room.findById(roomId);
      if (!room) return res.json({ success: false, message: "Room not found" });

      const roomHotel = await Hotel.findById(room.hotel);
      if (!roomHotel || roomHotel.owner !== ownerId) {
        return res.json({ success: false, message: "Not authorized for selected room" });
      }

      offer.room = room._id;
      offer.hotel = room.hotel;
    }

    if (req.file) {
      const uploadRes = await cloudinary.uploader.upload(req.file.path);
      offer.image = uploadRes.secure_url;
    }

    if (title) offer.title = title;
    if (description) offer.description = description;
    if (discountPercent !== undefined) offer.discountPercent = Number(discountPercent);
    if (expiryDate) offer.expiryDate = expiryDate;
    if (isActive !== undefined) offer.isActive = isActive === "true" || isActive === true;

    await offer.save();
    await invalidateCache(OFFERS_PUBLIC_CACHE_KEY);
    const updated = await Offer.findById(id).populate("room").populate("hotel");
    res.json({ success: true, message: "Offer updated", offer: updated });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Delete an offer owned by the current user
export const deleteOffer = async (req, res) => {
  try {
    const ownerId = getAuthUserId(req);
    const { id } = req.params;

    const offer = await Offer.findById(id);
    if (!offer) return res.json({ success: false, message: "Offer not found" });

    const hotel = await Hotel.findById(offer.hotel);
    if (!hotel || hotel.owner !== ownerId) {
      return res.json({ success: false, message: "Not authorized to delete" });
    }

    await Offer.findByIdAndDelete(id);
    await invalidateCache(OFFERS_PUBLIC_CACHE_KEY);
    res.json({ success: true, message: "Offer deleted" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};
