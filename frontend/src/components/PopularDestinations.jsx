import React from "react";
import { Link } from "react-router-dom";
import Title from "./Title";
import { useAppContext } from "../context/AppContext";
import popularDestinations from "../data/popularDestinations";

// PopularDestinations — Clean destination discovery grid enriched with live room counts & starting prices
const PopularDestinations = () => {
  const { rooms, formatPrice, navigate } = useAppContext();

  // Compute real starting price & available room count per destination when rooms are loaded
  const getCityStats = (cityName) => {
    const matching = (rooms || []).filter((room) => {
      const city = room.hotel?.city || room.hotelAddress || "";
      return city.toLowerCase().includes(cityName.toLowerCase());
    });
    if (matching.length === 0) return null;
    const minPrice = Math.min(...matching.map((r) => Number(r.pricePerNight) || 0).filter((p) => p > 0));
    return {
      count: matching.length,
      minPrice: Number.isFinite(minPrice) && minPrice > 0 ? minPrice : null,
    };
  };

  const featured = popularDestinations.slice(0, 4);

  return (
    <section id="popular-destinations" className="luxury-section bg-[var(--bg)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <Title
            align="left"
            title="Curated Destinations"
            subtitle="Explore sought-after cities and coastal retreats with direct access to available rooms."
          />
          <Link
            to="/rooms"
            className="ghost-button self-start md:self-auto"
          >
            View All Destinations
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((destination) => {
            const liveStats = getCityStats(destination.name);
            return (
              <article
                key={destination.name}
                onClick={() => navigate(`/rooms?destination=${encodeURIComponent(destination.name)}`)}
                className="group luxury-card flex cursor-pointer flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="relative overflow-hidden" style={{ aspectRatio: "4/3" }}>
                  <img
                    src={destination.image}
                    alt={`${destination.name} destination`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 image-scrim" />
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-[#F4F0E6]">
                    <h3 className="font-playfair text-2xl font-normal !text-[#F4F0E6]">
                      {destination.name}
                    </h3>
                    <span className="rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-[#F4F0E6] backdrop-blur-sm">
                      {destination.temp}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                  <p className="line-clamp-2 text-sm text-[var(--text-muted)]">
                    {destination.description}
                  </p>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs">
                    <span className="font-medium text-[var(--text-muted)]">
                      {liveStats
                        ? `${liveStats.count} room${liveStats.count > 1 ? "s" : ""} available`
                        : destination.hotels}
                    </span>
                    <span className="font-semibold text-[var(--accent)]">
                      {liveStats?.minPrice
                        ? `From ${formatPrice(liveStats.minPrice)}`
                        : "Explore →"}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default PopularDestinations;
