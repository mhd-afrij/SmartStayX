import React from "react";
import { Link } from "react-router-dom";
import { assets } from "../assets/assets";
import { useAppContext } from "../context/AppContext";

// HotelCard — Room card displaying real API room data, amenities, availability, and direct booking action
const HotelCard = ({ room, onBook }) => {
  const { formatPrice, navigate } = useAppContext();
  const coverImage = room.images?.length ? room.images[0] : assets.placeholderImage;
  const isAvailable = room.isAvailable !== false;
  const roomDetails = [
    room.maxOccupancy && `${room.maxOccupancy} Guests`,
    room.bedConfiguration,
    room.roomSize && `${room.roomSize} m²`,
  ].filter(Boolean);
  const roomPath = `/rooms/${room._id}`;

  return (
    <article className="luxury-card group flex h-full flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1">
      <Link to={roomPath} onClick={() => window.scrollTo(0, 0)} className="block flex-1">
        <div className="relative overflow-hidden" style={{ aspectRatio: "4/3" }}>
          <img
            src={coverImage}
            alt={room.roomType || "Room"}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <span
            className={`absolute top-3.5 right-3.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] backdrop-blur-md ${
              isAvailable
                ? "bg-[var(--surface)]/90 text-[var(--success)] border border-[var(--border)]"
                : "bg-[var(--surface)]/90 text-[var(--danger)] border border-[var(--border)]"
            }`}
          >
            {isAvailable ? "Available" : "Booked"}
          </span>
        </div>

        <div className="flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
              {room.hotelName || room.hotel?.name || "SmartStayX"}
            </span>
          </div>

          <h3 className="font-playfair text-xl font-medium leading-snug text-[var(--text)]">
            {room.roomType || "Luxury Suite"}
          </h3>

          {(room.hotelAddress || room.hotel?.address || room.hotel?.city) && (
            <p className="truncate text-xs text-[var(--text-subtle)]">
              {room.hotelAddress || room.hotel?.address || room.hotel?.city}
            </p>
          )}

          {roomDetails.length > 0 && (
            <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
              {roomDetails.join(" · ")}
            </p>
          )}

          {room.amenities?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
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
        </div>
      </Link>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-4">
        <div className="num text-lg font-semibold text-[var(--text)]">
          {formatPrice(room.pricePerNight)}
          <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">/ night</span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={roomPath}
            onClick={() => window.scrollTo(0, 0)}
            className="ghost-button !h-9 !px-3.5 !text-xs"
          >
            Details
          </Link>
          <button
            type="button"
            disabled={!isAvailable}
            onClick={() => (onBook ? onBook(room) : navigate(roomPath))}
            className="gold-button !h-9 !px-4 !text-xs"
          >
            Book Now
          </button>
        </div>
      </div>
    </article>
  );
};

export default HotelCard;
