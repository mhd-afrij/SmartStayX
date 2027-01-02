// operationsRoutes.js — hotel operations cockpit: front desk, housekeeping, maintenance, pricing, reports.
import express from 'express'
import { protect, requireActiveAccount, authorizeRoles } from '../middleware/authMiddleware.js'
import { ROLES } from '../constants/roles.js'
import validateRequest from '../middleware/validateRequest.js'
import operationsValidators from '../validators/operationsValidators.js'
import {
  getFrontDesk, searchGuests, lookupBookingByCode, walkIn, assignRoom, checkIn, checkOut, updateBookingStatus,
} from '../controllers/frontDeskController.js'
import { getHousekeepingBoard, updateHousekeepingStatus, getMaintenanceBoard, resolveMaintenance } from '../controllers/housekeepingController.js'
import { getPricingConfig, updatePricingConfig } from '../controllers/pricingController.js'
import { getReport, getAnalytics } from '../controllers/reportsController.js'

const operationsRouter = express.Router()
const frontDeskStaff = [
  protect,
  requireActiveAccount,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.HOTEL_OWNER, ROLES.OWNER, ROLES.HOTEL_MANAGER, ROLES.RECEPTIONIST),
]
const housekeepingStaff = [
  protect,
  requireActiveAccount,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.HOTEL_OWNER, ROLES.OWNER, ROLES.HOTEL_MANAGER, ROLES.RECEPTIONIST, ROLES.HOTEL_STAFF),
]
const managerOrOwner = [
  protect,
  requireActiveAccount,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.HOTEL_OWNER, ROLES.OWNER, ROLES.HOTEL_MANAGER),
]
const v = operationsValidators

// Front desk
operationsRouter.get('/front-desk', ...frontDeskStaff, validateRequest({ query: v.operationsQuery }), getFrontDesk)
operationsRouter.get('/front-desk/guests', ...frontDeskStaff, validateRequest({ query: v.guestSearchQuery }), searchGuests)
operationsRouter.get('/front-desk/lookup', ...frontDeskStaff, validateRequest({ query: v.qrLookupQuery }), lookupBookingByCode)
operationsRouter.post('/front-desk/walk-in', ...frontDeskStaff, validateRequest({ body: v.walkInBody }), walkIn)
operationsRouter.post('/front-desk/assign-room', ...frontDeskStaff, validateRequest({ body: v.assignRoomBody }), assignRoom)
operationsRouter.post('/front-desk/check-in', ...frontDeskStaff, validateRequest({ body: v.bookingActionBody }), checkIn)
operationsRouter.post('/front-desk/check-out', ...frontDeskStaff, validateRequest({ body: v.bookingActionBody }), checkOut)
operationsRouter.patch('/front-desk/:bookingId/status', ...frontDeskStaff, validateRequest({ body: v.bookingStatusBody }), updateBookingStatus)

// Housekeeping
operationsRouter.get('/housekeeping', ...housekeepingStaff, validateRequest({ query: v.operationsQuery }), getHousekeepingBoard)
operationsRouter.patch('/housekeeping/:roomId', ...housekeepingStaff, validateRequest({ params: v.housekeepingRoomParams, body: v.housekeepingStatusBody }), updateHousekeepingStatus)

// Maintenance
operationsRouter.get('/maintenance', ...housekeepingStaff, validateRequest({ query: v.operationsQuery }), getMaintenanceBoard)
operationsRouter.patch('/maintenance/:roomId/resolve', ...housekeepingStaff, validateRequest({ params: v.housekeepingRoomParams }), resolveMaintenance)

// Dynamic pricing
operationsRouter.get('/pricing', ...managerOrOwner, validateRequest({ query: v.operationsQuery }), getPricingConfig)
operationsRouter.put('/pricing', ...managerOrOwner, validateRequest({ body: v.pricingBody }), updatePricingConfig)

// Reporting and analytics
operationsRouter.get('/reports', ...managerOrOwner, validateRequest({ query: v.reportQuery }), getReport)
operationsRouter.get('/analytics', ...managerOrOwner, validateRequest({ query: v.operationsQuery }), getAnalytics)

export default operationsRouter
