// ManageOffers — Owner panel for creating and managing promotional offers and discounts
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAppContext } from "../../context/useAppContext";
import toast from "react-hot-toast";
import { Tag, Plus, Edit3, Trash2, ChevronDown } from "lucide-react";
import DatePicker from "../../components/ui/DatePicker";
import { parseDate } from "@internationalized/date";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import SectionCard from "../../components/dashboard/shared/SectionCard";

// emptyForm — Default empty offer form state
const emptyForm = {
  title: "", description: "", discountPercent: "", expiryDate: "",
  hotelId: "", roomId: "", image: null, isActive: true,
};

// safeUrl — Returns URL if it's a valid http/blob string, otherwise null
const safeUrl = (url) => url && (typeof url === 'string') && (url.startsWith('http') || url.startsWith('blob:')) ? url : null;

// ManageOffers — Owner panel for creating, editing, and deleting promotional offers linked to rooms
const ManageOffers = () => {
  const { axios, getToken, user, fetchOffers, selectedHotelId } = useAppContext();
  const [offers, setOffers] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [preview, setPreview] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (preview && typeof preview === 'string' && preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  // loadRooms — Fetches owner's rooms for offer linking
  const loadRooms = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/rooms/Owner", {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) setRooms(data.rooms || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load rooms");
    }
  }, [axios, getToken]);

  // loadHotels — Fetches owner's hotels for offer hotel selection
  const loadHotels = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/hotels/owner", {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) setHotels(data.hotels || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load hotels");
    }
  }, [axios, getToken]);

  // loadOffers — Fetches all offers created by the owner
  const loadOffers = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/offers/owner", {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) setOffers(data.offers || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load offers");
    }
  }, [axios, getToken]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      loadRooms();
      loadHotels();
      loadOffers();
    });
    return () => { cancelled = true; };
  }, [user, loadRooms, loadHotels, loadOffers]);

  const filteredRooms = useMemo(() => {
    if (!form.hotelId) return [];
    return rooms.filter(
      (room) => room.hotel?._id === form.hotelId || room.hotel === form.hotelId
    );
  }, [form.hotelId, rooms]);

  // resetForm — Clears the offer form and exits editing mode
  const resetForm = () => {
    setForm(emptyForm);
    setPreview(null);
    setEditingId(null);
  };

  // handleSubmit — Creates or updates an offer with title, discount, expiry, hotel, and room
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.description || form.discountPercent === "" || !form.expiryDate || !form.hotelId || !form.roomId) {
      toast.error("Please complete all fields including hotel and room selection");
      return;
    }
    const payload = new FormData();
    payload.append("title", form.title);
    payload.append("description", form.description);
    payload.append("discountPercent", form.discountPercent);
    payload.append("expiryDate", form.expiryDate);
    payload.append("roomId", form.roomId);
    payload.append("isActive", form.isActive);
    if (form.image) payload.append("image", form.image);

    setSaving(true);
    try {
      let response;
      if (editingId) {
        response = await axios.put(`/api/offers/${editingId}`, payload, {
          headers: { Authorization: `Bearer ${await getToken()}` },
        });
      } else {
        response = await axios.post("/api/offers", payload, {
          headers: { Authorization: `Bearer ${await getToken()}` },
        });
      }
      if (response.data.success) {
        toast.success(editingId ? "Offer updated" : "Offer created");
        resetForm();
        loadOffers();
        fetchOffers();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save offer");
    } finally {
      setSaving(false);
    }
  };

  // handleDelete — Deletes an offer by ID with confirmation
  const handleDelete = async (id) => {
    try {
      const { data } = await axios.delete(`/api/offers/${id}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        toast.success("Offer deleted");
        setOffers((prev) => prev.filter((o) => o._id !== id));
        fetchOffers();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete offer");
    }
  };

  // handleEdit — Populates the form with offer data for editing
  const handleEdit = (offer) => {
    setEditingId(offer._id);
    const hotelId = offer.hotel?._id || offer.hotel;
    setForm({
      title: offer.title,
      description: offer.description,
      discountPercent: offer.discountPercent,
      expiryDate: offer.expiryDate?.slice(0, 10) || "",
      hotelId: hotelId,
      roomId: offer.room?._id || offer.room,
      image: null,
      isActive: offer.isActive,
    });
    setPreview(safeUrl(offer.image));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const sortedOffers = useMemo(
    () =>
      offers
        .filter((o) => !selectedHotelId || selectedHotelId === "all" || (o.hotel?._id || o.hotel) === selectedHotelId)
        .slice()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [offers, selectedHotelId]
  );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Exclusive Offers"
        description="Create, edit, and retire special deals. Link each offer to a specific room so guests can book directly."
      />

      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <SectionCard title={editingId ? "Edit Offer" : "New Offer"} className="h-fit">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted">Offer title</label>
              <input
                type="text"
                className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Summer escape package"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted">Description</label>
              <textarea
                className="h-24 w-full resize-none rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)]"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Add a concise guest-facing summary"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-muted">Discount (%)</label>
                <input
                  type="number" min={0} max={100}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)] tabular-nums"
                  value={form.discountPercent}
                  onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                />
              </div>
              <div>
                <DatePicker
                  label="Expires"
                  value={form.expiryDate ? parseDate(form.expiryDate) : null}
                  onChange={(value) => setForm({ ...form, expiryDate: value ? value.toString() : '' })}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted">Select Hotel</label>
              <div className="relative">
                <select
                  className="w-full cursor-pointer appearance-none rounded-lg border border-line bg-sunken py-2.5 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
                  value={form.hotelId}
                  onChange={(e) => setForm({ ...form, hotelId: e.target.value, roomId: "" })}
                >
                  <option value="">Choose a hotel</option>
                  {hotels.map((hotel) => (
                    <option key={hotel._id} value={hotel._id}>
                      {hotel.name} — {hotel.city}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted">Link to room</label>
              <div className="relative">
                <select
                  className="w-full cursor-pointer appearance-none rounded-lg border border-line bg-sunken py-2.5 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)] disabled:opacity-40"
                  value={form.roomId}
                  onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                  disabled={!form.hotelId}
                >
                  <option value="">
                    {form.hotelId ? "Select a room" : "Select a hotel first"}
                  </option>
                  {filteredRooms.map((room) => (
                    <option key={room._id} value={room._id}>
                      {room.roomType} — ${room.pricePerNight}/night
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-line bg-sunken accent-[var(--accent)]"
              />
              <span className="text-sm text-adaptive">Active (visible to guests)</span>
            </label>

            <div>
              <p className="mb-1.5 text-sm font-medium text-muted">Offer image</p>
              <label className="block cursor-pointer rounded-lg border border-dashed border-line bg-sunken px-3 py-4 text-center transition-colors hover:border-[color:var(--accent)]">
                <input
                  type="file" accept="image/*" hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    setForm({ ...form, image: file || null });
                    setPreview(file ? safeUrl(URL.createObjectURL(file)) : null);
                  }}
                />
                <span className="text-xs text-muted">Click to upload (optional)</span>
              </label>
              {preview && safeUrl(preview) && (
                <img src={safeUrl(preview)} alt="Offer preview" className="mt-3 max-h-48 w-full rounded-lg object-cover img-hairline" />
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="press-scale flex items-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {saving ? "Saving..." : editingId ? "Update Offer" : "Create Offer"}
              </button>
              {editingId && (
                <button type="button" className="text-sm text-muted hover:text-adaptive" onClick={resetForm}>
                  Cancel edit
                </button>
              )}
            </div>
          </form>
        </SectionCard>

        <div className="space-y-3">
          {sortedOffers.length === 0 && (
            <div className="rounded-xl border border-line bg-panel p-10 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--accent)]/30 bg-[var(--accent-soft)]">
                <Tag className="h-5 w-5 text-gold" aria-hidden="true" />
              </div>
              <p className="text-sm text-muted">No offers yet. Add your first deal to boost bookings.</p>
            </div>
          )}

          {sortedOffers.map((offer) => (
            <article
              key={offer._id}
              className="rounded-xl border border-line bg-panel p-5 transition-colors hover:border-[var(--border-strong)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-base font-semibold text-adaptive">{offer.title}</h3>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        offer.isActive
                          ? "border-[color:var(--success)]/30 bg-[var(--success-bg)] text-[color:var(--success)]"
                          : "border-[color:var(--warning)]/30 bg-[var(--warning-bg)] text-[color:var(--warning)]"
                      }`}
                    >
                      {offer.isActive ? "Active" : "Hidden"}
                    </span>
                  </div>
                  <p className="text-sm text-muted">{offer.description}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span className="font-semibold text-gold tabular-nums">{offer.discountPercent}% off</span>
                    <span className="tabular-nums">Expires {new Date(offer.expiryDate).toLocaleDateString()}</span>
                    <span>{offer.hotel?.name || "Hotel"} — {offer.room?.roomType || "Room"}</span>
                    <Link className="text-gold underline hover:text-[var(--accent-hover)]" to={`/rooms/${offer.room?._id || offer.room}`}>
                      View room
                    </Link>
                  </div>
                </div>
                {offer.image && (
                  <img src={offer.image} alt={offer.title} className="h-20 w-28 shrink-0 rounded-lg object-cover img-hairline" />
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  className="press-scale flex items-center gap-1.5 rounded-lg border border-line bg-sunken px-3 py-1.5 text-xs font-medium text-adaptive transition-colors hover:border-[color:var(--accent)]/40 hover:text-gold"
                  onClick={() => handleEdit(offer)}
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  className="press-scale flex items-center gap-1.5 rounded-lg border border-line bg-sunken px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-alert/40 hover:bg-[var(--danger-bg)] hover:text-alert"
                  onClick={() => handleDelete(offer._id)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ManageOffers;
