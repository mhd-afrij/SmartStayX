// operationsRoutes.js — owner operations cockpit: front desk, housekeeping, pricing, reports.
// Every route requires authentication and the hotelOwner/owner role; controllers add per-hotel scoping.
import express from 'express'
import { protect, requireActiveAccount, requireHotelOwner } from '../middleware/authMiddleware.js'
import validateRequest from '../middleware/validateRequest.js'
import operationsValidators from '../validators/operationsValidators.js'
import {
  getFrontDesk, searchGuests, lookupBookingByCode, walkIn, assignRoom, checkIn, checkOut, updateBookingStatus,
} from '../controllers/frontDeskController.js'
import { getHousekeepingBoard, updateHousekeepingStatus } from '../controllers/housekeepingController.js'
import { getPricingConfig, updatePricingConfig } from '../controllers/pricingController.js'
import { getReport, getAnalytics } from '../controllers/reportsController.js'

const operationsRouter = express.Router()
const owner = [protect, requireActiveAccount, requireHotelOwner]
const v = operationsValidators

// Front desk
operationsRouter.get('/front-desk', ...owner, validateRequest({ query: v.operationsQuery }), getFrontDesk)
operationsRouter.get('/front-desk/guests', ...owner, validateRequest({ query: v.guestSearchQuery }), searchGuests)
operationsRouter.get('/front-desk/lookup', ...owner, validateRequest({ query: v.qrLookupQuery }), lookupBookingByCode)
operationsRouter.post('/front-desk/walk-in', ...owner, validateRequest({ body: v.walkInBody }), walkIn)
operationsRouter.post('/front-desk/assign-room', ...owner, validateRequest({ body: v.assignRoomBody }), assignRoom)
operationsRouter.post('/front-desk/check-in', ...owner, validateRequest({ body: v.bookingActionBody }), checkIn)
operationsRouter.post('/front-desk/check-out', ...owner, validateRequest({ body: v.bookingActionBody }), checkOut)
operationsRouter.patch('/front-desk/:bookingId/status', ...owner, validateRequest({ body: v.bookingStatusBody }), updateBookingStatus)

// Housekeeping
operationsRouter.get('/housekeeping', ...owner, validateRequest({ query: v.operationsQuery }), getHousekeepingBoard)
operationsRouter.patch('/housekeeping/:roomId', ...owner, validateRequest({ params: v.housekeepingRoomParams, body: v.housekeepingStatusBody }), updateHousekeepingStatus)

// Dynamic pricing
operationsRouter.get('/pricing', ...owner, validateRequest({ query: v.operationsQuery }), getPricingConfig)
operationsRouter.put('/pricing', ...owner, validateRequest({ body: v.pricingBody }), updatePricingConfig)

// Reporting and analytics
operationsRouter.get('/reports', ...owner, validateRequest({ query: v.reportQuery }), getReport)
operationsRouter.get('/analytics', ...owner, validateRequest({ query: v.operationsQuery }), getAnalytics)

export default operationsRouter
