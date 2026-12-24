import mongoose from "mongoose";

const attractionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    destination: { type: String, default: "", trim: true },
    destinationId: { type: mongoose.Schema.Types.ObjectId, ref: "Destination" },
    description: { type: String, default: "" },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    address: { type: String, default: "" },
    categories: [{ type: String, trim: true }],
    openingHours: { type: String, default: "" },
    estimatedVisitDuration: { type: Number, default: 90, min: 15 },
    estimatedCost: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "USD", trim: true },
    image: { type: String, default: "" },
    placeId: { type: String, default: "", trim: true },
    externalSource: { type: String, default: "google", trim: true },
    verificationStatus: {
      type: String,
      enum: ["verified", "estimated", "unknown"],
      default: "estimated",
    },
  },
  { timestamps: true }
);

attractionSchema.index({ destination: 1, name: 1 });
attractionSchema.index({ placeId: 1 }, { sparse: true });

const Attraction = mongoose.model("Attraction", attractionSchema);

export default Attraction;
