// plannerService.js — Brief parsing, cached Places/OSM search, candidate-validated itinerary generation & sharing.
import { randomUUID } from 'node:crypto';
import getRedis from '../../utils/redisClient.js';
import Destination from '../../models/Destination.js';
import Attraction from '../../models/Attraction.js';
import Hotel from '../../models/Hotel.js';
import TripItinerary from '../../models/TripItinerary.js';
import { fetchPlaces } from '../placesControllerShim.js';

const memCache = new Map();
const CACHE_TTL_SEC = 1800;

const roundCoord = (n) => (Number.isFinite(Number(n)) ? Math.round(Number(n) * 100) / 100 : '');

const cacheKey = ({ destination, category, bounds, baseUrl = '' }) => {
  const b = bounds
    ? `${roundCoord(bounds.south)},${roundCoord(bounds.west)},${roundCoord(bounds.north)},${roundCoord(bounds.east)}`
    : 'none';
  return `planner:places:${String(destination || '').toLowerCase().trim()}:${category || 'all'}:${b}:${baseUrl}`;
};

const readCache = async (key) => {
  try {
    const redis = await getRedis?.();
    if (redis) {
      const raw = await redis.get(key);
      if (raw) return JSON.parse(raw);
    }
  } catch { /* fallback to memCache */ }
  const hit = memCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.val;
  return null;
};

const writeCache = async (key, val) => {
  memCache.set(key, { val, exp: Date.now() + CACHE_TTL_SEC * 1000 });
  try {
    const redis = await getRedis?.();
    if (redis) await redis.set(key, JSON.stringify(val), { EX: CACHE_TTL_SEC });
  } catch { /* non-blocking */ }
};

export const parseTripBrief = (text = '', userPrefs = {}) => {
  const raw = String(text || '').trim();
  const lower = raw.toLowerCase();

  const daysMatch = lower.match(/\b(\d{1,2})\s*(days?|nights?)\b/);
  const days = daysMatch ? Math.max(1, Math.min(14, Number(daysMatch[1]))) : Number(userPrefs.days) || null;

  let destination = String(userPrefs.destination || '').trim();
  if (!destination) {
    const inMatch = raw.match(/\b(?:in|to|visit(?:ing)?)\s+([A-Z][a-zA-Z\s-]{1,40}?)(?=\s+(?:with|for|on|under|mid|budget|luxury|,|$))/);
    if (inMatch) destination = inMatch[1].trim();
  }

  let travelers = Number(userPrefs.travelers) || 2;
  if (/\b(solo|alone|myself)\b/.test(lower)) travelers = 1;
  else if (/\b(partner|couple|wife|husband)\b/.test(lower)) travelers = 2;
  else {
    const paxMatch = lower.match(/\b(\d{1,2})\s*(people|guests|travelers|adults|friends)\b/);
    if (paxMatch) travelers = Math.max(1, Math.min(20, Number(paxMatch[1])));
  }

  let budgetTier = userPrefs.budgetTier || 'mid';
  if (/\b(luxury|high-end|5\s*star)\b/.test(lower)) budgetTier = 'luxury';
  else if (/\b(mid[\s-]?budget|moderate|medium)\b/.test(lower)) budgetTier = 'mid';
  else if (/\b(budget|cheap|backpack|affordable)\b/.test(lower)) budgetTier = 'budget';

  let pace = userPrefs.pace || 'balanced';
  if (/\b(relax|relaxed|slow|chill)\b/.test(lower)) pace = 'relaxed';
  else if (/\b(packed|intense|fast|adventure)\b/.test(lower)) pace = 'packed';

  const interestKeywords = ['food', 'temples', 'culture', 'nature', 'beaches', 'history', 'shopping', 'nightlife', 'family'];
  const interests = Array.from(
    new Set([
      ...(Array.isArray(userPrefs.interests) ? userPrefs.interests : []),
      ...interestKeywords.filter((k) => lower.includes(k)),
    ])
  );

  const missingFields = [];
  const questions = [];
  if (!destination) {
    missingFields.push('destination');
    questions.push('Which city or region would you like to visit?');
  }
  if (!days) {
    missingFields.push('days');
    questions.push('How many days are you planning for this trip?');
  }

  return {
    destination,
    days: days || 3,
    travelers,
    budgetTier,
    pace,
    interests,
    missingFields,
    questions,
  };
};

