import React from "react";
import { Link } from "react-router-dom";
import { assets } from "../assets/assets";
import { useAppContext } from "../context/AppContext";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./ui/Card";

// HotelCard — Room card using shadcn/ui Card composition with live API room data
const HotelCard = ({ room, onBook }) => {
  const { formatPrice, navigate } = useAppContext();
  const coverImage = room.images?.length ? room.images[0] : assets.placeholderImage;
  const isAvailable = room.isAvailable !== false;
  const roomDetails = [
    (room.maxGuests || room.maxOccupancy) && `${room.maxGuests || room.maxOccupancy} Guests`,
    room.bedType || room.bedConfiguration,
    (room.sizeSqFt || room.roomSize) && `${room.sizeSqFt || room.roomSize} sq ft`,
  ].filter(Boolean);
  const roomPath = `/rooms/${room._id}`;

  return (
    <Card size="sm" className="group h-full transition-transform duration-300 hover:-translate-y-1">
      <div data-slot="card-media" className="relative h-44 overflow-hidden">
        <Link to={roomPath} onClick={() => window.scrollTo(0, 0)} className="block h-full w-full">
          <img
            src={coverImage}
            alt={room.roomType || "Room"}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>
        <span
          className={`absolute top-3.5 right-3.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] backdrop-blur-md ${
            isAvailable ? "text-[var(--success)]" : "text-[var(--danger)]"
          }`}
        >
          {isAvailable ? "Available" : "Booked"}
        </span>
      </div>

      <CardHeader>
        <CardDescription className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
          {room.hotelName || room.hotel?.name || "SmartStayX"}
        </CardDescription>
        <CardTitle className="text-lg">
          <Link to={roomPath} onClick={() => window.scrollTo(0, 0)} className="hover:text-[var(--accent)] transition-colors">
            {room.roomType || "Luxury Suite"}
          </Link>
        </CardTitle>
        {(room.hotelAddress || room.hotel?.address || room.hotel?.city) && (
          <CardDescription className="truncate">
            {room.hotelAddress || room.hotel?.address || room.hotel?.city}
          </CardDescription>
        )}
        <CardAction>
          <span className="rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)]">
            {formatPrice(room.pricePerNight)}
          </span>
        </CardAction>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5">
        {roomDetails.length > 0 && (
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {roomDetails.join(" · ")}
          </p>
        )}

        {room.amenities?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {room.amenities.slice(0, 3).map((amenity) => (
              <span
                key={amenity}
                className="rounded-full border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]"
              >
                {amenity}
              </span>
            ))}
            {room.amenities.length > 3 && (
              <span className="self-center text-[11px] text-[var(--text-subtle)]">
                +{room.amenities.length - 3}
              </span>
            )}
          </div>
        )}
      </CardContent>

      <CardFooter className="mt-auto gap-3">
        <div className="num text-base font-semibold text-[var(--text)]">
          {formatPrice(room.pricePerNight)}
          <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">/ night</span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={roomPath}
            onClick={() => window.scrollTo(0, 0)}
            className="ghost-button !h-8 !px-3 !text-xs"
          >
            Details
          </Link>
          <button
            type="button"
            disabled={!isAvailable}
            onClick={() => (onBook ? onBook(room) : navigate(roomPath))}
            className="gold-button !h-8 !px-3.5 !text-xs"
          >
            {isAvailable ? "Book Now" : "Unavailable"}
          </button>
        </div>
      </CardFooter>
    </Card>
  );
};

export default HotelCard;
