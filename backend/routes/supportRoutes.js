// supportRoutes.js — Customer support conversation routes
import express from "express";
import { protect, requireActiveAccount } from "../middleware/authMiddleware.js";
import { createSupportConversation, getMySupportConversations, getConversationMessages, sendSupportMessage, updateConversationStatus } from "../controllers/supportController.js";

const supportRouter = express.Router();

// POST /conversations — Create a new support conversation (auth required)
supportRouter.post("/conversations", protect, requireActiveAccount, createSupportConversation);
// GET /conversations — Get the authenticated user's support conversations
supportRouter.get("/conversations", protect, requireActiveAccount, getMySupportConversations);
// GET /conversations/:conversationId — Get messages in a support conversation (auth required)
supportRouter.get("/conversations/:conversationId", protect, requireActiveAccount, getConversationMessages);
// POST /messages — Send a message in a support conversation (auth required)
supportRouter.post("/messages", protect, requireActiveAccount, sendSupportMessage);
// POST /status — Update the status of a support conversation (auth required)
supportRouter.post("/status", protect, requireActiveAccount, updateConversationStatus);

export default supportRouter;
