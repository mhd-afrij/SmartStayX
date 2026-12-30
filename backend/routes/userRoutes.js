// userRoutes.js — User profile, search history, and preferences routes
import express from "express";
import { getUserData, storeRecentSearchedCities, upsertGuestProfile, getGuestLoyalty, refreshRole } from "../controllers/userController.js";
import { protect, requireActiveAccount } from "../middleware/authMiddleware.js";

// User API routes.
const userRouter = express.Router();

// GET / — Get the authenticated user's profile data
userRouter.get("/", protect, requireActiveAccount, getUserData);
// POST /store-recent-search — Store a recently searched city (auth required)
userRouter.get("/loyalty", protect, requireActiveAccount, getGuestLoyalty);
userRouter.post("/store-recent-search", protect, requireActiveAccount, storeRecentSearchedCities);
// PUT /profile — Create or update guest user profile (auth required)
userRouter.put("/profile", protect, requireActiveAccount, upsertGuestProfile);
// POST /refresh-role — Refresh the authenticated user's role from DB (auth required)
userRouter.post("/refresh-role", protect, requireActiveAccount, refreshRole);

export default userRouter;
