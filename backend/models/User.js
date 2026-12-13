// User.js — User schema: profile, auth, RBAC, hotel assignment, and preferences
import mongoose from "mongoose";
import { ALL_ROLES, ROLES } from "../constants/roles.js";

const userSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true }, // Clerk user ID
    clerkUserId: { type: String, index: true, sparse: true }, // Explicit Clerk user ID mirror
    name: { type: String, required: true }, // User's display name
    username: { type: String, required: true }, // Unique username for the user
    email: { type: String, required: true, index: true }, // User's email address
    image: { type: String, required: true }, // URL to user's profile picture
    role: { type: String, enum: ALL_ROLES, default: ROLES.USER, index: true }, // 6-role + legacy aliases
    assignedHotelId: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", default: null, index: true },
    assignedHotels: [{ type: mongoose.Schema.Types.ObjectId, ref: "Hotel" }],
    accountStatus: {
      type: String,
      enum: ["ACTIVE", "SUSPENDED", "DEACTIVATED"],
      default: "ACTIVE",
      index: true,
    },
    permissions: [{ type: String }], // Optional granular permission overrides
    lastLoginAt: { type: Date, default: null },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      reminders: { type: Boolean, default: true },
      promotional: { type: Boolean, default: false },
    },
    recentSearchedCities: [{ type: String }], // List of recently searched city names
    profile: {
      phone: { type: String, default: "" }, // Contact phone number
      dateOfBirth: { type: String, default: "" }, // User's date of birth
      country: { type: String, default: "" }, // Country of residence
      preferredLanguage: { type: String, default: "en" }, // Preferred language code
      preferredCurrency: { type: String, default: "USD" }, // Preferred currency code
      preferences: {
        roomType: { type: String, default: "" }, // Preferred room type
        amenities: [{ type: String }], // Preferred amenities
        destinations: [{ type: String }], // Preferred travel destinations
        travelPurpose: { type: String, default: "" }, // Typical travel purpose
        specialRequests: { type: String, default: "" }, // Common special requests
      }, // User travel preferences
    }, // User profile details
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export default User;
