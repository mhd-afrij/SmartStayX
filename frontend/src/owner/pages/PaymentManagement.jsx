// PaymentManagement — Owner panel for viewing and managing guest payments and transactions
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "../../context/useAppContext";
import toast from "react-hot-toast";
import { Search, ChevronDown, Building2, Trash2, CheckCircle, XCircle } from "lucide-react";
import ConfirmModal from "../../components/dashboard/ConfirmModal";
import Pagination from "../../components/dashboard/shared/Pagination";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import SectionCard from "../../components/dashboard/shared/SectionCard";

const PER_PAGE = 10;

// METHOD_BADGE — Style map for payment method badges
const METHOD_BADGE = {
  Stripe: "border-gold/20 bg-gold/10 text-gold",
  "Pay At Hotel": "border-gold/20 bg-gold/10 text-gold",
  Cash: "border-gold/20 bg-gold/10 text-gold",
};

// PaymentManagement — Owner panel for viewing and managing guest payments and refunds
const PaymentManagement = () => {
  const { axios, getToken, user, formatPrice, selectedHotelId, setSelectedHotelId } = useAppContext();
  const [bookings, setBookings] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [refundingId, setRefundingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [confirmState, setConfirmState] = useState({ open: false, id: null, title: "", message: "" });

  // requestConfirm — Opens a confirmation modal before deleting a booking
  const requestConfirm = (id, title, message) => {
    setConfirmState({ open: true, id, title, message });
  };

  // handleConfirmed — Executes booking deletion after modal confirmation
  const handleConfirmed = () => {
    const { id } = confirmState;
    setConfirmState({ open: false, id: null, title: "", message: "" });
    if (id) handleDeleteBooking(id);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setPage(0);
    });
    return () => { cancelled = true; };
  }, [search, selectedHotelId]);

  // loadPayments — Fetches bookings with payment data, optionally filtered by hotel
  const loadPayments = useCallback(async (hotelId = selectedHotelId) => {
    try {
      setLoading(true);
      const { data } = await axios.get(`/api/bookings/hotel?hotelId=${hotelId}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        const d = data.dashboardData || {};
        setBookings(d.bookings || []);
        setHotels(d.allHotels || []);
      } else {
        toast.error(data.message || "Failed to load payment data");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load payment data");
    } finally {
      setLoading(false);
    }
  }, [axios, getToken, selectedHotelId]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadPayments(selectedHotelId);
    });
    return () => { cancelled = true; };
  }, [user, selectedHotelId, loadPayments]);

  // handleHotelFilterChange — Changes hotel filter and reloads payment data
  const handleHotelFilterChange = async (event) => {
    const hotelId = event.target.value;
    setSelectedHotelId(hotelId);
  };

  // updatePayment — Toggles a booking's paid/unpaid status
  const updatePayment = async (bookingId, isPaid) => {
    setUpdatingId(bookingId);
    try {
      const { data } = await axios.post(
        "/api/bookings/owner/update-payment",
        { bookingId, isPaid },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      );
      if (data.success) {
        toast.success(data.message || "Payment updated");
        await loadPayments(selectedHotelId);
      } else {
        toast.error(data.message || "Failed to update payment");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update payment");
    } finally {
      setUpdatingId(null);
    }
  };

  // handleDeleteBooking — Deletes a booking record
  const handleDeleteBooking = async (bookingId) => {
    setDeletingId(bookingId);
    try {
      const { data } = await axios.delete(`/api/bookings/owner/${bookingId}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        toast.success(data.message || "Booking deleted");
        await loadPayments(selectedHotelId);
      } else {
        toast.error(data.message || "Failed to delete booking");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete booking");
    } finally {
      setDeletingId(null);
    }
  };

  // handleRefund — Approves or denies a refund request for a booking
  const handleRefund = async (bookingId, action) => {
    setRefundingId(bookingId);
    try {
      const { data } = await axios.post(
        "/api/bookings/handle-refund",
        { bookingId, action },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      );
      if (data.success) {
        toast.success(`Refund ${action} successfully`);
        await loadPayments(selectedHotelId);
      } else {
        toast.error(data.message || "Failed to process refund");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to process refund");
    } finally {
      setRefundingId(null);
    }
  };

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        (b.guestDisplayName || b.user?.name || b.user?.username || "").toLowerCase().includes(q) ||
        (b.hotel?.name || "").toLowerCase().includes(q) ||
        (b.room?.roomType || "").toLowerCase().includes(q)
      );
    });
  }, [bookings, search]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = useMemo(
    () => filtered.slice(page * PER_PAGE, (page + 1) * PER_PAGE),
    [filtered, page]
  );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Payment Management"
        description="Manage booking payment status and methods for your properties."
        actions={
          hotels.length > 0 && (
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <select
                aria-label="Filter payments by property"
                value={selectedHotelId}
                onChange={handleHotelFilterChange}
                className="cursor-pointer appearance-none rounded-lg border border-line bg-panel py-2 pl-9 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
              >
                <option value="all">All Properties</option>
                {hotels.map((hotel) => (
                  <option key={hotel._id} value={hotel._id}>{hotel.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
            </div>
          )
        }
      />

      <SectionCard
        title="Booking Payments"
        description="Update status and method from one screen"
        action={
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search payments"
              placeholder="Search guest, hotel, room..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56 rounded-lg border border-line bg-sunken py-1.5 pl-9 pr-3 text-xs text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
            />
          </div>
        }
        bodyClassName="p-0 overflow-hidden"
      >
        {loading ? (
          <div className="flex items-center gap-3 p-8">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[color:var(--accent)]/30 border-t-[var(--accent)]" />
            <span className="text-sm text-muted">Loading payment records...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">No bookings found for this filter.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-sunken/50">
                    {["Guest", "Hotel", "Room", "Total", "Method", "Status", "Refund", "Actions"].map((h) => (
                      <th key={h} className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paginated.map((item) => (
                    <tr key={item._id} className="transition-colors hover:bg-sunken/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--accent)]/30 bg-[var(--accent-soft)]">
                            <span className="text-[11px] font-semibold text-gold">
                              {(item.guestDisplayName || item.user?.name || item.user?.username || "G").charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <span className="font-medium text-adaptive">{item.guestDisplayName || item.user?.name || item.user?.username || "Guest"}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-muted">{item.hotel?.name || "Hotel"}</td>
                      <td className="py-3 px-4 text-muted">{item.room?.roomType || "Room"}</td>
                      <td className="py-3 px-4 font-medium text-adaptive tabular-nums">{formatPrice(item.totalPrice)}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${METHOD_BADGE[item.paymentMethod] || "border-line bg-sunken text-muted"}`}>
                          {item.paymentMethod || "N/A"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            item.isPaid
                              ? "border-[color:var(--success)]/30 bg-[var(--success-bg)] text-[color:var(--success)]"
                              : "border-[color:var(--warning)]/30 bg-[var(--warning-bg)] text-[color:var(--warning)]"
                          }`}
                        >
                          {item.isPaid ? "Paid" : "Unpaid"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {item.refundStatus === "pending" ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleRefund(item._id, "approved")}
                              disabled={refundingId === item._id}
                              aria-label="Approve Refund"
                              className="press-scale rounded border border-[color:var(--success)]/30 p-1 text-[color:var(--success)] transition-colors hover:bg-[var(--success-bg)] disabled:opacity-40"
                              title="Approve Refund"
                            >
                              <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRefund(item._id, "denied")}
                              disabled={refundingId === item._id}
                              aria-label="Deny Refund"
                              className="press-scale rounded border border-alert/30 p-1 text-alert transition-colors hover:bg-[var(--danger-bg)] disabled:opacity-40"
                              title="Deny Refund"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="ml-1 text-[11px] text-[color:var(--warning)]">Pending</span>
                          </div>
                        ) : item.refundStatus === "approved" ? (
                          <span className="text-[11px] text-[color:var(--success)]">Approved</span>
                        ) : item.refundStatus === "denied" ? (
                          <span className="text-[11px] text-alert">Denied</span>
                        ) : item.refundStatus === "refunded" ? (
                          <span className="text-[11px] text-[color:var(--info)]">Refunded</span>
                        ) : (
                          <span className="text-[11px] text-subtle">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updatePayment(item._id, true)}
                            disabled={updatingId === item._id || deletingId === item._id || item.status === "cancelled" || refundingId === item._id}
                            aria-label="Mark Paid"
                            className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-[color:var(--success)]/30 hover:bg-[var(--success-bg)] hover:text-[color:var(--success)] disabled:opacity-40"
                            title="Mark Paid"
                          >
                            <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updatePayment(item._id, false)}
                            disabled={updatingId === item._id || deletingId === item._id || item.status === "cancelled" || refundingId === item._id}
                            aria-label="Mark Unpaid"
                            className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-[color:var(--warning)]/30 hover:bg-[var(--warning-bg)] hover:text-[color:var(--warning)] disabled:opacity-40"
                            title="Mark Unpaid"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestConfirm(item._id, "Delete Booking", "Delete this booking record? This action cannot be undone.")}
                            disabled={updatingId === item._id || deletingId === item._id || refundingId === item._id}
                            aria-label="Delete Booking"
                            className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-alert/30 hover:bg-[var(--danger-bg)] hover:text-alert disabled:opacity-40"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} pages={pages} onPage={setPage} />
            </div>
          </>
        )}
      </SectionCard>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        variant="danger"
        onConfirm={handleConfirmed}
        onCancel={() => setConfirmState({ open: false, id: null, title: "", message: "" })}
      />
    </div>
  );
};

export default PaymentManagement;
