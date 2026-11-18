// itineraryRoutes.js — Trip itinerary generation and management routes
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getItinerary, upsertItineraryItem } from "../controllers/placesController.js";

const itineraryRouter = express.Router();

// GET / — Get the authenticated user's itinerary
itineraryRouter.get("/", protect, getItinerary);
// POST / — Create or update an itinerary item (auth required)
itineraryRouter.post("/", protect, upsertItineraryItem);

export default itineraryRouter;
