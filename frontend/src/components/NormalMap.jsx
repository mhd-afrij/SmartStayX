import React, { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { loadGoogleMapsScript } from "../utils/googleMapsLoader";

const DEFAULT_CENTER = { lat: 20.0, lng: 60.0 };
const DEFAULT_ZOOM = 2;

const heightToZoom = (height) => {
  if (!Number.isFinite(height)) return 10;
  if (height >= 5000000) return 3;
  if (height >= 800000) return 5;
  if (height >= 250000) return 8;
  return 12;
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const NormalMap = ({
  locations = [],
  selectedHotelId = null,
  onSelectHotel,
  flyToTarget = null,
  userLocation = null,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
  const containerRef = useRef(null);
  const mapElRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const polylineRef = useRef(null);
  const infoWindowRef = useRef(null);
  const onSelectRef = useRef(onSelectHotel);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapsReady, setMapsReady] = useState(() =>
    Boolean(typeof window !== "undefined" && window.google?.maps)
  );
  const [mapsError, setMapsError] = useState("");

  useEffect(() => {
    onSelectRef.current = onSelectHotel;
  }, [onSelectHotel]);

  useEffect(() => {
    if (!apiKey) return;
    let active = true;
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (active) setMapsError("Google Maps authentication failed");
    };
    loadGoogleMapsScript(apiKey)
      .then(() => {
        if (active) setMapsReady(true);
      })
      .catch((err) => {
        if (active) setMapsError(err?.message || "Google Maps failed to load");
      });
    return () => {
      active = false;
      window.gm_authFailure = prevAuthFailure;
    };
  }, [apiKey]);

  useEffect(() => {
    if (!mapsReady || !mapElRef.current || mapInstanceRef.current || !window.google?.maps) {
      return;
    }

    const map = new window.google.maps.Map(mapElRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 2,
      maxZoom: 18,
      disableDefaultUI: true,
      gestureHandling: "greedy",
    });

    infoWindowRef.current = new window.google.maps.InfoWindow();
    mapInstanceRef.current = map;

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        window.google?.maps?.event?.trigger(map, "resize");
      });
      ro.observe(mapElRef.current);
      return () => {
        ro.disconnect();
        mapInstanceRef.current = null;
      };
    }

    return () => {
      mapInstanceRef.current = null;
    };
  }, [mapsReady]);

  // Render all marked hotel locations & user location on Google Maps
  useEffect(() => {
    const map = mapInstanceRef.current;
    const gmaps = typeof window !== "undefined" ? window.google?.maps : null;
    if (!map || !gmaps) return;

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    locations.forEach((loc) => {
      if (!Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) {
        return;
      }

      const isSelected = loc.hotelId === selectedHotelId;
      const distanceLabel = Number.isFinite(loc.distanceKm)
        ? ` • ${loc.distanceKm} km`
        : "";
      const cityLine = [loc.city, loc.country].filter(Boolean).join(", ");

      const marker = new gmaps.Marker({
        position: { lat: loc.latitude, lng: loc.longitude },
        map,
        title: loc.name,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: isSelected ? 11 : 8,
          fillColor: isSelected ? "#D6B36A" : "#42D9F5",
          fillOpacity: 0.96,
          strokeColor: isSelected ? "#FAF9F6" : "#070B14",
          strokeWeight: isSelected ? 2.5 : 2,
        },
        zIndex: isSelected ? 999 : 10,
      });

      marker.addListener("click", () => {
        onSelectRef.current?.(loc);
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(
            `<div style="font-family: Inter, sans-serif; color: #172033; line-height: 1.4; padding: 2px 4px;">
              <strong style="font-size: 13px;">${escapeHtml(loc.name)}</strong><br/>
              <span style="font-size: 11px; color: #475569;">${escapeHtml(cityLine)}${escapeHtml(distanceLabel)}</span>
            </div>`
          );
          infoWindowRef.current.open(map, marker);
        }
      });

      markersRef.current.push(marker);
    });

    if (
      userLocation &&
      Number.isFinite(userLocation.latitude) &&
      Number.isFinite(userLocation.longitude)
    ) {
      const selectedLoc = locations.find(
        (loc) =>
          loc.hotelId === selectedHotelId && Number.isFinite(loc.distanceKm)
      );

      if (selectedLoc) {
        polylineRef.current = new gmaps.Polyline({
          path: [
            { lat: userLocation.latitude, lng: userLocation.longitude },
            { lat: selectedLoc.latitude, lng: selectedLoc.longitude },
          ],
          geodesic: true,
          strokeColor: "#10B981",
          strokeOpacity: 0.8,
          strokeWeight: 2.5,
          map,
        });
      }

      const userMarker = new gmaps.Marker({
        position: { lat: userLocation.latitude, lng: userLocation.longitude },
        map,
        title: "Your Location",
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: "#10B981",
          fillOpacity: 1,
          strokeColor: "#FFFFFF",
          strokeWeight: 2.5,
        },
        zIndex: 500,
      });
      markersRef.current.push(userMarker);
    }
  }, [mapsReady, locations, selectedHotelId, userLocation]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (
      !map ||
      !flyToTarget ||
      !Number.isFinite(flyToTarget.latitude) ||
      !Number.isFinite(flyToTarget.longitude)
    ) {
      return;
    }

    map.panTo({ lat: flyToTarget.latitude, lng: flyToTarget.longitude });
    map.setZoom(heightToZoom(flyToTarget.height));
  }, [flyToTarget]);

  const handleZoom = (delta) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setZoom((map.getZoom() || DEFAULT_ZOOM) + (delta > 0 ? 1 : -1));
  };

  const handleReset = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setCenter(DEFAULT_CENTER);
    map.setZoom(DEFAULT_ZOOM);
  };

  const handleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => {
        if (mapInstanceRef.current) {
          window.google?.maps?.event?.trigger(mapInstanceRef.current, "resize");
        }
      }, 150);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const selectedLoc =
    locations.find((loc) => loc.hotelId === selectedHotelId) || locations[0];
  const fallbackQuery = selectedLoc
    ? `${selectedLoc.latitude},${selectedLoc.longitude}`
    : `${DEFAULT_CENTER.lat},${DEFAULT_CENTER.lng}`;

  return (
    <div
      ref={containerRef}
      data-testid="normal-2d-map"
      className="relative h-[460px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#070B14] shadow-2xl sm:h-[540px] lg:h-[600px]"
    >
      {mapsReady && !mapsError ? (
        <div ref={mapElRef} className="h-full w-full z-0" />
      ) : (
        <iframe
          title="Google Maps locations view"
          src={`https://maps.google.com/maps?q=${encodeURIComponent(fallbackQuery)}&z=5&output=embed`}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}

      {/* Camera & Fullscreen Controls */}
      <div className="absolute right-4 top-4 z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => handleZoom(1)}
          aria-label="Zoom in"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#D6B36A]/70 hover:text-[#D6B36A]"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-1)}
          aria-label="Zoom out"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#D6B36A]/70 hover:text-[#D6B36A]"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset map view"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#D6B36A]/70 hover:text-[#D6B36A]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#101827]/85 text-[#F8FAFC] backdrop-blur-md transition hover:border-[#D6B36A]/70 hover:text-[#D6B36A]"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
};

export default NormalMap;
