import express from "express";
import {
  getLocationsOverview,
  getNearbyLocations,
} from "../controllers/locationController.js";

const locationRouter = express.Router();

locationRouter.get("/overview", getLocationsOverview);
locationRouter.get("/nearby", getNearbyLocations);

export default locationRouter;
