import mongoose from "mongoose";

const roomFacilitySchema = new mongoose.Schema(
  {
    roomCategory: { type: mongoose.Schema.Types.ObjectId, ref: "RoomCategory" },
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room" },
    facility: { type: mongoose.Schema.Types.ObjectId, ref: "Facility", required: true },
    notes: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

roomFacilitySchema.index({ room: 1, facility: 1 }, { sparse: true });
roomFacilitySchema.index({ roomCategory: 1, facility: 1 }, { sparse: true });

const RoomFacility = mongoose.model("RoomFacility", roomFacilitySchema);
export default RoomFacility;
