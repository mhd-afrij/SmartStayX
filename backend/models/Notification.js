// Notification.js — Notification schema: type, message, read status, and user target
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", default: null }, // Legacy hotel ref
    hotelId: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", default: null, index: true },
    user: { type: String, ref: "User", default: null }, // Legacy guest recipient
    recipientId: { type: String, ref: "User", default: null, index: true },
    type: {
      type: String,
      enum: [
        "new_booking",
        "payment_received",
        "payment_failed",
        "check_in",
        "check_out",
        "maintenance",
        "cancellation",
        "review",
        "refund_request",
        "reservation_change",
        "reminder",
        "announcement",
      ],
      required: true,
    },
    category: {
      type: String,
      enum: ["BOOKING", "PAYMENT", "REMINDER", "PROMOTIONAL", "STAFF", "SYSTEM"],
      default: "SYSTEM",
      index: true,
    },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room" },
    relatedResourceType: { type: String, default: "" },
    relatedResourceId: { type: String, default: "" },
    channels: {
      type: [String],
      enum: ["IN_APP", "SOCKET", "EMAIL"],
      default: ["IN_APP", "SOCKET"],
    },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    deliveryStatus: {
      type: String,
      enum: ["PENDING", "SENT", "FAILED", "SKIPPED"],
      default: "SENT",
    },
  },
  { timestamps: true }
);

notificationSchema.index({ hotel: 1, createdAt: -1 });
notificationSchema.index({ hotel: 1, isRead: 1 });
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, isRead: 1 });
notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

const Notification = mongoose.model("Notification", notificationSchema);
export default Notification;
