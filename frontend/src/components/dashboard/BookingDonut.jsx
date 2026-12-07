import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

const COLORS = {
  pending: "var(--warning)",
  confirmed: "var(--success)",
  checked_in: "var(--info)",
  checked_out: "var(--text-subtle)",
  cancelled: "var(--danger)",
  expired: "var(--border-strong)",
};

const LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "In house",
  checked_out: "Completed",
  cancelled: "Cancelled",
  expired: "Expired",
};

// BookingDonut — status mix of the recent reservations loaded on this page.
const BookingDonut = ({ bookings = [] }) => {
  const counts = Object.keys(LABELS).reduce((acc, key) => {
    acc[key] = bookings.filter((b) => b.status === key).length;
    return acc;
  }, {});

  const data = Object.entries(counts)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      name: key,
      value,
      color: COLORS[key],
      label: LABELS[key],
    }));

  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <section className="flex h-full flex-col rounded-xl border border-line bg-panel">
      <div className="border-b border-line px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-adaptive">Booking mix</h2>
        <p className="mt-0.5 text-xs text-muted">
          {total > 0 ? `${total} recent reservation${total === 1 ? "" : "s"}` : "No reservations yet"}
        </p>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-10">
          <p className="text-sm text-muted">Statuses appear here once bookings arrive.</p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center gap-5 px-5 py-5 sm:flex-row">
          <div className="relative h-[136px] w-[136px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={44}
                  outerRadius={64}
                  startAngle={90}
                  endAngle={-270}
                  stroke="var(--surface)"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="num text-xl font-semibold text-adaptive">{total}</span>
              <span className="text-[10px] uppercase tracking-[0.08em] text-muted">Total</span>
            </div>
          </div>

          <ul className="w-full min-w-0 space-y-2">
            {data.map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-3 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-muted">{item.label}</span>
                </span>
                <span className="num shrink-0 font-semibold text-adaptive">
                  {item.value}
                  <span className="ml-1 font-normal text-muted">
                    {Math.round((item.value / total) * 100)}%
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default BookingDonut;
