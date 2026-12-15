import express from "express";
import {
  listRoomCategories,
  getRoomCategory,
  createRoomCategory,
  updateRoomCategory,
  deleteRoomCategory,
} from "../controllers/classificationController.js";
import { authenticateUser, requireActiveAccount, authorizeRoles } from "../middleware/authMiddleware.js";
import { CANONICAL_ROLES } from "../constants/roles.js";

const router = express.Router();
const MANAGER_ROLES = [CANONICAL_ROLES.SUPER_ADMIN, CANONICAL_ROLES.HOTEL_OWNER, CANONICAL_ROLES.HOTEL_MANAGER];

router.get("/", listRoomCategories);
router.get("/:id", getRoomCategory);
router.post("/", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), createRoomCategory);
router.patch("/:id", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), updateRoomCategory);
router.delete("/:id", authenticateUser, requireActiveAccount, authorizeRoles(...MANAGER_ROLES), deleteRoomCategory);

export default router;
