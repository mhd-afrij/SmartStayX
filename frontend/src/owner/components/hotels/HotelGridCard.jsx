import { useState } from "react";
import {
  BedDouble,
  Calendar,
  Check,
  Edit3,
  Eye,
  MapPin,
  MoreVertical,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardFooter } from "../../../components/ui/Card";
import HotelStatusBadge from "./HotelStatusBadge";
import { normalizeHotelStatus } from "./hotelStatus";
import { assets } from "../../../assets/assets";

const safeUrl = (url) =>
  url && (url.startsWith("http") || url.startsWith("blob:")) ? url : "";

const formatUpdated = (dateStr) => {
  if (!dateStr) return "Recently updated";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Recently updated";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const HotelGridCard = ({
  hotel,
  metrics = {},
  formatPrice = (v) => `$${v}`,
  isAdmin = false,
  onViewDetails,
  onEdit,
  onManageRooms,
  onViewBookings,
  onApprove,
  onReject,
  onDelete,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const status = normalizeHotelStatus(hotel);
  const cover = safeUrl(hotel.image) || assets.placeholderImage;
  const rating = Number(hotel.rating || hotel.starRating || 0);
  const reviewCount = Number(hotel.reviewCount || 0);
  const category = hotel.hotelTypes?.[0] || hotel.category || "Boutique Hotel";
  const roomCount = metrics.roomCount ?? hotel.roomCount ?? 0;
  const occupancyPct = metrics.occupancyPct ?? 0;
  const avgPrice = metrics.avgPrice ?? 0;

  return (
    <Card className="gap-0 overflow-hidden py-0 transition-shadow duration-200 hover:shadow-[var(--shadow-md)]">
      {/* Cover image */}
      <div className="relative h-44 w-full overflow-hidden bg-[var(--surface-sunken)]">
        <img
          src={cover}
          alt={hotel.name || "Hotel"}
          loading="lazy"
          decoding="async"
          className="img-hairline h-full w-full object-cover"
        />
        <div className="absolute top-3 left-3">
          <HotelStatusBadge
            status={status}
            showVerified={hotel.approvalStatus === "approved"}
          />
        </div>
        <span className="absolute bottom-3 left-3 rounded-md bg-[var(--overlay)] px-2 py-0.5 text-[11px] font-medium text-[#FAF9F6] backdrop-blur-sm">
          {category}
        </span>
      </div>

      <CardContent className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-playfair text-lg font-semibold text-[var(--text)]">
              {hotel.name}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[var(--text-muted)]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="truncate">
                {[hotel.city, hotel.country].filter(Boolean).join(", ") || hotel.address || "Location"}
              </span>
            </p>
          </div>

          <div className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-panel)] px-2 py-1 text-xs font-semibold text-[var(--text)]">
            <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" aria-hidden="true" />
            <span>{rating > 0 ? rating.toFixed(1) : "—"}</span>
            {reviewCount > 0 && (
              <span className="font-normal text-[var(--text-muted)]">({reviewCount})</span>
            )}
          </div>
        </div>

        {/* Key property metrics */}
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] p-2.5 text-center">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Rooms</p>
            <p className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--text)]">{roomCount}</p>
          </div>
          <div className="border-x border-[var(--border)]">
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Occupancy</p>
            <p className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--text)]">{occupancyPct}%</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Avg Rate</p>
            <p className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--text)]">
              {avgPrice > 0 ? formatPrice(avgPrice) : "—"}
            </p>
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-subtle)]">
          Updated {formatUpdated(hotel.updatedAt || hotel.createdAt)}
        </p>
      </CardContent>

      <CardFooter className="relative gap-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onViewDetails(hotel)}
            className="press-scale inline-flex h-8 items-center gap-1 rounded-md bg-[var(--action)] px-2.5 text-xs font-medium text-[var(--action-text)] hover:bg-[var(--action-hover)]"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Details</span>
          </button>
          <button
            type="button"
            onClick={() => onEdit(hotel)}
            className="press-scale inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] hover:border-[var(--border-strong)]"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`More actions for ${hotel.name}`}
            aria-expanded={menuOpen}
            className="press-scale grid h-8 w-8 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <MoreVertical className="h-4 w-4" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 bottom-10 z-30 w-44 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-1 shadow-[var(--shadow-lg)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => { setMenuOpen(false); onManageRooms(hotel); }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--text)] hover:bg-[var(--surface-sunken)]"
              >
                <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Manage Rooms</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => { setMenuOpen(false); onViewBookings(hotel); }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--text)] hover:bg-[var(--surface-sunken)]"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>View Bookings</span>
              </button>
              {isAdmin && status === "pending" && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); onApprove?.(hotel); }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--success)] hover:bg-[var(--success-bg)]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Approve Hotel</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); onReject?.(hotel); }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Suspend / Reject</span>
                  </button>
                </>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => { setMenuOpen(false); onDelete(hotel); }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--danger)] hover:bg-[var(--danger-bg)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete Hotel</span>
              </button>
            </div>
          )}
        </div>
      </CardFooter>
    </Card>
  );
};

export default HotelGridCard;
