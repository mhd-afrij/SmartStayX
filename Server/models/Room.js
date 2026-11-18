// Room.js — Room schema: type, pricing, amenities, images, and availability
import mongoose from "mongoose";

const roomSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true }, // Parent hotel reference
    hotelName: { type: String, default: "" }, // Denormalized hotel name for quick display
    hotelAddress: { type: String, default: "" }, // Denormalized hotel address for quick display
    hotelCity: { type: String, default: "" }, // Denormalized hotel city for quick display
    roomType: { type: String, required: true }, // Type of room (e.g. Deluxe, Suite)
    pricePerNight: { type: Number, required: true }, // Standard nightly price
    amenities: { type: Array, required: true }, // List of amenities available in the room
    images: [{ type: String }], // Array of image URLs for the room
    isAvailable: { type: Boolean, default: true }, // Whether the room is available for booking
  },
  { timestamps: true }
);

const Room = mongoose.model("Room", roomSchema);

export default Room;
