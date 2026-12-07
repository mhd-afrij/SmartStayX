// userController.js — User profile, search history, and preferences
import Booking from "../models/Booking.js";
import bookingConfig from "../config/bookingConfig.js";
import { BOOKING_STATUS } from "../constants/bookingStatuses.js";
import { isValidRole } from "../constants/roles.js";

// Get authenticated user's role, profile, recent searches, and basic info
export const getUserData = async (req, res) => {
  try {
    const role = req.user.role;
    const recentSearchedCities = req.user.recentSearchedCities;
    const profile = req.user.profile || {
      phone: "",
      dateOfBirth: "",
      country: "",
      preferredLanguage: "en",
      preferredCurrency: "USD",
      preferences: {
        roomType: "",
        amenities: [],
        destinations: [],
        travelPurpose: "",
        specialRequests: "",
      },
    };

    res.json({
      success: true,
      role,
      recentSearchedCities,
      profile,
      user: {
        id: req.user._id,
        name: req.user.name,
        username: req.user.username,
        email: req.user.email,
        image: req.user.image,
      },
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Store a recently searched city (keeps last 3, FIFO)
export const storeRecentSearchedCities = async (req, res) => {
  try {
    const { recentSearchedCity } = req.body;
    const user = req.user;

    if (user.recentSearchedCities.length < 3) {
      user.recentSearchedCities.push(recentSearchedCity);
    } else {
      user.recentSearchedCities.shift();
      user.recentSearchedCities.push(recentSearchedCity);
    }

    await user.save();
    res.json({ success: true, message: "City added" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Update or create the guest profile with typed preferences
export const upsertGuestProfile = async (req, res) => {
  try {
    const user = req.user;
    const {
      phone,
      dateOfBirth,
      country,
      preferredLanguage,
      preferredCurrency,
      preferences = {},
      image,
    } = req.body || {};

    // Sanitize array fields: ensure array, trim strings, remove empty, limit to 12
    const safeList = (value) => {
      if (!Array.isArray(value)) return [];
      return value
        .map((item) => String(item || "").trim())
        .filter(Boolean)
        .slice(0, 12);
    };

    user.profile = {
      phone: String(phone || "").trim(),
      dateOfBirth: String(dateOfBirth || "").trim(),
      country: String(country || "").trim(),
      preferredLanguage: String(preferredLanguage || "en").trim() || "en",
      preferredCurrency: String(preferredCurrency || "USD").trim() || "USD",
      preferences: {
        roomType: String(preferences.roomType || "").trim(),
        amenities: safeList(preferences.amenities),
        destinations: safeList(preferences.destinations),
        travelPurpose: String(preferences.travelPurpose || "").trim(),
        specialRequests: String(preferences.specialRequests || "").trim().slice(0, 500),
      },
    };

    // Profile image is a URL; reject non-http schemes instead of storing arbitrary values.
    if (image !== undefined) {
      const value = String(image || "").trim();
      try {
        const url = new URL(value);
        if (url.protocol === "http:" || url.protocol === "https:") user.image = value;
      } catch {
        // Keep the existing Clerk-provided image.
      }
    }

    await user.save();

    return res.json({
      success: true,
      message: "Guest profile updated",
      profile: user.profile,
      user: { image: user.image },
    });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// Returns only the loyalty benefits the pricing engine actually enforces.
export const getGuestLoyalty = async (req, res) => {
  try {
    const userId = req.user?._id;
    if (!userId) return res.status(401).json({ success: false, message: "Not authenticated" });

    const qualifyingStatuses = [
      BOOKING_STATUS.CONFIRMED,
      BOOKING_STATUS.CHECKED_IN,
      BOOKING_STATUS.CHECKED_OUT,
    ];
    const completedStays = await Booking.countDocuments({ user: userId, status: { $in: qualifyingStatuses } });
    const repeatDiscount = bookingConfig.repeatGuestDiscount;

    res.json({
      success: true,
      loyalty: {
        completedStays,
        repeatGuest: {
          eligible: completedStays > 0,
          discountPercent: Math.round(repeatDiscount * 100),
        },
        lengthOfStay: bookingConfig.lengthOfStayDiscounts.map((tier) => ({
          minNights: tier.minNights,
          discountPercent: Math.round(tier.discount * 100),
        })),
      },
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Refresh role — re-fetch latest role from DB and optionally sync to Clerk metadata
export const refreshRole = async (req, res) => {
  try {
    const userId = req.user?._id;
    if (!userId) return res.status(401).json({ success: false, message: "Not authenticated" });

    // Re-fetch fresh user from DB
    const User = (await import("../models/User.js")).default;
    const user = await User.findById(userId).select("role").lean();

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    let role = user.role || "user";

    // Only sync to Clerk metadata if the role is valid
    if (req.query.sync === "true" && isValidRole(role)) {
      const { syncRoleToClerk } = await import("./clerkWebhooks.js");
      await syncRoleToClerk(userId, role);
    }

    res.json({ success: true, role });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};
