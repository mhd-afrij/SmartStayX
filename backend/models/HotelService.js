import mongoose from "mongoose";

const hotelServiceSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: "", trim: true },
    isFree: { type: Boolean, default: false },
    price: { type: Number, default: 0, min: 0 },
    operatingHours: { type: String, default: "24 Hours" },
    advanceBookingRequired: { type: Boolean, default: false },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

hotelServiceSchema.index({ hotel: 1, slug: 1 }, { unique: true });

const HotelService = mongoose.model("HotelService", hotelServiceSchema);
export default HotelService;
