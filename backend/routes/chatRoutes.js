// chatRoutes.js — Chat/messaging API routes
import express from "express";
import rateLimit from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import { sendChatMessage, getChatHistory } from "../controllers/chatController.js";

// Chat can call a billable LLM; keep a tighter budget than ordinary browsing.
const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: "Too many chat messages, please try again later" },
});

const chatRouter = express.Router();

// POST /message — Send a chat message (auth required)
chatRouter.post("/message", chatLimiter, protect, sendChatMessage);
// GET /history — Get chat message history (auth required)
chatRouter.get("/history", protect, getChatHistory);

export default chatRouter;
