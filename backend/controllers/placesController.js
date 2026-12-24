// placesController.js — Nearby places search via external APIs
import TripItinerary from "../models/TripItinerary.js";
import getRedis from "../utils/redisClient.js";

// Google Places API integration: attractions, restaurants, routes, and trip itineraries.
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const CACHE_TTL = 300;

// Read cached places data from Redis
const getCache = async (key) => {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const cached = await redis.get(`places:${key}`);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
};

// Cache places data in Redis with TTL
const setCache = async (key, value) => {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(`places:${key}`, JSON.stringify(value), "EX", CACHE_TTL);
  } catch {
    // best-effort
  }
};

// Extract lat/lng or destination string from query parameters
const readQueryLocation = (query) => {
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng);
  return {
    hasCoordinates,
    lat,
    lng,
    destination: String(query.destination || query.query || query.place || "").trim(),
  };
};

// Photos go through our proxy so the billable Google key never reaches the browser.
const extractPhotoUrl = (place, baseUrl = "") => {
  const ref = place?.photos?.[0]?.photo_reference;
  if (!ref || !GOOGLE_API_KEY || !baseUrl) return "";
  return `${baseUrl}/api/places/photo?ref=${encodeURIComponent(ref)}`;
};

// Normalize Google Places API result into a consistent format
const normalizePlace = (place, baseUrl = "") => ({
  placeId: place.place_id,
  name: place.name,
  address: place.vicinity || place.formatted_address || "",
  rating: place.rating || 0,
  userRatingsTotal: place.user_ratings_total || 0,
  lat: place.geometry?.location?.lat,
  lng: place.geometry?.location?.lng,
  types: place.types || [],
  openNow: place.opening_hours?.open_now ?? null,
  photoUrl: extractPhotoUrl(place, baseUrl),
});

// Streams a Google Place photo without exposing the API key to the client.
export const getPlacePhoto = async (req, res) => {
  const ref = String(req.query.ref || "").trim();
  if (!/^[A-Za-z0-9_-]{1,512}$/.test(ref)) {
    return res.status(400).json({ success: false, message: "Invalid photo reference" });
  }
  if (!GOOGLE_API_KEY) return res.status(503).end();

  try {
    const url = new URL("https://maps.googleapis.com/maps/api/place/photo");
    url.searchParams.set("maxwidth", "900");
    url.searchParams.set("photo_reference", ref);
    url.searchParams.set("key", GOOGLE_API_KEY);

    const response = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.startsWith("image/")) return res.status(502).end();

    res.set("Content-Type", contentType);
    res.set("Cache-Control", "public, max-age=86400");
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.status(502).end();
  }
};

