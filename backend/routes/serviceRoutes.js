// serviceRoutes.js — Room service request handling routes
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  requestService,
  updateServiceStatus,
  getHotelServiceHistory,
  addStaff,
  getStaffList,
  updateStaff,
  deleteStaff,
  toggleStaffAvailability,
  getServiceStats,
} from "../controllers/serviceController.js";

const serviceRouter = express.Router();

// POST /request — Request a room service (auth required)
serviceRouter.post("/request", protect, requestService);
// POST /update-status — Update the status of a service request (auth required)
serviceRouter.post("/update-status", protect, updateServiceStatus);
// GET /history — Get service request history for the hotel (auth required)
serviceRouter.get("/history", protect, getHotelServiceHistory);
// POST /add-staff — Add a new staff member (auth required)
serviceRouter.post("/add-staff", protect, addStaff);
// GET /staff — Get the staff list for the hotel (auth required)
serviceRouter.get("/staff", protect, getStaffList);
// PUT /staff/:id — Update staff member details (auth required)
serviceRouter.put("/staff/:id", protect, updateStaff);
// DELETE /staff/:id — Delete a staff member (auth required)
serviceRouter.delete("/staff/:id", protect, deleteStaff);
// PATCH /staff/:id/toggle-availability — Toggle staff member availability (auth required)
serviceRouter.patch("/staff/:id/toggle-availability", protect, toggleStaffAvailability);
// GET /stats — Get service request statistics (auth required)
serviceRouter.get("/stats", protect, getServiceStats);

export default serviceRouter;
