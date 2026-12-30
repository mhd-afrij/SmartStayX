import { useId } from "react";
import { CalendarCheck, Percent, Star, Wallet } from "lucide-react";

const MiniRing = ({ value = 0, color = "var(--accent)", label, centerText }) => {
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  const r = 16;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 42 42"
      role="img"
      aria-label={`${label}: ${centerText ?? `${Math.round(pct)}%`}`}
      className="shrink-0"
    >
      <circle
        cx="21"
        cy="21"
        r={r}
        fill="none"
        stroke="var(--surface-sunken)"
        strokeWidth="3.5"
      />
      <circle
        cx="21"
        cy="21"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 21 21)"
      />
    </svg>
  );
};

const RevenueSparkline = ({ trends = [] }) => {
  const gradId = useId();
  const points = (Array.isArray(trends) ? trends : [])
    .slice(-14)
    .map((t) => Number(t?.revenue || 0));
  const series = points.length >= 2 ? points : [0, 0, 0, 0, 0, 0];
  const max = Math.max(...series, 1);
  const w = 88;
  const h = 34;
  const coords = series.map((val, idx) => {
    const x = (idx / (series.length - 1)) * w;
    const y = h - 3 - (val / max) * (h - 7);
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });
  const linePath = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="Revenue trend sparkline"
      className="shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--success)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="var(--success)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

// KpiCards — four headline business measures with semantic icons, sparkline & circular progress rings.
const KpiCards = ({ data = {}, trends, formatPrice = (v) => String(v ?? 0) }) => {
  const { revenue = {} } = data;
  const totalRooms = data.totalRooms || 0;
  const occupiedRooms = data.occupiedRooms || 0;
  const occupancyPct = Math.min(100, Math.max(0, Number(data.occupancyPercent || 0)));
  const rating = Number(data.avgRating);
  const ratingPct = rating > 0 ? Math.min(100, (rating / 5) * 100) : 0;
  const trendSeries = trends ?? data.trends ?? [];

  const cards = [
    {
      key: "bookings",
      label: "Total Reservations",
      icon: CalendarCheck,
      badgeCls: "bg-[var(--info-bg)] text-[var(--info)]",
      value: Number(data.totalBookings || 0).toLocaleString(),
      hint: `${data.upcomingBookings || 0} upcoming · ${data.cancelledBookings || 0} cancelled`,
    },
    {
      key: "revenue",
      label: "Revenue · last 30 days",
      icon: Wallet,
      badgeCls: "bg-[var(--success-bg)] text-[var(--success)]",
      value: formatPrice(revenue.month || 0),
      hint: `Today ${formatPrice(revenue.today || 0)}`,
      visual: <RevenueSparkline trends={trendSeries} />,
    },
    {
      key: "occupancy",
      label: "Occupancy rate",
      icon: Percent,
      badgeCls: "bg-[var(--accent-soft)] text-[var(--accent)]",
      value: `${occupancyPct}%`,
      hint: `${occupiedRooms} of ${totalRooms} rooms occupied`,
      visual: <MiniRing value={occupancyPct} color="var(--accent)" label="Occupancy rate" />,
    },
    {
      key: "rating",
      label: "Guest satisfaction",
      icon: Star,
      badgeCls: "bg-[var(--warning-bg)] text-[var(--warning)]",
      value: rating > 0 ? rating.toFixed(1) : "—",
      hint: rating > 0 ? "Average across guest reviews" : "No reviews yet",
      visual: (
        <MiniRing
          value={ratingPct}
          color="var(--warning)"
          label="Guest satisfaction"
          centerText={rating > 0 ? rating.toFixed(1) : "—"}
        />
      ),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.key}
          className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-[var(--text-muted)]">
              {card.label}
            </p>
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--border)] ${card.badgeCls}`}>
              <card.icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="num tabular-nums truncate text-[28px] font-semibold leading-9 tracking-tight text-[var(--text)]">
                {card.value}
              </p>
              <p className="mt-1 truncate text-xs text-[var(--text-muted)]">{card.hint}</p>
            </div>
            {card.visual}
          </div>
        </div>
      ))}
    </div>
  );
};

export default KpiCards;
