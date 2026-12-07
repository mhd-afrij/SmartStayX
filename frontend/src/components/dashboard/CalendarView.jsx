import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const STATUS_BAR = {
  pending: "bg-[var(--warning)]",
  confirmed: "bg-[var(--success)]",
  checked_in: "bg-[var(--info)]",
  checked_out: "bg-[var(--text-subtle)]",
  cancelled: "bg-[var(--danger)]",
  expired: "bg-[var(--border-strong)]",
};

const STATUS_LABEL = {
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "In house",
  checked_out: "Completed",
  cancelled: "Cancelled",
  expired: "Expired",
};

const guestName = (booking) =>
  booking.guestDisplayName || booking.user?.name || booking.user?.username || "Guest";

// CalendarView — stays per day for the selected month.
const CalendarView = ({ bookings = [] }) => {
  const today = new Date();
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const bookingMap = useMemo(() => {
    const map = {};
    bookings.forEach((booking) => {
      const checkIn = new Date(booking.checkInDate);
      const checkOut = new Date(booking.checkOutDate);
      if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) return;
      const cursor = new Date(checkIn.getFullYear(), checkIn.getMonth(), checkIn.getDate());
      while (cursor < checkOut) {
        const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
        (map[key] ||= []).push(booking);
        cursor.setDate(cursor.getDate() + 1);
      }
    });
    return map;
  }, [bookings]);

  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i += 1) {
    cells.push(<div key={`empty-${i}`} className="min-h-16 sm:min-h-20" />);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${year}-${month}-${day}`;
    const dayBookings = bookingMap[key] || [];
    const isToday =
      day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    cells.push(
      <div
        key={day}
        className={`min-h-16 rounded-md border p-1.5 sm:min-h-20 ${
          isToday ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-line bg-panel"
        }`}
      >
        <span
          className={`num text-[11px] font-semibold ${
            isToday ? "text-[var(--accent)]" : "text-muted"
          }`}
        >
          {day}
        </span>
        <div className="mt-1 space-y-1">
          {dayBookings.slice(0, 2).map((booking) => (
            <div
              key={booking._id}
              title={`${guestName(booking)} · ${STATUS_LABEL[booking.status] || booking.status}`}
              className="flex items-center gap-1"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  STATUS_BAR[booking.status] || "bg-[var(--border-strong)]"
                }`}
                aria-hidden="true"
              />
              <span className="hidden truncate text-[10px] leading-3 text-muted sm:block">
                {guestName(booking)}
              </span>
            </div>
          ))}
          {dayBookings.length > 2 && (
            <span className="num block text-[10px] text-muted">+{dayBookings.length - 2} more</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-panel">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold text-adaptive">Occupancy calendar</h2>
          <p className="mt-0.5 text-xs text-muted">
            {MONTHS[month]} {year} · {Object.values(bookingMap).flat().length} room-nights
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month - 1, 1))}
            aria-label="Previous month"
            className="rounded-md border border-line p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            aria-label="Next month"
            className="rounded-md border border-line p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="p-3 sm:p-4">
        <div className="mb-1 grid grid-cols-7 gap-1">
          {DAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
            >
              {day.slice(0, 2)}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">{cells}</div>

        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3">
          {Object.entries(STATUS_BAR).map(([status, color]) => (
            <li key={status} className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${color}`} aria-hidden="true" />
              <span className="text-[11px] text-muted">{STATUS_LABEL[status]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default CalendarView;
