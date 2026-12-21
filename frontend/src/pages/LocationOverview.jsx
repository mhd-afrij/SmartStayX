import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Globe, MapPin, Search, Building2, Compass } from "lucide-react";
import { useAppContext } from "../context/useAppContext";
import MapModeToggle from "../components/MapModeToggle";

const NormalMap = lazy(() => import("../components/NormalMap"));
const EarthGlobe = lazy(() => import("../components/EarthGlobe"));

const LocationOverview = () => {
  const { axios, navigate } = useAppContext();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedDestination, setSelectedDestination] = useState("");
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [flyToTarget, setFlyToTarget] = useState(null);
  const [mapMode, setMapMode] = useState("normal");

  useEffect(() => {
    document.title = "Location Overview — SmartStayX";
    let active = true;

    const fetchLocations = async () => {
      try {
        setLoading(true);
        setError("");
        const { data } = await axios.get("/api/locations/overview");
        if (!active) return;
        const list = Array.isArray(data?.locations) ? data.locations : [];
        setLocations(list);
        if (list.length > 0) {
          setSelectedHotel(list[0]);
        }
      } catch (err) {
        if (!active) return;
        setError(err?.response?.data?.message || "Failed to load hotel locations.");
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchLocations();
    return () => {
      active = false;
    };
  }, [axios]);

  const countries = useMemo(() => {
    return Array.from(new Set(locations.map((l) => l.country).filter(Boolean))).sort();
  }, [locations]);

  const destinations = useMemo(() => {
    const base = selectedCountry
      ? locations.filter((l) => l.country === selectedCountry)
      : locations;
    return Array.from(new Set(base.map((l) => l.destination || l.city).filter(Boolean))).sort();
  }, [locations, selectedCountry]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((loc) => {
      if (selectedCountry && loc.country !== selectedCountry) return false;
      if (selectedDestination && (loc.destination || loc.city) !== selectedDestination) {
        return false;
      }
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.city.toLowerCase().includes(q) ||
        loc.country.toLowerCase().includes(q) ||
        (loc.destination || "").toLowerCase().includes(q)
      );
    });
  }, [locations, searchQuery, selectedCountry, selectedDestination]);

  const handleCountryChange = (country) => {
    setSelectedCountry(country);
    setSelectedDestination("");
    if (!country) return;
    const match = locations.find((l) => l.country === country);
    if (match) {
      setSelectedHotel(match);
      setFlyToTarget({
        longitude: match.longitude,
        latitude: match.latitude,
        height: 900000,
      });
    }
  };

  const handleDestinationChange = (dest) => {
    setSelectedDestination(dest);
    if (!dest) return;
    const match = locations.find((l) => (l.destination || l.city) === dest);
    if (match) {
      setSelectedHotel(match);
      setFlyToTarget({
        longitude: match.longitude,
        latitude: match.latitude,
        height: 280000,
      });
    }
  };

  const handleSelectHotel = (loc) => {
    setSelectedHotel(loc);
    setFlyToTarget({
      longitude: loc.longitude,
      latitude: loc.latitude,
      height: 180000,
    });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] pt-28 pb-16 text-[var(--text)]">
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D6B36A]">
              {mapMode === "normal" ? "Interactive 2D Map" : "Interactive 3D Earth"}
            </p>
            <h1 className="mt-1 font-playfair text-3xl font-normal text-[var(--text)] sm:text-4xl">
              Location Overview
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Explore our hotels and destinations around the world.
            </p>
          </div>

          {/* Map Mode Toggle & Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <MapModeToggle mapMode={mapMode} onChange={setMapMode} />

            <div className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search hotel, city, country..."
                aria-label="Search hotel, city, country or destination"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-4 text-sm text-[var(--text)] placeholder-[var(--text-muted)] outline-none transition focus:border-[#D6B36A]"
              />
            </div>
          </div>
        </motion.div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Total Hotels
              </span>
              <Building2 className="h-4 w-4 text-[#D6B36A]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-[var(--text)]">{filteredLocations.length}</p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Countries
              </span>
              <Globe className="h-4 w-4 text-[#D6B36A]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-[var(--text)]">{countries.length}</p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Destinations
              </span>
              <Compass className="h-4 w-4 text-[#D6B36A]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-[var(--text)]">{destinations.length}</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Main Content: Globe + Side Panel */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {loading ? (
              <div className="flex h-[460px] items-center justify-center rounded-2xl border border-white/10 bg-[#101827]/80 sm:h-[540px] lg:h-[600px]">
                <p className="text-sm text-[#94A3B8]">
                  {mapMode === "normal"
                    ? "Loading 2D map & hotel locations..."
                    : "Loading 3D Earth & hotel locations..."}
                </p>
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="flex h-[460px] items-center justify-center rounded-2xl border border-white/10 bg-[#101827]/80 sm:h-[540px] lg:h-[600px]">
                    <p className="text-sm text-[#94A3B8]">
                      {mapMode === "normal"
                        ? "Initializing 2D Map..."
                        : "Initializing Cesium 3D Earth..."}
                    </p>
                  </div>
                }
              >
                {mapMode === "normal" ? (
                  <NormalMap
                    locations={filteredLocations}
                    selectedHotelId={selectedHotel?.hotelId}
                    onSelectHotel={handleSelectHotel}
                    flyToTarget={flyToTarget}
                  />
                ) : (
                  <EarthGlobe
                    locations={filteredLocations}
                    selectedHotelId={selectedHotel?.hotelId}
                    onSelectHotel={handleSelectHotel}
                    flyToTarget={flyToTarget}
                  />
                )}
              </Suspense>
            )}
          </div>

          {/* Right Panel: Filters + Selected Hotel */}
          <div className="flex flex-col gap-5 lg:col-span-4">
            <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#D6B36A]">
                Filter Region
              </h2>
              <div>
                <label className="mb-1.5 block text-xs text-[var(--text-muted)]">Country</label>
                <select
                  value={selectedCountry}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none focus:border-[#D6B36A]"
                >
                  <option value="">All Countries</option>
                  {countries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-[var(--text-muted)]">Destination</label>
                <select
                  value={selectedDestination}
                  onChange={(e) => handleDestinationChange(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none focus:border-[#D6B36A]"
                >
                  <option value="">All Destinations</option>
                  {destinations.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Selected Hotel Info */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#D6B36A]">
                Selected Hotel
              </h2>
              {selectedHotel ? (
                <div className="mt-3 space-y-2.5">
                  <h3 className="text-lg font-semibold text-[var(--text)]">{selectedHotel.name}</h3>
                  <p className="flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                    <MapPin className="h-4 w-4 text-[#D6B36A]" />
                    <span>
                      {selectedHotel.city}
                      {selectedHotel.country ? `, ${selectedHotel.country}` : ""}
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-[var(--text-muted)]">
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
                      <span className="block text-[10px] uppercase">Latitude</span>
                      <span className="font-mono text-[var(--text)]">
                        {selectedHotel.latitude.toFixed(4)}
                      </span>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5">
                      <span className="block text-[10px] uppercase">Longitude</span>
                      <span className="font-mono text-[var(--text)]">
                        {selectedHotel.longitude.toFixed(4)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/rooms?destination=${encodeURIComponent(selectedHotel.city)}`)
                    }
                    className="mt-3 w-full rounded-xl bg-[#D6B36A] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#121713] transition hover:bg-[#E5C785]"
                  >
                    View Rooms in {selectedHotel.city}
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-sm text-[var(--text-muted)]">
                  Click a marker on the map to inspect hotel details.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LocationOverview;
