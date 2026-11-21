import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-hot-toast";
import { Building2, ChevronDown } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import ErrorBoundary from "../../components/ErrorBoundary";
import ConfirmModal from "../../components/dashboard/ConfirmModal";
import HeroWelcome from "../../components/dashboard/HeroWelcome";
import KpiCards from "../../components/dashboard/KpiCards";
import RevenueChart from "../../components/dashboard/RevenueChart";
import BookingDonut from "../../components/dashboard/BookingDonut";
import BookingsTable from "../../components/dashboard/BookingsTable";
import CalendarView from "../../components/dashboard/CalendarView";
import MaintenancePanel from "../../components/dashboard/MaintenancePanel";

// Dashboard — Owner's main analytics dashboard with KPIs, charts, bookings table, and maintenance
const Dashboard = () => {
  const { currency, user, getToken, axios, selectedHotelId, setSelectedHotelId, dashboardData, setDashboardData } = useAppContext();

  const [deletingBookingId, setDeletingBookingId] = useState(null);
  const [maintenanceRoomId, setMaintenanceRoomId] = useState(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [viewMode, setViewMode] = useState("table"); // "table" or "calendar"
  const [confirmState, setConfirmState] = useState({ open: false, id: null, title: "", message: "" });

  // requestConfirm — Opens a confirmation modal before destructive actions
  const requestConfirm = (id, title, message) => {
    setConfirmState({ open: true, id, title, message });
  };

  // handleConfirmed — Executes the confirmed action after modal approval
  const handleConfirmed = () => {
    const { id } = confirmState;
    setConfirmState({ open: false, id: null, title: "", message: "" });
    if (id) handleDeleteBooking(id);
  };

  // fetchDashboardData — Loads dashboard data (bookings, revenue, rooms, hotels) from API
  const fetchDashboardData = useCallback(async () => {
    try {
      const { data } = await axios.get(`/api/bookings/hotel?hotelId=${selectedHotelId}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        setDashboardData((prev) => ({
          ...prev,
          ...data.dashboardData,
          bookings: data.dashboardData.bookings || [],
          rooms: data.dashboardData.rooms || [],
          revenue: data.dashboardData.revenue || { today: 0, week: 0, month: 0 },
          trends: data.dashboardData.trends || [],
          hotel: data.dashboardData.hotel || null,
          allHotels: data.dashboardData.allHotels || [],
        }));
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  }, [axios, getToken, selectedHotelId, setDashboardData]);

  // handleToggleAvailability — Toggles a room's availability status between available/unavailable
  const handleToggleAvailability = async (roomId) => {
    setMaintenanceRoomId(roomId);
    try {
      const { data } = await axios.post(
        "/api/rooms/toggle-availability",
        { roomId },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      );
      if (data.success) {
        setDashboardData((prev) => ({
          ...prev,
          rooms: prev.rooms.map((room) =>
            room._id === roomId ? { ...room, isAvailable: !room.isAvailable } : room
          ),
        }));
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setMaintenanceRoomId(null);
    }
  };

  // handleDeleteBooking — Deletes a booking record by ID
  const handleDeleteBooking = async (bookingId) => {
    if (!bookingId) return;
    setDeletingBookingId(bookingId);
    try {
      const { data } = await axios.delete(`/api/bookings/owner/${bookingId}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        toast.success(data.message || "Booking deleted successfully");
        await fetchDashboardData();
      } else {
        toast.error(data.message || "Failed to delete booking");
      }
    } catch (error) {
      toast.error(error.message || "Failed to delete booking");
    } finally {
      setDeletingBookingId(null);
    }
  };

  // handleSubmitReport — Submits a maintenance report for a specific room
  const handleSubmitReport = useCallback(async (issue, roomId) => {
    setSubmittingReport(true);
    try {
      const { data } = await axios.post(
        "/api/maintenance/report",
        { issue, roomId, hotelId: selectedHotelId },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      );
      if (data.success) {
        toast.success(data.message || "Issue reported");
      } else {
        toast.error(data.message || "Failed to report issue");
      }
    } catch (error) {
      toast.error(error.message || "Failed to report issue");
    } finally {
      setSubmittingReport(false);
    }
  }, [axios, getToken, selectedHotelId]);

  // handleStatusChange — Updates a booking's status (confirmed, cancelled, checked-in, etc.)
  const handleStatusChange = useCallback(async (bookingId, status) => {
    setUpdatingStatusId(bookingId);
    try {
      const { data } = await axios.patch(`/api/bookings/owner/${bookingId}/status`, { status }, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        toast.success(data.message || "Status updated");
        setDashboardData((prev) => ({
          ...prev,
          bookings: prev.bookings.map((b) =>
            b._id === bookingId ? { ...b, status } : b
          ),
        }));
      } else {
        toast.error(data.message || "Failed to update status");
      }
    } catch (error) {
      toast.error(error.message || "Failed to update status");
    } finally {
      setUpdatingStatusId(null);
    }
  }, [axios, getToken, setDashboardData]);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user, fetchDashboardData]);

  // formatCurrency — Formats a numeric value with currency symbol and locale separators
  const formatCurrency = (value) => `${currency} ${Number(value || 0).toLocaleString()}`;

  const isLoading = !dashboardData.hotel && dashboardData.bookings.length === 0;
  const hasNoHotel = dashboardData.allHotels.length === 0;

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 pb-10"
    >
      <HeroWelcome hotel={dashboardData.hotel} user={user} />

      {hasNoHotel && !isLoading && (
        <motion.div
          initial={false}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl p-10 text-center"
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
            <span className="text-2xl">🏨</span>
          </div>
          <h2 className="text-xl font-bold text-adaptive mb-2">Welcome to your Partner Dashboard!</h2>
          <p className="text-sm text-adaptive/50 max-w-md mx-auto mb-6">
            You haven't registered a hotel yet. Add your property details to start managing rooms,
            bookings, and revenue.
          </p>
          <a
            href="/Owner/hotel-management"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-gold text-on-accent hover:shadow-lg hover:shadow-gold/20 transition-all"
          >
            Register Your Hotel
          </a>
        </motion.div>
      )}

      {dashboardData.allHotels.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <div />
            <div className="relative">
              <select
                value={selectedHotelId}
                onChange={(e) => setSelectedHotelId(e.target.value)}
                className="appearance-none pl-9 pr-8 py-2 text-sm rounded-xl border border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/70 outline-none focus:border-gold/30 transition-colors cursor-pointer"
              >
                <option value="all" className="bg-ink">All Properties</option>
                {dashboardData.allHotels.map((h) => (
                  <option key={h._id} value={h._id} className="bg-ink">
                    {h.name}
                  </option>
                ))}
              </select>
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-adaptive/30 pointer-events-none" />
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-adaptive/30 pointer-events-none" />
            </div>
          </div>
          <ErrorBoundary>
            <KpiCards data={dashboardData} currency={currency} />
          </ErrorBoundary>
        </>
      )}

      {dashboardData.bookings.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 min-w-0">
            <ErrorBoundary>
              <RevenueChart revenueData={dashboardData.trends} />
            </ErrorBoundary>
          </div>
          <div className="min-w-0">
            <ErrorBoundary>
              <BookingDonut bookings={dashboardData.bookings} />
            </ErrorBoundary>
          </div>
        </div>
      )}

      {dashboardData.bookings.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-adaptive">Reservation Management</h3>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-adaptive/[0.04] border border-adaptive/[0.06] text-xs">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  viewMode === "table"
                    ? "bg-gold text-on-accent font-semibold"
                    : "text-adaptive/60 hover:text-adaptive"
                }`}
              >
                Table View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  viewMode === "calendar"
                    ? "bg-gold text-on-accent font-semibold"
                    : "text-adaptive/60 hover:text-adaptive"
                }`}
              >
                Room Calendar
              </button>
            </div>
          </div>

          <ErrorBoundary>
            {viewMode === "table" ? (
              <BookingsTable
                bookings={dashboardData.bookings}
                onDelete={(id) => requestConfirm(id, "Delete Booking", "Delete this booking record? This action cannot be undone.")}
                deletingId={deletingBookingId}
                formatCurrency={formatCurrency}
                onStatusChange={handleStatusChange}
                updatingStatusId={updatingStatusId}
              />
            ) : (
              <CalendarView bookings={dashboardData.bookings} />
            )}
          </ErrorBoundary>
        </div>
      )}

      {dashboardData.rooms.length > 0 && (
        <ErrorBoundary>
          <MaintenancePanel
            rooms={dashboardData.rooms}
            onToggle={handleToggleAvailability}
            togglingId={maintenanceRoomId}
            onReport={handleSubmitReport}
            submittingReport={submittingReport}
          />
        </ErrorBoundary>
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        variant="danger"
        onConfirm={handleConfirmed}
        onCancel={() => setConfirmState({ open: false, id: null, title: "", message: "" })}
      />
    </motion.div>
  );
};

export default Dashboard;
