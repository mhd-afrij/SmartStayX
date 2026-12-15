// hotelRoutes.js — Hotel CRUD and owner hotel management routes
import express from "express";
import { protect, requireActiveAccount, authorizePermissions, enforceHotelAccess } from "../middleware/authMiddleware.js";
import { PERMISSIONS } from "../constants/roles.js";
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
// PUT /:id — Update hotel details with image upload (auth + hotel isolation required)
hotelRouter.put("/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.HOTELS_UPDATE), enforceHotelAccess("id"), upload.single("image"), updateOwnerHotel);
// DELETE /:id — Delete a hotel (auth + hotel isolation required)
hotelRouter.delete("/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.HOTELS_DELETE), enforceHotelAccess("id"), deleteOwnerHotel);

export default hotelRouter;
