// plannerRoutes.js — Routes for /api/planner/* (Phase 1 & 2 interactive planner).
import express from 'express';
import { randomUUID } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { protect } from '../middleware/authMiddleware.js';
import TripItinerary from '../models/TripItinerary.js';
import { publicBaseUrl } from '../utils/publicUrl.js';
import {
  autocompleteDestinations,
  createOrGetShareToken,
  generateItineraryFromCandidates,
  parseTripBrief,
  regenerateDayPreservingPinned,
  searchPlaces,
  validateGeneratedAgainstCandidates,
} from '../services/planner/plannerService.js';

const plannerRouter = express.Router();

const plannerDiscoveryLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many planner lookups, please try again later' },
});

// Public destination & places discovery
plannerRouter.get('/destinations/autocomplete', plannerDiscoveryLimiter, async (req, res) => {
  try {
    const destinations = await autocompleteDestinations(req.query.q || '');
    res.json({ success: true, destinations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, destinations: [] });
  }
});

plannerRouter.get('/places/search', plannerDiscoveryLimiter, async (req, res) => {
  try {
    const baseUrl = publicBaseUrl(req);
    const data = await searchPlaces({
      destination: String(req.query.destination || ''),
      category: String(req.query.category || 'attraction'),
      limit: Math.min(25, Math.max(1, Number(req.query.limit) || 12)),
      baseUrl,
    });
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, results: [] });
  }
});

// Public read-only share endpoint
plannerRouter.get('/shared/:shareToken', async (req, res) => {
  try {
    const trip = await TripItinerary.findOne({ shareToken: String(req.params.shareToken || '') }).lean();
    if (!trip) return res.status(404).json({ success: false, message: 'Shared trip not found' });
    res.json({ success: true, trip, readOnly: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Authenticated brief parsing & AI generation
plannerRouter.post('/brief/parse', protect, (req, res) => {
  const parsed = parseTripBrief(req.body.prompt || '', req.body.preferences || {});
  res.json({ success: true, brief: parsed });
});

plannerRouter.post('/generate', protect, async (req, res) => {
  try {
    const user = req.user?._id;
    const brief = req.body.prompt ? parseTripBrief(req.body.prompt, req.body.brief || {}) : (req.body.brief || {});
    if (!brief.destination) {
      return res.json({ success: false, needsClarification: true, questions: ['Which city or region would you like to visit?'], brief });
    }

    const baseUrl = publicBaseUrl(req);
    const [sights, dining] = await Promise.all([
      searchPlaces({ destination: brief.destination, category: 'attraction', limit: 15, baseUrl }),
      searchPlaces({ destination: brief.destination, category: 'food', limit: 10, baseUrl }),
    ]);
    const candidates = [...(sights.results || []), ...(dining.results || [])];
    if (!candidates.length) {
      return res.json({ success: false, message: 'Destination data is unavailable', candidates: [] });
    }

    const rawItems = generateItineraryFromCandidates(brief, candidates);
    const items = validateGeneratedAgainstCandidates(rawItems, candidates);
    const tripId = String(req.body.tripId || '').trim() || `trip-${randomUUID()}`;

    const trip = await TripItinerary.findOneAndUpdate(
      { user, tripId },
      {
        $set: {
          title: `${brief.destination} (${brief.days || 3} Days)`,
          destination: brief.destination,
          travelers: { adults: Number(brief.travelers) || 2, children: 0 },
          preferences: {
            interests: Array.isArray(brief.interests) ? brief.interests : [],
            travelStyle: brief.pace || 'balanced',
          },
          items,
        },
        $setOnInsert: { user, tripId },
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    res.json({ success: true, trip, brief, candidates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

plannerRouter.post('/trips/:tripId/regenerate-day', protect, async (req, res) => {
  try {
    const trip = await TripItinerary.findOne({ user: req.user?._id, tripId: String(req.params.tripId) });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    const baseUrl = publicBaseUrl(req);
    const [sights, dining] = await Promise.all([
      searchPlaces({ destination: trip.destination, category: 'attraction', limit: 15, baseUrl }),
      searchPlaces({ destination: trip.destination, category: 'food', limit: 10, baseUrl }),
    ]);
    const candidates = [...(sights.results || []), ...(dining.results || [])];
    trip.items = regenerateDayPreservingPinned(
      trip.items,
      req.body.dayIndex || 1,
      candidates,
      trip.preferences?.travelStyle || 'balanced'
    );
    await trip.save();
    res.json({ success: true, trip });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

plannerRouter.post('/trips/:tripId/share', protect, async (req, res) => {
  try {
    const trip = await createOrGetShareToken(req.user?._id, String(req.params.tripId));
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    res.json({ success: true, shareToken: trip.shareToken, sharePath: `/plan/${trip.tripId}?share=${trip.shareToken}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default plannerRouter;
