import React, { useState } from "react";
import { Link } from "react-router-dom";
import HotelCard from "./HotelCard";
import Title from "./Title";
import BookingModal from "./BookingModal";
import { useAppContext } from "../context/AppContext";

const SkeletonCard = () => (
  <div className="luxury-card animate-pulse overflow-hidden">
    <div className="bg-[var(--surface-sunken)]" style={{ aspectRatio: "4/3" }} />
    <div className="space-y-3 p-5">
      <div className="h-3 w-1/3 rounded bg-[var(--surface-sunken)]" />
      <div className="h-5 w-3/4 rounded bg-[var(--surface-sunken)]" />
      <div className="h-3 w-1/2 rounded bg-[var(--surface-sunken)]" />
      <div className="mt-4 h-9 w-full rounded bg-[var(--surface-sunken)]" />
    </div>
  </div>
);

// FeaturedDestination — Single unified room discovery section backed by real API rooms
const FeaturedDestination = () => {
  const { rooms } = useAppContext();
  const [bookingRoom, setBookingRoom] = useState(null);

  const displayRooms = (rooms || []).slice(0, 6);

  return (
    <section id="featured-rooms" className="luxury-section bg-[var(--bg-subtle)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <Title
            align="left"
            title="Rooms & Suites"
            subtitle="Live room availability, transparent nightly rates, and direct booking across our partner hotels."
          />
          <Link
            to="/rooms"
            className="gold-button self-start md:self-auto"
          >
            Browse All Rooms
          </Link>
        </div>

        {rooms && rooms.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {displayRooms.map((room) => (
              <HotelCard
                key={room._id || room.id}
                room={room}
                onBook={setBookingRoom}
              />
            ))}
          </div>
        )}
      </div>

      <BookingModal
        isOpen={Boolean(bookingRoom)}
        onClose={() => setBookingRoom(null)}
        initialRoom={bookingRoom}
      />
    </section>
  );
};

export default FeaturedDestination;
