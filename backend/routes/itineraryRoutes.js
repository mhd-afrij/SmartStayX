// itineraryRoutes.js — Trip itinerary generation and management routes
import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { getItinerary, upsertItineraryItem } from '../controllers/placesController.js';
import {
  listItineraries,
  generateItinerary,
  updateItinerary,
  deleteItinerary,
  deleteItineraryItem,
} from '../controllers/itineraryController.js';

const itineraryRouter = express.Router();

itineraryRouter.get('/', protect, getItinerary);
itineraryRouter.get('/list', protect, listItineraries);
itineraryRouter.post('/generate', protect, generateItinerary);
itineraryRouter.post('/', protect, upsertItineraryItem);
itineraryRouter.put('/:tripId', protect, updateItinerary);
itineraryRouter.delete('/:tripId/items/:itemId', protect, deleteItineraryItem);
itineraryRouter.delete('/:tripId', protect, deleteItinerary);

export default itineraryRouter;
