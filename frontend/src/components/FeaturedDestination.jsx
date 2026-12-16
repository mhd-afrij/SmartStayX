import React, { useState } from "react";
import { Link } from "react-router-dom";
import HotelCard from "./HotelCard";
import Title from "./Title";
import BookingModal from "./BookingModal";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "./ui/Carousel";
import { HotelCardSkeleton } from "./ui/Skeletons";
import { useAppContext } from "../context/useAppContext";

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
              <HotelCardSkeleton key={i} />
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
          <Carousel
            opts={{ align: "start", loop: false }}
            className="w-full"
            aria-label="Featured rooms and suites"
          >
            <CarouselContent className="-ml-5 py-2">
              {displayRooms.map((room) => (
                <CarouselItem
                  key={room._id || room.id}
                  className="basis-full pl-5 md:basis-1/2 lg:basis-1/3"
                >
                  <HotelCard
                    room={room}
                    onBook={setBookingRoom}
                  />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="hidden sm:grid" />
            <CarouselNext className="hidden sm:grid" />
          </Carousel>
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
