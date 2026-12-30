import express from "express";
import {
  listHotelTypes,
  getHotelType,
  createHotelType,
  updateHotelType,
  deleteHotelType,
} from "../controllers/classificationController.js";
import { authenticateUser, requireActiveAccount, authorizeRoles } from "../middleware/authMiddleware.js";
import { ROLES } from "../constants/roles.js";

const router = express.Router();

router.get("/", listHotelTypes);
router.get("/:id", getHotelType);
router.post("/", authenticateUser, requireActiveAccount, authorizeRoles(ROLES.SUPER_ADMIN), createHotelType);
router.patch("/:id", authenticateUser, requireActiveAccount, authorizeRoles(ROLES.SUPER_ADMIN), updateHotelType);
router.delete("/:id", authenticateUser, requireActiveAccount, authorizeRoles(ROLES.SUPER_ADMIN), deleteHotelType);

export default router;
