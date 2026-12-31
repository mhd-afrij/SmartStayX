import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Minus,
  LocateFixed,
  Maximize2,
  Minimize2,
  Route,
  Clock,
  MapPin,
  Star,
  X,
  Eye,
  EyeOff,
  ExternalLink,
  Calendar,
  Hotel,
} from 'lucide-react';
import { loadGoogleMapsScript } from '../utils/googleMapsLoader';

const MAP_TYPES = [
  { key: 'roadmap', label: 'Map' },
  { key: 'satellite', label: 'Satellite' },
];

const DESTINATION_COORDS = {
  kyoto: { lat: 35.0116, lng: 135.7681 },
  paris: { lat: 48.8566, lng: 2.3522 },
  kandy: { lat: 7.2906, lng: 80.6337 },
  galle: { lat: 6.0535, lng: 80.221 },
  dubai: { lat: 25.2048, lng: 55.2708 },
  tokyo: { lat: 35.6762, lng: 139.6503 },
  colombo: { lat: 6.9271, lng: 79.8612 },
};

const haversineKm = (a, b) => {
  if (
    !Number.isFinite(a?.lat) ||
    !Number.isFinite(a?.lng) ||
    !Number.isFinite(b?.lat) ||
    !Number.isFinite(b?.lng)
  ) {
    return 0;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

// Uses shared loadGoogleMapsScript from ../utils/googleMapsLoader

export default function InteractiveTripMap({
  destination = 'Colombo',
  center,
  items = [],
  candidates = [],
  hotels = [],
  daysCount = 3,
  activeDay = 'all',
  onChangeDay,
  selectedId,
  hoveredId,
  selectedPlace,
  onSelectItem,
  onSelectPlace,
  onAddPlace,
  onBookStay,
  onToggleFullscreen,
  isFullscreen = false,
  readOnly = false,
}) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const polylineRef = useRef(null);
  const onSelectItemRef = useRef(onSelectItem);
  const onSelectPlaceRef = useRef(onSelectPlace);

  const [mapType, setMapType] = useState('roadmap');
  const [showRoute, setShowRoute] = useState(true);
  const [locating, setLocating] = useState(false);
  const [mapsReady, setMapsReady] = useState(() => Boolean(typeof window !== 'undefined' && window.google?.maps));
  const [mapsError, setMapsError] = useState('');

  useEffect(() => {
    onSelectItemRef.current = onSelectItem;
    onSelectPlaceRef.current = onSelectPlace;
  }, [onSelectItem, onSelectPlace]);

  const visibleItems = useMemo(() => {
    const filtered =
      activeDay === 'all'
        ? items
        : items.filter((i) => Number(i.day) === Number(activeDay));
    return filtered.filter((i) => Number.isFinite(Number(i.lat)) && Number.isFinite(Number(i.lng)));
  }, [items, activeDay]);

  const validCandidates = useMemo(
    () =>
      candidates.filter(
        (c) => Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng))
      ),
    [candidates]
  );

  const routeStats = useMemo(() => {
    let totalKm = 0;
    for (let i = 1; i < visibleItems.length; i += 1) {
      totalKm += haversineKm(
        { lat: Number(visibleItems[i - 1].lat), lng: Number(visibleItems[i - 1].lng) },
        { lat: Number(visibleItems[i].lat), lng: Number(visibleItems[i].lng) }
      );
    }
    const roundedKm = Math.round(totalKm * 10) / 10;
    const estMinutes =
      visibleItems.length > 1
        ? Math.max(10, Math.round((totalKm / 25) * 60 + visibleItems.length * 8))
        : 0;
    return {
      stops: visibleItems.length,
      distanceKm: roundedKm,
      durationText:
        estMinutes >= 60
          ? `${Math.floor(estMinutes / 60)}h ${estMinutes % 60}m`
          : `${estMinutes} min`,
    };
  }, [visibleItems]);

  const resolvedCenter = useMemo(() => {
    if (center?.lat && center?.lng) {
      return { lat: Number(center.lat), lng: Number(center.lng) };
    }
    const hotelWithCoords = hotels.find(
      (h) =>
        Array.isArray(h.location?.coordinates) &&
        h.location.coordinates.length === 2 &&
        Number.isFinite(Number(h.location.coordinates[1])) &&
        Number.isFinite(Number(h.location.coordinates[0]))
    );
    if (hotelWithCoords) {
      return {
        lat: Number(hotelWithCoords.location.coordinates[1]),
        lng: Number(hotelWithCoords.location.coordinates[0]),
      };
    }
    return (
      DESTINATION_COORDS[String(destination || '').toLowerCase().trim()] || {
        lat: 6.9271,
        lng: 79.8612,
      }
    );
  }, [center, hotels, destination]);

  useEffect(() => {
    if (!apiKey) return;
    let active = true;
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (active) setMapsError('Google Maps API key authentication failed');
    };
    loadGoogleMapsScript(apiKey)
      .then(() => {
        if (active) setMapsReady(true);
      })
      .catch((err) => {
        if (active) setMapsError(err?.message || 'Google Maps failed to load');
      });
    return () => {
      active = false;
      window.gm_authFailure = prevAuthFailure;
    };
  }, [apiKey]);

  useEffect(() => {
    if (!mapsReady || !mapElRef.current || mapRef.current || !window.google?.maps) return;
    const map = new window.google.maps.Map(mapElRef.current, {
      center: resolvedCenter,
      zoom: 12,
      mapTypeId: mapType,
      disableDefaultUI: true,
      gestureHandling: 'greedy',
    });
    mapRef.current = map;

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        window.google?.maps?.event?.trigger(map, 'resize');
      });
      ro.observe(mapElRef.current);
      return () => ro.disconnect();
    }
    return undefined;
  }, [mapsReady, resolvedCenter, mapType]);

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  useEffect(() => {
    const map = mapRef.current;
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    if (!map || !gmaps) return;

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    const bounds = new gmaps.LatLngBounds();
    let hasPoints = false;
    const itemPlaceIds = new Set(visibleItems.map((i) => String(i.placeId || '')));

    // SmartStayX Hotel markers
    hotels.forEach((hotel) => {
      const coords = hotel.location?.coordinates;
      if (!Array.isArray(coords) || coords.length !== 2) return;
      const pos = { lat: Number(coords[1]), lng: Number(coords[0]) };
      if (!Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return;
      bounds.extend(pos);
      hasPoints = true;

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: `${hotel.name} (SmartStayX Hotel)`,
        label: { text: 'H', color: '#FFFFFF', fontSize: '10px', fontWeight: '700' },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: '#172033',
          fillOpacity: 1,
          strokeColor: '#D6B46A',
          strokeWeight: 2.5,
        },
        zIndex: 80,
      });
      marker.addListener('click', () => {
        onSelectPlaceRef.current?.({
          placeId: `hotel:${hotel._id}`,
          hotelId: hotel._id,
          city: hotel.city || '',
          name: hotel.name,
          address: hotel.address || `${hotel.city || ''}${hotel.country ? `, ${hotel.country}` : ''}`,
          photoUrl: hotel.image,
          rating: hotel.rating,
          availableRooms: hotel.availableRooms,
          minPrice: hotel.minPrice,
          durationMinutes: 60,
          lat: pos.lat,
          lng: pos.lng,
          category: 'stay',
          inItinerary: false,
        });
      });
      markersRef.current.push(marker);
    });

    // Candidate attraction markers
    validCandidates.forEach((place) => {
      if (itemPlaceIds.has(String(place.placeId))) return;
      const pos = { lat: Number(place.lat), lng: Number(place.lng) };
      bounds.extend(pos);
      hasPoints = true;

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: place.name,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 7,
          fillColor: '#D6B46A',
          fillOpacity: 0.95,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
        },
      });
      marker.addListener('click', () => {
        onSelectPlaceRef.current?.({ ...place, inItinerary: false });
      });
      markersRef.current.push(marker);
    });

    // Numbered itinerary markers
    const routePath = [];
    visibleItems.forEach((item, index) => {
      const pos = { lat: Number(item.lat), lng: Number(item.lng) };
      const id = item._id || item.placeId;
      const isActive = selectedId === id || hoveredId === id;
      routePath.push(pos);
      bounds.extend(pos);
      hasPoints = true;

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: `#${index + 1} ${item.title}`,
        label: {
          text: String(index + 1),
          color: isActive ? '#172033' : '#FFFFFF',
          fontSize: '11px',
          fontWeight: '700',
        },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: isActive ? 16 : 13,
          fillColor: isActive ? '#D6B46A' : '#1F4A3B',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2.5,
        },
        zIndex: isActive ? 999 : 100 + index,
      });

      marker.addListener('click', () => {
        onSelectItemRef.current?.(id);
        onSelectPlaceRef.current?.({
          placeId: item.placeId,
          name: item.title,
          address: item.address,
          photoUrl: item.photoUrl,
          rating: item.rating,
          durationMinutes: item.durationMinutes || 90,
          time: item.time || '09:00',
          category: item.type || 'attraction',
          lat: pos.lat,
          lng: pos.lng,
          inItinerary: true,
          day: item.day,
          stopNumber: index + 1,
        });
      });
      markersRef.current.push(marker);
    });

    if (showRoute && routePath.length > 1) {
      polylineRef.current = new gmaps.Polyline({
        path: routePath,
        geodesic: true,
        strokeColor: '#1F4A3B',
        strokeOpacity: 0.92,
        strokeWeight: 4,
        map,
      });
    }

    if (hasPoints) {
      map.fitBounds(bounds, 72);
    } else {
      map.setCenter(resolvedCenter);
      map.setZoom(12);
    }
  }, [mapsReady, visibleItems, validCandidates, hotels, selectedId, hoveredId, resolvedCenter, showRoute]);

  // Smoothly pan to selectedPlace when triggered from map or itinerary list
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlace) return;
    const lat = Number(selectedPlace.lat);
    const lng = Number(selectedPlace.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.panTo({ lat, lng });
    }
  }, [selectedPlace]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    const gmaps = typeof window !== 'undefined' ? window.google?.maps : null;
    if (!map || !gmaps) return;
    const bounds = new gmaps.LatLngBounds();
    let count = 0;
    visibleItems.forEach((i) => {
      bounds.extend({ lat: Number(i.lat), lng: Number(i.lng) });
      count += 1;
    });
    validCandidates.forEach((c) => {
      bounds.extend({ lat: Number(c.lat), lng: Number(c.lng) });
      count += 1;
    });
    if (count > 0) map.fitBounds(bounds, 72);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        mapRef.current?.panTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        mapRef.current?.setZoom(13);
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  const embedQuery = encodeURIComponent(
    selectedPlace?.name
      ? `${selectedPlace.name} ${destination || ''}`
      : destination || 'Colombo'
  );
  const embedMapType = mapType === 'satellite' ? 'k' : 'm';

  return (
    <>
      {/* Full-Screen Google Maps Layer */}
      <div className="trip-planner-map">
        {mapsReady && !mapsError ? (
          <div
            ref={mapElRef}
            className="h-full w-full"
            aria-label="Google Maps travel route view"
          />
        ) : (
          <iframe
            title="Google Maps destination view"
            src={`https://maps.google.com/maps?q=${embedQuery}&t=${embedMapType}&z=12&output=embed`}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        )}
      </div>

      {/* Top-Center Floating Route Summary & Day Filter Pill */}
      <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-15 flex flex-col items-center gap-2 max-w-[92vw]">
        <div className="pointer-events-auto trip-floating-glass flex items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-3.5 py-2 text-xs text-[var(--text)]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)]">
            <Route className="h-3.5 w-3.5" />
            Best Route
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="font-semibold tabular-nums">{routeStats.stops} stops</span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="tabular-nums">{routeStats.distanceKm} km</span>
          {routeStats.stops > 1 && (
            <>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)] tabular-nums">
                <Clock className="h-3 w-3" /> {routeStats.durationText}
              </span>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="pointer-events-auto trip-floating-glass hidden sm:flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => onChangeDay?.('all')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                activeDay === 'all'
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              All Days
            </button>
            {Array.from({ length: Math.max(1, daysCount) }, (_, idx) => idx + 1).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeDay?.(d)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  Number(activeDay) === d
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                Day {d}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom-Center Floating Map Controls Dock */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-15 hidden md:flex items-center justify-center">
        <div className="pointer-events-auto trip-floating-glass flex items-center gap-1 rounded-2xl p-1.5 text-xs text-[var(--text)]">
          {mapsReady && !mapsError && (
            <>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() || 12) + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-sunken"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() || 12) - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-sunken"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Use current location"
                onClick={handleLocateMe}
                disabled={locating}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--accent)] hover:bg-sunken disabled:opacity-50"
              >
                <LocateFixed className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Show all itinerary stops"
                onClick={handleFitBounds}
                className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-sunken"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={showRoute ? 'Hide route' : 'Show route'}
                onClick={() => setShowRoute((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 h-8 text-[11px] font-medium transition ${
                  showRoute ? 'bg-[var(--action)] text-[var(--action-text)]' : 'text-[var(--text-muted)] hover:bg-sunken'
                }`}
              >
                {showRoute ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                Route
              </button>
              <span className="mx-0.5 h-5 w-px bg-[var(--border)]" />
            </>
          )}

          {MAP_TYPES.map((cfg) => (
            <button
              key={cfg.key}
              type="button"
              onClick={() => setMapType(cfg.key)}
              className={`rounded-xl px-2.5 h-8 text-[11px] font-medium transition ${
                mapType === cfg.key
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {cfg.label}
            </button>
          ))}

          {onToggleFullscreen && (
            <button
              type="button"
              aria-label={isFullscreen ? 'Exit fullscreen map' : 'Fullscreen map'}
              onClick={onToggleFullscreen}
              className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-sunken"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Selected Marker Floating Detailed Card */}
      {selectedPlace && (
        <div className="trip-floating-glass absolute bottom-16 left-1/2 -translate-x-1/2 z-25 w-[92vw] max-w-sm rounded-2xl p-4 text-[var(--text)] space-y-3">
          <div className="flex items-start gap-3">
            {selectedPlace.photoUrl ? (
              <img
                src={selectedPlace.photoUrl}
                alt={selectedPlace.name}
                className="h-16 w-16 shrink-0 rounded-xl object-cover bg-[var(--surface-sunken)]"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <MapPin className="h-6 w-6" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[var(--accent)]/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    {selectedPlace.category === 'stay'
                      ? 'SmartStayX Stay'
                      : selectedPlace.category === 'restaurant'
                        ? 'Dining'
                        : 'Attraction'}
                  </span>
                  {selectedPlace.inItinerary && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--action)] px-2 py-0.5 text-[10px] font-semibold text-[var(--action-text)]">
                      <Calendar className="h-2.5 w-2.5" />
                      Day {selectedPlace.day || 1}
                      {selectedPlace.time ? ` · ${selectedPlace.time}` : ''}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Close place details"
                  onClick={() => onSelectPlace?.(null)}
                  className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-sunken hover:text-[var(--text)] shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h4 className="mt-1 text-sm font-semibold text-[var(--text)] leading-snug">
                {selectedPlace.stopNumber ? `#${selectedPlace.stopNumber} ` : ''}
                {selectedPlace.name}
              </h4>

              <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                {Number(selectedPlace.rating) > 0 && (
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--text)]">
                    <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                    {Number(selectedPlace.rating).toFixed(1)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {selectedPlace.durationMinutes || 90} min
                </span>
                {Number.isFinite(Number(selectedPlace.lat)) &&
                  Number.isFinite(Number(selectedPlace.lng)) && (
                    <span>
                      {Number(selectedPlace.lat).toFixed(3)}, {Number(selectedPlace.lng).toFixed(3)}
                    </span>
                  )}
              </div>
            </div>
          </div>

          {selectedPlace.address && (
            <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-2 text-xs leading-relaxed text-[var(--text-muted)]">
              {selectedPlace.address}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!readOnly && !selectedPlace.inItinerary && selectedPlace.category !== 'stay' && (
              <button
                type="button"
                onClick={() => {
                  onAddPlace?.(selectedPlace);
                  onSelectPlace?.({ ...selectedPlace, inItinerary: true });
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--action)] px-3 py-2 text-xs font-semibold text-[var(--action-text)] transition hover:bg-[var(--action-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add to Itinerary
              </button>
            )}

            {selectedPlace.category === 'stay' && onBookStay && (
              <button
                type="button"
                onClick={() => onBookStay(selectedPlace)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-on-accent transition hover:bg-[var(--accent-hover)]"
              >
                <Hotel className="h-3.5 w-3.5" />
                Book Stay
              </button>
            )}

            {Number.isFinite(Number(selectedPlace.lat)) &&
              Number.isFinite(Number(selectedPlace.lng)) && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${selectedPlace.lat},${selectedPlace.lng}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Google Maps
                </a>
              )}
          </div>
        </div>
      )}
    </>
  );
}
