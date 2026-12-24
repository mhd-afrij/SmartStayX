import mongoose from "mongoose";

const savedPlaceSchema = new mongoose.Schema(
  {
    userId: { type: String, ref: "User", required: true },
    attractionId: { type: mongoose.Schema.Types.ObjectId, ref: "Attraction" },
    placeId: { type: String, default: "", trim: true },
    title: { type: String, required: true, trim: true },
    destination: { type: String, default: "", trim: true },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
  },
  { timestamps: true }
);

savedPlaceSchema.index({ userId: 1, title: 1, destination: 1 }, { unique: true });

const SavedPlace = mongoose.model("SavedPlace", savedPlaceSchema);

export default SavedPlace;
