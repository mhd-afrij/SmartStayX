// hotelRoutes.js — Hotel CRUD and owner hotel management routes
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import { registerHotel, getOwnerHotel, getAllHotels, searchHotels, getHotelById, updateOwnerHotel, deleteOwnerHotel } from "../controllers/hotelController.js";

// Hotel API routes.
const hotelRouter = express.Router();

// POST / — Register a new hotel (auth required)
hotelRouter.post("/", protect, registerHotel);
// GET /owner — Get the authenticated owner's hotel
hotelRouter.get("/owner", protect, getOwnerHotel);
// GET /all — Get all hotels (public)
hotelRouter.get("/all", getAllHotels);
// GET /search — Search hotels by query parameters (public)
hotelRouter.get("/search", searchHotels);
// GET /:id — Get a single hotel by ID (public)
hotelRouter.get("/:id", getHotelById);
// PUT /:id — Update hotel details with image upload (auth required)
hotelRouter.put("/:id", protect, upload.single("image"), updateOwnerHotel);
// DELETE /:id — Delete a hotel (auth required)
hotelRouter.delete("/:id", protect, deleteOwnerHotel);

export default hotelRouter;
