import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Title from "./Title";
import { useAppContext } from "../context/useAppContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/Card";
import { CardSkeleton } from "./ui/Skeletons";

const HotelTypesSection = () => {
  const { axios, navigate } = useAppContext();
  const [hotelTypes, setHotelTypes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await axios.get("/api/hotel-types");
        if (active && data?.success && Array.isArray(data.hotelTypes)) {
          setHotelTypes(data.hotelTypes.slice(0, 8));
        }
      } catch {
        // Keep resilient
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [axios]);

  return (
    <section id="hotel-types" className="luxury-section bg-[var(--bg-subtle)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <Title
            align="left"
            title="Find Your Perfect Stay"
            subtitle="From beachfront escapes to elegant city retreats, discover accommodation that matches your travel style."
          />
          <Link to="/hotel-types" className="ghost-button self-start md:self-auto">
            View All Hotel Types
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : hotelTypes.length === 0 ? (
          <div className="luxury-card p-10 text-center text-sm text-[var(--text-muted)]">
            Hotel categories are being updated.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {hotelTypes.map((type) => (
              <Card
                key={type._id || type.code}
                size="sm"
                onClick={() => navigate(`/rooms?hotelType=${encodeURIComponent(type.code)}`)}
                className="group cursor-pointer transition-transform duration-300 hover:-translate-y-1"
              >
                <div data-slot="card-media" className="relative h-40 overflow-hidden bg-[var(--surface-sunken)]">
                  {type.image && (
                    <img
                      src={type.image}
                      alt={type.name}
                      width={400}
                      height={160}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 image-scrim" />
                  <span className="absolute top-3 right-3 rounded-full border border-[var(--border)] bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-[#D6B36A] backdrop-blur-sm">
                    {type.hotelCount ?? 0} {type.hotelCount === 1 ? "hotel" : "hotels"}
                  </span>
                </div>
                <CardHeader>
                  <CardTitle className="text-lg">{type.name}</CardTitle>
                  <CardDescription className="line-clamp-2">{type.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <span className="text-xs font-semibold text-[var(--accent)]">Explore →</span>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default HotelTypesSection;
