import React from "react";
import { Link } from "react-router-dom";
import Title from "./Title";
import { useAppContext } from "../context/useAppContext";

// ExclusiveOffer — Live packages from the offers API; hidden automatically when no offers exist
const ExclusiveOffer = () => {
  const { offers, rooms } = useAppContext();
  const offerList = Array.isArray(offers) ? offers : [];

  // Rule B: Do not render an empty offers section when there are no active offers
  if (offerList.length === 0) {
    return null;
  }

  const formatExpiry = (value) => {
    if (!value) return "Limited time";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  const roomFor = (offer) => {
    const roomId = offer.room?._id || offer.room;
    return (rooms || []).find((room) => room._id === roomId) || null;
  };

  return (
    <section id="offers" className="luxury-section bg-[var(--bg)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <Title
            align="left"
            title="Exclusive Offers & Packages"
            subtitle="Active seasonal rates from our partner hotels, applied directly to eligible rooms."
          />
          <Link to="/rooms" className="ghost-button self-start md:self-auto">
            Browse All Rooms
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {offerList.map((offer) => {
            const room = roomFor(offer);
            const image = offer.image || room?.images?.[0];
            const roomId = room?._id || offer.room?._id || offer.room;

            return (
              <article
                key={offer._id || offer.title}
                className="luxury-card group flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="relative overflow-hidden bg-[var(--surface-sunken)]" style={{ aspectRatio: "16/10" }}>
                  {image && (
                    <img
                      src={image}
                      alt={offer.title}
                      width={480}
                      height={300}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <span className="absolute top-3.5 left-3.5 rounded-full bg-[var(--action)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--action-text)]">
                    {offer.discountPercent}% Off
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    <h3 className="font-playfair text-2xl font-medium text-[var(--text)]">
                      {offer.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm text-[var(--text-muted)]">
                      {offer.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs">
                    <span className="text-[var(--text-subtle)]">
                      Valid until {formatExpiry(offer.expiryDate)}
                    </span>
                    <Link
                      to={roomId ? `/rooms/${roomId}` : "/rooms"}
                      onClick={() => window.scrollTo(0, 0)}
                      className="font-semibold text-[var(--accent)] hover:underline"
                    >
                      View Offer →
                    </Link>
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

export default ExclusiveOffer;
