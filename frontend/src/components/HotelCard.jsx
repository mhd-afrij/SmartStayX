import React, { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Heart,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  Star,
  Tag,
  Users,
} from "lucide-react";
import { assets } from "../assets/assets";
import { useAppContext } from "../context/useAppContext";
import AmenityChips from "./AmenityChips";
import { Skeleton } from "./ui/Skeleton";

const WISHLIST_STORAGE_KEY = "smartstayx_wishlist";

const readWishlist = () => {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

// HotelCard — Premium hospitality listing card using SmartStayX Linen Ledger tokens & better-ui polish
const HotelCard = ({ room = {}, onBook, onToggleWishlist }) => {
  const { formatPrice, navigate } = useAppContext();

  const images = Array.isArray(room.images) && room.images.length > 0
    ? room.images.filter(Boolean)
    : [assets.placeholderImage];

  const [imgIndex, setImgIndex] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [prevRoomId, setPrevRoomId] = useState(room._id);
  const [isWishlisted, setIsWishlisted] = useState(() => readWishlist().includes(room._id));

  if (prevRoomId !== room._id) {
    setPrevRoomId(room._id);
    setImgIndex(0);
    setImgLoaded(false);
  }

  const currentImage = images[imgIndex] || assets.placeholderImage;
  const isAvailable = room.isAvailable !== false;
  const roomPath = `/rooms/${room._id}`;

  const hotelName = room.hotelName || room.hotel?.name || "SmartStayX";
  const roomTitle = room.roomType || room.name || "Luxury Suite";
  const locationText =
    room.hotelCity ||
    (room.hotel?.city && room.hotel?.country
      ? `${room.hotel.city}, ${room.hotel.country}`
      : room.hotel?.city || room.hotelAddress || room.hotel?.address || "");

  const rating = room.rating ?? room.hotel?.rating;
  const reviewCount = room.reviewCount ?? room.hotel?.reviewCount;
  const hasRating = typeof rating === "number" && rating > 0;

  const guestCount = room.maxGuests || room.maxOccupancy;
  const roomSize = room.sizeSqFt || room.roomSize;
  const bedType = room.bedType || room.bedConfiguration;
  const hasBestRate = Boolean(room.bestRateGuarantee || room.hotel?.bestRateGuarantee);

  const handlePrevImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setImgIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setImgIndex((prev) => (prev + 1) % images.length);
  };

  const handleWishlistToggle = async () => {
    const previous = isWishlisted;
    const next = !previous;
    setIsWishlisted(next);
    try {
      const current = readWishlist();
      const updated = next
        ? Array.from(new Set([...current, room._id]))
        : current.filter((id) => id !== room._id);
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(updated));
      await onToggleWishlist?.(room, next);
    } catch (error) {
      setIsWishlisted(previous);
      try {
        const current = readWishlist();
        const reverted = previous
          ? Array.from(new Set([...current, room._id]))
          : current.filter((id) => id !== room._id);
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(reverted));
      } catch {
        // Ignore storage error during rollback
      }
      toast.error(error?.message || "Could not update saved list");
    }
  };

  return (
    <article
      className="group flex h-full flex-col overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-md)] motion-safe:transition-[transform,box-shadow] motion-safe:duration-300 motion-safe:ease-out motion-safe:hover:-translate-y-1 hover:shadow-[var(--shadow-lg)]"
    >
      {/* A. Hotel Image Section */}
      <div className="relative h-44 w-full overflow-hidden bg-[var(--surface-sunken)] sm:h-46">
        {!imgLoaded && (
          <Skeleton className="absolute inset-0 rounded-none" />
        )}
        <Link
          to={roomPath}
          onClick={() => window.scrollTo(0, 0)}
          className="block h-full w-full"
          aria-label={`View ${roomTitle} at ${hotelName}`}
        >
          <img
            src={currentImage}
            alt={`${roomTitle} at ${hotelName}`}
            loading="lazy"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgLoaded(true)}
            className={`h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 transition-opacity duration-200 motion-safe:transition-[transform,opacity] motion-safe:duration-500 motion-safe:group-hover:scale-105 ${
              imgLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        </Link>

        {/* Top-left location badge */}
        {locationText && (
          <Link
            to={roomPath}
            onClick={() => window.scrollTo(0, 0)}
            className="absolute top-2.5 left-2.5 inline-flex max-w-[58%] items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/92 px-2.5 py-1 text-[11px] font-medium text-[var(--text)] shadow-[var(--shadow-sm)] backdrop-blur-md transition-colors duration-150 hover:bg-[var(--surface)]"
          >
            <MapPin className="h-3 w-3 shrink-0 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">{locationText}</span>
            <ChevronRight className="h-3 w-3 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}

        {/* Top-right availability badge */}
        <span
          className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-[var(--shadow-sm)] backdrop-blur-md ${
            isAvailable
              ? "border-[var(--success)]/30 bg-[var(--success)] text-[var(--on-accent)]"
              : "border-[var(--danger)]/30 bg-[var(--danger)] text-[var(--on-accent)]"
          }`}
        >
          <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{isAvailable ? "Available" : "Booked"}</span>
        </span>

        {/* Bottom-left image gallery counter */}
        <span
          className="num absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-[var(--overlay)] px-2 py-0.5 text-[11px] font-medium text-[#FAF9F6] backdrop-blur-md"
          aria-label={`Image ${imgIndex + 1} of ${images.length}`}
        >
          <ImageIcon className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          <span>
            {imgIndex + 1} / {images.length}
          </span>
        </span>

        {/* Image navigation controls when multiple images exist */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevImage}
              aria-label="Previous room image"
              className="absolute top-1/2 left-2.5 grid h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-[var(--overlay)] text-[#FAF9F6] backdrop-blur-md transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-[var(--text)] hover:text-[var(--surface)] enabled:active:scale-[0.96]"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNextImage}
              aria-label="Next room image"
              className="absolute top-1/2 right-2.5 grid h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-[var(--overlay)] text-[#FAF9F6] backdrop-blur-md transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-[var(--text)] hover:text-[var(--surface)] enabled:active:scale-[0.96]"
            >
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* B. Hotel Information Section */}
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--accent)]">
              <Crown className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">{hotelName}</span>
            </p>
            <h3 className="mt-0.5 text-lg font-semibold tracking-tight text-[var(--text)]">
              <Link
                to={roomPath}
                onClick={() => window.scrollTo(0, 0)}
                className="text-[var(--text)] transition-colors duration-150 hover:text-[var(--accent)]"
              >
                {roomTitle}
              </Link>
            </h3>
          </div>

          {hasRating && (
            <div
              className="num inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] px-2 py-1 text-[11px] font-semibold text-[var(--text)]"
              aria-label={`Rated ${rating} out of 5`}
            >
              <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
              <span>{Number(rating).toFixed(1)}</span>
              {typeof reviewCount === "number" && reviewCount > 0 && (
                <span className="font-normal text-[var(--text-muted)]">({reviewCount} reviews)</span>
              )}
            </div>
          )}
        </div>

        {/* Location & Room Specs */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[var(--text-muted)]">
          {locationText && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[var(--text-subtle)]" strokeWidth={1.75} aria-hidden="true" />
              <span>{locationText}</span>
            </span>
          )}
          {guestCount && (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-[var(--text-subtle)]" strokeWidth={1.75} aria-hidden="true" />
              <span>{guestCount} Guests</span>
            </span>
          )}
          {bedType && (
            <span className="inline-flex items-center gap-1">
              <BedDouble className="h-3.5 w-3.5 text-[var(--text-subtle)]" strokeWidth={1.75} aria-hidden="true" />
              <span>{bedType}</span>
            </span>
          )}
          {roomSize && (
            <span className="inline-flex items-center gap-1">
              <Maximize2 className="h-3.5 w-3.5 text-[var(--text-subtle)]" strokeWidth={1.75} aria-hidden="true" />
              <span>{roomSize} sq ft</span>
            </span>
          )}
        </div>

        {/* C. Amenities */}
        <AmenityChips amenities={room.amenities} maxVisible={3} />

        {/* D. Pricing & E. Booking Actions */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <div className="shrink-0">
            <div className="num flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-xl font-bold tracking-tight text-[var(--text)]">
                {formatPrice(room.pricePerNight)}
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">/ night</span>
            </div>
            {hasBestRate && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                <Tag className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
                <span>Best Rate Guarantee</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleWishlistToggle}
              aria-label={isWishlisted ? `Remove ${roomTitle} from wishlist` : `Save ${roomTitle} to wishlist`}
              aria-pressed={isWishlisted}
              className={`grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border transition-colors duration-150 [-webkit-tap-highlight-color:transparent] enabled:active:scale-[0.96] ${
                isWishlisted
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isWishlisted ? "fill-current" : ""}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <Link
              to={roomPath}
              onClick={() => window.scrollTo(0, 0)}
              className="inline-flex h-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[11px] font-semibold text-[var(--text)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--surface-sunken)]"
            >
              Details
            </Link>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => (onBook ? onBook(room) : navigate(roomPath))}
              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-full bg-[var(--action)] px-3.5 pr-3 text-[11px] font-semibold text-[var(--action-text)] shadow-[var(--shadow-sm)] transition-[background-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-[var(--action-hover)] enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{isAvailable ? "Book Now" : "Unavailable"}</span>
              {isAvailable && <ArrowRight className="h-3 w-3" strokeWidth={2} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default HotelCard;
