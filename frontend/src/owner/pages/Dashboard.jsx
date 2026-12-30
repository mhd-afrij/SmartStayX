import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ArrowRight, CalendarCheck, CalendarX2, DoorOpen, Download, RefreshCw, Users } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import ErrorBoundary from "../../components/ErrorBoundary";
import ConfirmModal from "../../components/dashboard/ConfirmModal";
import KpiCards from "../../components/dashboard/KpiCards";
import OperationsStatusBoard from "../../components/dashboard/OperationsStatusBoard";
import AttentionRequired from "../../components/dashboard/AttentionRequired";
import RevenueChart from "../../components/dashboard/RevenueChart";
import BookingDonut from "../../components/dashboard/BookingDonut";
import BookingsTable from "../../components/dashboard/BookingsTable";
import CalendarView from "../../components/dashboard/CalendarView";
import MaintenancePanel from "../../components/dashboard/MaintenancePanel";
import RoomAvailability from "../../components/dashboard/RoomAvailability";
import OperationsSummary from "../../components/dashboard/OperationsSummary";
import ActivityTimeline from "../../components/dashboard/ActivityTimeline";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import StatTile from "../../components/dashboard/shared/StatTile";
import { DashboardSkeleton } from "../../components/ui/Skeletons";
import SectionCard from "../../components/dashboard/shared/SectionCard";
import { ErrorState } from "../../components/ui/FeedbackStates";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";

