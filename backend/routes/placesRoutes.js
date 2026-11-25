// placesRoutes.js — Nearby places and attractions lookup routes
import express from "express";
import rateLimit from "express-rate-limit";
import { getAttractions, getRestaurants, getPlacePhoto } from "../controllers/placesController.js";

const placesRouter = express.Router();

// These endpoints spend billable Google API credits.
const placesLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: "Too many place lookups, please try again later" },
});

// GET /photo — Proxy for Google Place photos (keeps the API key server-side)
placesRouter.get("/photo", placesLimiter, getPlacePhoto);
// GET /attractions — Get nearby attractions based on location query
placesRouter.get("/attractions", placesLimiter, getAttractions);
// GET /restaurants — Get nearby restaurants based on location query
placesRouter.get("/restaurants", placesLimiter, getRestaurants);

export default placesRouter;
