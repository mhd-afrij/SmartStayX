import { CheckCircle2, Clock, PauseCircle, ShieldAlert, SearchCheck } from "lucide-react";

const STATUS_MAP = {
  active: {
    label: "Active",
    icon: CheckCircle2,
    cls: "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success)]/25",
  },
  approved: {
    label: "Active",
    icon: CheckCircle2,
    cls: "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success)]/25",
  },
  pending: {
    label: "Pending",
    icon: Clock,
    cls: "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning)]/25",
  },
  inactive: {
    label: "Inactive",
    icon: PauseCircle,
    cls: "bg-[var(--surface-sunken)] text-[var(--text-muted)] border-[var(--border)]",
  },
  suspended: {
    label: "Suspended",
    icon: ShieldAlert,
    cls: "bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger)]/25",
  },
  rejected: {
    label: "Suspended",
    icon: ShieldAlert,
    cls: "bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger)]/25",
  },
  under_review: {
    label: "Under Review",
    icon: SearchCheck,
    cls: "bg-[var(--info-bg)] text-[var(--info)] border-[var(--info)]/25",
  },
};

export const HotelStatusBadge = ({ status = "active", showVerified = false }) => {
  const key = String(status || "active").toLowerCase();
  const cfg = STATUS_MAP[key] || STATUS_MAP.active;
  const Icon = cfg.icon;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.cls}`}
      >
        <Icon className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>{cfg.label}</span>
      </span>
      {showVerified && (key === "active" || key === "approved") && (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]"
          title="Verified SmartStayX property"
        >
          <CheckCircle2 className="h-2.5 w-2.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>Verified</span>
        </span>
      )}
    </div>
  );
};

export default HotelStatusBadge;
