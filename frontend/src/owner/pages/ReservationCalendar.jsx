import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  RefreshCw,
  Search,
  ExternalLink,
  Users,
  BedDouble,
} from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import { Modal, StatusBadge } from "../../components/ui";
import { TableSkeleton } from "../../components/ui/Skeletons";
import { formatMoney } from "../utils/operations";

const startOfUtcDay = (input = new Date()) => {
  const d = new Date(input);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
};

const startOfUtcMonth = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));

const daysInUtcMonth = (year, month) =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

const DAY_MS = 24 * 60 * 60 * 1000;

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const STATUS_BAR_STYLES = {
  confirmed:
    "border-[color:var(--success)]/35 border-l-[color:var(--success)] bg-[var(--success-bg)] text-[color:var(--success)] hover:border-[color:var(--success)]/70",
  checked_in:
    "border-[color:var(--accent)]/40 border-l-[color:var(--accent)] bg-[var(--accent-soft)] text-gold hover:border-[color:var(--accent)]/80",
  pending:
    "border-warn/35 border-l-warn bg-warn/10 text-warn hover:border-warn/70",
  checked_out:
    "border-line border-l-muted bg-sunken text-muted hover:border-[var(--border-strong)]",
};

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_in", label: "Checked In" },
  { value: "pending", label: "Pending" },
  { value: "checked_out", label: "Checked Out" },
];

const VIEW_MODES = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

