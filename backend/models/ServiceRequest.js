// ServiceRequest.js — Service request schema: type, description, status, and assignment
import mongoose from "mongoose";

const serviceRequestSchema = new mongoose.Schema(
  {
    guest: { type: String, ref: "User", required: true }, // Clerk user ID of the requesting guest
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true }, // Hotel where service is needed
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true }, // Room requesting service
    serviceType: {
      type: String,
      enum: ["Housekeeping", "Maintenance", "Room Service", "Other"],
      required: true,
    }, // Category of service requested
    requestDetails: { type: String, default: "" }, // Free-text description of the request
    status: {
      type: String,
      enum: ["pending", "assigned", "completed", "cancelled"],
      default: "pending",
    }, // Current status of the service request
    staffAssigned: { type: mongoose.Schema.Types.ObjectId, ref: "Staff" }, // Staff member assigned to handle the request
    requestedAt: { type: Date, default: Date.now }, // Timestamp when the request was made
    completedAt: { type: Date }, // Timestamp when the request was completed
    delayMinutes: { type: Number, default: 0 }, // Minutes the response was delayed
  },
  { timestamps: true }
);

serviceRequestSchema.index({ hotel: 1, status: 1, requestedAt: -1 });
serviceRequestSchema.index({ guest: 1, requestedAt: -1 });

const ServiceRequest = mongoose.model("ServiceRequest", serviceRequestSchema);

export default ServiceRequest;
