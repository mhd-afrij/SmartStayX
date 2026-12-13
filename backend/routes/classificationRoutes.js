import express from "express";
import {
  listFacilities,
  createFacility,
  updateFacility,
  deleteFacility,
  getHotelFacilities,
  setHotelFacilities,
  getRoomFacilities,
  setRoomFacilities,
  getHotelServices,
  createHotelService,
  updateHotelService,
  deleteHotelService,
} from "../controllers/classificationController.js";
import { authenticateUser, requireActiveAccount, authorizeRoles } from "../middleware/authMiddleware.js";
import { CANONICAL_ROLES } from "../constants/roles.js";

const router = express.Router();
const MANAGER_ROLES = [CANONICAL_ROLES.SUPER_ADMIN, CANONICAL_ROLES.HOTEL_OWNER, CANONICAL_ROLES.HOTEL_MANAGER];

// Global facility catalog
router.get("/facilities", listFacilities);
router.post("/facilities", authenticateUser, requireActiveAccount, authorizeRoles(CANONICAL_ROLES.SUPER_ADMIN), createFacility);
router.patch("/facilities/:id", authenticateUser, requireActiveAccount, authorizeRoles(CANONICAL_ROLES.SUPER_ADMIN), updateFacility);
router.delete("/facilities/:id", authenticateUser, requireActiveAccount, authorizeRoles(CANONICAL_ROLES.SUPER_ADMIN), deleteFacility);

// Hotel & room facility assignments
router.get("/hotels/:hotelId/facilities", getHotelFacilities);
router.put("/hotels/:hotelId/facilities", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), setHotelFacilities);
router.get("/rooms/:roomId/facilities", getRoomFacilities);
router.put("/rooms/:roomId/facilities", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), setRoomFacilities);

// Hotel services
router.get("/hotels/:hotelId/services", getHotelServices);
router.post("/hotels/:hotelId/services", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), createHotelService);
router.patch("/hotel-services/:id", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), updateHotelService);
router.delete("/hotel-services/:id", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), deleteHotelService);

export default router;
