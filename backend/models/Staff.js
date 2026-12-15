// Staff.js — Staff schema: role, permissions, hotel association, and credentials
import mongoose from "mongoose";

const staffSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true, index: true }, // Hotel the staff member works at
    userId: { type: String, ref: "User", default: null, index: true }, // Linked User._id (Clerk user ID)
    name: { type: String, required: true }, // Staff member's name
    email: { type: String, default: "" },
    role: {
      type: String,
      enum: ["Housekeeping", "Maintenance", "Room Service", "Front Desk", "HOTEL_MANAGER", "RECEPTIONIST", "HOTEL_STAFF"],
      required: true,
    }, // Staff role/department
    permissions: [{ type: String }],
    accountStatus: {
      type: String,
      enum: ["ACTIVE", "SUSPENDED", "DEACTIVATED"],
      default: "ACTIVE",
    },
    isAvailable: { type: Boolean, default: true }, // Whether the staff member can take new requests
    assignedRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: "ServiceRequest" }], // Currently assigned service requests
  },
  { timestamps: true }
);

staffSchema.index({ hotel: 1, userId: 1 });

const Staff = mongoose.model("Staff", staffSchema);

export default Staff;
