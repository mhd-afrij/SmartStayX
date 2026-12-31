// travelController.js — Authenticated SmartStayX Travel Planner CRUD, generation, routing & assistant.
import { randomUUID } from 'node:crypto';
import TripItinerary from '../models/TripItinerary.js';
import Destination from '../models/Destination.js';
import Attraction from '../models/Attraction.js';
import Booking from '../models/Booking.js';
import TravelConversation from '../models/TravelConversation.js';
import { fetchPlaces } from './placesController.js';
import { buildItineraryItems, toStoredItem } from '../services/itineraryPlanner.js';
import { publicBaseUrl } from '../utils/publicUrl.js';

const cleanText = (v, max = 120) => String(v || '').trim().replace(/[^\p{L}\p{N}\s,.'-]/gu, '').slice(0, max);
const escapeRegex = (v) => String(v || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const callAiTravel = async (path, body) => {
  const baseUrl = process.env.AI_SERVICE_URL;
  if (!baseUrl) return null;
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.AI_SERVICE_SECRET) headers['X-AI-Service-Key'] = process.env.AI_SERVICE_SECRET;
  try {
    const res = await fetch(`${String(baseUrl).replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(Number(process.env.AI_SERVICE_TIMEOUT_MS) || 25000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
};

const haversineKm = (a, b) => {
  if (!Number.isFinite(a?.lat) || !Number.isFinite(a?.lng) || !Number.isFinite(b?.lat) || !Number.isFinite(b?.lng)) return 0;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 100) / 100;
};

const resolveHotelContext = async (userId, hotelBookingId) => {
  if (!hotelBookingId) return null;
  const booking = await Booking.findOne({ _id: hotelBookingId, user: userId }).populate('hotel').lean();
  if (!booking || !booking.hotel) return null;
  const coords = booking.hotel.location?.coordinates;
  return {
    bookingId: String(booking._id),
    hotelName: booking.hotel.name || '',
    city: booking.hotel.city || '',
    checkInDate: booking.checkInDate ? new Date(booking.checkInDate).toISOString().slice(0, 10) : '',
    checkOutDate: booking.checkOutDate ? new Date(booking.checkOutDate).toISOString().slice(0, 10) : '',
    verifiedLodgingTotal: Number(booking.totalPrice) || 0,
    hotelLat: Array.isArray(coords) && coords.length === 2 ? Number(coords[1]) : null,
    hotelLng: Array.isArray(coords) && coords.length === 2 ? Number(coords[0]) : null,
  };
};

export const createTrip = async (req, res) => {
  try {
    const user = req.user?._id;
    const destination = cleanText(req.body.destination);
    if (!destination) return res.status(400).json({ success: false, message: 'destination is required' });
    const hotelCtx = await resolveHotelContext(user, req.body.hotelBookingId);
    const tripId = cleanText(req.body.tripId, 120) || `trip-${randomUUID()}`;
    const trip = await TripItinerary.create({
      user,
      tripId,
      title: cleanText(req.body.title) || `${destination} Trip`,
      destination,
      origin: cleanText(req.body.origin) || hotelCtx?.hotelName || '',
      hotelBookingId: hotelCtx ? hotelCtx.bookingId : undefined,
      startDate: String(req.body.startDate || hotelCtx?.checkInDate || '').slice(0, 10),
      endDate: String(req.body.endDate || hotelCtx?.checkOutDate || '').slice(0, 10),
      travelers: {
        adults: Math.max(1, Math.min(Number(req.body.travelers?.adults || 2), 20)),
        children: Math.max(0, Math.min(Number(req.body.travelers?.children || 0), 20)),
      },
      preferences: {
        interests: Array.isArray(req.body.preferences?.interests) ? req.body.preferences.interests.slice(0, 12) : [],
        travelStyle: cleanText(req.body.preferences?.travelStyle || 'balanced', 32),
        transportPreference: cleanText(req.body.preferences?.transportPreference || 'drive', 32),
      },
      budget: {
        total: Math.max(0, Number(req.body.budget?.total || 0)),
        currency: cleanText(req.body.budget?.currency || 'USD', 8) || 'USD',
        accommodation: hotelCtx ? hotelCtx.verifiedLodgingTotal : Math.max(0, Number(req.body.budget?.accommodation || 0)),
        food: Math.max(0, Number(req.body.budget?.food || 0)),
        activities: Math.max(0, Number(req.body.budget?.activities || 0)),
        transportation: Math.max(0, Number(req.body.budget?.transportation || 0)),
      },
      items: [],
    });
    res.status(201).json({ success: true, trip, hotelContext: hotelCtx });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const listTrips = async (req, res) => {
  try {
    const trips = await TripItinerary.find({ user: req.user?._id }).sort({ updatedAt: -1 }).limit(30).lean();
    res.json({ success: true, trips });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, trips: [] });
  }
};

export const getTrip = async (req, res) => {
  try {
    const trip = await TripItinerary.findOne({ user: req.user?._id, tripId: String(req.params.tripId) }).lean();
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    const conversation = await TravelConversation.findOne({ userId: req.user?._id, tripId: trip.tripId }).lean();
    res.json({ success: true, trip, conversation: conversation?.messages || [] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateTrip = async (req, res) => {
  try {
    const update = {};
    if (req.body.title !== undefined) update.title = cleanText(req.body.title);
    if (req.body.destination !== undefined) update.destination = cleanText(req.body.destination);
    if (req.body.startDate !== undefined) update.startDate = String(req.body.startDate).slice(0, 10);
    if (req.body.endDate !== undefined) update.endDate = String(req.body.endDate).slice(0, 10);
    if (req.body.status !== undefined) update.status = cleanText(req.body.status, 20);
    if (Array.isArray(req.body.items)) update.items = req.body.items.map(toStoredItem);
    const trip = await TripItinerary.findOneAndUpdate(
      { user: req.user?._id, tripId: String(req.params.tripId) },
      { $set: update },
      { new: true, runValidators: true }
    ).lean();
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    res.json({ success: true, trip });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteTrip = async (req, res) => {
  try {
    const deleted = await TripItinerary.findOneAndDelete({ user: req.user?._id, tripId: String(req.params.tripId) });
    if (!deleted) return res.status(404).json({ success: false, message: 'Trip not found' });
    await TravelConversation.deleteOne({ userId: req.user?._id, tripId: String(req.params.tripId) });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const generateTripItinerary = async (req, res) => {
  try {
    const user = req.user?._id;
    const trip = await TripItinerary.findOne({ user, tripId: String(req.params.tripId) });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    const hotelCtx = await resolveHotelContext(user, trip.hotelBookingId);
    const destination = cleanText(req.body.destination || trip.destination);
    const days = Math.max(1, Math.min(Number(req.body.days || 3), 14));
    const baseUrl = publicBaseUrl(req);

    const [attractionsPayload, restaurantsPayload] = await Promise.all([
      fetchPlaces({ type: 'tourist_attraction', radius: 5000, queryValue: `tourist attractions in ${destination}`, baseUrl }),
      fetchPlaces({ type: 'restaurant', radius: 3000, queryValue: `restaurants in ${destination}`, baseUrl }),
    ]);

    const attractions = attractionsPayload.results || [];
    const restaurants = restaurantsPayload.results || [];
    if (!attractions.length && !restaurants.length) {
      return res.json({ success: false, message: 'Destination data is unavailable', trip });
    }

    const aiPayload = await callAiTravel('/ai/travel/itinerary/generate', {
      destination,
      start_date: trip.startDate || '',
      end_date: trip.endDate || '',
      days,
      adults: trip.travelers?.adults || 2,
      children: trip.travelers?.children || 0,
      interests: trip.preferences?.interests || [],
      travel_style: trip.preferences?.travelStyle || 'balanced',
      transport_preference: trip.preferences?.transportPreference || 'drive',
      budget_total: trip.budget?.total || 0,
      currency: trip.budget?.currency || 'USD',
      verified_lodging_total: hotelCtx?.verifiedLodgingTotal || 0,
      hotel_name: hotelCtx?.hotelName || '',
      hotel_lat: hotelCtx?.hotelLat,
      hotel_lng: hotelCtx?.hotelLng,
      attractions: [...attractions, ...restaurants].map((p) => ({
        name: p.name,
        address: p.address || '',
        placeId: p.placeId || '',
        category: p.type || 'attraction',
        rating: Number(p.rating) || 0,
        photoUrl: p.photoUrl || '',
        lat: Number.isFinite(Number(p.lat)) ? Number(p.lat) : null,
        lng: Number.isFinite(Number(p.lng)) ? Number(p.lng) : null,
        externalSource: p.source || 'google',
        verificationStatus: 'verified',
      })),
    });

    const items = aiPayload?.items?.length
      ? aiPayload.items
      : buildItineraryItems({ attractions, restaurants, days, startDate: trip.startDate }).map(toStoredItem);

    trip.items = items;
    await trip.save();
    res.json({ success: true, trip, budget: aiPayload?.budget || null, hotelContext: hotelCtx });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const addTripActivity = async (req, res) => {
  try {
    const trip = await TripItinerary.findOne({ user: req.user?._id, tripId: String(req.params.tripId) });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    const item = toStoredItem({ ...req.body, type: req.body.type || 'attraction', title: req.body.title || 'Custom Activity' });
    trip.items.push(item);
    await trip.save();
    res.status(201).json({ success: true, trip });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateTripActivity = async (req, res) => {
  try {
    const trip = await TripItinerary.findOne({ user: req.user?._id, tripId: String(req.params.tripId) });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    const act = trip.items.id(req.params.activityId);
    if (!act) return res.status(404).json({ success: false, message: 'Activity not found' });
    ['title', 'notes', 'time', 'slot', 'day', 'durationMinutes', 'estimatedCost', 'order'].forEach((k) => {
      if (req.body[k] !== undefined) act[k] = req.body[k];
    });
    await trip.save();
    res.json({ success: true, trip });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteTripActivity = async (req, res) => {
  try {
    const trip = await TripItinerary.findOne({ user: req.user?._id, tripId: String(req.params.tripId) });
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    trip.items.pull({ _id: req.params.activityId });
    await trip.save();
    res.json({ success: true, trip });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const listTravelDestinations = async (_req, res) => {
  try {
    const destinations = await Destination.find().sort({ featured: -1, name: 1 }).limit(30).lean();
    res.json({ success: true, destinations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, destinations: [] });
  }
};

export const listTravelAttractions = async (req, res) => {
  try {
    const destination = cleanText(req.query.destination);
    const filter = destination ? { destination: new RegExp(escapeRegex(destination), 'i') } : {};
    const attractions = await Attraction.find(filter).limit(30).lean();
    res.json({ success: true, attractions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, attractions: [] });
  }
};

export const getTravelRoutes = async (req, res) => {
  try {
    const lat1 = Number(req.query.fromLat);
    const lng1 = Number(req.query.fromLng);
    const lat2 = Number(req.query.toLat);
    const lng2 = Number(req.query.toLng);
    const distanceKm = haversineKm({ lat: lat1, lng: lng1 }, { lat: lat2, lng: lng2 });
    const durationMinutes = distanceKm > 0 ? Math.max(5, Math.round(distanceKm * 2.5)) : 0;
    res.json({ success: true, distanceKm, durationMinutes, mode: String(req.query.mode || 'drive'), isEstimate: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const chatWithTravelAssistant = async (req, res) => {
  try {
    const userId = req.user?._id;
    const tripId = cleanText(req.body.tripId, 120);
    const message = String(req.body.message || '').trim().slice(0, 1000);
    if (!message) return res.status(400).json({ success: false, message: 'message is required' });

    const trip = tripId ? await TripItinerary.findOne({ user: userId, tripId }) : null;
    if (tripId && !trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    const aiRes = await callAiTravel('/ai/travel/assistant/chat', {
      message,
      trip_id: trip?.tripId || '',
      destination: trip?.destination || cleanText(req.body.destination),
      items: trip?.items || [],
      interests: trip?.preferences?.interests || [],
      budget_total: trip?.budget?.total || 0,
      currency: trip?.budget?.currency || 'USD',
      locale: String(req.body.locale || 'en'),
    });

    const reply = aiRes?.reply || 'Travel assistant is ready. Try asking to relax a day, reorder stops, or explain the route.';
    if (trip && aiRes?.mutated && Array.isArray(aiRes.updated_items)) {
      trip.items = aiRes.updated_items;
      await trip.save();
    }

    if (trip) {
      await TravelConversation.findOneAndUpdate(
        { userId, tripId: trip.tripId },
        {
          $push: {
            messages: {
              $each: [
                { role: 'user', content: message },
                { role: 'assistant', content: reply, actionSummary: aiRes?.action || 'none' },
              ],
            },
          },
        },
        { upsert: true }
      );
    }

    res.json({
      success: true,
      reply,
      mutated: Boolean(aiRes?.mutated),
      action: aiRes?.action || 'none',
      trip: trip || null,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
