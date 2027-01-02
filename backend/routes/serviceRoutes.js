// serviceRoutes.js — Room service request, catalog, and staff task routes
import express from "express";
import { protect, requireActiveAccount, authorizePermissions, authorizeRoles } from "../middleware/authMiddleware.js";
import { PERMISSIONS, ROLES } from "../constants/roles.js";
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
  getServiceCatalog,
  createServiceCatalogItem,
  updateServiceCatalogItem,
  deleteServiceCatalogItem,
  getStaffTasks,
  updateStaffTask,
  reassignServiceTask,
} from "../controllers/serviceController.js";

const serviceRouter = express.Router();

// GET /catalog — Public/guest service & room-service menu catalog
serviceRouter.get("/catalog", getServiceCatalog);
// POST/PUT/DELETE /catalog — Manage hotel service catalog (staff:manage)
serviceRouter.post("/catalog", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), createServiceCatalogItem);
serviceRouter.put("/catalog/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), updateServiceCatalogItem);
serviceRouter.delete("/catalog/:id", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), deleteServiceCatalogItem);

// POST /request — Request a room service (auth required)
serviceRouter.post("/request", protect, requireActiveAccount, requestService);
// POST /update-status — Update the status of a service request (auth required)
serviceRouter.post("/update-status", protect, requireActiveAccount, updateServiceStatus);
// GET /history — Get service request history for the hotel (auth required)
serviceRouter.get("/history", protect, requireActiveAccount, getHotelServiceHistory);

// Staff task endpoints (accessible to HOTEL_STAFF, RECEPTIONIST, HOTEL_MANAGER, HOTEL_OWNER, SUPER_ADMIN)
const staffRoles = authorizeRoles(ROLES.SUPER_ADMIN, ROLES.HOTEL_OWNER, ROLES.OWNER, ROLES.HOTEL_MANAGER, ROLES.RECEPTIONIST, ROLES.HOTEL_STAFF);
serviceRouter.get("/staff/tasks", protect, requireActiveAccount, staffRoles, getStaffTasks);
serviceRouter.patch("/staff/tasks/:id", protect, requireActiveAccount, staffRoles, updateStaffTask);
serviceRouter.patch("/:id/assign", protect, requireActiveAccount, authorizePermissions(PERMISSIONS.STAFF_MANAGE), reassignServiceTask);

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
