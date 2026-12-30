import { BedDouble, Calendar, Edit3, Eye, Star, Trash2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../components/ui/Table";
import HotelStatusBadge from "./HotelStatusBadge";
import { normalizeHotelStatus } from "./hotelStatus";
import { assets } from "../../../assets/assets";

const safeUrl = (url) =>
  url && (url.startsWith("http") || url.startsWith("blob:")) ? url : "";

const HotelListTable = ({
  hotels = [],
  metricsMap = {},
  formatPrice = (v) => `$${v}`,
  onViewDetails,
  onEdit,
  onManageRooms,
  onViewBookings,
  onDelete,
}) => {
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Hotel</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Rating</TableHead>
            <TableHead className="text-right">Rooms</TableHead>
            <TableHead className="text-right">Occupancy</TableHead>
            <TableHead className="text-right">Avg Rate</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {hotels.map((hotel) => {
            const metrics = metricsMap[String(hotel._id)] || {};
            const status = normalizeHotelStatus(hotel);
            const cover = safeUrl(hotel.image) || assets.placeholderImage;
            const rating = Number(hotel.rating || hotel.starRating || 0);

            return (
              <TableRow key={hotel._id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <img
                      src={cover}
                      alt={hotel.name}
                      className="img-hairline h-10 w-14 shrink-0 rounded-md object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--text)]">{hotel.name}</p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {hotel.hotelTypes?.[0] || hotel.category || "Boutique Hotel"}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-xs text-[var(--text-muted)]">
                  {[hotel.city, hotel.country].filter(Boolean).join(", ") || hotel.address || "—"}
                </TableCell>
                <TableCell>
                  <HotelStatusBadge
                    status={status}
                    showVerified={hotel.approvalStatus === "approved"}
                  />
                </TableCell>
                <TableCell className="tabular-nums text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-medium">
                    <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" aria-hidden="true" />
                    {rating > 0 ? rating.toFixed(1) : "—"}
                  </span>
                </TableCell>
                <TableCell className="tabular-nums text-right text-xs font-medium">
                  {metrics.roomCount ?? 0}
                </TableCell>
                <TableCell className="tabular-nums text-right text-xs font-medium">
                  {metrics.occupancyPct ?? 0}%
                </TableCell>
                <TableCell className="tabular-nums text-right text-xs font-medium">
                  {metrics.avgPrice > 0 ? formatPrice(metrics.avgPrice) : "—"}
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onViewDetails(hotel)}
                      aria-label={`View ${hotel.name}`}
                      className="press-scale grid h-8 w-8 place-items-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(hotel)}
                      aria-label={`Edit ${hotel.name}`}
                      className="press-scale grid h-8 w-8 place-items-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onManageRooms(hotel)}
                      aria-label={`Manage rooms for ${hotel.name}`}
                      className="press-scale grid h-8 w-8 place-items-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewBookings(hotel)}
                      aria-label={`View bookings for ${hotel.name}`}
                      className="press-scale grid h-8 w-8 place-items-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(hotel)}
                      aria-label={`Delete ${hotel.name}`}
                      className="press-scale grid h-8 w-8 place-items-center rounded-md border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export default HotelListTable;
