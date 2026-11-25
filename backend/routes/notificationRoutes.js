// notificationRoutes.js — Notification delivery and preference routes
import express from "express";
import rateLimit from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  getGuestNotifications,
  markGuestAsRead,
  markAllGuestAsRead,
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

// GET / — Get notifications for the authenticated user (rate-limited)
notificationRouter.get("/", limiter, protect, getNotifications);
// PUT /:notificationId/read — Mark a single notification as read (rate-limited)
notificationRouter.put("/:notificationId/read", limiter, protect, markAsRead);
// PUT /read-all — Mark all notifications as read for the user (rate-limited)
notificationRouter.put("/read-all", limiter, protect, markAllAsRead);

export default notificationRouter;
