import mongoose from "mongoose";

const travelMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, maxlength: 4000 },
    actionSummary: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const travelConversationSchema = new mongoose.Schema(
  {
    userId: { type: String, ref: "User", required: true },
    tripId: { type: String, required: true, trim: true },
    messages: { type: [travelMessageSchema], default: [] },
  },
  { timestamps: true }
);

travelConversationSchema.index({ userId: 1, tripId: 1 }, { unique: true });

const TravelConversation = mongoose.model("TravelConversation", travelConversationSchema);

export default TravelConversation;
