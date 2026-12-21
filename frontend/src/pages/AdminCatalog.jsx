import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Layers, Sparkles } from "lucide-react";
import { useAppContext } from "../context/useAppContext";
import toast from "react-hot-toast";
import DataTable from "../components/ui/DataTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/Tabs";

const AdminCatalog = () => {
  const { axios, getToken } = useAppContext();
  const location = useLocation();
  const isDashboardShell = location.pathname.toLowerCase().startsWith("/owner");
  const [hotelTypes, setHotelTypes] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [newTypeName, setNewTypeName] = useState("");
  const [newFacName, setNewFacName] = useState("");
  const [newFacScope, setNewFacScope] = useState("HOTEL");
  const [newFacCategory, setNewFacCategory] = useState("General");

  const typeColumns = useMemo(
    () => [
      { accessorKey: "name", header: "Hotel Type" },
      {
        accessorKey: "hotelCount",
        header: "Hotels",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.hotelCount ?? 0}
          </span>
        ),
      },
      {
        accessorKey: "isActive",
        header: "Status",
        cell: ({ row }) => (
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
              row.original.isActive === false
                ? "bg-destructive/15 text-destructive"
                : "bg-[var(--success-bg)] text-[var(--success)]"
            }`}
          >
            {row.original.isActive === false ? "Inactive" : "Active"}
          </span>
        ),
      },
    ],
    []
  );

  const facilityColumns = useMemo(
    () => [
      { accessorKey: "name", header: "Facility" },
      {
        accessorKey: "scope",
        header: "Scope",
        cell: ({ row }) => (
          <span className="rounded bg-[var(--surface-sunken)] px-2 py-0.5 text-[11px] font-medium text-foreground">
            {row.original.scope || "HOTEL"}
          </span>
        ),
      },
      { accessorKey: "category", header: "Category" },
    ],
    []
  );

  const loadCatalog = useCallback(async () => {
    try {
      const [tRes, fRes] = await Promise.all([
        axios.get("/api/hotel-types?includeInactive=true"),
        axios.get("/api/facilities?includeInactive=true"),
      ]);
      if (tRes.data?.success) setHotelTypes(tRes.data.hotelTypes || []);
      if (fRes.data?.success) setFacilities(fRes.data.facilities || []);
    } catch {
      toast.error("Failed to load catalog");
    }
  }, [axios]);

  useEffect(() => {
    document.title = "Admin Catalog — SmartStayX";
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadCatalog();
    });
    return () => { cancelled = true; };
  }, [loadCatalog]);

  const handleCreateType = async (e) => {
    e.preventDefault();
    if (!newTypeName.trim()) return;
    try {
      const token = await getToken();
      await axios.post(
        "/api/hotel-types",
        { name: newTypeName.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Hotel type created");
      setNewTypeName("");
      loadCatalog();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create hotel type");
    }
  };

  const handleCreateFacility = async (e) => {
    e.preventDefault();
    if (!newFacName.trim()) return;
    try {
      const token = await getToken();
      await axios.post(
        "/api/facilities",
        { name: newFacName.trim(), scope: newFacScope, category: newFacCategory },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Facility created");
      setNewFacName("");
      loadCatalog();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create facility");
    }
  };

  return (
    <div className={isDashboardShell ? "space-y-6 text-foreground" : "min-h-screen bg-background px-4 pb-20 pt-28 text-foreground sm:px-6 lg:px-8"}>
      <div className={isDashboardShell ? "space-y-6" : "mx-auto max-w-7xl space-y-8"}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-playfair text-2xl font-semibold text-foreground sm:text-3xl">
              Platform Classification Catalog
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage Hotel Types and Hotel/Room Facilities across SmartStayX.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <span>Hotel Types</span>
              <Layers className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-foreground">{hotelTypes.length}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <span>Facilities</span>
              <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-foreground">{facilities.length}</p>
          </div>
        </div>

        <Tabs defaultValue="types">
          <TabsList>
            <TabsTrigger value="types">Hotel Types ({hotelTypes.length})</TabsTrigger>
            <TabsTrigger value="facilities">Facilities ({facilities.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="types">
            <div className="space-y-4 rounded-lg border border-border bg-card p-5">
              <form onSubmit={handleCreateType} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder="New hotel type name..."
                  aria-label="New hotel type name"
                  className="h-9 min-w-[200px] flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <button type="submit" className="gold-button !h-9 !px-4 !text-xs">
                  Add Type
                </button>
              </form>
              <DataTable
                columns={typeColumns}
                data={hotelTypes}
                searchPlaceholder="Filter hotel types..."
                emptyTitle="No hotel types"
                emptyDescription="Add a hotel type above to classify properties."
              />
            </div>
          </TabsContent>

          <TabsContent value="facilities">
            <div className="space-y-4 rounded-lg border border-border bg-card p-5">
              <form onSubmit={handleCreateFacility} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newFacName}
                  onChange={(e) => setNewFacName(e.target.value)}
                  placeholder="New facility name..."
                  aria-label="New facility name"
                  className="h-9 min-w-[180px] flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <select
                  value={newFacScope}
                  onChange={(e) => setNewFacScope(e.target.value)}
                  aria-label="Facility scope"
                  className="h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                >
                  <option value="HOTEL">HOTEL</option>
                  <option value="ROOM">ROOM</option>
                </select>
                <input
                  type="text"
                  value={newFacCategory}
                  onChange={(e) => setNewFacCategory(e.target.value)}
                  placeholder="Category"
                  aria-label="Facility category"
                  className="h-9 w-32 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                />
                <button type="submit" className="gold-button !h-9 !px-4 !text-xs">
                  Add Facility
                </button>
              </form>
              <DataTable
                columns={facilityColumns}
                data={facilities}
                searchPlaceholder="Filter facilities..."
                emptyTitle="No facilities"
                emptyDescription="Add a facility above for hotels or rooms."
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminCatalog;
