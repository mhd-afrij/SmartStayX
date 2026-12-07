import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ArrowRight, CalendarCheck, CalendarX2 } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import ErrorBoundary from "../../components/ErrorBoundary";
import ConfirmModal from "../../components/dashboard/ConfirmModal";
import KpiCards from "../../components/dashboard/KpiCards";
import RevenueChart from "../../components/dashboard/RevenueChart";
import BookingDonut from "../../components/dashboard/BookingDonut";
import BookingsTable from "../../components/dashboard/BookingsTable";
import CalendarView from "../../components/dashboard/CalendarView";
import MaintenancePanel from "../../components/dashboard/MaintenancePanel";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import StatTile from "../../components/dashboard/shared/StatTile";
import SectionCard from "../../components/dashboard/shared/SectionCard";
import { ErrorState } from "../../components/ui/FeedbackStates";

// Dashboard — the day at a glance, then revenue, reservations, and room exceptions.
const Dashboard = () => {
  const {
    user,
    getToken,
    axios,
    selectedHotelId,
    setSelectedHotelId,
    dashboardData,
    setDashboardData,
    formatPrice,
  } = useAppContext();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [deletingBookingId, setDeletingBookingId] = useState(null);
  const [maintenanceRoomId, setMaintenanceRoomId] = useState(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [viewMode, setViewMode] = useState("table");
  const [confirmState, setConfirmState] = useState({ open: false, id: null, title: "", message: "" });

  const requestConfirm = (id, title, message) => {
    setConfirmState({ open: true, id, title, message });
  };

  const handleConfirmed = () => {
    const { id } = confirmState;
    setConfirmState({ open: false, id: null, title: "", message: "" });
    if (id) handleDeleteBooking(id);
  };

  // Loads bookings, revenue, rooms, and hotels for the selected property scope.
  const fetchDashboardData = useCallback(async () => {
    setLoadError(false);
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
        setLoadError(true);
        toast.error(data.message);
      }
    } catch (error) {
      setLoadError(true);
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [axios, getToken, selectedHotelId, setDashboardData]);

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
        return true;
      }
      toast.error(data.message || "Failed to report issue");
      return false;
    } catch (error) {
      toast.error(error.message || "Failed to report issue");
      return false;
    } finally {
      setSubmittingReport(false);
    }
  }, [axios, getToken, selectedHotelId]);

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

  const { totalRooms = 0, occupiedRooms = 0, revenue = {} } = dashboardData;
  const availableRooms = Math.max(0, totalRooms - occupiedRooms);
  const hasHotel = dashboardData.allHotels.length > 0;
  const hotelName =
    selectedHotelId === "all"
      ? "All properties"
      : dashboardData.hotel?.name || "Selected property";

  const skeleton = (
    <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[86px] animate-pulse rounded-xl border border-line bg-sunken" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[118px] animate-pulse rounded-xl border border-line bg-sunken" />
        ))}
      </div>
      <div className="h-[340px] animate-pulse rounded-xl border border-line bg-sunken" />
    </div>
  );

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        title="Dashboard"
        description={
          dashboardData.hotel
            ? `${hotelName} · ${new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}`
            : "Your property at a glance."
        }
        actions={
          hasHotel ? (
            <Link
              to="/Owner/front-desk"
              className="inline-flex h-10 items-center gap-2 rounded-md border border-transparent bg-[var(--action)] px-4 text-[13px] font-semibold text-[var(--action-text)] transition-colors hover:bg-[var(--action-hover)]"
            >
              Front desk
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null
        }
      />

      {!hasHotel && !loading && !loadError && (
        <SectionCard bodyClassName="px-6 py-14 text-center">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-sunken text-gold">
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-semibold text-adaptive">No property yet</h2>
          <p className="mx-auto mt-1.5 mb-5 max-w-md text-sm leading-6 text-muted">
            Add your property details to start managing rooms, bookings, and revenue.
          </p>
          <Link
            to="/Owner/hotel-management"
            className="inline-flex h-10 items-center rounded-md bg-[var(--action)] px-4 text-[13px] font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
          >
            Add your property
          </Link>
        </SectionCard>
      )}

      {loading && skeleton}

      {!loading && loadError && (
        <ErrorState
          title="Dashboard data could not be loaded"
          description="The property summary is unavailable right now. Try again."
          onRetry={() => {
            setLoading(true);
            fetchDashboardData();
          }}
        />
      )}

      {!loading && !loadError && hasHotel && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="Arrivals today"
              value={dashboardData.arrivalsToday ?? "—"}
              hint="Guests checking in"
              icon={CalendarCheck}
            />
            <StatTile
              label="Departures today"
              value={dashboardData.departuresToday ?? "—"}
              hint="Guests checking out"
              icon={CalendarX2}
            />
            <StatTile
              label="In house"
              value={dashboardData.activeStays ?? 0}
              hint={`${occupiedRooms} of ${totalRooms} rooms occupied`}
            />
            <StatTile
              label="Available rooms"
              value={availableRooms}
              hint={`of ${totalRooms} total rooms`}
              tone={availableRooms === 0 ? "warning" : "default"}
            />
          </div>

          <ErrorBoundary>
            <KpiCards data={dashboardData} formatPrice={formatPrice} />
          </ErrorBoundary>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              <ErrorBoundary>
                <RevenueChart
                  revenueData={dashboardData.trends}
                  formatPrice={formatPrice}
                  revenue={revenue}
                />
              </ErrorBoundary>
            </div>
            <div className="min-w-0">
              <ErrorBoundary>
                <BookingDonut bookings={dashboardData.bookings} />
              </ErrorBoundary>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-adaptive">Reservations</h2>
              <div
                className="flex items-center gap-0.5 rounded-md border border-line bg-sunken p-0.5"
                role="tablist"
                aria-label="Reservation view"
              >
                {[
                  { key: "table", label: "List" },
                  { key: "calendar", label: "Calendar" },
                ].map((view) => (
                  <button
                    key={view.key}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === view.key}
                    onClick={() => setViewMode(view.key)}
                    className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === view.key
                        ? "bg-panel text-adaptive shadow-[var(--shadow-sm)]"
                        : "text-muted hover:text-adaptive"
                    }`}
                  >
                    {view.label}
                  </button>
                ))}
              </div>
            </div>

            <ErrorBoundary>
              {viewMode === "table" ? (
                <BookingsTable
                  bookings={dashboardData.bookings}
                  onDelete={(id) =>
                    requestConfirm(id, "Delete booking", "Delete this booking record? This cannot be undone.")
                  }
                  deletingId={deletingBookingId}
                  formatPrice={formatPrice}
                  onStatusChange={handleStatusChange}
                  updatingStatusId={updatingStatusId}
                />
              ) : (
                <CalendarView bookings={dashboardData.bookings} />
              )}
            </ErrorBoundary>
          </div>

          <ErrorBoundary>
            <MaintenancePanel
              rooms={dashboardData.rooms}
              onToggle={handleToggleAvailability}
              togglingId={maintenanceRoomId}
              onReport={handleSubmitReport}
              submittingReport={submittingReport}
            />
          </ErrorBoundary>
        </>
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleConfirmed}
        onCancel={() => setConfirmState({ open: false, id: null, title: "", message: "" })}
      />
    </div>
  );
};

export default Dashboard;
