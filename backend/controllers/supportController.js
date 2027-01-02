// supportController.js — Customer support ticket and conversation handling
import Hotel from "../models/Hotel.js";
import Booking from "../models/Booking.js";
import SupportConversation from "../models/SupportConversation.js";

// Support conversation handler — guest/agent messaging with access control.
// Check if user (guest or hotel owner) can access a conversation
const canAccessConversation = async (conversation, userId) => {
  if (!conversation || !userId) return false;
  if (String(conversation.guest) === String(userId)) return true;
  if (!conversation.hotel) return false;

  const ownerHotel = await Hotel.findOne({ _id: conversation.hotel, owner: userId });
  return Boolean(ownerHotel);
};

// Create a new support conversation for a guest
export const createSupportConversation = async (req, res) => {
  try {
    const { bookingId, subject, category, priority, escalated } = req.body;
    const guestId = req.user._id;

    const booking = await Booking.findOne({ _id: bookingId, user: guestId });
    if (!booking) {
      return res.json({ success: false, message: "A booking of your own is required" });
    }

    const validCategories = ["inquiry", "complaint", "handover", "other"];
    const validPriorities = ["low", "medium", "high", "urgent"];

    const conversation = await SupportConversation.create({
      guest: guestId,
      booking: booking._id,
      hotel: booking.hotel,
      subject: subject || "Guest Support",
      category: validCategories.includes(category) ? category : "inquiry",
      priority: validPriorities.includes(priority) ? priority : "medium",
      escalated: Boolean(escalated),
      status: "open",
    });

    res.json({ success: true, conversation });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Get conversations involving the user (as guest or hotel owner)
export const getMySupportConversations = async (req, res) => {
  try {
    const userId = req.user._id;
    const ownerHotels = await Hotel.find({ owner: userId }).select("_id");
    const ownerHotelIds = ownerHotels.map((h) => h._id);

    const conversations = await SupportConversation.find({
      $or: [{ guest: userId }, { hotel: { $in: ownerHotelIds } }],
    })
      .populate("hotel booking")
      .sort({ lastMessageAt: -1 })
      .limit(50);

    res.json({ success: true, conversations });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Get full conversation with messages (access-controlled)
export const getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const conversation = await SupportConversation.findById(conversationId).populate("hotel booking");

    if (!conversation) {
      return res.json({ success: false, message: "Conversation not found" });
    }

    const allowed = await canAccessConversation(conversation, req.user._id);
    if (!allowed) {
      return res.json({ success: false, message: "Not authorized" });
    }

    res.json({ success: true, conversation });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Send a message in a support conversation (guest or agent)
export const sendSupportMessage = async (req, res) => {
  try {
    const { conversationId, text } = req.body;
    if (typeof conversationId !== 'string' || !text || !text.trim()) {
      return res.json({ success: false, message: "conversationId and text are required" });
    }

    const conversation = await SupportConversation.findById(conversationId);
    if (!conversation) {
      return res.json({ success: false, message: "Conversation not found" });
    }

    const allowed = await canAccessConversation(conversation, req.user._id);
    if (!allowed) {
      return res.json({ success: false, message: "Not authorized" });
    }

    const message = {
      senderId: req.user._id,
      senderRole: String(conversation.guest) === String(req.user._id) ? "guest" : "agent",
      text: text.trim(),
      source: "api",
      createdAt: new Date(),
    };

    conversation.messages.push(message);
    conversation.lastMessageAt = new Date();
    await conversation.save();

    res.json({ success: true, message });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Update the status of a support conversation (open/resolved/closed)
export const updateConversationStatus = async (req, res) => {
  try {
    const { conversationId, status } = req.body;
    const allowedStatuses = ["open", "resolved", "closed"];

    if (typeof conversationId !== 'string' || !allowedStatuses.includes(status)) {
      return res.json({ success: false, message: "conversationId and valid status are required" });
    }

    const conversation = await SupportConversation.findById(conversationId);
    if (!conversation) {
      return res.json({ success: false, message: "Conversation not found" });
    }

    const allowed = await canAccessConversation(conversation, req.user._id);
    if (!allowed) {
      return res.json({ success: false, message: "Not authorized" });
    }

    conversation.status = status;
    await conversation.save();

    res.json({ success: true, conversation });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};
