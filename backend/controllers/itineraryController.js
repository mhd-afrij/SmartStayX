// itineraryController.js — Server-side itinerary generation and saved-trip CRUD.
import { randomUUID } from 'node:crypto';
import TripItinerary from '../models/TripItinerary.js';
import { fetchPlaces } from './placesController.js';
import { buildItineraryItems, summarizeDays, toStoredItem } from '../services/itineraryPlanner.js';
import { askItineraryNotes, normalizeLocale } from '../services/aiService.js';

const ownTrip = (req) => ({ user: req.user?._id, tripId: String(req.params.tripId || '').slice(0, 120) });

const cleanDestination = (value) => String(value || '').trim().replace(/[^\p{L}\p{N}\s,.'-]/gu, '').slice(0, 120);

export const listItineraries = async (req, res) => {
  try {
    const itineraries = await TripItinerary.find({ user: req.user?._id })
      .sort({ updatedAt: -1 })
      .limit(30)
      .lean();
    res.json({ success: true, itineraries });
  } catch (error) {
    res.json({ success: false, message: error.message, itineraries: [] });
  }
};

// generateItinerary — places come from the authorized Google Places proxy; AI only adds optional day notes.
export const generateItinerary = async (req, res) => {
  try {
    const destination = cleanDestination(req.body.destination || req.body.city);
    const days = Math.max(1, Math.min(Math.floor(Number(req.body.days) || 1), 14));
    const startDate = String(req.body.startDate || '').slice(0, 10);
    const locale = normalizeLocale(req.body.locale);
    const tripId = String(req.body.tripId || '').trim().slice(0, 120) || `trip-${randomUUID()}`;

    if (!destination) return res.json({ success: false, message: 'destination is required' });

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const [attractionsPayload, restaurantsPayload] = await Promise.all([
      fetchPlaces({ type: 'tourist_attraction', radius: 5000, queryValue: `tourist attractions in ${destination}`, baseUrl }),
      fetchPlaces({ type: 'restaurant', radius: 3000, queryValue: `restaurants in ${destination}`, baseUrl }),
    ]);

    const attractions = attractionsPayload.results || [];
    const restaurants = restaurantsPayload.results || [];
    if (!attractions.length && !restaurants.length) {
      return res.json({
        success: false,
        message: attractionsPayload.message || restaurantsPayload.message || 'Destination data is unavailable',
        itinerary: null,
      });
    }

    let items = buildItineraryItems({ attractions, restaurants, days, startDate });
    const summary = summarizeDays(items, days);

    // Optional LLM enrichment — it can only write notes for days that already contain real places.
    const llmText = await askItineraryNotes({
      prompt: `Write one short daily note for a ${days}-day trip to ${destination}. Days: ${JSON.stringify(summary)}`,
      context: JSON.stringify(items.map((i) => ({ day: i.day, title: i.title, time: i.time }))),
      locale,
    });
    if (llmText) {
      try {
        const parsed = JSON.parse(llmText);
        const notesByDay = new Map((parsed.days || []).map((d) => [Number(d.day), String(d.summary || '').slice(0, 200)]));
        items = items.map((item) => ({ ...item, notes: notesByDay.get(item.day) || item.notes }));
      } catch {
        // Keep the real-place plan unchanged when the model returns non-JSON.
      }
    }

    const storedItems = items.map(toStoredItem);
    const itinerary = await TripItinerary.findOneAndUpdate(
      { user: req.user?._id, tripId },
      {
        $set: {
          title: req.body.title ? String(req.body.title).slice(0, 120) : `${destination} itinerary`,
          destination,
          origin: String(req.body.origin || '').slice(0, 120),
          items: storedItems,
        },
        $setOnInsert: { user: req.user?._id, tripId },
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    res.json({
      success: true,
      itinerary,
      days: summarizeDays(storedItems, days),
      source: attractionsPayload.source === 'google' || restaurantsPayload.source === 'google' ? 'google' : 'unavailable',
    });
  } catch (error) {
    res.json({ success: false, message: error.message, itinerary: null });
  }
};

export const updateItinerary = async (req, res) => {
  try {
    const update = {};
    if (req.body.title !== undefined) update.title = String(req.body.title).slice(0, 120);
    if (req.body.destination !== undefined) update.destination = cleanDestination(req.body.destination);
    if (Array.isArray(req.body.items)) {
      update.items = req.body.items.slice(0, 200).map(toStoredItem).filter((item) => item.title);
    }

    const itinerary = await TripItinerary.findOneAndUpdate(
      ownTrip(req),
      { $set: update },
      { new: true, runValidators: true }
    ).lean();

    if (!itinerary) return res.json({ success: false, message: 'Itinerary not found' });
    res.json({ success: true, itinerary });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

export const deleteItinerary = async (req, res) => {
  try {
    const result = await TripItinerary.deleteOne(ownTrip(req));
    res.json({ success: result.deletedCount > 0, message: result.deletedCount > 0 ? 'Itinerary deleted' : 'Itinerary not found' });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

export const deleteItineraryItem = async (req, res) => {
  try {
    const itinerary = await TripItinerary.findOneAndUpdate(
      ownTrip(req),
      { $pull: { items: { _id: String(req.params.itemId || '') } } },
      { new: true }
    ).lean();
    if (!itinerary) return res.json({ success: false, message: 'Itinerary not found' });
    res.json({ success: true, itinerary });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};
