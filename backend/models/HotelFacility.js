import mongoose from "mongoose";

const hotelFacilitySchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true },
    facility: { type: mongoose.Schema.Types.ObjectId, ref: "Facility", required: true },
    isFree: { type: Boolean, default: true },
    price: { type: Number, default: 0, min: 0 },
    operatingHours: { type: String, default: "" },
    notes: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

hotelFacilitySchema.index({ hotel: 1, facility: 1 }, { unique: true });

const HotelFacility = mongoose.model("HotelFacility", hotelFacilitySchema);
export default HotelFacility;
