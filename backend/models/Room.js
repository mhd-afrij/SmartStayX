// Room.js — Room schema: type, pricing, amenities, images, inventory and operational state
import mongoose from "mongoose";

const roomSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true }, // Parent hotel reference
    roomCategory: { type: mongoose.Schema.Types.ObjectId, ref: "RoomCategory" }, // Optional link to reusable RoomCategory
    hotelName: { type: String, default: "" }, // Denormalized hotel name for quick display
    hotelAddress: { type: String, default: "" }, // Denormalized hotel address for quick display
    hotelCity: { type: String, default: "" }, // Denormalized hotel city for quick display
    roomType: { type: String, required: true }, // Type of room (e.g. Deluxe, Suite)
    pricePerNight: { type: Number, required: true }, // Standard nightly price
    amenities: { type: Array, required: true }, // List of amenities available in the room
    images: [{ type: String }], // Array of image URLs for the room
    isAvailable: { type: Boolean, default: true }, // Guest-facing booking availability; stays authoritative

    // Physical inventory / operational state (additive; old rooms are backfilled with defaults).
    roomNumber: { type: String, default: "" }, // Physical room label; empty means not yet assigned
    bedType: {
      type: String,
      enum: ["unknown", "single", "double", "twin", "queen", "king", "suite"],
      default: "unknown",
    },
    maxGuests: { type: Number, min: 1 }, // Capacity; unset means unknown for legacy rooms
    sizeSqFt: { type: Number, min: 0 }, // Room size; unset for legacy rooms
    floor: { type: Number }, // May be 0 or negative for basements
    // Legacy default retained; the board presents "clean" as Ready. New writes use the five board states.
    housekeepingStatus: {
      type: String,
      enum: ["ready", "dirty", "cleaning", "inspected", "maintenance", "clean", "in_progress", "inspection"],
      default: "clean",
    },
    housekeeping: {
      assignedStaff: { type: String, default: "" }, // Staff name or id; free text keeps legacy staff records usable
      priority: { type: String, enum: ["low", "normal", "high", "urgent"], default: "normal" },
      notes: { type: String, default: "" },
      history: [{
        status: { type: String, required: true },
        changedBy: { type: String, default: "" },
        changedAt: { type: Date, default: Date.now },
        note: { type: String, default: "" },
      }],
      lastUpdated: { type: Date, default: Date.now },
    },
    maintenanceStatus: {
      type: String,
      enum: ["operational", "needs_attention", "out_of_service"],
      default: "operational",
    },
  },
  { timestamps: true }
);

// Room-number lookup within a hotel; legacy empty numbers are excluded.
roomSchema.index(
  { hotel: 1, roomNumber: 1 },
  { partialFilterExpression: { roomNumber: { $gt: "" } } }
);
// Operational dashboards filter by hotel and state.
roomSchema.index({ hotel: 1, maintenanceStatus: 1, housekeepingStatus: 1 });

const Room = mongoose.model("Room", roomSchema);

export default Room;
