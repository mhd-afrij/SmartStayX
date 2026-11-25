// Hotel.js — Hotel schema: details, location, pricing rules, operational policies, owner reference
import mongoose from "mongoose";

const hotelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true }, // Hotel name
    address: { type: String, required: true }, // Physical address of the hotel
    contact: { type: String, required: true }, // Contact phone/email
    owner: { type: String, required: true, ref: "User" }, // Clerk user ID of the hotel owner
    city: { type: String, required: true }, // City where the hotel is located
    image: { type: String, default: "" }, // URL to hotel main image
    description: { type: String, default: "" }, // Text description of the hotel
    currency: { type: String, default: "USD" }, // Currency used for pricing

    // null = inherit bookingConfig; min/max bound new writes without rejecting legacy values.
    pricingRules: {
      weekendSurcharge: { type: Number, default: null, min: 0 },
      highOccupancyThreshold: { type: Number, default: null, min: 0 },
      highOccupancySurcharge: { type: Number, default: null, min: 0 },
      holdMinutes: { type: Number, default: null, min: 1 },
      seasonalOverrides: [{ type: Object }], // Array of seasonal price overrides
      lengthOfStayDiscounts: [{ type: Object }], // Discounts for longer stays
      lastMinuteDiscount: { type: Number, default: null, min: 0 },
      earlyBirdWindowDays: { type: Number, default: null, min: 0 },
      earlyBirdDiscount: { type: Number, default: null, min: 0 },
      repeatGuestDiscount: { type: Number, default: null, min: 0 },
    },

    // Hotel-specific configuration. These are stored, not yet enforced by the booking engine.
    timezone: { type: String, default: null }, // null = backend/global default
    operationalSettings: {
      checkInTime: {
        type: String,
        default: "15:00",
        match: /^([01]\d|2[0-3]):[0-5]\d$/,
      },
      checkOutTime: {
        type: String,
        default: "11:00",
        match: /^([01]\d|2[0-3]):[0-5]\d$/,
      },
      cancellation: {
        freeCancellationHours: { type: Number, default: null, min: 0 },
        penaltyPercent: { type: Number, default: null, min: 0, max: 100 },
      },
    },
  },
  { timestamps: true }
);

// Owner dashboards and public city search are the two hot filters.
hotelSchema.index({ owner: 1 });
hotelSchema.index({ city: 1 });

const Hotel = mongoose.model("Hotel", hotelSchema);

export default Hotel;
