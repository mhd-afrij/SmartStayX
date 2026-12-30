import { CalendarCheck, CheckCircle2, Clock, CreditCard, XCircle } from "lucide-react";

const formatTimestamp = (dateStr) => {
  if (!dateStr) return "Recently";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const iconForBooking = (booking) => {
  const st = String(booking.status || "").toLowerCase();
  if (st === "cancelled") return { Icon: XCircle, cls: "bg-[var(--danger-bg)] text-[var(--danger)]", label: "Booking cancelled" };
  if (booking.isPaid) return { Icon: CreditCard, cls: "bg-[var(--success-bg)] text-[var(--success)]", label: "Payment confirmed" };
  if (st === "checked_in") return { Icon: CheckCircle2, cls: "bg-[var(--info-bg)] text-[var(--info)]", label: "Guest checked in" };
  if (st === "confirmed") return { Icon: CalendarCheck, cls: "bg-[var(--accent-soft)] text-[var(--accent)]", label: "Reservation confirmed" };
  return { Icon: Clock, cls: "bg-[var(--warning-bg)] text-[var(--warning)]", label: "New reservation" };
};

const ActivityTimeline = ({ bookings = [], formatPrice = (v) => `$${v}` }) => {
  const recent = [...(bookings || [])]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
    .slice(0, 6);

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-[var(--text)]">Recent Guest Activity</h2>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Latest reservations, check-ins, and payment updates
        </p>
      </div>

      {recent.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
          Activity will appear here as guests book and check in.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {recent.map((b) => {
            const { Icon, cls, label } = iconForBooking(b);
            const guest = b.guestDisplayName || b.user?.username || "Guest";
            const roomType = b.room?.roomType || "Suite";
            return (
              <li key={b._id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${cls}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--text)]">
                      {guest} <span className="text-[var(--text-muted)]">· {label} ({roomType})</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-subtle)]">
                      {formatTimestamp(b.updatedAt || b.createdAt)}
                    </p>
                  </div>
                </div>
                <span className="tabular-nums shrink-0 text-xs font-semibold text-[var(--text)]">
                  {formatPrice(b.totalPrice || 0)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default ActivityTimeline;
