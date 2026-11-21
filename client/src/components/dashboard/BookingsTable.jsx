import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, ArrowUpDown, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";

// Visual config for each booking status badge
const statusConfig = {
  pending: { label: "Pending", color: "bg-warn/10 text-warn border-warn/20" },
  confirmed: { label: "Confirmed", color: "bg-gold/10 text-gold border-gold/20" },
  checked_in: { label: "Checked-in", color: "bg-ok/10 text-ok border-ok/20" },
  checked_out: { label: "Completed", color: "bg-gold/10 text-gold border-gold/20" },
  cancelled: { label: "Cancelled", color: "bg-alert/10 text-alert border-alert/20" },
  expired: { label: "Expired", color: "bg-gold/10 text-gold border-gold/20" },
};

// Visual config for payment status badges
const paymentConfig = {
  paid: { label: "Paid", color: "bg-ok/10 text-ok border-ok/20" },
  pending: { label: "Pending", color: "bg-warn/10 text-warn border-warn/20" },
};

// Allowed booking status transitions for dropdown
const ALLOWED_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled"],
  checked_in: ["checked_out", "cancelled"],
  checked_out: [],
  cancelled: [],
  expired: [],
};

// BookingsTable — Searchable, sortable table of bookings with status management
const BookingsTable = ({ bookings = [], onDelete, deletingId, formatCurrency, onStatusChange, updatingStatusId }) => {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(0);
  const perPage = 5;

  const filtered = useMemo(() => {
    let list = [...bookings];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (b) =>
          (b.guestDisplayName || b.user?.name || b.user?.username || "").toLowerCase().includes(q) ||
          (b.room?.roomType || "").toLowerCase().includes(q) ||
          (b.status || "").toLowerCase().includes(q)
      );
    }
    if (sortKey) {
      list.sort((a, b) => {
        let av = a[sortKey];
        let bv = b[sortKey];
        if (sortKey === "checkInDate" || sortKey === "checkOutDate") {
          av = new Date(av).getTime();
          bv = new Date(bv).getTime();
        }
        if (typeof av === "string") av = av.toLowerCase();
        if (typeof bv === "string") bv = bv.toLowerCase();
        if (av < bv) return sortDir === "asc" ? -1 : 1;
        if (av > bv) return sortDir === "asc" ? 1 : -1;
        return 0;
      });
    }
    return list;
  }, [bookings, search, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paginated = filtered.slice(page * perPage, (page + 1) * perPage);

  // Toggle sort column and direction
  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="relative rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl overflow-hidden"
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-adaptive">Recent Bookings</h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-adaptive/30" />
            <input
              type="text"
              placeholder="Search bookings..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="w-56 pl-9 pr-3 py-2 text-xs rounded-lg border border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/70 placeholder:text-adaptive/30 outline-none focus:border-gold/30 transition-colors"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-adaptive/[0.06]">
                {["Guest", "Room", "Check-in", "Check-out", "Total", "Status", "Payment", ""].map(
                  (h) => (
                    <th
                      key={h}
                      className={`py-3 px-3 text-left text-xs font-medium text-adaptive/40 uppercase tracking-wider ${
                        h ? "cursor-pointer hover:text-adaptive/60" : ""
                      }`}
                      onClick={() => h && toggleSort(h.toLowerCase().replace("-", ""))}
                    >
                      <div className="flex items-center gap-1">
                        {h}
                        {h && sortKey === h.toLowerCase().replace("-", "") && (
                          <ArrowUpDown className="w-3 h-3" />
                        )}
                      </div>
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {paginated.map((item) => {
                const st = statusConfig[item.status] || statusConfig.pending;
                const pm = item.isPaid ? paymentConfig.paid : paymentConfig.pending;
                const guestName = item.guestDisplayName || item.user?.name || item.user?.username || "Guest";
                const initial = guestName.charAt(0).toUpperCase();
                return (
                  <tr
                    key={item._id}
                    className="border-b border-adaptive/[0.03] hover:bg-adaptive/[0.02] transition-colors"
                  >
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-gold/20 to-gold/5 border border-adaptive/[0.06] flex items-center justify-center">
                          <span className="text-[10px] font-medium text-adaptive/60">
                            {initial}
                          </span>
                        </div>
                        <span className="text-adaptive/80">{guestName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-adaptive/60">{item.room?.roomType || "Room"}</td>
                    <td className="py-3 px-3 text-adaptive/60 font-space text-xs">
                      {new Date(item.checkInDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="py-3 px-3 text-adaptive/60 font-space text-xs">
                      {new Date(item.checkOutDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="py-3 px-3 text-adaptive font-space text-sm">
                      {formatCurrency(item.totalPrice)}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-medium rounded-full border ${st.color}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-medium rounded-full border ${pm.color}`}
                      >
                        {pm.label}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1">
                        {onStatusChange && ALLOWED_TRANSITIONS[item.status]?.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) onStatusChange(item._id, e.target.value);
                            }}
                            disabled={updatingStatusId === item._id}
                            className="p-1 text-[10px] rounded-lg border border-adaptive/[0.06] bg-ink text-adaptive/70 outline-none focus:border-gold/30 transition-colors disabled:opacity-50"
                          >
                            <option value="" className="bg-ink">Set status</option>
                            {ALLOWED_TRANSITIONS[item.status].map((s) => (
                              <option key={s} value={s} className="bg-ink">
                                {statusConfig[s]?.label || s}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          onClick={() => onDelete(item._id)}
                          disabled={deletingId === item._id}
                          className="p-1.5 rounded-lg border border-adaptive/[0.06] text-adaptive/30 hover:text-alert hover:border-alert/20 hover:bg-alert/10 transition-all disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {paginated.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-adaptive/30 text-sm">
                    No bookings found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between mt-4 pt-4 border-t border-adaptive/[0.06]">
          <span className="text-xs text-adaptive/30">
            Showing {page * perPage + 1}-{Math.min((page + 1) * perPage, filtered.length)} of{" "}
            {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="p-1.5 rounded-lg border border-adaptive/[0.06] text-adaptive/40 hover:text-adaptive/70 hover:bg-adaptive/[0.06] transition-all disabled:opacity-30"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                onClick={() => setPage(i)}
                className={`w-7 h-7 rounded-lg text-xs font-medium transition-all ${
                  i === page
                    ? "bg-gold/10 text-gold border border-gold/20"
                    : "text-adaptive/40 hover:text-adaptive/70 hover:bg-adaptive/[0.06] border border-transparent"
                }`}
              >
                {i + 1}
              </button>
            ))}
            <button
              onClick={() => setPage(Math.min(pages - 1, page + 1))}
              disabled={page >= pages - 1}
              className="p-1.5 rounded-lg border border-adaptive/[0.06] text-adaptive/40 hover:text-adaptive/70 hover:bg-adaptive/[0.06] transition-all disabled:opacity-30"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default BookingsTable;
