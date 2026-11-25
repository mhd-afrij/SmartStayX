// userRoutes.js — User profile, search history, and preferences routes
import express from "express";
import { getUserData, storeRecentSearchedCities, upsertGuestProfile, getGuestLoyalty } from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";

// User API routes.
const userRouter = express.Router();

// GET / — Get the authenticated user's profile data
userRouter.get("/", protect, getUserData);
// POST /store-recent-search — Store a recently searched city (auth required)
userRouter.get("/loyalty", protect, getGuestLoyalty);
userRouter.post("/store-recent-search", protect, storeRecentSearchedCities);
// PUT /profile — Create or update guest user profile (auth required)
userRouter.put("/profile", protect, upsertGuestProfile);

export default userRouter;
