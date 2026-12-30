import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, CalendarClock, CreditCard, Sparkles, Wrench } from "lucide-react";

const OperationsSummary = ({ dashboardData = {} }) => {
  const bookings = Array.isArray(dashboardData.bookings) ? dashboardData.bookings : [];
  const rooms = Array.isArray(dashboardData.rooms) ? dashboardData.rooms : [];

  const pendingPayments = bookings.filter((b) => !b.isPaid && b.status !== "cancelled").length;
  const dirtyRooms = rooms.filter((r) => String(r.housekeepingStatus || "").toLowerCase() === "dirty").length;
  const maintenanceRooms = rooms.filter((r) => r.isAvailable === false).length;
  const arrivalsAttention = Number(dashboardData.arrivalsToday || 0);

  const items = [
    {
      key: "arrivals",
      label: "Arrivals requiring attention",
      count: arrivalsAttention,
      to: "/Owner/front-desk",
      icon: CalendarClock,
      tone: arrivalsAttention > 0 ? "text-[var(--info)] bg-[var(--info-bg)]" : "text-[var(--text-muted)] bg-[var(--surface-sunken)]",
    },
    {
      key: "housekeeping",
      label: "Rooms awaiting cleaning",
      count: dirtyRooms,
      to: "/Owner/housekeeping",
      icon: Sparkles,
      tone: dirtyRooms > 0 ? "text-[var(--warning)] bg-[var(--warning-bg)]" : "text-[var(--text-muted)] bg-[var(--surface-sunken)]",
    },
    {
      key: "maintenance",
      label: "Maintenance / out of service",
      count: maintenanceRooms,
      to: "/Owner/housekeeping",
      icon: Wrench,
      tone: maintenanceRooms > 0 ? "text-[var(--danger)] bg-[var(--danger-bg)]" : "text-[var(--text-muted)] bg-[var(--surface-sunken)]",
    },
    {
      key: "payments",
      label: "Unpaid / pending payments",
      count: pendingPayments,
      to: "/Owner/payments",
      icon: CreditCard,
      tone: pendingPayments > 0 ? "text-[var(--warning)] bg-[var(--warning-bg)]" : "text-[var(--text-muted)] bg-[var(--surface-sunken)]",
    },
  ];

  return (
    <section className="flex h-full flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="text-[15px] font-semibold text-[var(--text)]">Today&apos;s Operations</h2>
        </div>
        <Link
          to="/Owner/front-desk"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
        >
          <span>Front desk</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      <ul className="divide-y divide-[var(--border)]">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.key}>
              <Link
                to={item.to}
                className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-raised)]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${item.tone}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate text-xs font-medium text-[var(--text)]">{item.label}</span>
                </span>
                <span className="tabular-nums shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-panel)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text)]">
                  {item.count}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default OperationsSummary;
