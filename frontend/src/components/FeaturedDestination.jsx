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
  const { rooms, roomsLoading } = useAppContext();
  const [bookingRoom, setBookingRoom] = useState(null);

  const displayRooms = (rooms || []).slice(0, 6);
  const isLoading = Boolean(roomsLoading);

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

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : displayRooms.length === 0 ? (
          <div className="luxury-card flex flex-col items-center justify-center p-12 text-center">
            <h3 className="text-lg font-semibold text-[var(--text)]">No rooms currently listed</h3>
            <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
              Our partner hotels are updating live availability. Explore all destinations or plan a custom trip.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/rooms" className="gold-button">
                Explore All Rooms
              </Link>
              <Link to="/trip-planner" className="ghost-button">
                Plan a Luxury Trip
              </Link>
            </div>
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
