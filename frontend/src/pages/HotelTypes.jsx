import React, { useEffect, useState } from "react";
import { useAppContext } from "../context/useAppContext";
import Title from "../components/Title";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/Card";

const HotelTypes = () => {
  const { axios, navigate } = useAppContext();
  const [hotelTypes, setHotelTypes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Hotel Types — SmartStayX";
    let active = true;
    (async () => {
      try {
        const { data } = await axios.get("/api/hotel-types");
        if (active && data?.success) setHotelTypes(data.hotelTypes || []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [axios]);

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 pb-20 pt-28 text-[var(--text)] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <Title
          align="left"
          title="All Hotel & Property Types"
          subtitle="Browse all 26 accommodation styles across our global collection."
        />

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="luxury-card h-64 animate-pulse bg-[var(--surface)]" />
            ))}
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
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 image-scrim" />
                  <span className="absolute top-3 right-3 rounded-full border border-[var(--border)] bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-[#D6B36A]">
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
    </div>
  );
};

export default HotelTypes;