// Fetch places from Google Places API (text or nearby search) with caching
export const fetchPlaces = async ({ type, radius, queryValue, lat, lng, baseUrl = "" }) => {
  if (!GOOGLE_API_KEY) {
    return { source: "missing_key", results: [], message: "GOOGLE_API_KEY is not configured" };
  }

  const cacheKey = `${type}:${radius}:${queryValue || ""}:${lat || ""}:${lng || ""}:${baseUrl}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const endpoint = queryValue
    ? "https://maps.googleapis.com/maps/api/place/textsearch/json"
    : "https://maps.googleapis.com/maps/api/place/nearbysearch/json";

  const params = queryValue
    ? { query: queryValue, key: GOOGLE_API_KEY }
    : { location: `${lat},${lng}`, radius, type, key: GOOGLE_API_KEY };

  const url = new URL(endpoint);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return { source: 'unavailable', results: [], message: 'Places provider unavailable' };
  const data = await response.json();
  if (data?.status && !['OK', 'ZERO_RESULTS'].includes(data.status)) {
    return { source: 'unavailable', results: [], message: data.status };
  }

  const payload = {
    source: 'google',
    results: Array.isArray(data.results) ? data.results.map((place) => normalizePlace(place, baseUrl)) : [],
  };

  await setCache(cacheKey, payload);
  return payload;
};

// Get nearby tourist attractions by coordinates or destination name
export const getAttractions = async (req, res) => {
  try {
    const location = readQueryLocation(req.query);
    const queryValue = location.hasCoordinates
      ? null
      : location.destination
        ? `tourist attractions in ${location.destination}`
        : null;

    const payload = await fetchPlaces({
      type: "tourist_attraction",
      radius: 3000,
      queryValue,
      lat: location.lat,
      lng: location.lng,
      baseUrl: publicBaseUrl(req),
    });

    res.json({
      success: payload.source === "google",
      source: payload.source,
      message: payload.message,
      attractions: payload.results,
    });
  } catch (error) {
    res.json({ success: false, message: "Places service temporarily unavailable", attractions: [] });
  }
};

// Get nearby restaurants by coordinates or destination name
export const getRestaurants = async (req, res) => {
  try {
    const location = readQueryLocation(req.query);
    const queryValue = location.hasCoordinates
      ? null
      : location.destination
        ? `restaurants in ${location.destination}`
        : null;

    const payload = await fetchPlaces({
      type: "restaurant",
      radius: 2000,
      queryValue,
      lat: location.lat,
      lng: location.lng,
      baseUrl: publicBaseUrl(req),
    });

    res.json({
      success: payload.source === "google",
      source: payload.source,
      message: payload.message,
      restaurants: payload.results,
    });
  } catch (error) {
    res.json({ success: false, message: "Places service temporarily unavailable", restaurants: [] });
  }
};

// Get directions/routing between origin and destination via Google Maps
export const getRoute = async (req, res) => {
  try {
    const origin = String(req.query.origin || "").trim();
    const destination = String(req.query.destination || "").trim();

    if (!origin || !destination) {
      return res.json({ success: false, message: "origin and destination are required" });
    }

    if (!GOOGLE_API_KEY) {
      return res.json({ success: false, message: "GOOGLE_API_KEY is not configured", route: null });
    }

    const url = new URL("https://maps.googleapis.com/maps/api/directions/json");
    url.searchParams.set("origin", origin);
    url.searchParams.set("destination", destination);
    url.searchParams.set("key", GOOGLE_API_KEY);

    const response = await fetch(url.toString());
    const data = await response.json();
    const route = data?.routes?.[0] || null;

    res.json({
      success: Boolean(route),
      message: route ? "Route loaded" : data?.status || "No route found",
      route,
      routes: data?.routes || [],
    });
  } catch (error) {
    res.json({ success: false, message: "Places service temporarily unavailable", route: null });
  }
};

// Get a saved trip itinerary by trip ID
export const getItinerary = async (req, res) => {
  try {
    const { tripId } = req.query;
    if (!tripId) {
      return res.json({ success: false, message: "tripId is required" });
    }

    const itinerary = await TripItinerary.findOne({ user: req.user._id, tripId: String(tripId) });
    res.json({ success: true, itinerary: itinerary || null });
  } catch (error) {
    res.json({ success: false, message: "Places service temporarily unavailable" });
  }
};

// Add an item to a trip itinerary or create the itinerary if it doesn't exist
export const upsertItineraryItem = async (req, res) => {
  try {
    const {
      tripId, title, type, day = 1, address = "", notes = "",
      placeId = "", rating = 0, photoUrl = "", lat, lng,
    } = req.body;

    if (!tripId || !title || !type) {
      return res.json({ success: false, message: "tripId, title and type are required" });
    }
    // Reject operator objects / oversized payloads; only plain strings are stored.
    const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
    if ([tripId, title, type].some((v) => typeof v !== "string")) {
      return res.json({ success: false, message: "tripId, title and type must be strings" });
    }
    const safePhotoUrl = /^(https:\/\/|\/api\/places\/photo\?|http:\/\/localhost)/i.test(String(photoUrl)) ? str(photoUrl, 600) : "";

    const itinerary = await TripItinerary.findOneAndUpdate(
      { user: req.user._id, tripId: str(tripId, 120) },
      {
        $setOnInsert: {
          user: req.user._id,
          tripId: str(tripId, 120),
          title: `Trip ${str(tripId, 120)}`,
        },
        $push: {
          items: {
            type: str(type, 40),
            title: str(title, 200),
            address: str(address, 300),
            day: Math.min(30, Math.max(1, Number(day) || 1)),
            notes: str(notes, 1000),
            placeId: str(placeId, 200),
            rating: Math.min(5, Math.max(0, Number(rating) || 0)),
            photoUrl: safePhotoUrl,
            lat: Number.isFinite(Number(lat)) ? Number(lat) : undefined,
            lng: Number.isFinite(Number(lng)) ? Number(lng) : undefined,
          },
        },
      },
      { new: true, upsert: true }
    );

    res.json({ success: true, message: "Itinerary item added", itinerary });
  } catch (error) {
    res.json({ success: false, message: "Places service temporarily unavailable" });
  }
};
