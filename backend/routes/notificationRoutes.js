// notificationRoutes.js — Notification delivery and preference routes
import express from "express";
import rateLimit from "express-rate-limit";
import { protect, requireActiveAccount, authorizePermissions } from "../middleware/authMiddleware.js";
import { PERMISSIONS } from "../constants/roles.js";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  getGuestNotifications,
  markGuestAsRead,
  markAllGuestAsRead,
  getUnreadCount,
  deleteNotification,
  getNotificationPreferences,
  updateNotificationPreferences,
  createAnnouncement,
  listAnnouncements,
} from "../controllers/notificationController.js";

const notificationRouter = express.Router();

// Rate limiter: max 100 requests per 15 minutes for notification endpoints
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { success: false, message: "Too many requests, please try again later" },
});

// Guest routes are registered before the owner's /:notificationId/read pattern.
notificationRouter.get("/guest", limiter, protect, getGuestNotifications);
notificationRouter.put("/guest/read-all", limiter, protect, markAllGuestAsRead);
notificationRouter.put("/guest/:notificationId/read", limiter, protect, markGuestAsRead);

// Phase 4 REST endpoints
notificationRouter.get("/unread", limiter, protect, requireActiveAccount, getUnreadCount);
notificationRouter.get("/preferences", limiter, protect, requireActiveAccount, getNotificationPreferences);
notificationRouter.patch("/preferences", limiter, protect, requireActiveAccount, updateNotificationPreferences);
notificationRouter.post("/announcements", limiter, protect, requireActiveAccount, authorizePermissions(PERMISSIONS.NOTIFICATIONS_SEND), createAnnouncement);
notificationRouter.get("/announcements", limiter, protect, requireActiveAccount, listAnnouncements);
notificationRouter.patch("/read-all", limiter, protect, requireActiveAccount, markAllAsRead);
notificationRouter.patch("/:notificationId/read", limiter, protect, requireActiveAccount, markAsRead);
notificationRouter.delete("/:id", limiter, protect, requireActiveAccount, deleteNotification);

// GET / — Get notifications for the authenticated user (rate-limited)
notificationRouter.get("/", limiter, protect, getNotifications);
// PUT /:notificationId/read — Mark a single notification as read (rate-limited)
notificationRouter.put("/:notificationId/read", limiter, protect, markAsRead);
// PUT /read-all — Mark all notifications as read for the user (rate-limited)
notificationRouter.put("/read-all", limiter, protect, markAllAsRead);

export default notificationRouter;
