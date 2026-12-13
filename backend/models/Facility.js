import mongoose from "mongoose";

const facilitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    scope: { type: String, enum: ["HOTEL", "ROOM"], required: true },
    category: { type: String, required: true, trim: true },
    icon: { type: String, default: "CheckCircle2" },
    description: { type: String, default: "", trim: true },
    isPaidDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

facilitySchema.index({ scope: 1, category: 1, isActive: 1 });

const Facility = mongoose.model("Facility", facilitySchema);
export default Facility;
