// placesRoutes.js — Nearby places and attractions lookup routes
import express from "express";
import { getAttractions, getRestaurants } from "../controllers/placesController.js";

const placesRouter = express.Router();

// GET /attractions — Get nearby attractions based on location query
placesRouter.get("/attractions", getAttractions);
// GET /restaurants — Get nearby restaurants based on location query
placesRouter.get("/restaurants", getRestaurants);

export default placesRouter;