const ReservationCalendar = () => {
  const { axios, getToken, user, currency, selectedHotelId, dashboardData } = useAppContext();
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cursorDate, setCursorDate] = useState(() => startOfUtcDay());
  const [viewMode, setViewMode] = useState("week");
  const [hotelFilter, setHotelFilter] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);

  const activeHotelFilter =
    hotelFilter !== null
      ? hotelFilter
      : selectedHotelId && selectedHotelId !== "all"
        ? selectedHotelId
        : "all";

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [roomsRes, bookingsRes] = await Promise.all([
        axios.get("/api/rooms/Owner", { headers }),
        axios.get("/api/bookings/hotel", {
          headers,
          params: activeHotelFilter !== "all" ? { hotelId: activeHotelFilter } : {},
        }),
      ]);
      setRooms(Array.isArray(roomsRes.data?.rooms) ? roomsRes.data.rooms : []);
      const fetchedBookings =
        bookingsRes.data?.dashboardData?.bookings ||
        bookingsRes.data?.bookings ||
        dashboardData?.bookings ||
        [];
      setBookings(Array.isArray(fetchedBookings) ? fetchedBookings : []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load reservation calendar");
    } finally {
      setLoading(false);
    }
  }, [axios, getToken, activeHotelFilter, dashboardData]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadCalendar();
    });
    return () => { active = false; };
  }, [user, loadCalendar]);

  const hotelOptions = useMemo(
    () =>
      Array.from(
        new Map(
          rooms
            .filter((r) => r.hotel?._id || r.hotel)
            .map((r) => [
              String(r.hotel?._id || r.hotel),
              r.hotel?.name || r.hotelName || "Hotel",
            ])
        ).entries()
      ).map(([id, name]) => ({ id, name })),
    [rooms]
  );

  const { windowStart, windowEnd, days } = useMemo(() => {
    if (viewMode === "month") {
      const start = startOfUtcMonth(cursorDate);
      const count = daysInUtcMonth(start.getUTCFullYear(), start.getUTCMonth());
      return {
        windowStart: start,
        windowEnd: addDays(start, count),
        days: Array.from({ length: count }, (_, idx) => addDays(start, idx)),
      };
    }
    if (viewMode === "year") {
      const y = cursorDate.getUTCFullYear();
      return {
        windowStart: new Date(Date.UTC(y, 0, 1)),
        windowEnd: new Date(Date.UTC(y + 1, 0, 1)),
        days: [],
      };
    }
    const start = startOfUtcDay(cursorDate);
    return {
      windowStart: start,
      windowEnd: addDays(start, 7),
      days: Array.from({ length: 7 }, (_, idx) => addDays(start, idx)),
    };
  }, [cursorDate, viewMode]);

  const stepPeriod = (dir) => {
    setCursorDate((prev) => {
      if (viewMode === "month") {
        return new Date(Date.UTC(prev.getUTCFullYear(), prev.getUTCMonth() + dir, 1));
      }
      if (viewMode === "year") {
        return new Date(Date.UTC(prev.getUTCFullYear() + dir, 0, 1));
      }
      return addDays(prev, dir * 7);
    });
  };

  const rangeLabel = useMemo(() => {
    if (viewMode === "year") return String(cursorDate.getUTCFullYear());
    if (viewMode === "month") {
      return windowStart.toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
    }
    return `${windowStart.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })} – ${addDays(windowStart, 6).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
  }, [viewMode, cursorDate, windowStart]);

  const scopedRooms = useMemo(() => {
    const base =
      activeHotelFilter !== "all"
        ? rooms.filter((r) => String(r.hotel?._id || r.hotel) === String(activeHotelFilter))
        : rooms;
    const q = search.trim().toLowerCase();
    return base.filter((room) => {
      if (!q) return true;
      const roomText = `${room.roomType || ""} ${room.hotel?.name || ""}`.toLowerCase();
      if (roomText.includes(q)) return true;
      return bookings.some(
        (b) =>
          String(b.room?._id || b.room) === String(room._id) &&
          String(b.guestDisplayName || b.user?.name || "").toLowerCase().includes(q)
      );
    });
  }, [rooms, activeHotelFilter, search, bookings]);

  const visibleBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (!b || ["cancelled", "expired"].includes(b.status)) return false;
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      const checkIn = startOfUtcDay(b.checkInDate);
      const checkOut = startOfUtcDay(b.checkOutDate);
      return checkIn < windowEnd && checkOut > windowStart;
    });
  }, [bookings, windowStart, windowEnd, statusFilter]);

  const bookingsByRoom = useMemo(() => {
    const map = new Map();
    for (const b of visibleBookings) {
      const roomId = String(b.room?._id || b.room || "");
      if (!roomId) continue;
      if (!map.has(roomId)) map.set(roomId, []);
      map.get(roomId).push(b);
    }
    return map;
  }, [visibleBookings]);

  const today = useMemo(() => startOfUtcDay(), []);
  const todayIso = today.toISOString().slice(0, 10);

  const spanCount = viewMode === "year" ? 12 : days.length;
  const colMinWidth = viewMode === "year" ? 72 : viewMode === "month" ? 40 : 76;

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        title="Reservation Calendar"
        description="Room-by-date tapeboard for tracking stays, arrivals, and room readiness."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadCalendar}
              disabled={loading}
              className="press-scale inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-adaptive transition-[border-color,background-color,transform] duration-150 hover:border-[var(--border-strong)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            <Link
              to="/Owner/front-desk"
              className="press-scale inline-flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-xs font-semibold text-on-accent transition-[opacity,transform] duration-150 hover:opacity-90"
            >
              <span>Front Desk</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        }
      />

      {/* Main Tapeboard Surface */}
      <div className="overflow-hidden rounded-xl border border-line bg-panel">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-sunken/40 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg border border-line bg-panel p-0.5">
              <button
                type="button"
                aria-label="Previous period"
                onClick={() => stepPeriod(-1)}
                className="press-scale rounded-md p-1.5 text-muted transition-[color,transform] duration-150 hover:text-adaptive"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(startOfUtcDay())}
                className="press-scale px-2.5 py-1 text-xs font-semibold text-adaptive transition-[color,transform] duration-150 hover:text-gold"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next period"
                onClick={() => stepPeriod(1)}
                className="press-scale rounded-md p-1.5 text-muted transition-[color,transform] duration-150 hover:text-adaptive"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="inline-flex items-center rounded-lg border border-line bg-panel p-0.5 text-xs">
              {VIEW_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setViewMode(m.value)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-[background-color,color] duration-150 ${
                    viewMode === m.value ? "bg-sunken text-gold" : "text-muted hover:text-adaptive"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <span className="text-xs font-medium text-adaptive tabular-nums">{rangeLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by hotel"
              value={activeHotelFilter}
              onChange={(e) => setHotelFilter(e.target.value)}
              className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-adaptive outline-none focus:border-[color:var(--accent)]"
            >
              <option value="all">All Hotels</option>
              {hotelOptions.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                type="search"
                aria-label="Filter calendar"
                placeholder="Room or guest..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-40 rounded-lg border border-line bg-panel py-1.5 pl-8 pr-3 text-xs text-adaptive placeholder:text-muted outline-none transition-[border-color] duration-150 focus:border-[color:var(--accent)]"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-adaptive outline-none focus:border-[color:var(--accent)]"
            >
              {STATUS_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Tapeboard Grid */}
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} columns={6} />
          </div>
        ) : scopedRooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="mb-3 grid h-11 w-11 place-items-center rounded-full border border-line bg-sunken text-gold">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-adaptive">No rooms match this calendar view</p>
            <p className="mt-1 text-xs text-muted">
              Add rooms under Hotels or clear your search filter to see availability.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div style={{ minWidth: `${220 + spanCount * colMinWidth}px` }}>
              {/* Header Row */}
              <div
                className="grid border-b border-line bg-sunken/60 text-[11px] font-medium text-muted"
                style={{ gridTemplateColumns: `220px repeat(${spanCount}, minmax(${colMinWidth}px, 1fr))` }}
              >
                <div className="sticky left-0 z-20 flex items-center justify-between border-r border-line bg-sunken px-3.5 py-2.5 font-semibold text-adaptive">
                  <span>Room</span>
                  <span className="text-[10px] font-normal text-muted tabular-nums">{scopedRooms.length} total</span>
                </div>
                {viewMode === "year"
                  ? MONTH_SHORT.map((m, idx) => {
                      const isCurrentMonth =
                        cursorDate.getUTCFullYear() === today.getUTCFullYear() && idx === today.getUTCMonth();
                      return (
                        <div
                          key={m}
                          className={`border-r border-line/60 px-1 py-2.5 text-center last:border-r-0 ${
                            isCurrentMonth ? "border-t-2 border-t-[color:var(--accent)] bg-[var(--accent-soft)] text-gold" : ""
                          }`}
                        >
                          <span className="text-xs font-semibold">{m}</span>
                        </div>
                      );
                    })
                  : days.map((day, idx) => {
                      const iso = day.toISOString().slice(0, 10);
                      const isToday = iso === todayIso;
                      const showMonth = idx === 0 || day.getUTCDate() === 1;
                      return (
                        <div
                          key={iso}
                          className={`border-r border-line/60 px-1 py-2 text-center last:border-r-0 ${
                            isToday ? "border-t-2 border-t-[color:var(--accent)] bg-[var(--accent-soft)] text-gold" : ""
                          }`}
                        >
                          <div className="text-[10px] leading-tight">
                            {showMonth
                              ? day.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" })
                              : day.toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" })}
                          </div>
                          <div className={`mt-0.5 text-xs font-semibold tabular-nums ${isToday ? "text-gold" : "text-adaptive"}`}>
                            {day.getUTCDate()}
                          </div>
                        </div>
                      );
                    })}
              </div>

              {/* Room Rows */}
              {scopedRooms.map((room) => {
                const roomBookings = bookingsByRoom.get(String(room._id)) || [];
                return (
                  <div
                    key={room._id}
                    className="relative grid border-b border-line/70 last:border-b-0 transition-[background-color] duration-150 hover:bg-sunken/25"
                    style={{ gridTemplateColumns: `220px repeat(${spanCount}, minmax(${colMinWidth}px, 1fr))` }}
                  >
                    {/* Sticky Room Rail */}
                    <div className="sticky left-0 z-10 flex items-center justify-between gap-2 border-r border-line bg-panel px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-adaptive">{room.roomType}</p>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted">
                          {room.bedType && room.bedType !== "unknown" && (
                            <span className="inline-flex items-center gap-0.5 capitalize">
                              <BedDouble className="h-2.5 w-2.5" aria-hidden="true" />
                              {room.bedType}
                            </span>
                          )}
                          {room.maxGuests ? (
                            <span className="inline-flex items-center gap-0.5 tabular-nums">
                              <Users className="h-2.5 w-2.5" aria-hidden="true" />
                              {room.maxGuests}
                            </span>
                          ) : null}
                          {room.hotel?.name && <span className="truncate">{room.hotel.name}</span>}
                        </div>
                      </div>
                      <span
                        title={room.isAvailable ? "Available" : "Unavailable"}
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          room.isAvailable ? "bg-[color:var(--success)]" : "bg-alert"
                        }`}
                      />
                    </div>

                    {viewMode === "year" ? (
                      MONTH_SHORT.map((m, monthIdx) => {
                        const mStart = new Date(Date.UTC(cursorDate.getUTCFullYear(), monthIdx, 1));
                        const mEnd = new Date(Date.UTC(cursorDate.getUTCFullYear(), monthIdx + 1, 1));
                        const monthStays = roomBookings.filter((b) => {
                          const ci = startOfUtcDay(b.checkInDate);
                          const co = startOfUtcDay(b.checkOutDate);
                          return ci < mEnd && co > mStart;
                        });
                        return (
                          <div
                            key={m}
                            className="flex min-h-14 flex-col justify-center gap-1 border-r border-line/40 p-1 last:border-r-0"
                          >
                            {monthStays.slice(0, 2).map((b) => {
                              const barClass = STATUS_BAR_STYLES[b.status] || STATUS_BAR_STYLES.confirmed;
                              return (
                                <button
                                  key={b._id}
                                  type="button"
                                  onClick={() => setSelectedBooking(b)}
                                  className={`press-scale truncate rounded border border-l-[3px] px-1.5 py-0.5 text-left text-[10px] font-medium ${barClass}`}
                                >
                                  {b.guestDisplayName || b.user?.name || "Guest"}
                                </button>
                              );
                            })}
                            {monthStays.length > 2 && (
                              <span className="px-1 text-[10px] text-muted tabular-nums">
                                +{monthStays.length - 2} more
                              </span>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <>
                        {days.map((day) => {
                          const iso = day.toISOString().slice(0, 10);
                          return (
                            <div
                              key={iso}
                              className={`h-14 border-r border-line/40 last:border-r-0 ${
                                iso === todayIso ? "bg-[var(--accent-soft)]/30" : ""
                              }`}
                            />
                          );
                        })}

                        {roomBookings.map((b) => {
                          const checkIn = startOfUtcDay(b.checkInDate);
                          const checkOut = startOfUtcDay(b.checkOutDate);
                          const clippedStart = checkIn < windowStart;
                          const clippedEnd = checkOut > windowEnd;
                          const startOffset = Math.max(0, Math.round((checkIn - windowStart) / DAY_MS));
                          const endOffset = Math.min(spanCount, Math.round((checkOut - windowStart) / DAY_MS));
                          const colSpan = Math.max(1, endOffset - startOffset);
                          const nights = Math.max(1, Math.round((checkOut - checkIn) / DAY_MS));
                          const leftPct = `calc(220px + (${startOffset} / ${spanCount}) * (100% - 220px) + 3px)`;
                          const widthPct = `calc((${colSpan} / ${spanCount}) * (100% - 220px) - 6px)`;
                          const barClass = STATUS_BAR_STYLES[b.status] || STATUS_BAR_STYLES.confirmed;
                          const guestName = b.guestDisplayName || b.user?.name || "Guest";

                          return (
                            <button
                              key={b._id}
                              type="button"
                              onClick={() => setSelectedBooking(b)}
                              style={{ left: leftPct, width: widthPct }}
                              title={`${guestName} · ${nights}N · ${b.isPaid ? "Paid" : "Unpaid"}`}
                              className={`press-scale absolute top-2 z-10 flex h-10 items-center justify-between gap-1.5 overflow-hidden rounded-md border border-l-[3px] px-2 text-left text-[11px] font-medium transition-[border-color,background-color,transform] duration-150 ${barClass}`}
                            >
                              <span className="truncate font-semibold">
                                {clippedStart ? "‹ " : ""}
                                {guestName}
                                {clippedEnd ? " ›" : ""}
                              </span>
                              {colSpan >= 2 && (
                                <span className="shrink-0 text-[10px] opacity-80 tabular-nums">
                                  {nights}N · {b.isPaid ? "Paid" : "Due"}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-sunken/30 px-4 py-2.5 text-[11px] text-muted">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-[color:var(--success)]/40 bg-[var(--success-bg)]" />
              Confirmed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-[color:var(--accent)]/50 bg-[var(--accent-soft)]" />
              Checked In
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-warn/40 bg-warn/10" />
              Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-line bg-sunken" />
              Checked Out
            </span>
          </div>
          <span className="tabular-nums">{visibleBookings.length} stay(s) in current window</span>
        </div>
      </div>

      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={selectedBooking?.guestDisplayName || selectedBooking?.user?.name || "Reservation"}
        subtitle={selectedBooking?.room?.roomType || "Room"}
      >
        {selectedBooking && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedBooking.status} />
              <StatusBadge status={selectedBooking.isPaid ? "paid" : "unpaid"} />
              <span className="text-xs text-muted">{selectedBooking.paymentMethod || "Pay At Hotel"}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-line bg-sunken p-3.5 text-xs sm:grid-cols-2">
              <div>
                <p className="text-muted">Check-in</p>
                <p className="mt-0.5 font-medium text-adaptive tabular-nums">
                  {new Date(selectedBooking.checkInDate).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-muted">Check-out</p>
                <p className="mt-0.5 font-medium text-adaptive tabular-nums">
                  {new Date(selectedBooking.checkOutDate).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-muted">Guests</p>
                <p className="mt-0.5 font-medium text-adaptive tabular-nums">{selectedBooking.guests || 1}</p>
              </div>
              <div>
                <p className="text-muted">Total</p>
                <p className="mt-0.5 font-semibold text-gold tabular-nums">
                  {formatMoney(selectedBooking.totalPrice, currency)}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="press-scale rounded-lg border border-line bg-panel px-4 py-2 text-xs font-semibold text-adaptive"
              >
                Close
              </button>
              <Link
                to="/Owner/front-desk"
                className="press-scale inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-on-accent"
              >
                <span>Open Front Desk</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ReservationCalendar;
