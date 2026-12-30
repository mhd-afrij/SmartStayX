import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BedDouble, CheckCircle2, Clock, DoorOpen, Sparkles } from "lucide-react";

const shortDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const guestNameOf = (booking) =>
  booking?.guestDisplayName ||
  booking?.user?.name ||
  booking?.user?.username ||
  "Guest";

// OperationsStatusBoard — 4-column Kanban-style operations board with pill counters & dashed empty states.
const OperationsStatusBoard = ({
  bookings = [],
  rooms = [],
  revenue = {},
  activeStays,
  availableRooms = 0,
  formatPrice = (v) => String(v ?? 0),
}) => {
  const columns = useMemo(() => {
    const safeBookings = Array.isArray(bookings) ? bookings : [];
    const safeRooms = Array.isArray(rooms) ? rooms : [];

    const pendingItems = safeBookings.filter(
      (b) => String(b.status || "").toLowerCase() === "pending" || (!b.isPaid && String(b.status || "").toLowerCase() !== "cancelled")
    );
    const confirmedItems = safeBookings.filter(
      (b) => String(b.status || "").toLowerCase() === "confirmed"
    );
    const inHouseItems = safeBookings.filter((b) =>
      ["checked_in", "checked-in"].includes(String(b.status || "").toLowerCase())
    );
    const readyRooms = safeRooms.filter((r) => r.isAvailable !== false && r.housekeepingStatus !== "maintenance");

    return [
      {
        key: "pending",
        title: "Pending Approval & Payment",
        count: pendingItems.length,
        dotColor: "bg-[var(--warning)]",
        pillCls: "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning)]/25",
        to: "/Owner/payment-management",
        cta: "Review payments",
        emptyLabel: "No pending approvals or unpaid bookings",
        icon: Clock,
        items: pendingItems.slice(0, 3).map((b) => ({
          id: b._id,
          primary: guestNameOf(b),
          secondary: `${b.room?.roomType || "Room"} · Check-in ${shortDate(b.checkInDate)}`,
          meta: formatPrice(b.totalPrice || 0),
          metaTone: "text-[var(--warning)]",
        })),
      },
      {
        key: "confirmed",
        title: "Confirmed Arrivals",
        count: confirmedItems.length,
        dotColor: "bg-[var(--success)]",
        pillCls: "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success)]/25",
        to: "/Owner/front-desk",
        cta: "Check in",
        emptyLabel: "No confirmed arrivals queued",
        icon: CheckCircle2,
        items: confirmedItems.slice(0, 3).map((b) => ({
          id: b._id,
          primary: guestNameOf(b),
          secondary: `${b.room?.roomType || "Room"} · ${shortDate(b.checkInDate)}`,
          meta: b.isPaid ? "Paid" : "Pay at hotel",
          metaTone: b.isPaid ? "text-[var(--success)]" : "text-[var(--text-muted)]",
        })),
      },
      {
        key: "inhouse",
        title: "Checked-In & In House",
        count: activeStays ?? inHouseItems.length,
        dotColor: "bg-[var(--info)]",
        pillCls: "bg-[var(--info-bg)] text-[var(--info)] border-[var(--info)]/25",
        to: "/Owner/front-desk",
        cta: "View stays",
        emptyLabel: "No guests currently checked in",
        icon: DoorOpen,
        items: inHouseItems.slice(0, 3).map((b) => ({
          id: b._id,
          primary: guestNameOf(b),
          secondary: `${b.room?.roomNumber ? `Room ${b.room.roomNumber}` : b.room?.roomType || "Room"} · Out ${shortDate(b.checkOutDate)}`,
          meta: "In house",
          metaTone: "text-[var(--info)]",
        })),
      },
      {
        key: "ready",
        title: "Rooms Ready for Check-in",
        count: safeRooms.length > 0 ? readyRooms.length : availableRooms,
        dotColor: "bg-[var(--accent)]",
        pillCls: "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/25",
        to: "/Owner/housekeeping",
        cta: "Housekeeping",
        emptyLabel: "No rooms marked ready right now",
        icon: Sparkles,
        items: readyRooms.slice(0, 3).map((r) => ({
          id: r._id,
          primary: r.roomNumber ? `Room ${r.roomNumber}` : r.roomType || "Room",
          secondary: `${r.roomType || "Suite"} · ${r.housekeepingStatus || "clean"}`,
          meta: formatPrice(r.pricePerNight || 0),
          metaTone: "text-[var(--accent)]",
        })),
      },
    ];
  }, [bookings, rooms, activeStays, availableRooms, formatPrice]);

  return (
    <section
      aria-label="Operations status board"
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[var(--text)]">
            Operations Status Board
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Live reservation pipeline from pending payment through check-in and room readiness.
          </p>
        </div>
        <Link
          to="/Owner/reports"
          className="press-scale inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)]"
        >
          <span>View reports</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3.5 p-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((col) => (
          <div
            key={col.key}
            className="flex min-w-0 flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] p-3.5"
          >
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${col.dotColor}`} aria-hidden="true" />
                  <h3 className="truncate text-xs font-semibold text-[var(--text)]">
                    {col.title}
                  </h3>
                </div>
                <span
                  className={`tabular-nums inline-flex h-5 min-w-6 shrink-0 items-center justify-center rounded-full border px-1.5 text-[11px] font-semibold ${col.pillCls}`}
                >
                  {col.count}
                </span>
              </div>

              {col.items.length === 0 ? (
                <div className="flex min-h-[124px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 px-3 py-5 text-center">
                  <col.icon className="mb-2 h-4 w-4 text-[var(--text-subtle)]" aria-hidden="true" />
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {col.emptyLabel}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {col.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--text)]">
                          {item.primary}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {item.secondary}
                        </p>
                      </div>
                      <span className={`tabular-nums shrink-0 text-[11px] font-medium ${item.metaTone}`}>
                        {item.meta}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-subtle)]">
                <BedDouble className="h-3 w-3" aria-hidden="true" />
                {col.count > 3 ? `+${col.count - 3} more` : "Live queue"}
              </span>
              <Link
                to={col.to}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                <span>{col.cta}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] px-5 py-3 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Today: <strong className="tabular-nums text-[var(--text)]">{formatPrice(revenue.today || 0)}</strong>
          </span>
          <span>
            7 days: <strong className="tabular-nums text-[var(--text)]">{formatPrice(revenue.week || 0)}</strong>
          </span>
          <span>
            30 days: <strong className="tabular-nums text-[var(--text)]">{formatPrice(revenue.month || 0)}</strong>
          </span>
        </div>
        <Link
          to="/Owner/pricing"
          className="font-medium text-[var(--text)] transition-colors hover:text-[var(--accent)]"
        >
          Adjust dynamic pricing rules →
        </Link>
      </div>
    </section>
  );
};

export default OperationsStatusBoard;
