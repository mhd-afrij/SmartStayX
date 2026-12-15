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
    <div className="rounded-lg border border-line bg-panel px-3 py-2.5 shadow-[var(--shadow-md)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
        {point.label || point.date}
      </p>
      <p className="num mt-1 text-sm font-semibold text-adaptive">{formatPrice(point.revenue || 0)}</p>
      {point.bookings !== undefined && (
        <p className="mt-0.5 text-xs text-muted">
          {point.bookings} booking{point.bookings === 1 ? "" : "s"} created
        </p>
      )}
    </div>
  );
};

// RevenueChart — paid revenue for the last seven days, grouped by booking date.
const RevenueChart = ({ revenueData = [], formatPrice = (v) => String(v ?? 0), revenue = {} }) => {
  const hasData = revenueData.length > 0;

  if (!hasData) {
    return (
      <section className="rounded-xl border border-line bg-panel">
        <div className="border-b border-line px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-adaptive">Revenue</h2>
          <p className="mt-0.5 text-xs text-muted">Last 7 days</p>
        </div>
        <div className="px-5 py-12 text-center">
          <p className="text-sm text-muted">No revenue recorded in the last 7 days.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-adaptive">Revenue</h2>
          <p className="mt-0.5 text-xs text-muted">Last 7 days · paid bookings</p>
        </div>
        {revenue && (
          <dl className="flex items-center gap-5">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Today</dt>
              <dd className="num text-sm font-semibold text-adaptive">{formatPrice(revenue.today || 0)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">7 days</dt>
              <dd className="num text-sm font-semibold text-adaptive">{formatPrice(revenue.week || 0)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">30 days</dt>
              <dd className="num text-sm font-semibold text-adaptive">{formatPrice(revenue.month || 0)}</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="h-[260px] w-full min-w-0 px-2 pb-3 pt-5 sm:px-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={revenueData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.22} />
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
              name="Revenue"
              stroke="var(--accent)"
              strokeWidth={2}
              fill="url(#revenueFill)"
              dot={false}
              activeDot={{ r: 4, fill: "var(--accent)", stroke: "var(--surface)", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

export default RevenueChart;
