// roomRoutes.js — Room CRUD, availability toggle, and search routes
import express from "express";
import { protect, requireActiveAccount, authorizePermissions } from "../middleware/authMiddleware.js";
import { PERMISSIONS } from "../constants/roles.js";
import upload from "../middleware/uploadMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import roomValidators from "../validators/roomValidators.js";
import { createRoom, getRooms, getOwnerRooms, toggleRoomAvailability, updateRoom, getRoomById, deleteRoom, getTrendingRooms } from "../controllers/roomController.js";

// Room API routes.
const roomRouter = express.Router();

// POST / — Create a new room with up to 4 images (auth + active account + permission required)
roomRouter.post("/", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.ROOMS_CREATE), upload.array("images", 4), validateRequest({ body: roomValidators.createRoomBody }), createRoom);
// GET / — Get rooms with filtering and pagination query params (public)
roomRouter.get("/", validateRequest({ query: roomValidators.getRoomsQuery }), getRooms);
// GET /Owner — Get rooms belonging to the authenticated owner
roomRouter.get("/Owner", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.ROOMS_READ), getOwnerRooms);
// GET /trending/list — Get trending/popular rooms list (public)
roomRouter.get("/trending/list", getTrendingRooms);
// POST /toggle-availability — Toggle room availability on/off (auth + active account + permission required)
roomRouter.post("/toggle-availability", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.ROOMS_UPDATE), validateRequest({ body: roomValidators.toggleAvailabilityBody }), toggleRoomAvailability);
// PUT /:id — Update a room by ID (auth + active account + permission required)
roomRouter.put("/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.ROOMS_UPDATE), validateRequest({ body: roomValidators.updateRoomBody }), updateRoom);
// GET /:id — Get a single room by ID (public)
roomRouter.get("/:id", getRoomById);
// DELETE /:id — Delete a room by ID (auth + active account + permission required)
roomRouter.delete("/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.ROOMS_DELETE), deleteRoom);

export default roomRouter;
