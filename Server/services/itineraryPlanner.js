// itineraryPlanner.js — Pure planning helpers. Only real places supplied by the places API become itinerary items.

const TIMINGS = [
  { slot: 'morning', time: '09:00', durationMinutes: 120, kind: 'attraction' },
  { slot: 'late-morning', time: '11:30', durationMinutes: 90, kind: 'attraction' },
  { slot: 'lunch', time: '13:00', durationMinutes: 75, kind: 'restaurant' },
  { slot: 'afternoon', time: '15:30', durationMinutes: 120, kind: 'attraction' },
  { slot: 'evening', time: '19:00', durationMinutes: 90, kind: 'restaurant' },
];

const round = (value) => Math.round(Number(value) * 100) / 100;

export const haversineKm = (a = {}, b = {}) => {
  if (!Number.isFinite(a.lat) || !Number.isFinite(a.lng) || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) {
    return Number.POSITIVE_INFINITY; // unknown coordinates sort last
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

// orderByProximity — greedy nearest-neighbour walk so a day's stops are geographically sensible.
export const orderByProximity = (items = []) => {
  const remaining = items.filter(Boolean).map((item) => ({ ...item }));
  if (remaining.length < 2) return remaining;
  remaining.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  const ordered = [remaining.shift()];
  while (remaining.length) {
    const last = ordered[ordered.length - 1];
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    remaining.forEach((candidate, index) => {
      const distance = haversineKm(last, candidate);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });
    ordered.push(remaining.splice(bestIndex, 1)[0]);
  }
  return ordered;
};

export const normalizePlace = (place = {}, type = 'attraction') => ({
  type,
  title: String(place.name || '').trim(),
  address: String(place.address || '').trim(),
  placeId: String(place.placeId || ''),
  rating: Number(place.rating) || 0,
  photoUrl: String(place.photoUrl || ''),
  lat: Number.isFinite(Number(place.lat)) ? Number(place.lat) : undefined,
  lng: Number.isFinite(Number(place.lng)) ? Number(place.lng) : undefined,
  notes: '',
});

const chunkByDay = (items, days) => {
  const pools = Array.from({ length: days }, () => []);
  items.forEach((item, index) => pools[index % days].push(item));
  return pools.map((pool) => orderByProximity(pool));
};

const dayDate = (startDate, dayIndex) => {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(String(startDate || '')) ? new Date(`${startDate}T00:00:00Z`) : new Date();
  base.setUTCDate(base.getUTCDate() + dayIndex);
  return base.toISOString().slice(0, 10);
};

// buildItineraryItems — deterministic day/slot assignment using only supplied real places.
export const buildItineraryItems = ({ attractions = [], restaurants = [], days = 1, startDate = '' }) => {
  const dayCount = Math.max(1, Math.min(Math.floor(Number(days) || 1), 14));
  const attractionPools = chunkByDay(attractions.map((p) => normalizePlace(p, 'attraction')).filter((p) => p.title), dayCount);
  const restaurantPools = chunkByDay(restaurants.map((p) => normalizePlace(p, 'restaurant')).filter((p) => p.title), dayCount);
  const items = [];

  for (let dayIndex = 0; dayIndex < dayCount; dayIndex += 1) {
    const attractionsLeft = [...attractionPools[dayIndex]];
    const restaurantsLeft = [...restaurantPools[dayIndex]];

    TIMINGS.forEach((timing) => {
      const pool = timing.kind === 'restaurant' ? restaurantsLeft : attractionsLeft;
      const place = pool.shift();
      if (!place) return;
      items.push({
        ...place,
        day: dayIndex + 1,
        date: dayDate(startDate, dayIndex),
        slot: timing.slot,
        time: timing.time,
        durationMinutes: timing.durationMinutes,
        type: place.type,
      });
    });
  }

  return items;
};

export const summarizeDays = (items = [], days = 1) => {
  const summary = [];
  for (let day = 1; day <= Math.max(1, Number(days) || 1); day += 1) {
    const stops = items.filter((item) => item.day === day);
    if (stops.length) summary.push({ day, stops: stops.length, first: stops[0].time, last: stops[stops.length - 1].time });
  }
  return summary;
};

const coordinate = (value) => (value === '' || value === null || value === undefined ? NaN : Number(value));

export const toStoredItem = (item) => {
  const lat = coordinate(item.lat);
  const lng = coordinate(item.lng);
  return {
    type: item.type || 'attraction',
    title: String(item.title || '').slice(0, 200),
    address: String(item.address || '').slice(0, 300),
    day: Number(item.day) || 1,
    date: String(item.date || '').slice(0, 10),
    slot: String(item.slot || '').slice(0, 30),
    time: String(item.time || '').slice(0, 5),
    durationMinutes: Number(item.durationMinutes) || 0,
    notes: String(item.notes || '').slice(0, 500),
    placeId: String(item.placeId || '').slice(0, 200),
    rating: Number(item.rating) || 0,
    photoUrl: String(item.photoUrl || '').slice(0, 1000),
    ...(Number.isFinite(lat) ? { lat: round(lat) } : {}),
    ...(Number.isFinite(lng) ? { lng: round(lng) } : {}),
  };
};
