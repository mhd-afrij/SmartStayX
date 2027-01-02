// SupportConversation.js — Support conversation schema with messages and status
import mongoose from "mongoose";

const supportMessageSchema = new mongoose.Schema(
  {
    senderId: { type: String, required: true }, // ID of the message sender
    senderRole: {
      type: String,
      enum: ["guest", "agent", "bot"],
      default: "guest",
    }, // Role of the message sender
    text: { type: String, required: true, trim: true }, // Message body text
    source: {
      type: String,
      enum: ["api", "socket", "bot"],
      default: "api",
    }, // Origin channel of the message
    createdAt: { type: Date, default: Date.now }, // Timestamp of the message
  },
  { _id: true }
);

const supportConversationSchema = new mongoose.Schema(
  {
    guest: { type: String, ref: "User", required: true }, // Clerk user ID of the guest
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel" }, // Hotel the conversation is about
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" }, // Related booking reference
    status: {
      type: String,
      enum: ["open", "resolved", "closed"],
      default: "open",
    }, // Current conversation status
    category: {
      type: String,
      enum: ["inquiry", "complaint", "handover", "other"],
      default: "inquiry",
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    escalated: { type: Boolean, default: false },
    subject: { type: String, default: "Guest Support" }, // Subject/heading of the conversation
    messages: [supportMessageSchema], // Array of messages in the conversation
    lastMessageAt: { type: Date, default: Date.now }, // Timestamp of the most recent message
  },
  { timestamps: true }
);

supportConversationSchema.index({ guest: 1, createdAt: -1 }); // Optimize fetching guest conversations by date
supportConversationSchema.index({ hotel: 1, status: 1 }); // Optimize querying hotel conversations by status

const SupportConversation = mongoose.model("SupportConversation", supportConversationSchema);

export default SupportConversation;
