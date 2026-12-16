import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "../context/useAppContext";
import toast from "react-hot-toast";

const AdminCatalog = () => {
  const { axios, getToken } = useAppContext();
  const [hotelTypes, setHotelTypes] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [newTypeName, setNewTypeName] = useState("");
  const [newFacName, setNewFacName] = useState("");
  const [newFacScope, setNewFacScope] = useState("HOTEL");
  const [newFacCategory, setNewFacCategory] = useState("General");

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
    <div className="min-h-screen bg-[var(--bg)] px-4 pb-20 pt-28 text-[var(--text)] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <div>
          <h1 className="font-playfair text-3xl text-[var(--text)]">Platform Classification Catalog</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Manage Hotel Types and Hotel/Room Facilities across SmartStayX.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="luxury-card space-y-4 p-6">
            <h2 className="font-playfair text-xl">Hotel Types ({hotelTypes.length})</h2>
            <form onSubmit={handleCreateType} className="flex gap-2">
              <input
                type="text"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder="New hotel type name..."
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none"
              />
              <button type="submit" className="gold-button !h-10 !px-4 !text-xs">Add</button>
            </form>
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {hotelTypes.map((t) => (
                <div key={t._id} className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs">
                  <span className="font-medium">{t.name}</span>
                  <span className="text-[var(--text-muted)]">{t.hotelCount ?? 0} hotels</span>
                </div>
              ))}
            </div>
          </div>

          <div className="luxury-card space-y-4 p-6">
            <h2 className="font-playfair text-xl">Facilities ({facilities.length})</h2>
            <form onSubmit={handleCreateFacility} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newFacName}
                onChange={(e) => setNewFacName(e.target.value)}
                placeholder="New facility name..."
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none"
              />
              <select
                value={newFacScope}
                onChange={(e) => setNewFacScope(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--text)]"
              >
                <option value="HOTEL">HOTEL</option>
                <option value="ROOM">ROOM</option>
              </select>
              <input
                type="text"
                value={newFacCategory}
                onChange={(e) => setNewFacCategory(e.target.value)}
                placeholder="Category"
                className="w-28 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--text)]"
              />
              <button type="submit" className="gold-button !h-10 !px-4 !text-xs">Add</button>
            </form>
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {facilities.map((f) => (
                <div key={f._id} className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-[var(--text-muted)]">{f.scope} · {f.category}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminCatalog;
