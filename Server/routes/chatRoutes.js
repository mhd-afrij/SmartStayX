// chatRoutes.js — Chat/messaging API routes
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { sendChatMessage, getChatHistory } from "../controllers/chatController.js";

// Chat API routes.
const chatRouter = express.Router();

// POST /message — Send a chat message (auth required)
chatRouter.post("/message", protect, sendChatMessage);
// GET /history — Get chat message history (auth required)
chatRouter.get("/history", protect, getChatHistory);

export default chatRouter;
