import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

const DEFAULT_CENTER = [20.0, 60.0];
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
  const containerRef = useRef(null);
  const mapElRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);
  const onSelectRef = useRef(onSelectHotel);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectHotel;
  }, [onSelectHotel]);

  useEffect(() => {
    if (!mapElRef.current || mapInstanceRef.current) return;

    const map = L.map(mapElRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 2,
      maxZoom: 18,
      zoomControl: false,
      worldCopyJump: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;

    group.clearLayers();

    locations.forEach((loc) => {
      if (!Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) {
        return;
      }

      const isSelected = loc.hotelId === selectedHotelId;
      const distanceLabel = Number.isFinite(loc.distanceKm)
        ? ` • ${loc.distanceKm} km`
        : "";

      const marker = L.circleMarker([loc.latitude, loc.longitude], {
        radius: isSelected ? 10 : 7,
        color: isSelected ? "#FAF9F6" : "#070B14",
        weight: isSelected ? 2.5 : 2,
        fillColor: isSelected ? "#D6B36A" : "#42D9F5",
        fillOpacity: 0.95,
      });

      const cityLine = [loc.city, loc.country].filter(Boolean).join(", ");
      marker.bindTooltip(
        `<div style="font-family: Inter, sans-serif; line-height: 1.35;">
          <strong style="color: #D6B36A;">${escapeHtml(loc.name)}</strong><br/>
          <span style="font-size: 11px; opacity: 0.85;">${escapeHtml(cityLine)}${escapeHtml(distanceLabel)}</span>
        </div>`,
        {
          direction: "top",
          offset: [0, -8],
          opacity: 0.96,
        }
      );

      marker.on("click", () => {
        onSelectRef.current?.(loc);
      });

      marker.addTo(group);
      if (isSelected) {
        marker.bringToFront();
      }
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
        L.polyline(
          [
            [userLocation.latitude, userLocation.longitude],
            [selectedLoc.latitude, selectedLoc.longitude],
          ],
          {
            color: "#10B981",
            weight: 2,
            opacity: 0.75,
            dashArray: "6 6",
          }
        ).addTo(group);
      }

      const userMarker = L.circleMarker(
        [userLocation.latitude, userLocation.longitude],
        {
          radius: 9,
          color: "#FFFFFF",
          weight: 2.5,
          fillColor: "#10B981",
          fillOpacity: 1,
        }
      );
      userMarker.bindTooltip("Your Location", {
        direction: "top",
        offset: [0, -8],
      });
      userMarker.addTo(group);
    }
  }, [locations, selectedHotelId, userLocation]);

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

    map.flyTo(
      [flyToTarget.latitude, flyToTarget.longitude],
      heightToZoom(flyToTarget.height),
      { duration: 1.1 }
    );
  }, [flyToTarget]);

  const handleZoom = (delta) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (delta > 0) {
      map.zoomIn();
    } else {
      map.zoomOut();
    }
  };

  const handleReset = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.flyTo(DEFAULT_CENTER, DEFAULT_ZOOM, { duration: 1.0 });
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
        mapInstanceRef.current?.invalidateSize();
      }, 150);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="normal-2d-map"
      className="relative h-[460px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#070B14] shadow-2xl sm:h-[540px] lg:h-[600px]"
    >
      <div ref={mapElRef} className="h-full w-full z-0" />

      {/* Camera & Fullscreen Controls */}
      <div className="absolute right-4 top-4 z-[400] flex flex-col gap-2">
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
