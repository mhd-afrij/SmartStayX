import express from "express";
import {
  listRoomCategories,
  getRoomCategory,
  createRoomCategory,
  updateRoomCategory,
  deleteRoomCategory,
} from "../controllers/classificationController.js";
import { authenticateUser, requireActiveAccount, authorizeRoles } from "../middleware/authMiddleware.js";
import { ROLES } from "../constants/roles.js";

const router = express.Router();
const MANAGER_ROLES = [ROLES.SUPER_ADMIN, ROLES.HOTEL_OWNER, ROLES.HOTEL_MANAGER];

router.get("/", listRoomCategories);
router.get("/:id", getRoomCategory);
router.post("/", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), createRoomCategory);
router.patch("/:id", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), updateRoomCategory);
router.delete("/:id", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), deleteRoomCategory);

export default router;
