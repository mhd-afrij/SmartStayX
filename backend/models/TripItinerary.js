// TripItinerary.js — Trip itinerary schema: destinations, hotels, and daily plans
import mongoose from "mongoose";

const itineraryItemSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, trim: true }, // Category of the item (e.g. attraction, restaurant)
    title: { type: String, required: true, trim: true }, // Name of the place or activity
    address: { type: String, default: "" }, // Address of the location
    day: { type: Number, default: 1, min: 1 }, // Which day of the trip this item falls on
    date: { type: String, default: "" }, // ISO date of this day
    slot: { type: String, default: "" }, // morning / afternoon / evening slot
    time: { type: String, default: "" }, // Suggested local start time (HH:mm)
    durationMinutes: { type: Number, default: 0 }, // Realistic time allowance
    notes: { type: String, default: "" }, // User notes for this item
    placeId: { type: String, default: "" }, // Google Maps or external place ID
    rating: { type: Number, default: 0 }, // Rating of the place
    photoUrl: { type: String, default: "" }, // URL to a photo of the place
    lat: { type: Number }, // Latitude coordinate
    lng: { type: Number }, // Longitude coordinate
    attractionId: { type: mongoose.Schema.Types.ObjectId, ref: "Attraction" },
    estimatedCost: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "USD", trim: true },
    transportMode: { type: String, default: "drive", trim: true },
    travelDistanceKm: { type: Number, default: 0, min: 0 },
    travelDurationMinutes: { type: Number, default: 0, min: 0 },
    openingHours: { type: String, default: "" },
    externalSource: { type: String, default: "google" },
    verificationStatus: { type: String, enum: ["verified", "estimated", "unknown"], default: "estimated" },
    source: { type: String, enum: ["ai", "user"], default: "ai" },
    order: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const tripItinerarySchema = new mongoose.Schema(
  {
    user: { type: String, ref: "User", required: true }, // Clerk user ID of the trip owner
    tripId: { type: String, required: true, trim: true }, // Unique identifier for the trip
    title: { type: String, default: "My Trip Plan" }, // User-defined trip name
    destination: { type: String, default: "" }, // Primary destination city
    origin: { type: String, default: "" }, // Origin city the user is travelling from
    destinationId: { type: mongoose.Schema.Types.ObjectId, ref: "Destination" },
    hotelBookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    startDate: { type: String, default: "" },
    endDate: { type: String, default: "" },
    travelers: {
      adults: { type: Number, default: 2, min: 1, max: 20 },
      children: { type: Number, default: 0, min: 0, max: 20 },
    },
    preferences: {
      interests: [{ type: String, trim: true }],
      travelStyle: { type: String, default: "balanced", trim: true },
      transportPreference: { type: String, default: "mixed", trim: true },
    },
    budget: {
      total: { type: Number, default: 0, min: 0 },
      currency: { type: String, default: "USD", trim: true },
      accommodation: { type: Number, default: 0, min: 0 },
      food: { type: Number, default: 0, min: 0 },
      activities: { type: Number, default: 0, min: 0 },
      transportation: { type: Number, default: 0, min: 0 },
    },
    status: { type: String, enum: ["draft", "planned", "active", "completed"], default: "planned" },
    shareToken: { type: String, trim: true },
    items: [itineraryItemSchema], // Array of itinerary items/activities
  },
  { timestamps: true }
);

tripItinerarySchema.index({ user: 1, tripId: 1 }, { unique: true }); // Ensure one itinerary per user per trip
tripItinerarySchema.index({ user: 1, updatedAt: -1 });
tripItinerarySchema.index({ shareToken: 1 }, { unique: true, sparse: true });

const TripItinerary = mongoose.model("TripItinerary", tripItinerarySchema);

export default TripItinerary;
