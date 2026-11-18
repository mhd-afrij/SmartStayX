// Staff.js — Staff schema: role, permissions, hotel association, and credentials
import mongoose from "mongoose";

const staffSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true }, // Hotel the staff member works at
    name: { type: String, required: true }, // Staff member's name
    role: {
      type: String,
      enum: ["Housekeeping", "Maintenance", "Room Service", "Front Desk"],
      required: true,
    }, // Staff role/department
    isAvailable: { type: Boolean, default: true }, // Whether the staff member can take new requests
    assignedRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: "ServiceRequest" }], // Currently assigned service requests
  },
  { timestamps: true }
);

const Staff = mongoose.model("Staff", staffSchema);

export default Staff;