// Dashboard — the day at a glance, then revenue, reservations, and room exceptions.
const Dashboard = () => {
  const {
    user,
    getToken,
    axios,
    selectedHotelId,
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
  const [dateRange, setDateRange] = useState("30D");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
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
        setLastSyncedAt(new Date());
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
        await fetchDashboardData();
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
  }, [axios, getToken, selectedHotelId, fetchDashboardData]);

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
    if (!user) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchDashboardData();
    });
    return () => { cancelled = true; };
  }, [user, fetchDashboardData]);

  const { totalRooms = 0, occupiedRooms = 0, revenue = {} } = dashboardData;
  const availableRooms = Math.max(0, totalRooms - occupiedRooms);
  const availablePct = totalRooms > 0 ? Math.round((availableRooms / totalRooms) * 100) : 0;
  const hasHotel = dashboardData.allHotels.length > 0;
  const hotelName =
    selectedHotelId === "all"
      ? "All properties"
      : dashboardData.hotel?.name || "Selected property";

  const handleExportReport = () => {
    const rows = Array.isArray(dashboardData.bookings) ? dashboardData.bookings : [];
    const header = ["BookingID", "Guest", "RoomType", "CheckIn", "CheckOut", "TotalPrice", "Paid", "Status"];
    const csvLines = [
      header.join(","),
      ...rows.map((b) =>
        [
          b._id || "",
          `"${String(b.guestDisplayName || b.user?.username || "Guest").replace(/"/g, '""')}"`,
          `"${String(b.room?.roomType || "Room").replace(/"/g, '""')}"`,
          b.checkInDate ? new Date(b.checkInDate).toISOString().slice(0, 10) : "",
          b.checkOutDate ? new Date(b.checkOutDate).toISOString().slice(0, 10) : "",
          b.totalPrice ?? 0,
          b.isPaid ? "Yes" : "No",
          b.status || "",
        ].join(",")
      ),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartstayx-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Report exported");
  };

  const paidBookingsCount = useMemo(
    () => (Array.isArray(dashboardData.bookings) ? dashboardData.bookings.filter((b) => b.isPaid).length : 0),
    [dashboardData.bookings]
  );

  const skeleton = <DashboardSkeleton />;

  return (
    <div className="space-y-5 pb-8">
      <PageHeader
        title="Dashboard"
        description={
          dashboardData.hotel
            ? `${hotelName} · ${new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}${lastSyncedAt ? ` · Synced ${lastSyncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`
            : "Your property at a glance."
        }
        actions={
          hasHotel ? (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
                role="group"
                aria-label="Dashboard date range"
              >
                {["Today", "7D", "30D", "90D"].map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setDateRange(range)}
                    className={`press-scale rounded-md px-2.5 py-1.5 text-xs font-medium ${
                      dateRange === range
                        ? "bg-[var(--surface-raised)] text-[var(--accent)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {range}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => fetchDashboardData()}
                aria-label="Refresh dashboard data"
                className="press-scale inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleExportReport}
                className="press-scale inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] hover:border-[var(--border-strong)]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Export Report</span>
              </button>
              <Link
                to="/Owner/front-desk"
                className="press-scale inline-flex h-10 items-center gap-2 rounded-lg border border-transparent bg-[var(--action)] px-4 text-[13px] font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
              >
                Front desk
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              label="Today's Arrivals"
              value={dashboardData.arrivalsToday ?? 0}
              hint="Expected guests checking in"
              icon={CalendarCheck}
              colorRole="info"
            />
            <StatTile
              label="Today's Departures"
              value={dashboardData.departuresToday ?? 0}
              hint="Scheduled checkouts today"
              icon={CalendarX2}
              colorRole="warning"
            />
            <StatTile
              label="In-House Guests"
              value={dashboardData.activeStays ?? 0}
              hint={`${occupiedRooms} of ${totalRooms} rooms occupied`}
              icon={Users}
              colorRole="accent"
            />
            <StatTile
              label="Available Rooms"
              value={availableRooms}
              hint={`of ${totalRooms} total rooms`}
              icon={DoorOpen}
              tone={availableRooms === 0 ? "warning" : "positive"}
              colorRole={availableRooms === 0 ? "danger" : "positive"}
              ringProgress={availablePct}
              ringColor={availableRooms === 0 ? "var(--danger)" : "var(--success)"}
            />
          </div>

          <ErrorBoundary>
            <KpiCards data={dashboardData} trends={dashboardData.trends} formatPrice={formatPrice} />
          </ErrorBoundary>

          <ErrorBoundary>
            <OperationsStatusBoard
              bookings={dashboardData.bookings}
              rooms={dashboardData.rooms}
              revenue={revenue}
              activeStays={dashboardData.activeStays}
              availableRooms={availableRooms}
              formatPrice={formatPrice}
            />
          </ErrorBoundary>

          <ErrorBoundary>
            <AttentionRequired
              bookings={dashboardData.bookings}
              rooms={dashboardData.rooms}
              formatPrice={formatPrice}
            />
          </ErrorBoundary>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              <ErrorBoundary>
                <RevenueChart
                  revenueData={dashboardData.trends}
                  formatPrice={formatPrice}
                  revenue={revenue}
                  totalRooms={totalRooms}
                  paidBookingsCount={paidBookingsCount}
                />
              </ErrorBoundary>
            </div>
            <div className="min-w-0">
              <ErrorBoundary>
                <BookingDonut bookings={dashboardData.bookings} />
              </ErrorBoundary>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ErrorBoundary>
              <OperationsSummary dashboardData={dashboardData} />
            </ErrorBoundary>
            <ErrorBoundary>
              <RoomAvailability rooms={dashboardData.rooms} occupiedRooms={occupiedRooms} />
            </ErrorBoundary>
          </div>

          <Tabs value={viewMode} onValueChange={setViewMode} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-adaptive">Reservations</h2>
              <TabsList aria-label="Reservation view">
                <TabsTrigger value="table">List</TabsTrigger>
                <TabsTrigger value="calendar">Calendar</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="table" className="mt-0">
              <ErrorBoundary>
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
              </ErrorBoundary>
            </TabsContent>

            <TabsContent value="calendar" className="mt-0">
              <ErrorBoundary>
                <CalendarView bookings={dashboardData.bookings} />
              </ErrorBoundary>
            </TabsContent>
          </Tabs>

          <div className="grid gap-4 lg:grid-cols-2">
            <ErrorBoundary>
              <ActivityTimeline bookings={dashboardData.bookings} formatPrice={formatPrice} />
            </ErrorBoundary>
            <ErrorBoundary>
              <MaintenancePanel
                rooms={dashboardData.rooms}
                onToggle={handleToggleAvailability}
                togglingId={maintenanceRoomId}
                onReport={handleSubmitReport}
                submittingReport={submittingReport}
              />
            </ErrorBoundary>
          </div>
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
