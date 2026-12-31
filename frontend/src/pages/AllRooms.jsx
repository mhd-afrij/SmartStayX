// AllRooms — Browse all available rooms with filtering, sorting, and pagination
import React, { useContext, useState, useMemo, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { AppContext } from "../context/useAppContext";
import { motion, AnimatePresence } from "framer-motion";
import { HotelCardSkeleton } from "../components/ui/Skeletons";

const ITEMS_PER_PAGE = 8;

// Checkbox — Renders a styled checkbox filter item with label and onChange callback
const Checkbox = ({ label, selected = false, onChange = () => {} }) => (
  <label className="flex items-center gap-3 cursor-pointer group">
    <input
      type="checkbox"
      checked={selected}
      onChange={(e) => onChange(e.target.checked, label)}
      className="h-4 w-4 rounded border-[var(--border-strong)] bg-[var(--surface)] text-[var(--action)] focus:ring-[var(--accent)]/30 focus:ring-2 accent-[var(--action)]"
    />
    <span className={`text-sm font-medium select-none transition-colors ${selected ? 'text-[var(--text)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text)]'}`}>{label}</span>
  </label>
);

// formatSearchDate — Formats a date string into a human-readable short format
const formatSearchDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

// SkeletonCard — Reusable HotelCardSkeleton shown while rooms are loading
const SkeletonCard = HotelCardSkeleton;

// StarRating — Renders star icons based on numeric rating value
const StarRating = ({ rating }) => {
  const stars = Math.round(rating || 0);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <svg key={s} className={`w-3.5 h-3.5 ${s <= stars ? 'text-adaptive' : 'text-adaptive/20'}`} fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
};

// AllRooms — Main room browsing page with filters, sort, pagination, and search params
const AllRooms = () => {
  const { rooms, formatPrice, convertPrice, selectedCurrency, currency } = useContext(AppContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const [pageLoading, setPageLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);

  useEffect(() => {
    document.title = searchParams.get("destination")
      ? `Stays in ${searchParams.get("destination")} — SmartStayX`
      : "Find Your Next Stay — SmartStayX";
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    if (rooms.length > 0) {
      Promise.resolve().then(() => {
        if (!cancelled) setPageLoading(false);
      });
    }
    const timer = setTimeout(() => {
      if (!cancelled) setPageLoading(false);
    }, 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [rooms]);

  const availableCities = useMemo(() => {
    const set = new Set();
    (rooms || []).forEach((room) => {
      const city = room.hotel?.city || room.hotelCity;
      if (city && typeof city === "string") set.add(city.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rooms]);

  const [openFilter, setOpenFilter] = useState(false);
  const [selectedFilters, setSelectedFilters] = useState({
    roomType: [],
    priceRange: [],
    rating: [],
  });
  const [selectedSort, setSelectedSort] = useState("");

  const roomTypes = ["Single Bed", "Double Bed", "Luxury Room", "Family Suite"];

  const priceRanges = useMemo(() => {
    const usdRanges = [
      { label: "Under $100", min: 0, max: 100 },
      { label: "$100 – $300", min: 100, max: 300 },
      { label: "$300 – $500", min: 300, max: 500 },
      { label: "$500 – $1,000", min: 500, max: 1000 },
      { label: "$1,000+", min: 1000, max: Infinity },
    ];
    if (selectedCurrency === "USD") {
      return usdRanges.map((r) => ({ ...r, display: r.label }));
    }
    return usdRanges.map((r) => {
      const lo = convertPrice(r.min);
      const hi = r.max === Infinity ? "+" : convertPrice(r.max);
      const symbol = currency;
      const display = r.max === Infinity
        ? `${symbol}${lo.toLocaleString()}+`
        : `${symbol}${lo.toLocaleString()} – ${symbol}${hi.toLocaleString()}`;
      return { ...r, display };
    });
  }, [selectedCurrency, convertPrice, currency]);

  const ratingOptions = ["3+ stars", "4+ stars", "5 stars"];
  const sortOptions = ["Price: Low to High", "Price: High to Low", "Newest First", "Highest Rated"];

  const handleFilterChange = (checked, value, type) => {
    setSelectedFilters((prev) => {
      const updated = { ...prev };
      if (checked) {
        updated[type] = [...updated[type], value];
      } else {
        updated[type] = updated[type].filter((item) => item !== value);
      }
      return updated;
    });
  };

  const handleSortChange = (sortOption) => setSelectedSort(sortOption);

  const searchDestination = searchParams.get("destination");
  const searchHotelId = searchParams.get("hotelId");
  const searchHotelName = searchParams.get("hotelName");
  const searchCheckIn = searchParams.get("checkIn");
  const searchCheckOut = searchParams.get("checkOut");
  const searchGuests = searchParams.get("guests");

  const roomLinkQuery = useMemo(() => {
    const qp = new URLSearchParams();
    if (searchCheckIn) qp.set("checkIn", searchCheckIn);
    if (searchCheckOut) qp.set("checkOut", searchCheckOut);
    if (searchGuests) qp.set("guests", searchGuests);
    const qs = qp.toString();
    return qs ? `?${qs}` : "";
  }, [searchCheckIn, searchCheckOut, searchGuests]);

  const allFiltered = useMemo(() => {
    const matchRoomType = (room) => {
      if (selectedFilters.roomType.length === 0) return true;
      return selectedFilters.roomType.includes(room.roomType);
    };

    const matchesPriceRange = (room) => {
      if (selectedFilters.priceRange.length === 0) return true;
      return selectedFilters.priceRange.some((range) => {
        const match = priceRanges.find((r) => r.display === range);
        if (!match) return false;
        return room.pricePerNight >= match.min && room.pricePerNight <= match.max;
      });
    };

    const matchesRating = (room) => {
      if (selectedFilters.rating.length === 0) return true;
      const rating = room.rating || room.stars || 0;
      return selectedFilters.rating.some((filter) => {
        const minStars = parseInt(filter, 10);
        return rating >= minStars;
      });
    };

    const filterDestination = (room) => {
      const amenityParam = searchParams.get("amenity");
      if (amenityParam) {
        const q = amenityParam.trim().toLowerCase();
        const list = Array.isArray(room.amenities) ? room.amenities : [];
        const matchesAmenity = list.some((a) => {
          const lower = String(a).toLowerCase();
          if (lower.includes(q)) return true;
          if (q === "restaurant" && lower.includes("dining")) return true;
          if (q === "beachfront" && lower.includes("beach")) return true;
          return false;
        });
        if (!matchesAmenity) return false;
      }

      const hotelTypeParam = searchParams.get("hotelType");
      if (hotelTypeParam) {
        const types = Array.isArray(room.hotel?.hotelTypes) ? room.hotel.hotelTypes : [];
        if (!types.some((t) => t.toUpperCase() === hotelTypeParam.trim().toUpperCase())) {
          return false;
        }
      }

      if (searchHotelId) {
        const roomHotelId = String(room.hotel?._id || room.hotelId || "");
        if (roomHotelId !== searchHotelId) return false;
      }

      const destination = searchParams.get("destination");
      if (!destination) return true;
      const query = destination.trim().toLowerCase();
      const haystack = [
        room.hotelCity,
        room.hotel?.city,
        room.hotel?.country,
        room.hotel?.destination,
        room.hotelName,
        room.hotel?.name,
        room.hotelAddress,
        room.hotel?.address,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      // Alias "bali" to Indonesian Bali cities (Ubud, Seminyak, Nusa Dua)
      if (query === "bali" && (haystack.includes("indonesia") || haystack.includes("ubud") || haystack.includes("seminyak") || haystack.includes("nusa dua"))) {
        return true;
      }
      if ((query === "uae" || query === "emirates") && haystack.includes("united arab emirates")) {
        return true;
      }

      return haystack.includes(query);
    };

    const sortRooms = (a, b) => {
      if (selectedSort === "Price: Low to High") return a.pricePerNight - b.pricePerNight;
      if (selectedSort === "Price: High to Low") return b.pricePerNight - a.pricePerNight;
      if (selectedSort === "Newest First") return new Date(b.createdAt) - new Date(a.createdAt);
      if (selectedSort === "Highest Rated") return (b.rating || 0) - (a.rating || 0);
      return 0;
    };

    return rooms.filter((room) =>
      matchRoomType(room) && matchesPriceRange(room) && matchesRating(room) && filterDestination(room)
    ).sort(sortRooms);
  }, [rooms, selectedFilters, priceRanges, selectedSort, searchParams, searchHotelId]);

  const filteredRooms = allFiltered.slice(0, visibleCount);
  const hasMore = allFiltered.length > visibleCount;

  const activeFilters = [...selectedFilters.roomType, ...selectedFilters.priceRange, ...selectedFilters.rating];

  const clearFilters = () => {
    setSelectedFilters({ roomType: [], priceRange: [], rating: [] });
    setSelectedSort("");
    setSearchParams({});
    setVisibleCount(ITEMS_PER_PAGE);
  };

  const removeFilter = (value) => {
    setSelectedFilters((prev) => ({
      roomType: prev.roomType.filter((item) => item !== value),
      priceRange: prev.priceRange.filter((item) => item !== value),
      rating: prev.rating.filter((item) => item !== value),
    }));
  };

  const filteredCount = allFiltered.length;

  return (
    <div className="pt-20 min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div className="max-w-[1300px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
          <div>
            <p className="luxury-kicker">Rooms</p>
            <h1 className="text-3xl md:text-4xl font-playfair text-adaptive mt-1">
              {searchDestination
                ? `Stays in ${searchDestination}`
                : "Find your next stay"}
            </h1>
            <p className="text-sm text-adaptive/50 mt-1">
              {pageLoading ? 'Loading rooms...' : `Showing ${Math.min(visibleCount, filteredCount)} of ${filteredCount} rooms`}
            </p>
            <AnimatePresence>
              {(searchCheckIn || searchCheckOut || searchHotelId) && (
                <motion.div
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="mt-4 flex flex-wrap gap-2 text-xs text-adaptive/70"
                >
                  {searchHotelId && (
                    <button
                      type="button"
                      onClick={() => {
                        const params = new URLSearchParams(searchParams);
                        params.delete("hotelId");
                        params.delete("hotelName");
                        setSearchParams(params);
                      }}
                      className="luxury-card-soft inline-flex items-center gap-1.5 px-3 py-2 hover:border-[var(--accent)] cursor-pointer"
                    >
                      <span>Hotel: {searchHotelName || "Selected stay"}</span>
                      <span aria-hidden="true">✕</span>
                    </button>
                  )}
                  {searchCheckIn && (
                    <span className="luxury-card-soft px-3 py-2">
                      Check-in: {formatSearchDate(searchCheckIn)}
                    </span>
                  )}
                  {searchCheckOut && (
                    <span className="luxury-card-soft px-3 py-2">
                      Check-out: {formatSearchDate(searchCheckOut)}
                    </span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Destination selector */}
            <select
              value={searchDestination || ""}
              onChange={(e) => {
                const val = e.target.value;
                const params = new URLSearchParams(searchParams);
                if (val) { params.set("destination", val); } else { params.delete("destination"); }
                setSearchParams(params);
                setVisibleCount(ITEMS_PER_PAGE);
              }}
              className="luxury-select text-sm min-w-[8rem]"
            >
              <option value="" className="bg-[var(--surface)] text-[var(--text)]">All destinations</option>
              {availableCities.map((city) => (
                <option key={city} value={city} className="bg-[var(--surface)] text-[var(--text)]">{city}</option>
              ))}
            </select>

            <select
              value={selectedSort}
              onChange={(e) => handleSortChange(e.target.value)}
              className="luxury-select text-sm min-w-[10rem]"
            >
              <option value="" className="bg-[var(--surface)] text-[var(--text)]">Sort: Recommended</option>
              {sortOptions.map((option) => (
                <option key={option} value={option} className="bg-[var(--surface)] text-[var(--text)]">{option}</option>
              ))}
            </select>
            <button onClick={clearFilters} className="press-scale ghost-button px-4 py-2.5 text-sm">Reset</button>

            {/* Mobile filter toggle */}
            <button
              onClick={() => setOpenFilter(!openFilter)}
              className="press-scale lg:hidden ghost-button px-4 py-2.5 text-sm"
            >
              Filters{activeFilters.length > 0 ? ` (${activeFilters.length})` : ''}
            </button>
          </div>
        </div>

        {/* Filters and results grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar filter panel - collapsible on mobile */}
          <AnimatePresence>
            {openFilter && (
              <motion.aside
                initial={false}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="lg:hidden col-span-full overflow-hidden overscroll-contain"
              >
                <div className="luxury-card p-5 space-y-5 mb-4">
                  <FilterContent
                    roomTypes={roomTypes}
                    selectedFilters={selectedFilters}
                    handleFilterChange={handleFilterChange}
                    priceRanges={priceRanges}
                    ratingOptions={ratingOptions}
                  />
                </div>
              </motion.aside>
            )}
          </AnimatePresence>

          <aside className="hidden lg:block space-y-4 lg:col-span-3">
            <div className="luxury-card p-5 space-y-5">
              <FilterContent
                roomTypes={roomTypes}
                selectedFilters={selectedFilters}
                handleFilterChange={handleFilterChange}
                priceRanges={priceRanges}
                ratingOptions={ratingOptions}
              />
            </div>
          </aside>

          <main className="space-y-4 min-w-0 lg:col-span-9">
            {/* Active filter chips */}
            {activeFilters.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {activeFilters.map((filter) => (
                  <button
                    key={filter}
                    onClick={() => removeFilter(filter)}
                    className="luxury-card-soft flex items-center gap-2 px-3 py-1.5 text-xs text-adaptive/70"
                  >
                    {filter}
                    <span className="text-adaptive/40 hover:text-adaptive transition-colors">✕</span>
                  </button>
                ))}
              </div>
            )}

            {/* Loading skeleton */}
            {pageLoading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
            )}

            {/* Empty state */}
            {!pageLoading && filteredRooms.length === 0 && (
              <div className="luxury-card p-10 text-center">
                <h3 className="font-playfair text-xl text-adaptive mb-2">No rooms found</h3>
                <p className="text-adaptive/50 mb-5">Try adjusting your filters or destination.</p>
                <button onClick={clearFilters} className="gold-button px-6 py-2.5 text-sm">Clear filters</button>
              </div>
            )}

            {/* Room cards */}
            {!pageLoading && filteredRooms.length > 0 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {filteredRooms.map((room) => (
                    <article
                      key={room._id}
                      className="luxury-card overflow-hidden transition-shadow duration-200 flex flex-col group hover:shadow-[var(--shadow-md)]"
                    >
                      <Link
                        to={`/rooms/${room._id}${roomLinkQuery}`}
                        className="relative h-44 overflow-hidden block bg-[var(--surface-sunken)]"
                        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                      >
                        {room.images?.[0] ? (
                          <img
                            src={room.images[0]}
                            alt={room.hotel?.name || "room"}
                            width={400}
                            height={176}
                            loading="lazy"
                            decoding="async"
                            className="img-hairline w-full h-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[var(--text-subtle)]">
                            No image
                          </div>
                        )}
                        <div className="tabular-nums absolute top-3 left-3 rounded-full border border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-md px-3 py-1 text-xs font-semibold text-[var(--text)] shadow-[var(--shadow-sm)]">
                          {formatPrice(room.pricePerNight)} / night
                        </div>
                        {(room.rating || room.stars) >= 4.5 && (
                          <div className="absolute top-3 right-3 bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border)] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.15em]">
                            Featured
                          </div>
                        )}
                      </Link>

                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex-1">
                          <Link
                            to={`/rooms/${room._id}${roomLinkQuery}`}
                            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                            className="font-playfair text-lg text-[var(--text)] hover:text-[var(--accent)] transition-colors"
                          >
                            {room.hotel?.name || "Luxury Hotel"}
                          </Link>
                          <div className="flex items-center gap-2 mt-1">
                            <StarRating rating={room.rating || room.stars || 4} />
                            <span className="tabular-nums text-xs text-[var(--text-muted)]">{(room.rating || room.stars || 4).toFixed(1)}</span>
                          </div>
                          <p className="text-sm text-[var(--text-muted)] mt-0.5">{room.roomType || room.type || "Signature room"}</p>
                          <p className="text-xs text-[var(--text-subtle)] mt-1">
                            {room.hotel?.city || room.hotel?.address || "Prime location"}
                            {room.capacity ? ` · Up to ${room.capacity} guests` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-1.5 mt-4">
                          {room.amenities?.slice(0, 2).map((amenity) => (
                            <span key={amenity} className="px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface-sunken)] text-[var(--text-muted)] text-[0.7rem]">
                              {amenity}
                            </span>
                          ))}
                          {room.amenities?.length > 2 && (
                            <span className="px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface-sunken)] text-[var(--text-muted)] text-[0.7rem]">
                              +{room.amenities.length - 2}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between mt-5 pt-4 border-t border-[var(--border)]">
                          <div>
                            <span className="tabular-nums text-lg font-semibold text-[var(--text)]">{formatPrice(room.pricePerNight)}</span>
                            <span className="text-sm text-[var(--text-muted)] ml-1">/ night</span>
                          </div>
                          <Link
                            to={`/rooms/${room._id}${roomLinkQuery}`}
                            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                            className="press-scale inline-flex items-center justify-center rounded-lg bg-[var(--action)] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                          >
                            View
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Load more */}
                {hasMore && (
                  <div className="flex justify-center pt-6">
                    <button
                      onClick={() => setVisibleCount((prev) => prev + ITEMS_PER_PAGE)}
                      className="press-scale ghost-button px-8 py-3 text-sm uppercase tracking-[0.18em]"
                    >
                      Show {Math.min(ITEMS_PER_PAGE, allFiltered.length - visibleCount)} more rooms
                    </button>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

// FilterContent — Renders the filter sidebar sections for room type, price, and rating
const FilterContent = ({ roomTypes, selectedFilters, handleFilterChange, priceRanges, ratingOptions }) => (
  <>
    <div>
      <label className="block text-xs font-space uppercase tracking-[0.2em] text-[var(--text-muted)] mb-3">Room Type</label>
      <div className="space-y-2">
        {roomTypes.map((room, index) => (
          <Checkbox
            key={index}
            label={room}
            selected={selectedFilters.roomType.includes(room)}
            onChange={(checked) => handleFilterChange(checked, room, "roomType")}
          />
        ))}
      </div>
    </div>

    <div className="luxury-divider" />

    <div>
      <label className="block text-xs font-space uppercase tracking-[0.2em] text-[var(--text-muted)] mb-3">Price per night</label>
      <div className="space-y-2">
        {priceRanges.map((range, index) => (
          <Checkbox
            key={index}
            label={range.display}
            selected={selectedFilters.priceRange.includes(range.display)}
            onChange={(checked) => handleFilterChange(checked, range.display, "priceRange")}
          />
        ))}
      </div>
    </div>

    <div className="luxury-divider" />

    <div>
      <label className="block text-xs font-space uppercase tracking-[0.2em] text-[var(--text-muted)] mb-3">Rating</label>
      <div className="space-y-2">
        {ratingOptions.map((option) => (
          <Checkbox
            key={option}
            label={option}
            selected={selectedFilters.rating.includes(option)}
            onChange={(checked) => handleFilterChange(checked, option, "rating")}
          />
        ))}
      </div>
    </div>
  </>
);

export default AllRooms;
