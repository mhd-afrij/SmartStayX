import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import Title from "./Title";
import { useAppContext } from "../context/AppContext";

// PopularDestinations — Real destination discovery grouped by Country from live MongoDB hotels & rooms,
// connected directly to /rooms filtering and the interactive 3D Earth section (#explore-world).
const PopularDestinations = () => {
  const { rooms, axios, formatPrice, navigate } = useAppContext();
  const [hotels, setHotels] = useState([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await axios.get("/api/hotels/all");
        const list = res.data?.hotels || res.data?.data || [];
        if (active && Array.isArray(list)) setHotels(list);
      } catch {
        // Fallback cleanly to rooms already in context
      }
    })();
    return () => {
      active = false;
    };
  }, [axios]);

  const destinations = useMemo(() => {
    const map = new Map();

    // Seed from real hotels grouped by country (fallback to city if country unset)
    for (const h of hotels) {
      const country = (h.country || h.city || "").trim();
      if (!country) continue;
      const key = country.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name: country,
          cities: new Set(),
          image: h.image || h.images?.[0] || "",
          description: h.description || `Explore curated stays and direct booking in ${country}.`,
          hotelIds: new Set(),
          roomCount: 0,
          minPrice: null,
        });
      }
      const entry = map.get(key);
      if (h._id) entry.hotelIds.add(String(h._id));
      if (h.city) entry.cities.add(h.city.trim());
      if (!entry.image && (h.image || h.images?.[0])) {
        entry.image = h.image || h.images?.[0];
      }
    }

    // Enrich with real rooms & live starting prices
    for (const room of rooms || []) {
      const country = (room.hotel?.country || room.hotel?.city || room.hotelCity || "").trim();
      if (!country) continue;
      const key = country.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name: country,
          cities: new Set(),
          image: room.images?.[0] || room.hotel?.image || "",
          description: room.hotel?.description || `Explore curated stays and direct booking in ${country}.`,
          hotelIds: new Set(),
          roomCount: 0,
          minPrice: null,
        });
      }
      const entry = map.get(key);
      if (room.hotel?._id) entry.hotelIds.add(String(room.hotel._id));
      if (room.hotel?.city || room.hotelCity) {
        entry.cities.add((room.hotel?.city || room.hotelCity).trim());
      }
      entry.roomCount += 1;
      if (!entry.image && (room.images?.[0] || room.hotel?.image)) {
        entry.image = room.images?.[0] || room.hotel?.image;
      }
      const price = Number(room.pricePerNight);
      if (Number.isFinite(price) && price > 0) {
        entry.minPrice = entry.minPrice === null ? price : Math.min(entry.minPrice, price);
      }
    }

    return Array.from(map.values())
      .map((entry) => ({
        name: entry.name,
        cities: Array.from(entry.cities),
        image: entry.image,
        description: entry.description,
        hotelCount: entry.hotelIds.size,
        roomCount: entry.roomCount,
        minPrice: entry.minPrice,
      }))
      .sort((a, b) => (b.hotelCount + b.roomCount) - (a.hotelCount + a.roomCount))
      .slice(0, 5);
  }, [hotels, rooms]);

  const handleFocusOnGlobe = (e, countryName) => {
    e.stopPropagation();
    window.dispatchEvent(
      new CustomEvent("smartstayx:focus-destination", {
        detail: { country: countryName },
      })
    );
    const globeEl = document.getElementById("explore-world");
    if (globeEl) {
      globeEl.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      navigate("/location-overview");
    }
  };

  return (
    <section id="popular-destinations" className="luxury-section bg-[var(--bg)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <Title
            align="left"
            title="Curated Destinations"
            subtitle="Five iconic countries with verified boutique hotels, live room rates, and interactive 3D Earth discovery."
          />
          <Link to="/rooms" className="ghost-button self-start md:self-auto">
            View All Stays
          </Link>
        </div>

        {destinations.length === 0 ? (
          <div className="luxury-card flex flex-col items-center justify-center p-10 text-center">
            <p className="text-sm text-[var(--text-muted)]">
              No destinations found in the live catalog yet.
            </p>
            <Link to="/rooms" className="gold-button mt-4">
              Browse All Rooms
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {destinations.map((destination) => (
              <article
                key={destination.name}
                onClick={() => navigate(`/rooms?destination=${encodeURIComponent(destination.name)}`)}
                className="group luxury-card flex cursor-pointer flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="relative overflow-hidden bg-[var(--surface-sunken)]" style={{ aspectRatio: "4/3" }}>
                  {destination.image ? (
                    <img
                      src={destination.image}
                      alt={`${destination.name} destination`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-[var(--text-muted)]">
                      {destination.name}
                    </div>
                  )}
                  <div className="absolute inset-0 image-scrim" />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-[#F4F0E6]">
                    <h3 className="font-playfair text-xl font-normal leading-tight !text-[#F4F0E6]">
                      {destination.name}
                    </h3>
                    <span className="shrink-0 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-[#D6B36A] backdrop-blur-sm">
                      {destination.hotelCount} {destination.hotelCount === 1 ? "hotel" : "hotels"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    {destination.cities.length > 0 && (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{destination.cities.join(" · ")}</span>
                      </p>
                    )}
                    <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      {destination.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                    <span className="font-medium text-[var(--text-muted)]">
                      {destination.roomCount > 0
                        ? `${destination.roomCount} rooms`
                        : `${destination.hotelCount} hotels`}
                    </span>
                    <span className="font-semibold text-[var(--accent)]">
                      {destination.minPrice
                        ? `From ${formatPrice(destination.minPrice)}`
                        : "Explore →"}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default PopularDestinations;
