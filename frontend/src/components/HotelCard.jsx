import React from "react";
import { motion } from "framer-motion";
import { assets } from "../assets/assets";
import { Link } from "react-router-dom";
import { useAppContext } from "../context/AppContext";

// HotelCard — Room card with real API data and direct booking action
const HotelCard = ({ room, onBook }) => {
  const { formatPrice, navigate } = useAppContext();
  const coverImage = room.images?.length ? room.images[0] : assets.placeholderImage;
  const roomDetails = [
    room.maxOccupancy && `Up to ${room.maxOccupancy} guests`,
    room.bedConfiguration,
    room.roomSize && `${room.roomSize} m²`,
  ].filter(Boolean);
  const roomPath = `/rooms/${room._id}`;

  return (
    <motion.div whileHover={{ y: -6 }} transition={{ duration: 0.24 }} className="luxury-card group flex h-full flex-col overflow-hidden">
      <Link to={roomPath} onClick={() => scrollTo(0, 0)} className="block flex-1">
        <div className="relative overflow-hidden" style={{ aspectRatio: '4/3' }}>
          <img
            src={coverImage}
            alt={room.roomType || 'Room'}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>

        <div className="flex flex-col gap-2 p-5">
          <span className="luxury-kicker text-[0.62rem]">{room.hotelName || room.hotel?.name || 'SmartStayX stay'}</span>
          <h3 className="font-playfair text-lg leading-tight text-white">{room.roomType || 'Room'}</h3>
          {room.hotel?.description && (
            <p className="line-clamp-2 text-sm text-white/70">{room.hotel.description}</p>
          )}
          <p className="truncate text-xs text-white/50">{room.hotelAddress || room.hotel?.address || ''}</p>

          {roomDetails.length > 0 && (
            <p className="text-xs text-ivory">{roomDetails.join(' · ')}</p>
          )}

          {room.amenities?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {room.amenities.slice(0, 4).map((amenity) => (
                <span key={amenity} className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[0.65rem] text-white/70">
                  {amenity}
                </span>
              ))}
              {room.amenities.length > 4 && (
                <span className="text-[0.65rem] text-white/50">+{room.amenities.length - 4} more</span>
              )}
            </div>
          )}
        </div>
      </Link>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-5 pt-4">
        <div className="text-lg font-semibold text-white">
          {formatPrice(room.pricePerNight)}
          <span className="ml-1 text-xs font-normal text-white/50">/night</span>
        </div>
        <div className="flex items-center gap-2">
          <Link to={roomPath} onClick={() => scrollTo(0, 0)} className="ghost-button px-3! py-2! text-[0.65rem] uppercase tracking-[0.14em]!">
            View Details
          </Link>
          <button
            type="button"
            onClick={() => (onBook ? onBook(room) : navigate(roomPath))}
            className="gold-button px-4! py-2! text-[0.65rem] uppercase tracking-[0.18em]! cursor-pointer whitespace-nowrap"
          >
            Book Now
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default HotelCard;
