// serviceRoutes.js — Room service request handling routes
import express from "express";
import { protect, requireActiveAccount, authorizePermissions } from "../middleware/authMiddleware.js";
import { PERMISSIONS } from "../constants/roles.js";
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
// POST /add-staff — Add a new staff member (staff:manage required)
serviceRouter.post("/add-staff", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), addStaff);
// GET /staff — Get the staff list for the hotel (staff:read required)
serviceRouter.get("/staff", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_READ), getStaffList);
// PUT /staff/:id — Update staff member details (staff:manage required)
serviceRouter.put("/staff/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), updateStaff);
// DELETE /staff/:id — Delete a staff member (staff:manage required)
serviceRouter.delete("/staff/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), deleteStaff);
// PATCH /staff/:id/toggle-availability — Toggle staff member availability (staff:manage required)
serviceRouter.patch("/staff/:id/toggle-availability", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), toggleStaffAvailability);
// GET /stats — Get service request statistics (staff:read required)
serviceRouter.get("/stats", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_READ), getServiceStats);

export default serviceRouter;
