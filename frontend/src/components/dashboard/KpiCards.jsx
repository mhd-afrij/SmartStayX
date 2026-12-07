import { CalendarCheck, Percent, Star, Wallet } from "lucide-react";

// KpiCards — four headline measures. Each hint states the window or denominator.
const KpiCards = ({ data = {}, formatPrice = (v) => String(v ?? 0) }) => {
  const { revenue = {} } = data;
  const totalRooms = data.totalRooms || 0;
  const occupiedRooms = data.occupiedRooms || 0;
  const rating = Number(data.avgRating);

  const cards = [
    {
      key: "bookings",
      label: "Bookings",
      icon: CalendarCheck,
      value: Number(data.totalBookings || 0).toLocaleString(),
      hint: `${data.upcomingBookings || 0} upcoming · ${data.cancelledBookings || 0} cancelled`,
    },
    {
      key: "revenue",
      label: "Revenue · last 30 days",
      icon: Wallet,
      value: formatPrice(revenue.month || 0),
      hint: `Today ${formatPrice(revenue.today || 0)}`,
    },
    {
      key: "occupancy",
      label: "Occupancy today",
      icon: Percent,
      value: `${data.occupancyPercent || 0}%`,
      hint: `${occupiedRooms} of ${totalRooms} rooms occupied`,
    },
    {
      key: "rating",
      label: "Guest rating",
      icon: Star,
      value: rating > 0 ? rating.toFixed(1) : "—",
      hint: rating > 0 ? "Average across guest reviews" : "No reviews yet",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div key={card.key} className="rounded-xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-muted">
              {card.label}
            </p>
            <card.icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          </div>
          <p className="num mt-2 truncate text-[28px] font-semibold leading-9 tracking-tight text-adaptive">
            {card.value}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted">{card.hint}</p>
        </div>
      ))}
    </div>
  );
};

export default KpiCards;
