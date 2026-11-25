// ChatLog.js — Chat message schema with sender, content, and timestamps
import mongoose from "mongoose";

const chatLogSchema = new mongoose.Schema(
  {
    user: { type: String, ref: "User", required: true }, // User who sent the chat message
    message: { type: String, required: true, trim: true }, // User's message text
    reply: { type: String, required: true, trim: true }, // Bot/agent reply text
    intent: { type: String, default: "general" }, // Classified intent of the conversation
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} }, // Additional contextual data
  },
  { timestamps: true }
);

chatLogSchema.index({ user: 1, createdAt: -1 }); // Optimize queries for user chat history

const ChatLog = mongoose.model("ChatLog", chatLogSchema);

export default ChatLog;
