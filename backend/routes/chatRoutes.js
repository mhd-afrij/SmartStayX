// chatRoutes.js — Chat/messaging API routes
import express from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { protect, requireActiveAccount } from "../middleware/authMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import { sendChatMessage, getChatHistory } from "../controllers/chatController.js";

// Chat can call a billable LLM; keep a tighter budget than ordinary browsing.
const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: "Too many chat messages, please try again later" },
});

const chatMessageBody = z.object({
  message: z.string().trim().min(1, "message is required").max(1000),
  conversationId: z.string().trim().max(120).optional().nullable(),
  locale: z.string().trim().max(16).optional(),
  city: z.string().trim().max(80).optional(),
  checkInDate: z.string().trim().max(32).optional(),
  checkOutDate: z.string().trim().max(32).optional(),
});

const chatRouter = express.Router();

const optionalProtect = (req, res, next) =>
  req.headers.authorization ? protect(req, res, next) : next();

// POST /message — Send a chat message (supports both signed-in guests and anonymous visitors)
chatRouter.post("/message", chatLimiter, optionalProtect, validateRequest({ body: chatMessageBody }), sendChatMessage);
// GET /history — Get chat message history (auth required)
chatRouter.get("/history", protect, requireActiveAccount, getChatHistory);

export default chatRouter;
