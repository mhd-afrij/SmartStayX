import { BedDouble, Calendar, Check, Edit3, MapPin, Phone, Star, X, XCircle } from "lucide-react";
import HotelStatusBadge from "./HotelStatusBadge";
import { normalizeHotelStatus } from "./hotelStatus";
import { assets } from "../../../assets/assets";

const safeUrl = (url) =>
  url && (url.startsWith("http") || url.startsWith("blob:")) ? url : "";

const HotelDetailsDrawer = ({
  hotel,
  metrics = {},
  formatPrice = (v) => `$${v}`,
  isAdmin = false,
  onClose,
  onEdit,
  onManageRooms,
  onViewBookings,
  onApprove,
  onReject,
}) => {
  if (!hotel) return null;

  const status = normalizeHotelStatus(hotel);
  const cover = safeUrl(hotel.image) || assets.placeholderImage;
  const rating = Number(hotel.rating || hotel.starRating || 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[var(--overlay)]" role="dialog" aria-modal="true" aria-label={`${hotel.name} details`}>
      <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto overscroll-contain border-l border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-lg)]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-panel)] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Property Details
            </p>
            <h2 className="truncate font-playfair text-xl font-semibold text-[var(--text)]">
              {hotel.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="press-scale grid h-8 w-8 place-items-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 p-5">
          <div className="relative h-52 overflow-hidden rounded-xl bg-[var(--surface-sunken)]">
            <img
              src={cover}
              alt={hotel.name}
              className="img-hairline h-full w-full object-cover"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <HotelStatusBadge
              status={status}
              showVerified={hotel.approvalStatus === "approved"}
            />
            <span className="tabular-nums inline-flex items-center gap-1 text-xs font-semibold text-[var(--text)]">
              <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" aria-hidden="true" />
              {rating > 0 ? `${rating.toFixed(1)} rating` : "Unrated"}
            </span>
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-panel)] p-3 text-center">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Rooms</p>
              <p className="tabular-nums mt-0.5 text-lg font-semibold text-[var(--text)]">
                {metrics.roomCount ?? 0}
              </p>
            </div>
            <div className="border-x border-[var(--border)]">
              <p className="text-[11px] text-[var(--text-muted)]">Occupancy</p>
              <p className="tabular-nums mt-0.5 text-lg font-semibold text-[var(--text)]">
                {metrics.occupancyPct ?? 0}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Avg Nightly</p>
              <p className="tabular-nums mt-0.5 text-lg font-semibold text-[var(--text)]">
                {metrics.avgPrice > 0 ? formatPrice(metrics.avgPrice) : "—"}
              </p>
            </div>
          </div>

          {/* Description & Contact */}
          <div className="space-y-3 rounded-xl border border-[var(--border)] p-4 text-sm">
            <p className="leading-relaxed text-[var(--text-muted)]">
              {hotel.description || "No property description provided yet."}
            </p>
            <div className="space-y-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>
                  {[hotel.address, hotel.city, hotel.country].filter(Boolean).join(", ") || "—"}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{hotel.contact || "No contact listed"}</span>
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onEdit(hotel)}
              className="press-scale inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--action)] px-4 text-xs font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Hotel</span>
            </button>
            <button
              type="button"
              onClick={() => onManageRooms(hotel)}
              className="press-scale inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
            >
              <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manage Rooms</span>
            </button>
            <button
              type="button"
              onClick={() => onViewBookings(hotel)}
              className="press-scale col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Property Bookings</span>
            </button>
          </div>

          {isAdmin && status === "pending" && (
            <div className="flex gap-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={() => onApprove?.(hotel)}
                className="press-scale inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--success)] px-3 text-xs font-semibold text-[var(--on-accent)]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                onClick={() => onReject?.(hotel)}
                className="press-scale inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--danger)] px-3 text-xs font-semibold text-[var(--on-accent)]"
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reject</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HotelDetailsDrawer;