const fetchNominatim = async (query, limit = 8) => {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&limit=${limit}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SmartStayX-Planner/1.0' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const rows = await res.json();
    return (Array.isArray(rows) ? rows : []).map((r) => ({
      placeId: `osm:${r.osm_type || 'n'}:${r.osm_id || r.place_id}`,
      name: String(r.display_name || '').split(',')[0].trim(),
      address: String(r.display_name || ''),
      category: r.type || 'attraction',
      lat: Number(r.lat),
      lng: Number(r.lon),
      source: 'osm',
    }));
  } catch {
    return [];
  }
};

const escapeRegex = (v) => String(v || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const autocompleteDestinations = async (query = '') => {
  const q = String(query || '').trim();
  const rx = q ? new RegExp(escapeRegex(q), 'i') : null;
  const [dbRows, hotelRows] = await Promise.all([
    Destination.find(rx ? { name: rx } : {}).sort({ featured: -1, name: 1 }).limit(8).lean(),
    Hotel.find(
      rx
        ? { approvalStatus: 'approved', $or: [{ city: rx }, { destination: rx }, { country: rx }, { name: rx }] }
        : { approvalStatus: 'approved' }
    )
      .select('city country destination image location rating')
      .limit(20)
      .lean(),
  ]);

  const mappedDb = dbRows.map((d) => ({
    id: String(d._id),
    name: d.name,
    country: d.country || '',
    description: d.description || '',
    image: d.image || '',
    source: 'db',
  }));

  const seen = new Set(mappedDb.map((d) => d.name.toLowerCase()));
  for (const h of hotelRows) {
    const cityName = String(h.city || h.destination || '').trim();
    if (!cityName || seen.has(cityName.toLowerCase())) continue;
    seen.add(cityName.toLowerCase());
    const coords = h.location?.coordinates;
    mappedDb.push({
      id: `hotel-area:${cityName.toLowerCase()}`,
      name: cityName,
      country: h.country || '',
      description: `SmartStayX stays in ${cityName}`,
      image: h.image || '',
      lat: Array.isArray(coords) && coords.length === 2 ? Number(coords[1]) : undefined,
      lng: Array.isArray(coords) && coords.length === 2 ? Number(coords[0]) : undefined,
      source: 'smartstayx-hotel',
    });
  }

  if (!q || mappedDb.length >= 4) return mappedDb.slice(0, 8);
  const osmRows = await fetchNominatim(q, 5);
  for (const r of osmRows) {
    if (r.name && !seen.has(r.name.toLowerCase())) {
      seen.add(r.name.toLowerCase());
      mappedDb.push({ id: r.placeId, name: r.name, country: '', description: r.address, lat: r.lat, lng: r.lng, source: 'osm' });
    }
  }
  return mappedDb.slice(0, 8);
};

export const searchPlaces = async ({ destination = '', category = 'attraction', bounds = null, limit = 12, baseUrl = '' }) => {
  const key = cacheKey({ destination, category, bounds, baseUrl });
  const cached = await readCache(key);
  if (cached) return { results: cached, cached: true };

  let results = [];
  if ((process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_API_KEY) && destination) {
    const type = category === 'food' || category === 'restaurant' ? 'restaurant' : 'tourist_attraction';
    const payload = await fetchPlaces({
      type,
      radius: 5000,
      queryValue: `${type === 'restaurant' ? 'restaurants' : 'tourist attractions'} in ${destination}`,
      baseUrl,
    });
    results = (payload.results || []).map((p) => ({
      placeId: p.placeId || `gp:${p.name}`,
      name: p.name,
      address: p.address || '',
      category: category === 'food' ? 'restaurant' : 'attraction',
      rating: Number(p.rating) || 0,
      photoUrl: p.photoUrl || '',
      lat: Number.isFinite(Number(p.lat)) ? Number(p.lat) : null,
      lng: Number.isFinite(Number(p.lng)) ? Number(p.lng) : null,
      source: 'google',
    }));
  }

  if (!results.length && destination) {
    const dbAttractions = await Attraction.find({ destination: new RegExp(escapeRegex(destination), 'i') }).limit(limit).lean();
    results = dbAttractions.map((a) => ({
      placeId: a.placeId || `att:${a._id}`,
      name: a.name,
      address: a.address || '',
      category: a.categories?.[0] || 'attraction',
      lat: a.coordinates?.lat ?? null,
      lng: a.coordinates?.lng ?? null,
      source: 'db',
    }));
  }

  if (!results.length && destination) {
    const osmQuery = category === 'food' ? `restaurants in ${destination}` : `attractions in ${destination}`;
    results = await fetchNominatim(osmQuery, limit);
  }

  const trimmed = results.slice(0, limit);
  if (trimmed.length) await writeCache(key, trimmed);
  return { results: trimmed, cached: false };
};

const SLOTS_BY_PACE = {
  relaxed: ['09:30', '14:30'],
  balanced: ['09:00', '11:30', '13:30', '16:00'],
  packed: ['08:30', '10:30', '12:30', '15:00', '18:00'],
};

// Strictly validates every generated item against real candidate placeIds so the LLM can never invent places.
export const generateItineraryFromCandidates = (brief, candidates = []) => {
  const candidateMap = new Map(candidates.filter((c) => c?.placeId).map((c) => [String(c.placeId), c]));
  if (!candidateMap.size) return [];

  const days = Math.max(1, Math.min(14, Number(brief.days) || 3));
  const times = SLOTS_BY_PACE[brief.pace] || SLOTS_BY_PACE.balanced;
  const pool = Array.from(candidateMap.values());
  const items = [];
  let idx = 0;

  for (let day = 1; day <= days; day += 1) {
    for (let slotIdx = 0; slotIdx < times.length; slotIdx += 1) {
      if (idx >= pool.length) break;
      const place = pool[idx++];
      if (!candidateMap.has(String(place.placeId))) continue;
      items.push({
        day,
        order: slotIdx,
        placeId: String(place.placeId),
        title: place.name,
        address: place.address || '',
        type: place.category === 'restaurant' ? 'restaurant' : 'attraction',
        time: times[slotIdx],
        durationMinutes: 90,
        lat: place.lat,
        lng: place.lng,
        photoUrl: place.photoUrl || '',
        rating: Number(place.rating) || 0,
        source: 'ai',
        externalSource: place.source || 'google',
        verificationStatus: 'verified',
      });
    }
  }
  return items;
};

export const validateGeneratedAgainstCandidates = (generatedItems = [], candidates = []) => {
  const allowedIds = new Set(candidates.map((c) => String(c.placeId)));
  return generatedItems.filter((item) => item?.placeId && allowedIds.has(String(item.placeId)));
};

export const regenerateDayPreservingPinned = (existingItems = [], dayIndex, candidates = [], pace = 'balanced') => {
  const targetDay = Number(dayIndex) || 1;
  const otherDays = existingItems.filter((i) => Number(i.day) !== targetDay);
  const userPinned = existingItems.filter((i) => Number(i.day) === targetDay && i.source === 'user');
  const usedIds = new Set([...otherDays, ...userPinned].map((i) => String(i.placeId)));

  const freshPool = candidates.filter((c) => c?.placeId && !usedIds.has(String(c.placeId)));
  const times = SLOTS_BY_PACE[pace] || SLOTS_BY_PACE.balanced;
  const needed = Math.max(0, times.length - userPinned.length);

  const additions = freshPool.slice(0, needed).map((place, idx) => ({
    day: targetDay,
    order: userPinned.length + idx,
    placeId: String(place.placeId),
    title: place.name,
    address: place.address || '',
    type: place.category === 'restaurant' ? 'restaurant' : 'attraction',
    time: times[Math.min(userPinned.length + idx, times.length - 1)],
    durationMinutes: 90,
    lat: place.lat,
    lng: place.lng,
    source: 'ai',
    externalSource: place.source || 'google',
    verificationStatus: 'verified',
  }));

  return [...otherDays, ...userPinned, ...additions].sort((a, b) => a.day - b.day || String(a.time).localeCompare(String(b.time)));
};

export const createOrGetShareToken = async (userId, tripId) => {
  const trip = await TripItinerary.findOne({ user: userId, tripId });
  if (!trip) return null;
  if (!trip.shareToken) {
    trip.shareToken = randomUUID();
    await trip.save();
  }
  return trip;
};
