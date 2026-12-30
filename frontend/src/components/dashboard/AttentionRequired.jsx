import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle2, CreditCard, Sparkles, Wrench } from "lucide-react";

const SEVERITY_STYLE = {
  critical: {
    pill: "border-[var(--danger)]/30 bg-[var(--danger-bg)] text-[var(--danger)]",
    label: "Critical",
  },
  warning: {
    pill: "border-[var(--warning)]/30 bg-[var(--warning-bg)] text-[var(--warning)]",
    label: "Warning",
  },
  info: {
    pill: "border-[var(--info)]/30 bg-[var(--info-bg)] text-[var(--info)]",
    label: "Info",
  },
};

// AttentionRequired — Real operational exceptions derived from bookings and room inventory.
const AttentionRequired = ({ bookings = [], rooms = [], formatPrice = (v) => String(v ?? 0) }) => {
  const alerts = useMemo(() => {
    const list = [];
    const safeBookings = Array.isArray(bookings) ? bookings : [];
    const safeRooms = Array.isArray(rooms) ? rooms : [];

    const unpaidBookings = safeBookings.filter(
      (b) => !b.isPaid && !["cancelled", "expired"].includes(String(b.status || "").toLowerCase())
    );
    if (unpaidBookings.length > 0) {
      const totalUnpaid = unpaidBookings.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
      list.push({
        id: "unpaid-bookings",
        severity: "warning",
        icon: CreditCard,
        title: `${unpaidBookings.length} unpaid reservation${unpaidBookings.length > 1 ? "s" : ""}`,
        detail: `${formatPrice(totalUnpaid)} outstanding across active bookings`,
        to: "/Owner/payment-management",
        cta: "Review payments",
      });
    }

    const pendingRefunds = safeBookings.filter((b) => b.refundStatus === "pending");
    if (pendingRefunds.length > 0) {
      list.push({
        id: "pending-refunds",
        severity: "critical",
        icon: AlertTriangle,
        title: `${pendingRefunds.length} refund request${pendingRefunds.length > 1 ? "s" : ""} awaiting review`,
        detail: "Guest refund requires owner approval or denial",
        to: "/Owner/payment-management",
        cta: "Process refunds",
      });
    }

    const maintenanceRooms = safeRooms.filter(
      (r) => r.housekeepingStatus === "maintenance" || r.isAvailable === false
    );
    if (maintenanceRooms.length > 0) {
      list.push({
        id: "maintenance-rooms",
        severity: "critical",
        icon: Wrench,
        title: `${maintenanceRooms.length} room${maintenanceRooms.length > 1 ? "s" : ""} unavailable / maintenance`,
        detail: "Excluded from sellable inventory until cleared",
        to: "/Owner/housekeeping",
        cta: "Inspect rooms",
      });
    }

    const dirtyRooms = safeRooms.filter((r) => r.housekeepingStatus === "dirty");
    if (dirtyRooms.length > 0) {
      list.push({
        id: "dirty-rooms",
        severity: "info",
        icon: Sparkles,
        title: `${dirtyRooms.length} room${dirtyRooms.length > 1 ? "s" : ""} need housekeeping`,
        detail: "Assign housekeeping staff to prepare for arrivals",
        to: "/Owner/housekeeping",
        cta: "Open board",
      });
    }

    return list;
  }, [bookings, rooms, formatPrice]);

  return (
    <section
      aria-label="Attention required"
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[var(--text)]">
            Attention Required
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Actionable exceptions across payments, arrivals, and room readiness.
          </p>
        </div>
        <span className="tabular-nums inline-flex h-6 items-center rounded-full border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 text-xs font-medium text-[var(--text-muted)]">
          {alerts.length} active
        </span>
      </div>

      <div className="p-4">
        {alerts.length === 0 ? (
          <div className="flex items-center gap-3 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-sunken)]/60 px-4 py-5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--success)]" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">All clear</p>
              <p className="text-xs text-[var(--text-muted)]">
                No unpaid bookings, pending refunds, or out-of-service rooms require attention.
              </p>
            </div>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {alerts.map((alert) => {
              const sev = SEVERITY_STYLE[alert.severity] || SEVERITY_STYLE.info;
              return (
                <li
                  key={alert.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] p-3.5 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]">
                      <alert.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-[var(--text)]">{alert.title}</p>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${sev.pill}`}>
                          {sev.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{alert.detail}</p>
                    </div>
                  </div>
                  <Link
                    to={alert.to}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    <span>{alert.cta}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};

export default AttentionRequired;
