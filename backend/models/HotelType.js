import mongoose from "mongoose";

const hotelTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: "", trim: true },
    image: { type: String, default: "" },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

hotelTypeSchema.index({ isActive: 1, displayOrder: 1 });

const HotelType = mongoose.model("HotelType", hotelTypeSchema);
export default HotelType;
