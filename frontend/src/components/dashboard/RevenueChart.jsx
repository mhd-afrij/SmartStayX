import { useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

const CustomTooltip = ({ active, payload, formatPrice }) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2.5 shadow-[var(--shadow-md)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
        {point.label || point.date}
      </p>
      <p className="num mt-1 text-sm font-semibold text-[var(--text)]">{formatPrice(point.revenue || 0)}</p>
      {point.bookings !== undefined && (
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          {point.bookings} booking{point.bookings === 1 ? "" : "s"} created
        </p>
      )}
    </div>
  );
};

// RevenueChart — paid revenue trend with period filter + ADR & RevPAR summary.
const RevenueChart = ({
  revenueData = [],
  formatPrice = (v) => String(v ?? 0),
  revenue = {},
  totalRooms = 0,
  paidBookingsCount = 0,
}) => {
  const [period, setPeriod] = useState("daily");

  const chartSeries = useMemo(() => {
    if (!Array.isArray(revenueData) || revenueData.length === 0) return [];
    if (period === "weekly") {
      return [
        { label: "This 7D", revenue: Number(revenue.week || 0), bookings: paidBookingsCount },
        { label: "30D Avg/Wk", revenue: Math.round(Number(revenue.month || 0) / 4) },
      ];
    }
    if (period === "monthly") {
      return [
        { label: "Today", revenue: Number(revenue.today || 0) },
        { label: "7 Days", revenue: Number(revenue.week || 0) },
        { label: "30 Days", revenue: Number(revenue.month || 0) },
      ];
    }
    return revenueData;
  }, [revenueData, period, revenue.today, revenue.week, revenue.month, paidBookingsCount]);

  const monthRev = Number(revenue.month || 0);
  const adr = paidBookingsCount > 0 ? Math.round(monthRev / paidBookingsCount) : 0;
  const revPar = totalRooms > 0 ? Math.round(monthRev / (totalRooms * 30)) : 0;

  return (
    <section className="flex h-full flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text)]">Revenue Analytics</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Paid booking revenue, ADR &amp; RevPAR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <dl className="flex items-center gap-4">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">ADR</dt>
              <dd className="num text-sm font-semibold text-[var(--text)]">
                {adr > 0 ? formatPrice(adr) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">RevPAR</dt>
              <dd className="num text-sm font-semibold text-[var(--accent)]">
                {revPar > 0 ? formatPrice(revPar) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">30 days</dt>
              <dd className="num text-sm font-semibold text-[var(--success)]">{formatPrice(monthRev)}</dd>
            </div>
          </dl>

          <div
            className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] p-0.5"
            role="group"
            aria-label="Revenue chart period"
          >
            {[
              { id: "daily", label: "Daily" },
              { id: "weekly", label: "Weekly" },
              { id: "monthly", label: "Monthly" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`press-scale rounded-md px-2.5 py-1 text-[11px] font-medium ${
                  period === opt.id
                    ? "bg-[var(--surface-raised)] text-[var(--text)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {chartSeries.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-12 text-center">
          <p className="text-sm text-[var(--text-muted)]">No revenue recorded in this period.</p>
        </div>
      ) : (
        <div className="h-[250px] w-full min-w-0 px-2 pb-3 pt-5 sm:px-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartSeries} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                dx={-6}
                width={56}
                tickFormatter={(value) => formatPrice(value, { maximumFractionDigits: 0 })}
              />
              <Tooltip content={<CustomTooltip formatPrice={formatPrice} />} cursor={false} />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="var(--accent)"
                strokeWidth={2}
                fill="url(#revenueFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};

export default RevenueChart;
