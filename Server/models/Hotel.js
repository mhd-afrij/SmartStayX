// Hotel.js — Hotel schema: details, location, images, and owner reference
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
    pricingRules: {
      weekendSurcharge: { type: Number, default: null }, // Extra % charged on weekends
      highOccupancyThreshold: { type: Number, default: null }, // Occupancy % that triggers surcharge
      highOccupancySurcharge: { type: Number, default: null }, // Extra % when occupancy exceeds threshold
      holdMinutes: { type: Number, default: null }, // Minutes a booking hold is valid
      seasonalOverrides: [{ type: Object }], // Array of seasonal price overrides
      lengthOfStayDiscounts: [{ type: Object }], // Discounts for longer stays
      lastMinuteDiscount: { type: Number, default: null }, // % discount for last-minute bookings
      earlyBirdWindowDays: { type: Number, default: null }, // Days before check-in for early bird
      earlyBirdDiscount: { type: Number, default: null }, // % discount for early bookings
      repeatGuestDiscount: { type: Number, default: null }, // % discount for returning guests
    }, // Dynamic pricing configuration
  },
  { timestamps: true }
);

const Hotel = mongoose.model("Hotel", hotelSchema);

export default Hotel;
