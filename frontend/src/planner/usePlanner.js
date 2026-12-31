import { useState, useEffect, useRef, useCallback } from 'react';
import PlannerService from './PlannerService';

export function usePlanner({ axios, getToken, user, tripIdParam, shareToken }) {
  const [trip, setTrip] = useState(null);
  const [brief, setBrief] = useState({
    destination: 'Kyoto',
    days: 3,
    travelers: 2,
    budgetTier: 'mid',
    pace: 'balanced',
    interests: ['food', 'culture'],
  });
  const [items, setItems] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [placesLimit, setPlacesLimit] = useState(12);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [hotels, setHotels] = useState([]);
  const [recommendedDestinations, setRecommendedDestinations] = useState([]);
  const [destinationsLoading, setDestinationsLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [activeDay, setActiveDay] = useState('all');
  const [readOnly, setReadOnly] = useState(Boolean(shareToken));
  const debounceRef = useRef(null);
  const destinationInitializedRef = useRef(false);

  // Load SmartStayX hotels & curated destinations so the planner focuses on real SmartStayX areas.
  useEffect(() => {
    let active = true;
    (async () => {
      if (active) setDestinationsLoading(true);
      try {
        const [destRows, hotelRows] = await Promise.all([
          PlannerService.listDestinations(axios).catch(() => []),
          PlannerService.listHotels(axios).catch(() => []),
        ]);
        if (!active) return;

        const safeHotels = Array.isArray(hotelRows) ? hotelRows : [];
        const safeDests = Array.isArray(destRows) ? destRows : [];
        setHotels(safeHotels);

        // Aggregate real SmartStayX hotels by city/area (prefer hotels with available rooms)
        const activeInventoryHotels = safeHotels.some((h) => h.availableRooms !== undefined)
          ? safeHotels.filter((h) => Number(h.availableRooms) > 0)
          : safeHotels;
        const areaSource = activeInventoryHotels.length > 0 ? activeInventoryHotels : safeHotels;

        const areaMap = new Map();
        areaSource.forEach((h) => {
          const cityName = String(h.city || h.destination || '').trim();
          if (!cityName) return;
          const key = cityName.toLowerCase();
          const existing = areaMap.get(key);
          const coords = h.location?.coordinates;
          const lat = Array.isArray(coords) && coords.length === 2 ? Number(coords[1]) : undefined;
          const lng = Array.isArray(coords) && coords.length === 2 ? Number(coords[0]) : undefined;
          const ratingVal = Number(h.rating);
          const roomsVal = Number(h.availableRooms) || 0;
          const minPriceVal = Number(h.minPrice);
          const firstType = Array.isArray(h.hotelTypes) && h.hotelTypes[0]
            ? String(h.hotelTypes[0]).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
            : '';

          if (!existing) {
            areaMap.set(key, {
              _id: `area-${key}`,
              name: cityName,
              country: h.country || '',
              hotelCount: '1 hotel',
              _count: 1,
              roomCount: roomsVal,
              minPrice: Number.isFinite(minPriceVal) && minPriceVal > 0 ? minPriceVal : null,
              _ratingSum: Number.isFinite(ratingVal) && ratingVal > 0 ? ratingVal : 0,
              _ratingCount: Number.isFinite(ratingVal) && ratingVal > 0 ? 1 : 0,
              rating: Number.isFinite(ratingVal) && ratingVal > 0 ? Math.round(ratingVal * 10) / 10 : null,
              category: firstType || 'SmartStayX Stay',
              image: h.image || '',
              description: h.description || `Explore SmartStayX stays and attractions in ${cityName}.`,
              featured: true,
              center: lat && lng ? { lat, lng } : undefined,
            });
          } else {
            existing._count += 1;
            existing.hotelCount = `${existing._count} hotels`;
            existing.roomCount += roomsVal;
            if (Number.isFinite(minPriceVal) && minPriceVal > 0) {
              existing.minPrice = existing.minPrice ? Math.min(existing.minPrice, minPriceVal) : minPriceVal;
            }
            if (Number.isFinite(ratingVal) && ratingVal > 0) {
              existing._ratingSum += ratingVal;
              existing._ratingCount += 1;
              existing.rating = Math.round((existing._ratingSum / existing._ratingCount) * 10) / 10;
            }
            if (!existing.category && firstType) existing.category = firstType;
            if (!existing.image && h.image) existing.image = h.image;
            if (!existing.center && lat && lng) existing.center = { lat, lng };
          }
        });

        const destByName = new Map(
          safeDests.map((d) => [String(d.name || '').toLowerCase().trim(), d])
        );

        let mergedRecs = [];
        if (areaMap.size > 0) {
          // Focus Recommended Trips strictly on real SmartStayX hotel areas (no unrelated/duplicate seeded cities)
          mergedRecs = Array.from(areaMap.values()).map((area) => {
            const matchedDest = destByName.get(area.name.toLowerCase());
            return {
              ...area,
              description: matchedDest?.description || area.description,
              temperature: matchedDest?.temperature || '',
              image: area.image || matchedDest?.image || '',
            };
          });
        } else {
          mergedRecs = safeDests;
        }
        setRecommendedDestinations(mergedRecs);

        // Default destination to the first real SmartStayX hotel area on fresh /plan load
        if (!tripIdParam && !shareToken && !destinationInitializedRef.current && areaMap.size > 0) {
          destinationInitializedRef.current = true;
          const firstArea = Array.from(areaMap.values())[0];
          setBrief((prev) => ({
            ...prev,
            destination: firstArea.name,
            center: firstArea.center || prev.center,
          }));
        }
      } catch {
        if (active) setRecommendedDestinations([]);
      } finally {
        if (active) setDestinationsLoading(false);
      }
    })();
    return () => { active = false; };
  }, [axios, tripIdParam, shareToken]);

  // Auto-load real candidate places for the active destination (works before sign-in too).
  useEffect(() => {
    const dest = String(brief.destination || '').trim();
    if (!dest) return;
    let active = true;
    (async () => {
      if (active) setPlacesLoading(true);
      try {
        const [sights, food] = await Promise.all([
          PlannerService.searchPlaces(axios, { destination: dest, category: 'attraction', limit: placesLimit }),
          PlannerService.searchPlaces(axios, { destination: dest, category: 'food', limit: Math.max(6, Math.floor(placesLimit / 2)) }),
        ]);
        if (active) {
          const seenIds = new Set();
          const seenNames = new Set();
          const merged = [...(sights || []), ...(food || [])].filter((p) => {
            const key = String(p?.placeId || '');
            const nameKey = String(p?.name || '').toLowerCase().trim();
            if (!key || !nameKey || seenIds.has(key) || seenNames.has(nameKey)) return false;
            seenIds.add(key);
            seenNames.add(nameKey);
            return true;
          });
          setCandidates(merged);
        }
      } catch {
        // Non-blocking fallback
      } finally {
        if (active) setPlacesLoading(false);
      }
    })();
    return () => { active = false; };
  }, [axios, brief.destination, placesLimit]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (shareToken) {
          const shared = await PlannerService.getSharedTrip(axios, shareToken);
          if (active && shared) {
            setTrip(shared);
            setItems(shared.items || []);
            setBrief((b) => ({ ...b, destination: shared.destination || b.destination }));
            setReadOnly(true);
          }
          return;
        }
        if (tripIdParam && user) {
          const token = await getToken();
          const loaded = await PlannerService.getTrip(axios, token, tripIdParam);
          if (active && loaded) {
            setTrip(loaded);
            setItems(loaded.items || []);
            setBrief((b) => ({
              ...b,
              destination: loaded.destination || b.destination,
              travelers: loaded.travelers?.adults || b.travelers,
              pace: loaded.preferences?.travelStyle || b.pace,
              interests: loaded.preferences?.interests || b.interests,
            }));
          }
        }
      } catch {
        if (active) setError('Could not load trip.');
      }
    })();
    return () => { active = false; };
  }, [axios, getToken, user, tripIdParam, shareToken]);

  const scheduleAutosave = useCallback(
    (nextItems) => {
      if (readOnly || !trip?.tripId || !user) return;
      setSaveState('saving');
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(async () => {
        try {
          const token = await getToken();
          await PlannerService.saveTrip(axios, token, trip.tripId, { items: nextItems });
          setSaveState('saved');
        } catch {
          setSaveState('error');
        }
      }, 600);
    },
    [axios, getToken, readOnly, trip, user]
  );

  const generateFromPrompt = async (promptText) => {
    if (!user) {
      setError('Please sign in to generate and save trips.');
      return null;
    }
    setLoading(true);
    setError('');
    setQuestions([]);
    try {
      const token = await getToken();
      const normalizedBrief = {
        ...brief,
        budgetTier: brief.budgetTier === 'low' ? 'budget' : brief.budgetTier === 'high' ? 'luxury' : brief.budgetTier,
        pace: brief.pace === 'fast-paced' ? 'packed' : brief.pace,
      };
      const res = await PlannerService.generateTrip(axios, token, {
        prompt: promptText,
        brief: normalizedBrief,
        tripId: trip?.tripId,
      });
      if (res?.needsClarification) {
        setQuestions(res.questions || []);
        if (res.brief) setBrief((b) => ({ ...b, ...res.brief }));
        return null;
      }
      if (!res?.success || !res.trip) {
        setError(res?.message || 'Destination data is unavailable.');
        return null;
      }
      setTrip(res.trip);
      setItems(res.trip.items || []);
      setCandidates(res.candidates || []);
      if (res.brief) setBrief((b) => ({ ...b, ...res.brief }));
      setSaveState('saved');
      return res.trip;
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        (err?.code === 'ERR_NETWORK'
          ? 'Could not reach the trip planner service. Please try again.'
          : 'Could not generate itinerary right now.');
      setError(msg);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const quickFillItinerary = () => {
    if (readOnly || !candidates.length) return 0;
    const totalDays = Math.max(1, Math.min(14, Number(brief.days) || 3));
    const perDay = brief.pace === 'relaxed' ? 2 : brief.pace === 'packed' || brief.pace === 'fast-paced' ? 4 : 3;
    const timeSlots = ['09:30', '12:30', '15:30', '18:30'];
    const next = [];
    let idx = 0;
    for (let d = 1; d <= totalDays; d += 1) {
      for (let slot = 0; slot < perDay && idx < candidates.length; slot += 1) {
        const place = candidates[idx++];
        next.push({
          _id: `tmp-${Date.now()}-${d}-${slot}-${Math.random().toString(36).slice(2, 6)}`,
          day: d,
          order: slot,
          placeId: place.placeId,
          title: place.name,
          address: place.address || '',
          type: place.category === 'restaurant' || place.category === 'food' ? 'restaurant' : 'attraction',
          time: timeSlots[slot % timeSlots.length],
          durationMinutes: 90,
          lat: place.lat,
          lng: place.lng,
          photoUrl: place.photoUrl || '',
          rating: Number(place.rating) || 0,
          source: 'user',
        });
      }
    }
    if (!next.length) return 0;
    setItems(next);
    setActiveDay('all');
    scheduleAutosave(next);
    return next.length;
  };

  const addCandidateToDay = (place, day = 1) => {
    if (readOnly) return;
    const targetDay = activeDay !== 'all' ? Number(activeDay) : day;
    const next = [
      ...items,
      {
        _id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        day: targetDay,
        order: items.filter((i) => Number(i.day) === targetDay).length,
        placeId: place.placeId,
        title: place.name,
        address: place.address || '',
        type: place.category === 'restaurant' || place.category === 'food' ? 'restaurant' : 'attraction',
        time: '15:00',
        durationMinutes: 90,
        lat: place.lat,
        lng: place.lng,
        photoUrl: place.photoUrl || '',
        rating: Number(place.rating) || 0,
        source: 'user',
      },
    ];
    setItems(next);
    scheduleAutosave(next);
  };

  const editItem = (itemId, patch) => {
    if (readOnly) return;
    const next = items.map((item) =>
      (item._id || item.placeId) === itemId ? { ...item, ...patch } : item
    );
    setItems(next);
    scheduleAutosave(next);
  };

  const reorderItem = (draggedId, targetId, targetDay) => {
    if (readOnly || !draggedId || draggedId === targetId) return;
    const dragged = items.find((i) => (i._id || i.placeId) === draggedId);
    if (!dragged) return;
    const remaining = items.filter((i) => (i._id || i.placeId) !== draggedId);
    const updated = { ...dragged, day: Number(targetDay || dragged.day || 1) };
    const targetIdx = targetId
      ? remaining.findIndex((i) => (i._id || i.placeId) === targetId)
      : -1;
    if (targetIdx >= 0) {
      remaining.splice(targetIdx, 0, updated);
    } else {
      remaining.push(updated);
    }
    setItems(remaining);
    scheduleAutosave(remaining);
  };

  const savePlanNow = async () => {
    if (readOnly || !trip?.tripId || !user) return false;
    clearTimeout(debounceRef.current);
    setSaveState('saving');
    try {
      const token = await getToken();
      await PlannerService.saveTrip(axios, token, trip.tripId, { items });
      setSaveState('saved');
      return true;
    } catch {
      setSaveState('error');
      return false;
    }
  };

  const loadMorePlaces = () => setPlacesLimit((prev) => Math.min(25, prev + 8));

  const moveItem = (itemId, direction) => {
    if (readOnly) return;
    const idx = items.findIndex((i) => (i._id || i.placeId) === itemId);
    if (idx < 0) return;
    const targetDay = Number(items[idx].day) || 1;
    const sameDayIndices = [];
    items.forEach((it, i) => {
      if ((Number(it.day) || 1) === targetDay) sameDayIndices.push(i);
    });
    const posInDay = sameDayIndices.indexOf(idx);
    const swapPosInDay = direction === 'up' ? posInDay - 1 : posInDay + 1;
    if (swapPosInDay < 0 || swapPosInDay >= sameDayIndices.length) return;

    const swapIdx = sameDayIndices[swapPosInDay];
    const next = [...items];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    // Re-sync order index within the day
    let dayOrder = 0;
    const normalized = next.map((it) =>
      (Number(it.day) || 1) === targetDay ? { ...it, order: dayOrder++ } : it
    );
    setItems(normalized);
    scheduleAutosave(normalized);
  };

  const removeItem = (itemId) => {
    if (readOnly) return;
    const next = items.filter((i) => (i._id || i.placeId) !== itemId);
    setItems(next);
    scheduleAutosave(next);
  };

  const regenerateDay = async (dayIndex) => {
    if (readOnly || !trip?.tripId || !user) return;
    setLoading(true);
    try {
      const token = await getToken();
      const updated = await PlannerService.regenerateDay(axios, token, trip.tripId, dayIndex);
      if (updated) {
        setTrip(updated);
        setItems(updated.items || []);
        setSaveState('saved');
      }
    } catch {
      setError('Could not regenerate day.');
    } finally {
      setLoading(false);
    }
  };

  const shareCurrentTrip = async () => {
    if (!trip?.tripId || !user) return null;
    const token = await getToken();
    return PlannerService.shareTrip(axios, token, trip.tripId);
  };

  const hotelAreas = Array.from(
    new Set(
      hotels
        .map((h) => String(h.city || h.destination || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 6);

  const activeDestLower = String(brief.destination || '').toLowerCase().trim();
  const destTokens = activeDestLower
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  const areaHotels = hotels.filter((h) => {
    if (h.availableRooms !== undefined && Number(h.availableRooms) <= 0) return false;
    if (!activeDestLower) return true;
    const haystack = [
      h.city,
      h.destination,
      h.country,
      h.name,
      h.city && h.country ? `${h.city}, ${h.country}` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (activeDestLower === 'bali' && (haystack.includes('indonesia') || haystack.includes('ubud') || haystack.includes('seminyak') || haystack.includes('nusa dua'))) {
      return true;
    }
    if ((activeDestLower === 'uae' || activeDestLower === 'emirates') && haystack.includes('united arab emirates')) {
      return true;
    }
    if (haystack.includes(activeDestLower)) return true;
    return destTokens.length > 1 && destTokens.some((tok) => tok.length >= 3 && haystack.includes(tok));
  });

  return {
    trip, brief, setBrief, items, candidates, setCandidates, placesLoading,
    hotels, hotelAreas, areaHotels,
    recommendedDestinations, destinationsLoading, questions,
    saveState, loading, error, selectedId, setSelectedId, hoveredId, setHoveredId,
    selectedPlace, setSelectedPlace, activeDay, setActiveDay,
    readOnly, generateFromPrompt, quickFillItinerary, addCandidateToDay, moveItem, editItem, reorderItem,
    removeItem, regenerateDay, shareCurrentTrip, savePlanNow, loadMorePlaces,
  };
}
