import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Building2, Plus, RefreshCw } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import { DashboardSkeleton } from "../../components/ui/Skeletons";
import ConfirmModal from "../../components/dashboard/ConfirmModal";
import { isAdminRole } from "../../components/dashboard/navConfig";
import HotelsKpiOverview from "../components/hotels/HotelsKpiOverview";
import HotelsToolbar from "../components/hotels/HotelsToolbar";
import HotelGridCard from "../components/hotels/HotelGridCard";
import HotelListTable from "../components/hotels/HotelListTable";
import HotelDetailsDrawer from "../components/hotels/HotelDetailsDrawer";
import AddHotelWizardModal from "../components/hotels/AddHotelWizardModal";
import { normalizeHotelStatus } from "../components/hotels/hotelStatus";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import ListRoom from "./rooms/ListRoom";
import AddRoom from "./rooms/AddRoom";

const ITEMS_PER_PAGE = 6;

const HotelManagement = () => {
  const {
    axios,
    getToken,
    user,
    userRole,
    dashboardData,
    setSelectedHotelId,
    formatPrice,
  } = useAppContext();
  const navigate = useNavigate();
  const isAdmin = isAdminRole(userRole);

  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // View & filter state
  const [activeTab, setActiveTab] = useState("properties");
  const [viewMode, setViewMode] = useState("grid");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [page, setPage] = useState(1);

  // Modals & drawer
  const [detailsHotel, setDetailsHotel] = useState(null);
  const [wizardState, setWizardState] = useState({ open: false, hotel: null });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadHotels = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axios.get("/api/hotels/owner", {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data?.success) {
        setHotels(data.hotels || []);
      } else {
        setHotels([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load hotels");
    } finally {
      setLoading(false);
    }
  }, [axios, getToken]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadHotels();
    });
    return () => { active = false; };
  }, [user, loadHotels]);

  // Compute per-hotel metrics from dashboardData.rooms & bookings
  const metricsMap = useMemo(() => {
    const map = {};
    const rooms = Array.isArray(dashboardData?.rooms) ? dashboardData.rooms : [];
    const bookings = Array.isArray(dashboardData?.bookings) ? dashboardData.bookings : [];

    hotels.forEach((h) => {
      const hid = String(h._id);
      const hRooms = rooms.filter((r) => String(r.hotel?._id || r.hotel) === hid);
      const hBookings = bookings.filter(
        (b) =>
          String(b.hotel?._id || b.hotel) === hid &&
          ["confirmed", "checked_in"].includes(String(b.status || "").toLowerCase())
      );
      const roomCount = hRooms.length;
      const occupancyPct = roomCount > 0 ? Math.min(100, Math.round((hBookings.length / roomCount) * 100)) : 0;
      const avgPrice =
        roomCount > 0
          ? Math.round(hRooms.reduce((sum, r) => sum + Number(r.pricePerNight || 0), 0) / roomCount)
          : 0;
      map[hid] = { roomCount, occupancyPct, avgPrice };
    });
    return map;
  }, [hotels, dashboardData]);

  const stats = useMemo(() => {
    const total = hotels.length;
    let active = 0;
    let pending = 0;
    let inactive = 0;
    hotels.forEach((h) => {
      const st = normalizeHotelStatus(h);
      if (st === "active") active += 1;
      else if (st === "pending" || st === "under_review") pending += 1;
      else inactive += 1;
    });
    return { total, active, pending, inactive };
  }, [hotels]);

  const locations = useMemo(() => {
    const set = new Set();
    hotels.forEach((h) => {
      if (h.city) set.add(h.city.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [hotels]);

  const filteredHotels = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minRating = Number(ratingFilter) || 0;

    const list = hotels.filter((h) => {
      if (q) {
        const hay = `${h.name || ""} ${h.city || ""} ${h.address || ""} ${h.country || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter && normalizeHotelStatus(h) !== statusFilter) return false;
      if (locationFilter && String(h.city || "").trim() !== locationFilter) return false;
      if (minRating > 0 && Number(h.rating || h.starRating || 0) < minRating) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") return String(a.name || "").localeCompare(String(b.name || ""));
      if (sortBy === "rating") return Number(b.rating || b.starRating || 0) - Number(a.rating || a.starRating || 0);
      if (sortBy === "rooms") {
        return (metricsMap[String(b._id)]?.roomCount || 0) - (metricsMap[String(a._id)]?.roomCount || 0);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [hotels, search, statusFilter, locationFilter, ratingFilter, sortBy, metricsMap]);

  const totalPages = Math.max(1, Math.ceil(filteredHotels.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginatedHotels = filteredHotels.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const hasActiveFilters = Boolean(search || statusFilter || locationFilter || ratingFilter);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setLocationFilter("");
    setRatingFilter("");
    setSortBy("recent");
    setPage(1);
  };

  const handleSaveWizard = async (form, editingHotel) => {
    try {
      setSaving(true);
      const token = await getToken();
      const payload = new FormData();
      payload.append("name", form.name);
      payload.append("address", form.address);
      payload.append("contact", form.contact);
      payload.append("city", form.city);
      payload.append("country", form.country || "");
      payload.append("description", form.description || "");
      payload.append("category", form.category || "");
      payload.append("starRating", String(form.starRating || 4));
      payload.append("currency", form.currency || "USD");
      payload.append("checkInTime", form.checkInTime || "15:00");
      payload.append("checkOutTime", form.checkOutTime || "11:00");
      payload.append("amenities", JSON.stringify(Array.isArray(form.amenities) ? form.amenities : []));
      if (form.image) payload.append("image", form.image);

      if (editingHotel?._id) {
        const { data } = await axios.put(`/api/hotels/${editingHotel._id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (data?.success) {
          toast.success("Hotel updated successfully");
          setWizardState({ open: false, hotel: null });
          await loadHotels();
        } else {
          toast.error(data?.message || "Failed to update hotel");
        }
      } else {
        const { data } = await axios.post("/api/hotels", payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (data?.success) {
          toast.success(data.message || "Hotel registered");
          setWizardState({ open: false, hotel: null });
          await loadHotels();
        } else {
          toast.error(data?.message || "Failed to register hotel");
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save hotel");
    } finally {
      setSaving(false);
    }
  };

  const handleApproval = async (hotel, approvalStatus) => {
    try {
      const { data } = await axios.patch(
        `/api/hotels/${hotel._id}/approval`,
        { approvalStatus },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      );
      if (data?.success) {
        toast.success(`Hotel ${approvalStatus}`);
        setDetailsHotel(null);
        await loadHotels();
      } else {
        toast.error(data?.message || "Approval update failed");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Approval update failed");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?._id) return;
    try {
      const { data } = await axios.delete(`/api/hotels/${deleteTarget._id}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data?.success) {
        toast.success("Hotel deleted");
        setDeleteTarget(null);
        setDetailsHotel(null);
        await loadHotels();
      } else {
        toast.error(data?.message || "Failed to delete hotel");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete hotel");
    }
  };

  const handleManageRooms = (hotel) => {
    setSelectedHotelId(hotel._id);
    setActiveTab("rooms");
  };

  const handleViewBookings = (hotel) => {
    setSelectedHotelId(hotel._id);
    navigate("/Owner");
  };

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        title="Hotels Management"
        description="Monitor portfolio health, property approvals, room readiness, and listing details."
        actions={
          <button
            type="button"
            onClick={loadHotels}
            disabled={loading}
            className="press-scale inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="properties">Properties ({hotels.length})</TabsTrigger>
            <TabsTrigger value="rooms">Rooms &amp; Inventory</TabsTrigger>
            <TabsTrigger value="add-room">Add Room</TabsTrigger>
          </TabsList>

          <TabsContent value="properties" className="space-y-5">
          <HotelsKpiOverview stats={stats} />

          <HotelsToolbar
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            search={search}
            onSearchChange={(v) => { setSearch(v); setPage(1); }}
            statusFilter={statusFilter}
            onStatusFilterChange={(v) => { setStatusFilter(v); setPage(1); }}
            locationFilter={locationFilter}
            onLocationFilterChange={(v) => { setLocationFilter(v); setPage(1); }}
            ratingFilter={ratingFilter}
            onRatingFilterChange={(v) => { setRatingFilter(v); setPage(1); }}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            locations={locations}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={clearFilters}
            onAddNew={() => setWizardState({ open: true, hotel: null })}
          />

          {paginatedHotels.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center">
              <span className="mb-3 grid h-12 w-12 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface-sunken)] text-[var(--accent)]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="font-playfair text-xl font-semibold text-[var(--text)]">
                {hasActiveFilters ? "No matching hotels" : "No hotels registered yet"}
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-[var(--text-muted)]">
                {hasActiveFilters
                  ? "Adjust your search or filters to see other properties in your portfolio."
                  : "Register your first property to start listing rooms and accepting bookings."}
              </p>
              <div className="mt-5 flex gap-2.5">
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="press-scale rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-4 py-2 text-xs font-semibold text-[var(--text)]"
                  >
                    Clear Filters
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setWizardState({ open: true, hotel: null })}
                    className="press-scale inline-flex items-center gap-1.5 rounded-lg bg-[var(--action)] px-4 py-2 text-xs font-semibold text-[var(--action-text)]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add New Hotel</span>
                  </button>
                )}
              </div>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {paginatedHotels.map((hotel) => (
                <HotelGridCard
                  key={hotel._id}
                  hotel={hotel}
                  metrics={metricsMap[String(hotel._id)]}
                  formatPrice={formatPrice}
                  isAdmin={isAdmin}
                  onViewDetails={setDetailsHotel}
                  onEdit={(h) => setWizardState({ open: true, hotel: h })}
                  onManageRooms={handleManageRooms}
                  onViewBookings={handleViewBookings}
                  onApprove={(h) => handleApproval(h, "approved")}
                  onReject={(h) => handleApproval(h, "rejected")}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
          ) : (
            <HotelListTable
              hotels={paginatedHotels}
              metricsMap={metricsMap}
              formatPrice={formatPrice}
              onViewDetails={setDetailsHotel}
              onEdit={(h) => setWizardState({ open: true, hotel: h })}
              onManageRooms={handleManageRooms}
              onViewBookings={handleViewBookings}
              onDelete={setDeleteTarget}
            />
          )}

          {/* Pagination */}
          {filteredHotels.length > ITEMS_PER_PAGE && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--text-muted)]">
              <span className="tabular-nums">
                Page {currentPage} of {totalPages} · {filteredHotels.length} hotels
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="press-scale rounded-md border border-[var(--border)] px-3 py-1.5 font-medium text-[var(--text)] disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="press-scale rounded-md border border-[var(--border)] px-3 py-1.5 font-medium text-[var(--text)] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
          </TabsContent>

          <TabsContent value="rooms">
            <ListRoom embedded onAddRoom={() => setActiveTab("add-room")} />
          </TabsContent>

          <TabsContent value="add-room">
            <AddRoom
              embedded
              onViewRooms={() => setActiveTab("rooms")}
              onCreated={() => setActiveTab("rooms")}
            />
          </TabsContent>
        </Tabs>
      )}

      <HotelDetailsDrawer
        hotel={detailsHotel}
        metrics={detailsHotel ? metricsMap[String(detailsHotel._id)] : {}}
        formatPrice={formatPrice}
        isAdmin={isAdmin}
        onClose={() => setDetailsHotel(null)}
        onEdit={(h) => {
          setDetailsHotel(null);
          setWizardState({ open: true, hotel: h });
        }}
        onManageRooms={handleManageRooms}
        onViewBookings={handleViewBookings}
        onApprove={(h) => handleApproval(h, "approved")}
        onReject={(h) => handleApproval(h, "rejected")}
      />

      {wizardState.open && (
        <AddHotelWizardModal
          key={wizardState.hotel?._id || "new"}
          open={wizardState.open}
          initialHotel={wizardState.hotel}
          saving={saving}
          onClose={() => setWizardState({ open: false, hotel: null })}
          onSubmit={handleSaveWizard}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete hotel"
        message={`Delete "${deleteTarget?.name || ""}" and all its rooms and bookings? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default HotelManagement;
