import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useAppContext } from "../context/useAppContext";
import { NEARBY_STATES, useNearbyHotels } from "../hooks/useNearbyHotels";
import MapModeToggle from "./MapModeToggle";

const NormalMap = lazy(() => import("./NormalMap"));
const EarthGlobe = lazy(() => import("./EarthGlobe"));

const formatStat = (value) => String(value).padStart(2, "0");

const ExploreWorldSection = () => {
  const { axios, navigate } = useAppContext();
  const sectionRef = useRef(null);
  const [shouldLoadGlobe, setShouldLoadGlobe] = useState(false);
  const [locations, setLocations] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState("ALL");
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [flyToTarget, setFlyToTarget] = useState(null);
  const [manualQuery, setManualQuery] = useState("");
  const [mapMode, setMapMode] = useState("normal");

  const {
    status: nearbyStatus,
    userLocation,
    nearbyHotels,
    radiusKm,
    errorMessage,
    requestLocation,
    changeRadius,
  } = useNearbyHotels(500);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoadGlobe(true);
          observer.disconnect();
        }
      },
      { rootMargin: "250px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleLocate = () => {
    requestLocation(undefined, (coords) => {
      setFlyToTarget({
        longitude: coords.longitude,
        latitude: coords.latitude,
        height: 1500000,
      });
    });
  };

  const isLocatingOrLoading =
    nearbyStatus === NEARBY_STATES.REQUESTING_PERMISSION ||
    nearbyStatus === NEARBY_STATES.LOCATING ||
    nearbyStatus === NEARBY_STATES.LOADING_NEARBY_HOTELS;

  const statusLabel = {
    [NEARBY_STATES.IDLE]: "Location not requested",
    [NEARBY_STATES.REQUESTING_PERMISSION]: "Requesting permission...",
    [NEARBY_STATES.LOCATING]: "Locating...",
    [NEARBY_STATES.LOCATION_GRANTED]: "Location found",
    [NEARBY_STATES.PERMISSION_DENIED]: "Permission blocked",
    [NEARBY_STATES.LOCATION_UNAVAILABLE]: "Location unavailable",
    [NEARBY_STATES.TIMEOUT]: "Timed out",
    [NEARBY_STATES.LOADING_NEARBY_HOTELS]: "Finding nearby hotels...",
    [NEARBY_STATES.RESULTS_FOUND]: "Nearby hotels found",
    [NEARBY_STATES.NO_NEARBY_HOTELS]: "No nearby hotels",
    [NEARBY_STATES.API_ERROR]: "Couldn't load hotels",
  }[nearbyStatus] || "";

  const handleManualSearch = (e) => {
    e.preventDefault();
    const q = manualQuery.trim();
    if (!q) return;
    navigate(`/rooms?destination=${encodeURIComponent(q)}`);
  };

  const handleViewHotelOnGlobe = (hotel) => {
    setSelectedHotel(hotel);
    setFlyToTarget({
      longitude: hotel.longitude,
      latitude: hotel.latitude,
      height: 350000,
    });
  };

  const countries = useMemo(() => {
    const map = new Map();
    for (const loc of locations) {
      const c = (loc.country || "").trim();
      if (!c) continue;
      if (!map.has(c)) map.set(c, []);
      map.get(c).push(loc);
    }
    return Array.from(map.entries()).map(([country, items]) => ({
      country,
      count: items.length,
      items,
    }));
  }, [locations]);

  const filteredLocations = useMemo(() => {
    if (selectedCountry === "ALL") return locations;
    return locations.filter(
      (loc) => (loc.country || "").trim().toLowerCase() === selectedCountry.toLowerCase()
    );
  }, [locations, selectedCountry]);

  const handleSelectCountry = (countryName) => {
    setSelectedCountry(countryName);
    if (countryName === "ALL") {
      setFlyToTarget({ longitude: 82.0, latitude: 11.0, height: 8500000 });
      if (locations.length > 0) setSelectedHotel(locations[0]);
      return;
    }
    const matching = locations.filter(
      (loc) => (loc.country || "").trim().toLowerCase() === countryName.toLowerCase()
    );
    if (matching.length > 0) {
      const avgLng = matching.reduce((s, l) => s + l.longitude, 0) / matching.length;
      const avgLat = matching.reduce((s, l) => s + l.latitude, 0) / matching.length;
      setSelectedHotel(matching[0]);
      setFlyToTarget({ longitude: avgLng, latitude: avgLat, height: 1400000 });
    }
  };

  useEffect(() => {
    const onFocusDestination = (event) => {
      const targetCountry = event?.detail?.country;
      if (!targetCountry) return;
      setShouldLoadGlobe(true);
      setSelectedCountry(targetCountry);
      const matching = locations.filter(
        (loc) => (loc.country || "").trim().toLowerCase() === targetCountry.toLowerCase()
      );
      if (matching.length > 0) {
        const avgLng = matching.reduce((s, l) => s + l.longitude, 0) / matching.length;
        const avgLat = matching.reduce((s, l) => s + l.latitude, 0) / matching.length;
        setSelectedHotel(matching[0]);
        setFlyToTarget({ longitude: avgLng, latitude: avgLat, height: 1400000 });
      }
    };
    window.addEventListener("smartstayx:focus-destination", onFocusDestination);
    return () => window.removeEventListener("smartstayx:focus-destination", onFocusDestination);
  }, [locations]);

  const globeLocations = nearbyHotels.length > 0 ? nearbyHotels : filteredLocations;

  useEffect(() => {
    let active = true;
    const fetchLocations = async () => {
      try {
        const { data } = await axios.get("/api/locations/overview");
        if (!active) return;
        const list = Array.isArray(data?.locations) ? data.locations : [];
        setLocations(list);
        if (list.length > 0) {
          setSelectedHotel(list[0]);
        }
      } catch {
        // Keep section resilient if API is temporarily unavailable
      }
    };
    fetchLocations();
    return () => {
      active = false;
    };
  }, [axios]);

  const stats = useMemo(() => {
    const countries = new Set(locations.map((l) => l.country).filter(Boolean)).size;
    const destinations = new Set(
      locations.map((l) => l.destination || l.city).filter(Boolean)
    ).size;
    return {
      countries,
      hotels: locations.length,
      destinations,
    };
  }, [locations]);

  return (
    <section
      id="explore-world"
      ref={sectionRef}
      className="luxury-section relative overflow-hidden bg-[var(--bg)] text-[var(--text)]"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left: Copy, Stats, Selected Marker, CTA */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="space-y-6 lg:col-span-5"
        >
          <h2 className="font-playfair text-3xl font-normal leading-tight text-[var(--text)] sm:text-4xl">
            Explore the World, Stay Somewhere{" "}
            <span className="italic text-[var(--accent)]">Extraordinary.</span>
          </h2>

          <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            Discover exceptional hotel destinations across the world through our
            interactive 3D Earth experience.
          </p>

          {/* Compact Statistics */}
          <div className="grid grid-cols-3 gap-2 pt-2 sm:gap-3">
            <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:p-3.5">
              <p className="text-lg font-semibold text-[var(--accent)] sm:text-xl">
                {formatStat(stats.countries)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)] sm:text-xs">Countries</p>
            </div>
            <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:p-3.5">
              <p className="text-lg font-semibold text-[var(--text)] sm:text-xl">
                {formatStat(stats.hotels)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)] sm:text-xs">Hotels</p>
            </div>
            <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:p-3.5">
              <p className="text-lg font-semibold text-[var(--text)] sm:text-xl">
                {formatStat(stats.destinations)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)] sm:text-xs">Destinations</p>
            </div>
          </div>

          {/* Interactive Destination Country Selector */}
          {countries.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectCountry("ALL")}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    selectedCountry === "ALL"
                      ? "border-[var(--accent)] bg-[var(--accent)] text-on-accent"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)]/60 hover:text-[var(--text)]"
                  }`}
                >
                  All ({locations.length})
                </button>
                {countries.map(({ country, count }) => (
                  <button
                    key={country}
                    type="button"
                    onClick={() => handleSelectCountry(country)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selectedCountry.toLowerCase() === country.toLowerCase()
                        ? "border-[var(--accent)] bg-[var(--accent)] text-on-accent"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)]/60 hover:text-[var(--text)]"
                    }`}
                  >
                    {country} ({count})
                  </button>
                ))}
              </div>

              {/* Destination Hotels quick-fly pills */}
              {selectedCountry !== "ALL" && filteredLocations.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {filteredLocations.map((loc) => (
                    <button
                      key={loc.hotelId}
                      type="button"
                      onClick={() => handleViewHotelOnGlobe(loc)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] transition ${
                        selectedHotel?.hotelId === loc.hotelId
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                      }`}
                    >
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{loc.city} — {loc.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Selected Marker Info */}
          {selectedHotel && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                {selectedHotel.image ? (
                  <img
                    src={selectedHotel.image}
                    alt={selectedHotel.name}
                    className="h-11 w-11 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text)]">
                    {selectedHotel.name}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {selectedHotel.destination ||
                      [selectedHotel.city, selectedHotel.country].filter(Boolean).join(", ")}
                    {Number.isFinite(selectedHotel.distanceKm) ? ` • ${selectedHotel.distanceKm} km away` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(`/rooms?destination=${encodeURIComponent(selectedHotel.city || selectedHotel.country || "")}`)
                }
                className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[11px] font-semibold text-on-accent transition hover:bg-[var(--accent-hover)]"
              >
                View Rooms
              </button>
            </div>
          )}

          {/* Find Your Perfect Stay Nearby */}
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-playfair text-lg font-medium text-[var(--text)]">
                  Find Your Perfect Stay Nearby
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Discover hotels around your current location. Find your next stay just around the corner.
                </p>
              </div>
              {userLocation && (
                <select
                  aria-label="Search radius"
                  value={radiusKm}
                  onChange={(e) => changeRadius(Number(e.target.value))}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] outline-none"
                >
                  <option value={50}>50 km</option>
                  <option value={150}>150 km</option>
                  <option value={500}>500 km</option>
                  <option value={2000}>2000 km</option>
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleLocate}
                disabled={isLocatingOrLoading}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-on-accent transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {isLocatingOrLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LocateFixed className="h-4 w-4" />
                )}
                <span>
                  {isLocatingOrLoading ? "Locating..." : "Use My Current Location"}
                </span>
              </button>

              {(nearbyStatus === NEARBY_STATES.LOCATION_UNAVAILABLE ||
                nearbyStatus === NEARBY_STATES.TIMEOUT ||
                nearbyStatus === NEARBY_STATES.API_ERROR) && (
                <button
                  type="button"
                  onClick={handleLocate}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs text-[var(--text)] transition hover:border-[#D6B36A]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              )}

              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                {nearbyStatus === NEARBY_STATES.PERMISSION_DENIED ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                ) : (
                  <span className={`h-1.5 w-1.5 rounded-full ${userLocation ? "bg-emerald-400" : "bg-[var(--text-muted)]"}`} />
                )}
                <span>{statusLabel}</span>
              </span>
            </div>

            {errorMessage && (
              <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                {errorMessage}
              </p>
            )}

            {nearbyStatus === NEARBY_STATES.NO_NEARBY_HOTELS && !errorMessage && (
              <p className="text-xs text-[var(--text-muted)]">
                No approved hotels found within {radiusKm} km. Try increasing the radius or search a destination below.
              </p>
            )}

            <form onSubmit={handleManualSearch} className="flex items-center gap-2 pt-1">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="Or search destination manually (e.g. Colombo, Dubai)"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2 pl-8 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#D6B36A]"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-medium text-[var(--text)] transition hover:border-[#D6B36A]"
              >
                Search
              </button>
            </form>
          </div>

          <div>
            <button
              type="button"
              onClick={() => navigate("/plan")}
              className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text)] transition hover:border-[#D6B36A]"
            >
              <span>Explore Destinations</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>

        {/* Right: Lazy-loaded Normal 2D Map / 3D Earth */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
          className="space-y-3 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
              {mapMode === "normal" ? "2D Map View" : "3D Earth View"}
            </span>
            <MapModeToggle mapMode={mapMode} onChange={setMapMode} />
          </div>

          {shouldLoadGlobe ? (
            <Suspense
              fallback={
                <div className="flex h-[460px] items-center justify-center rounded-2xl border border-line bg-panel sm:h-[540px] lg:h-[600px]">
                  <p className="text-sm text-muted">
                    {mapMode === "normal"
                      ? "Loading interactive 2D Map..."
                      : "Loading interactive 3D Earth..."}
                  </p>
                </div>
              }
            >
              {mapMode === "normal" ? (
                <NormalMap
                  locations={globeLocations}
                  selectedHotelId={selectedHotel?.hotelId}
                  onSelectHotel={setSelectedHotel}
                  flyToTarget={flyToTarget}
                  userLocation={userLocation}
                />
              ) : (
                <EarthGlobe
                  locations={globeLocations}
                  selectedHotelId={selectedHotel?.hotelId}
                  onSelectHotel={setSelectedHotel}
                  flyToTarget={flyToTarget}
                  userLocation={userLocation}
                />
              )}
            </Suspense>
          ) : (
            <div className="flex h-[460px] flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-panel sm:h-[540px] lg:h-[600px]">
              <Globe className="h-10 w-10 animate-pulse text-[var(--accent)]" />
              <p className="text-sm text-muted">
                {mapMode === "normal" ? "Preparing 2D Map..." : "Preparing 3D Earth..."}
              </p>
            </div>
          )}
        </motion.div>
      </div>

      {/* Nearby Hotel Results */}
      {nearbyHotels.length > 0 && (
        <div className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-playfair text-xl font-medium text-[var(--text)]">
              Nearby Hotels ({nearbyHotels.length})
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              Within {radiusKm} km • Sorted by nearest
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {nearbyHotels.map((hotel) => (
              <div
                key={hotel.hotelId}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[#D6B36A]/60"
              >
                <div className="flex items-start gap-3">
                  {hotel.image ? (
                    <img
                      src={hotel.image}
                      alt={hotel.name}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--bg)] text-[var(--accent)]">
                      <MapPin className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--text)]">
                        {hotel.name}
                      </p>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        {hotel.approvalStatus}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                      {[hotel.city, hotel.country].filter(Boolean).join(", ")}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[var(--accent)]">
                      {hotel.distanceKm} km away
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleViewHotelOnGlobe(hotel)}
                    className="flex-1 rounded-xl border border-[var(--border)] py-2 text-xs font-medium text-[var(--text)] transition hover:border-[var(--accent)]"
                  >
                    View Hotel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/rooms?destination=${encodeURIComponent(hotel.city)}`)
                    }
                    className="flex-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-semibold text-on-accent transition hover:bg-[var(--accent-hover)]"
                  >
                    View Rooms
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default ExploreWorldSection;
