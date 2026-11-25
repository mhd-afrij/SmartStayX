// transportRoutes.js — Transport booking and route planning routes
import express from "express";
import { getRoute } from "../controllers/placesController.js";

const transportRouter = express.Router();

// GET / — Get transport route information between locations
transportRouter.get("/", getRoute);

export default transportRouter;
