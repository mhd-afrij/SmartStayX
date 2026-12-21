import { useEffect, useMemo, useState } from "react";
import { Search, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import StatusBadge from "../ui/StatusBadge";
import { EmptyState } from "../ui/FeedbackStates";

// Allowed booking status transitions offered in the row menu.
const ALLOWED_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled"],
  checked_in: ["checked_out", "cancelled"],
  checked_out: [],
  cancelled: [],
  expired: [],
};

const TRANSITION_LABELS = {
  confirmed: "Confirm",
  checked_in: "Check in",
  checked_out: "Check out",
  cancelled: "Cancel",
};

const guestName = (booking) =>
  booking.guestDisplayName ||
  booking.user?.name ||
  booking.user?.username ||
  "Guest";

const formatDay = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const COLUMNS = [
  { key: "guest", label: "Guest", get: (b) => guestName(b).toLowerCase(), numeric: false },
  { key: "room", label: "Room", get: (b) => (b.room?.roomType || "").toLowerCase(), numeric: false },
  { key: "checkInDate", label: "Check-in", get: (b) => new Date(b.checkInDate).getTime(), numeric: true },
  { key: "checkOutDate", label: "Check-out", get: (b) => new Date(b.checkOutDate).getTime(), numeric: true },
  { key: "totalPrice", label: "Total", get: (b) => Number(b.totalPrice || 0), numeric: true },
  { key: "status", label: "Status", get: (b) => b.status || "", numeric: false },
];

// BookingsTable — searchable, sortable reservation list; cards on small screens.
const BookingsTable = ({
  bookings = [],
  onDelete,
  deletingId,
  formatPrice = (value) => String(value ?? 0),
  onStatusChange,
  updatingStatusId,
}) => {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("checkInDate");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(0);
  const perPage = 6;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = bookings;

    if (query) {
      list = list.filter((booking) => {
        const haystack = [
          guestName(booking),
          booking.room?.roomType,
          booking.room?.roomNumber,
          booking.status,
          booking.guestEmail,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      });
    }

    const column = COLUMNS.find((item) => item.key === sortKey);
    if (!column) return list;

    return [...list].sort((a, b) => {
      const av = column.get(a);
      const bv = column.get(b);
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [bookings, search, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / perPage));

  useEffect(() => {
    if (page > pages - 1) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) setPage(pages - 1);
      });
      return () => { cancelled = true; };
    }
  }, [page, pages]);

  const paginated = filtered.slice(page * perPage, (page + 1) * perPage);

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  };

  const renderActions = (booking) => {
    const nextStatuses = ALLOWED_TRANSITIONS[booking.status] || [];
    return (
      <div className="flex items-center justify-end gap-1">
        {onStatusChange && nextStatuses.length > 0 && (
          <select
            value=""
            onChange={(event) => {
              if (event.target.value) onStatusChange(booking._id, event.target.value);
            }}
            disabled={updatingStatusId === booking._id}
            aria-label={`Change status for ${guestName(booking)}`}
            className="h-8 min-w-[7.5rem] rounded-md border border-line bg-panel px-2.5 text-[11px] font-medium text-adaptive outline-none focus:border-[var(--action)] disabled:opacity-50"
          >
            <option value="">Update status</option>
            {nextStatuses.map((status) => (
              <option key={status} value={status}>
                {TRANSITION_LABELS[status] || status}
              </option>
            ))}
          </select>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(booking._id)}
            disabled={deletingId === booking._id}
            aria-label={`Delete booking for ${guestName(booking)}`}
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-[var(--danger-bg)] hover:text-alert disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold text-adaptive">Recent reservations</h2>
          <p className="mt-0.5 text-xs text-muted">Newest bookings first · status updates apply immediately</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <label htmlFor="reservation-search" className="sr-only">
            Search reservations
          </label>
          <input
            id="reservation-search"
            type="search"
            placeholder="Guest, room, status…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            className="h-9 w-full rounded-md border border-line bg-panel pl-9 pr-3 text-[13px] text-adaptive outline-none transition-colors placeholder:text-[var(--text-subtle)] focus:border-[var(--action)]"
          />
        </div>
      </div>

      {paginated.length === 0 ? (
        <div className="p-4 sm:p-5">
          <EmptyState
            title={search ? "No matching reservations" : "No reservations yet"}
            description={
              search
                ? "Try a different guest name, room, or status."
                : "Bookings will appear here as guests reserve rooms."
            }
            actionLabel={search ? "Clear search" : undefined}
            onAction={search ? () => setSearch("") : undefined}
          />
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-sunken">
                  {COLUMNS.map((column) => {
                    const active = sortKey === column.key;
                    const SortIcon = active ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
                    return (
                      <th
                        key={column.key}
                        scope="col"
                        aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                        className={`px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] ${
                          column.numeric ? "text-right" : "text-left"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className={`inline-flex items-center gap-1 ${
                            column.numeric ? "justify-end" : ""
                          } ${active ? "text-adaptive" : "text-muted hover:text-adaptive"}`}
                        >
                          {column.label}
                          <SortIcon className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </th>
                    );
                  })}
                  <th scope="col" className="px-4 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((booking) => (
                  <tr key={booking._id} className="border-b border-line last:border-0 hover:bg-sunken/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-sunken text-[11px] font-semibold text-muted">
                          {guestName(booking).charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-adaptive">{guestName(booking)}</span>
                          {booking.guestEmail && (
                            <span className="block truncate text-[11px] text-muted">{booking.guestEmail}</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-muted">
                      {booking.room?.roomType || "—"}
                      {booking.room?.roomNumber ? ` · ${booking.room.roomNumber}` : ""}
                    </td>
                    <td className="num px-4 py-3 text-right text-[13px] text-muted">{formatDay(booking.checkInDate)}</td>
                    <td className="num px-4 py-3 text-right text-[13px] text-muted">{formatDay(booking.checkOutDate)}</td>
                    <td className="num px-4 py-3 text-right font-medium text-adaptive">
                      {formatPrice(booking.totalPrice || 0)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={booking.status} size="xs" />
                        <StatusBadge status={booking.isPaid ? "paid" : "unpaid"} size="xs" />
                      </div>
                    </td>
                    <td className="px-4 py-3">{renderActions(booking)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="divide-y divide-[var(--border)] md:hidden">
            {paginated.map((booking) => (
              <li key={booking._id} className="space-y-2 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-adaptive">{guestName(booking)}</p>
                    <p className="text-xs text-muted">
                      {booking.room?.roomType || "—"}
                      {booking.room?.roomNumber ? ` · ${booking.room.roomNumber}` : ""}
                    </p>
                  </div>
                  {renderActions(booking)}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={booking.status} size="xs" />
                  <StatusBadge status={booking.isPaid ? "paid" : "unpaid"} size="xs" />
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="num">
                    {formatDay(booking.checkInDate)} → {formatDay(booking.checkOutDate)}
                  </span>
                  <span className="num font-semibold text-adaptive">{formatPrice(booking.totalPrice || 0)}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 sm:px-5">
          <span className="text-xs text-muted">
            Showing{" "}
            <span className="num">
              {page * perPage + 1}–{Math.min((page + 1) * perPage, filtered.length)}
            </span>{" "}
            of <span className="num">{filtered.length}</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              disabled={page === 0}
              aria-label="Previous page"
              className="rounded-md border border-line p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="num px-2 text-xs text-muted">
              {page + 1} / {pages}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(pages - 1, current + 1))}
              disabled={page >= pages - 1}
              aria-label="Next page"
              className="rounded-md border border-line p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default BookingsTable;
