// notificationController.js — Notification sending and user preference management
import Notification from "../models/Notification.js";
import Hotel from "../models/Hotel.js";
import User from "../models/User.js";
import Announcement from "../models/Announcement.js";
import { emitToUser, emitToHotel } from "../services/socketService.js";

// List notifications for a hotel owner with pagination and unread filter
export const getNotifications = async (req, res) => {
  try {
    const auth = typeof req.auth === "function" ? req.auth() : req.auth;
    const userId = auth?.userId;
    if (!userId) {
      return res.json({ success: false, message: "Not authenticated" });
    }

    const hotels = await Hotel.find({ owner: userId });
    const hotelIds = hotels.map((h) => h._id);

    const { page = 1, limit = 20, unread } = req.query;
    const filter = { hotel: { $in: hotelIds } };
    if (unread === "true") filter.isRead = false;

    const total = await Notification.countDocuments(filter);
    const notifications = await Notification.find(filter)
      .populate("booking room")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const unreadCount = await Notification.countDocuments({
      hotel: { $in: hotelIds },
      isRead: false,
    });

    res.json({
      success: true,
      notifications,
      total,
      unreadCount,
      page: Number(page),
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Mark a single notification as read
export const markAsRead = async (req, res) => {
  try {
    const auth = typeof req.auth === "function" ? req.auth() : req.auth;
    const userId = auth?.userId;
    if (!userId) {
      return res.json({ success: false, message: "Not authenticated" });
    }

    const hotels = await Hotel.find({ owner: userId }).select("_id");
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, hotel: { $in: hotels.map((h) => h._id) } },
      { isRead: true },
      { new: true }
    );
    if (!notification) {
      return res.json({ success: false, message: "Notification not found" });
    }
    res.json({ success: true, notification });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Mark all unread notifications as read for a hotel owner
export const markAllAsRead = async (req, res) => {
  try {
    const auth = typeof req.auth === "function" ? req.auth() : req.auth;
    const userId = auth?.userId;
    if (!userId) {
      return res.json({ success: false, message: "Not authenticated" });
    }

    const hotels = await Hotel.find({ owner: userId });
    const hotelIds = hotels.map((h) => h._id);

    await Notification.updateMany(
      { hotel: { $in: hotelIds }, isRead: false },
      { isRead: true }
    );

    res.json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

export const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user?._id;
    const count = await Notification.countDocuments({
      $or: [{ recipientId: userId }, { user: userId }],
      isRead: false,
    });
    res.json({ success: true, unreadCount: count });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const userId = req.user?._id;
    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      $or: [{ recipientId: userId }, { user: userId }],
    });
    if (!deleted) return res.status(404).json({ success: false, message: "Notification not found" });
    res.json({ success: true, message: "Notification deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getNotificationPreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user?._id).select("notificationPreferences").lean();
    res.json({
      success: true,
      preferences: user?.notificationPreferences || { inApp: true, email: true, reminders: true, promotional: false },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateNotificationPreferences = async (req, res) => {
  try {
    const { inApp, email, reminders, promotional } = req.body || {};
    const updates = {};
    if (typeof inApp === "boolean") updates["notificationPreferences.inApp"] = inApp;
    if (typeof email === "boolean") updates["notificationPreferences.email"] = email;
    if (typeof reminders === "boolean") updates["notificationPreferences.reminders"] = reminders;
    if (typeof promotional === "boolean") updates["notificationPreferences.promotional"] = promotional;

    const user = await User.findByIdAndUpdate(req.user?._id, { $set: updates }, { new: true }).select("notificationPreferences").lean();
    res.json({ success: true, preferences: user?.notificationPreferences });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createAnnouncement = async (req, res) => {
  try {
    const { title, message, hotelId = null, targetAudience = "ALL", isPromotional = false, scheduledAt = null } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: "title and message are required" });
    }
    const announcement = await Announcement.create({
      hotelId,
      createdBy: req.user._id,
      title,
      message,
      targetAudience,
      isPromotional: Boolean(isPromotional),
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      status: scheduledAt ? "SCHEDULED" : "SENT",
      sentAt: scheduledAt ? null : new Date(),
    });
    if (!scheduledAt && hotelId) {
      emitToHotel(hotelId, "announcement:new", { title, message, targetAudience });
    }
    res.status(201).json({ success: true, announcement });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const listAnnouncements = async (req, res) => {
  try {
    const filter = {};
    if (req.user?.assignedHotelId) filter.hotelId = req.user.assignedHotelId;
    const announcements = await Announcement.find(filter).sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, announcements });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ---------------------------------------------------------------------------
// Guest notifications — scoped to the authenticated guest, never to their hotel
// ---------------------------------------------------------------------------

const guestId = (req) => {
  const auth = typeof req.auth === "function" ? req.auth() : req.auth;
  return auth?.userId;
};

// List notifications addressed to the authenticated guest
export const getGuestNotifications = async (req, res) => {
  try {
    const userId = guestId(req);
    if (!userId) return res.status(401).json({ success: false, message: "Not authenticated" });

    const { page = 1, limit = 20, unread } = req.query;
    const filter = { user: userId };
    if (unread === "true") filter.isRead = false;

    const total = await Notification.countDocuments(filter);
    const notifications = await Notification.find(filter)
      .populate("booking room")
      .sort({ createdAt: -1 })
      .skip((page - 1) * Number(limit))
      .limit(Number(limit));
    const unreadCount = await Notification.countDocuments({ user: userId, isRead: false });

    res.json({
      success: true,
      notifications,
      total,
      unreadCount,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Mark one of the guest's own notifications as read
export const markGuestAsRead = async (req, res) => {
  try {
    const userId = guestId(req);
    if (!userId) return res.status(401).json({ success: false, message: "Not authenticated" });

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, user: userId },
      { isRead: true },
      { new: true }
    );
    if (!notification) return res.status(404).json({ success: false, message: "Notification not found" });
    res.json({ success: true, notification });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Mark all of the guest's own notifications as read
export const markAllGuestAsRead = async (req, res) => {
  try {
    const userId = guestId(req);
    if (!userId) return res.status(401).json({ success: false, message: "Not authenticated" });

    await Notification.updateMany({ user: userId, isRead: false }, { isRead: true });
    res.json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};
