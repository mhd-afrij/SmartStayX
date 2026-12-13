import mongoose from "mongoose";

const roomCategorySchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: "", trim: true },
    basePricePerNight: { type: Number, required: true, min: 0 },
    maxAdults: { type: Number, default: 2, min: 1 },
    maxChildren: { type: Number, default: 0, min: 0 },
    totalCapacity: { type: Number, default: 2, min: 1 },
    bedConfiguration: { type: String, default: "1 King Bed" },
    sizeSqFt: { type: Number, default: 350, min: 0 },
    viewType: { type: String, default: "City View" },
    bathroomConfig: { type: String, default: "En-suite Bathroom" },
    smokingPolicy: {
      type: String,
      enum: ["non_smoking", "smoking", "designated_area"],
      default: "non_smoking",
    },
    accessibilityInfo: { type: String, default: "" },
    images: [{ type: String }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

roomCategorySchema.index({ hotel: 1, slug: 1 }, { unique: true });
roomCategorySchema.index({ hotel: 1, isActive: 1 });

const RoomCategory = mongoose.model("RoomCategory", roomCategorySchema);
export default RoomCategory;
