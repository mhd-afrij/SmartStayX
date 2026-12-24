// travelRoutes.js — SmartStayX AI Travel Itinerary Planner API routes
import express from 'express';
import rateLimit from 'express-rate-limit';
import { protect } from '../middleware/authMiddleware.js';
import {
  createTrip,
  listTrips,
  getTrip,
  updateTrip,
  deleteTrip,
  generateTripItinerary,
  addTripActivity,
  updateTripActivity,
  deleteTripActivity,
  listTravelDestinations,
  listTravelAttractions,
  getTravelRoutes,
  chatWithTravelAssistant,
} from '../controllers/travelController.js';

const travelAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many travel AI requests, please wait a moment.' },
});

const travelRouter = express.Router();

travelRouter.get('/destinations', protect, listTravelDestinations);
travelRouter.get('/attractions', protect, listTravelAttractions);
travelRouter.get('/routes', protect, getTravelRoutes);

travelRouter.post('/trips', protect, createTrip);
travelRouter.get('/trips', protect, listTrips);
travelRouter.get('/trips/:tripId', protect, getTrip);
travelRouter.put('/trips/:tripId', protect, updateTrip);
travelRouter.delete('/trips/:tripId', protect, deleteTrip);

travelRouter.post('/trips/:tripId/generate', travelAiLimiter, protect, generateTripItinerary);
travelRouter.post('/trips/:tripId/regenerate', travelAiLimiter, protect, generateTripItinerary);

travelRouter.post('/trips/:tripId/activities', protect, addTripActivity);
travelRouter.put('/trips/:tripId/activities/:activityId', protect, updateTripActivity);
travelRouter.delete('/trips/:tripId/activities/:activityId', protect, deleteTripActivity);

travelRouter.post('/assistant/chat', travelAiLimiter, protect, chatWithTravelAssistant);

export default travelRouter;
