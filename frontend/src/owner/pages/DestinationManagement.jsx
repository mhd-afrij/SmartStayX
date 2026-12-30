// DestinationManagement — Owner panel for managing travel destinations and their metadata
import { useCallback, useEffect, useState } from "react";
import { useAppContext } from "../../context/useAppContext";
import { toast } from "react-hot-toast";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Globe,
  Thermometer,
  Building2,
  MapPin,
  Star,
} from "lucide-react";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import SectionCard from "../../components/dashboard/shared/SectionCard";
import ConfirmModal from "../../components/dashboard/ConfirmModal";

// emptyForm — Default empty destination form state
const emptyForm = {
  name: "",
  description: "",
  hotelCount: "",
  temperature: "",
  country: "",
  featured: false,
  image: null,
};

// DestinationManagement — Create, edit, delete, and list travel destinations with CRUD table
const DestinationManagement = () => {
  const { axios, getToken, user } = useAppContext();

  const [destinations, setDestinations] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // safeUrl — Returns the URL only if it starts with http or blob
  const safeUrl = (url) =>
    url && (url.startsWith("http") || url.startsWith("blob:")) ? url : "";

  // fetchDestinations — Loads all destinations from the API
  const fetchDestinations = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = await getToken();
      const { data } = await axios.get("/api/destinations", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success) {
        setDestinations(data.destinations || []);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load destinations");
    } finally {
      setLoading(false);
    }
  }, [user, axios, getToken]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchDestinations();
    });
    return () => { cancelled = true; };
  }, [fetchDestinations]);

  // resetForm — Clears the form and exits editing mode
  const resetForm = () => {
    setForm(emptyForm);
    setPreview("");
    setEditingId(null);
    setShowForm(false);
  };

  // startCreate — Opens the form for creating a new destination
  const startCreate = () => {
    resetForm();
    setShowForm(true);
  };

  // startEdit — Populates the form with destination data for editing
  const startEdit = (dest) => {
    setEditingId(dest._id);
    setForm({
      name: dest.name || "",
      description: dest.description || "",
      hotelCount: dest.hotelCount || "",
      temperature: dest.temperature || "",
      country: dest.country || "",
      featured: dest.featured || false,
      image: null,
    });
    setPreview(safeUrl(dest.image) || "");
    setShowForm(true);
  };

  // handleImageChange — Updates destination image preview on file selection
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((prev) => ({ ...prev, image: file }));
    setPreview(safeUrl(URL.createObjectURL(file)));
  };

  // handleSubmit — Creates or updates a destination via API
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Destination name is required");
      return;
    }

    setSaving(true);
    try {
      const token = await getToken();
      const payload = new FormData();
      payload.append("name", form.name);
      payload.append("description", form.description);
      payload.append("hotelCount", form.hotelCount);
      payload.append("temperature", form.temperature);
      payload.append("country", form.country);
      payload.append("featured", form.featured);
      if (form.image) payload.append("image", form.image);

      let response;
      if (editingId) {
        response = await axios.put(`/api/destinations/${editingId}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        response = await axios.post("/api/destinations", payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }

      const { data } = response;
      if (data.success) {
        toast.success(data.message || "Destination saved");
        resetForm();
        await fetchDestinations();
      } else {
        toast.error(data.message || "Failed to save destination");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save destination");
    } finally {
      setSaving(false);
    }
  };

  const [deleteTarget, setDeleteTarget] = useState(null);

  // handleDelete — Deletes a destination after user confirmation
  const handleDelete = async (id) => {
    try {
      const token = await getToken();
      const { data } = await axios.delete(`/api/destinations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success) {
        toast.success("Destination deleted");
        await fetchDestinations();
      } else {
        toast.error(data.message || "Failed to delete");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Destination Management"
        description="Create and manage travel destinations featured on your platform."
        actions={
          <button
            type="button"
            onClick={startCreate}
            className="press-scale flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Destination
          </button>
        }
      />

      {showForm && (
        <SectionCard
          title={editingId ? "Edit Destination" : "New Destination"}
          action={
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close form"
              className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:text-adaptive"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          }
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
              <div className="space-y-4">
                <div>
                  <p className="mb-1.5 text-sm font-medium text-muted">Destination Image</p>
                  <label
                    htmlFor="dest-image"
                    className="block cursor-pointer rounded-lg border border-dashed border-line bg-sunken p-2 transition-colors hover:border-[color:var(--accent)]"
                  >
                    <img
                      src={preview || "https://placehold.co/400x300?text=No+Image"}
                      alt="Destination preview"
                      className="h-48 w-full rounded-md object-cover img-hairline"
                    />
                  </label>
                  <input
                    id="dest-image"
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={handleImageChange}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-muted">Destination Name</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-muted">Country</label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
                      <input
                        type="text"
                        value={form.country}
                        onChange={(e) => setForm((prev) => ({ ...prev, country: e.target.value }))}
                        className="w-full rounded-lg border border-line bg-sunken py-2 pl-8 pr-3 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
                        placeholder="e.g. Maldives"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-muted">Hotel Count</label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
                      <input
                        type="text"
                        value={form.hotelCount}
                        onChange={(e) => setForm((prev) => ({ ...prev, hotelCount: e.target.value }))}
                        className="w-full rounded-lg border border-line bg-sunken py-2 pl-8 pr-3 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
                        placeholder="e.g. 32 resorts"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-muted">Temperature</label>
                    <div className="relative">
                      <Thermometer className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
                      <input
                        type="text"
                        value={form.temperature}
                        onChange={(e) => setForm((prev) => ({ ...prev, temperature: e.target.value }))}
                        className="w-full rounded-lg border border-line bg-sunken py-2 pl-8 pr-3 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
                        placeholder="e.g. 29°C"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-muted">Description</label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                    className="h-24 w-full resize-none rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
                    placeholder="Describe the destination..."
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm((prev) => ({ ...prev, featured: e.target.checked }))}
                    className="h-4 w-4 rounded border-line bg-sunken accent-[var(--accent)]"
                  />
                  <Star className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                  <span className="text-sm text-adaptive">Featured destination</span>
                </label>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="press-scale rounded-lg bg-gold px-5 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {saving ? "Saving..." : editingId ? "Update Destination" : "Create Destination"}
                  </button>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="press-scale rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium text-adaptive transition-colors hover:bg-sunken"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </form>
        </SectionCard>
      )}

      <SectionCard bodyClassName="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-sunken/50">
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Image</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Name</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Country</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Details</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Featured</th>
                <th className="py-3 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {destinations.map((dest) => (
                <tr
                  key={dest._id}
                  className="transition-colors hover:bg-sunken/60"
                >
                  <td className="py-3 px-4">
                    <img
                      src={dest.image || "https://placehold.co/60x40?text=No+Img"}
                      alt={dest.name}
                      className="h-10 w-16 rounded-md object-cover img-hairline"
                    />
                  </td>
                  <td className="py-3 px-4 font-medium text-adaptive">{dest.name}</td>
                  <td className="py-3 px-4 text-muted">{dest.country}</td>
                  <td className="py-3 px-4 text-muted">
                    <span className="text-xs">{dest.hotelCount}</span>
                    {dest.temperature && (
                      <span className="ml-2 text-xs text-subtle tabular-nums">| {dest.temperature}</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {dest.featured ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--accent)]/30 bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-gold">Featured</span>
                    ) : (
                      <span className="text-xs text-subtle">No</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(dest)}
                        aria-label={`Edit ${dest.name}`}
                        className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-[color:var(--accent)]/40 hover:text-gold"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(dest)}
                        aria-label={`Delete ${dest.name}`}
                        className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-alert/40 hover:bg-[var(--danger-bg)] hover:text-alert"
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

        {loading && (
          <div className="flex items-center justify-center p-8">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[color:var(--accent)]/30 border-t-[var(--accent)]" />
            <span className="ml-3 text-sm text-muted">Loading destinations...</span>
          </div>
        )}

        {!loading && destinations.length === 0 && (
          <div className="p-12 text-center">
            <Globe className="mx-auto mb-3 h-10 w-10 text-muted" aria-hidden="true" />
            <p className="text-sm text-muted">No destinations yet. Create your first one!</p>
          </div>
        )}
      </SectionCard>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Destination"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete Destination"
        onConfirm={() => {
          const id = deleteTarget?._id;
          setDeleteTarget(null);
          if (id) handleDelete(id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default DestinationManagement;
