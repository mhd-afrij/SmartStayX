// AddRoom — Owner panel for adding new rooms with images, pricing, and amenities
import { useCallback, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAppContext } from "../../../context/useAppContext";
import toast from "react-hot-toast";
import { Plus, Image, ChevronDown, X, List } from "lucide-react";
import PageHeader from "../../../components/dashboard/shared/PageHeader";
import SectionCard from "../../../components/dashboard/shared/SectionCard";
import { BED_TYPES } from "../../utils/operations";

// AddRoom — Owner panel for adding new rooms with images, pricing, inventory, and amenities
const AddRoom = ({ embedded = false, onViewRooms, onCreated } = {}) => {
  const { axios, getToken, user, selectedHotelId } = useAppContext();

  const [hotels, setHotels] = useState([]);
  const [selectedHotel, setSelectedHotel] = useState(
    selectedHotelId && selectedHotelId !== "all" ? selectedHotelId : ""
  );
  const [images, setImages] = useState({ 1: null, 2: null, 3: null, 4: null });
  const [inputs, setInputs] = useState({
    roomType: "",
    pricePerNight: "",
    roomNumber: "",
    bedType: "unknown",
    maxGuests: "",
    floor: "",
    sizeSqFt: "",
    amenities: {
      "Free Wifi": false,
      "Free Breakfast": false,
      "Room Service": false,
      "Mountain View": false,
      "Pool Access": false,
    },
  });
  const [loading, setLoading] = useState(false);

  // fetchHotels — Loads owner's hotels for room assignment
  const fetchHotels = useCallback(async () => {
    try {
      const token = await getToken();
      const { data } = await axios.get("/api/hotels/owner", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success) {
        const ownerHotels = data.hotels ?? [];
        setHotels(ownerHotels);
        if (selectedHotelId && selectedHotelId !== "all") {
          setSelectedHotel(selectedHotelId);
        } else if (ownerHotels.length === 1) {
          setSelectedHotel(ownerHotels[0]._id);
        }
      } else {
        toast.error(data.message || "Failed to load hotels");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load hotels");
    }
  }, [axios, getToken, selectedHotelId]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchHotels();
    });
    return () => { cancelled = true; };
  }, [user, fetchHotels]);

  // onSubmitHandler — Submits the new room form with images, type, price, and amenities
  const onSubmitHandler = async (e) => {
    e.preventDefault();
    if (!selectedHotel || !inputs.roomType || !inputs.pricePerNight || !Object.values(images).some((image) => image)) {
      toast.error("Please fill all fields and upload at least one image.");
      return;
    }
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("roomType", inputs.roomType);
      formData.append("pricePerNight", inputs.pricePerNight);
      formData.append("hotelId", selectedHotel);
      if (inputs.roomNumber.trim()) formData.append("roomNumber", inputs.roomNumber.trim());
      if (inputs.bedType && inputs.bedType !== "unknown") formData.append("bedType", inputs.bedType);
      if (inputs.maxGuests !== "") formData.append("maxGuests", inputs.maxGuests);
      if (inputs.floor !== "") formData.append("floor", inputs.floor);
      if (inputs.sizeSqFt !== "") formData.append("sizeSqFt", inputs.sizeSqFt);
      const amenities = Object.keys(inputs.amenities).filter((key) => inputs.amenities[key]);
      formData.append("amenities", JSON.stringify(amenities));
      Object.keys(images).forEach((key) => {
        images[key] && formData.append("images", images[key]);
      });
      const { data } = await axios.post("/api/rooms/", formData, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        toast.success(data.message);
        setInputs({
          roomType: "",
          pricePerNight: "",
          roomNumber: "",
          bedType: "unknown",
          maxGuests: "",
          floor: "",
          sizeSqFt: "",
          amenities: {
            "Free Wifi": false, "Free Breakfast": false, "Room Service": false,
            "Mountain View": false, "Pool Access": false,
          },
        });
        setImages({ 1: null, 2: null, 3: null, 4: null });
        onCreated?.();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {!embedded && (
        <PageHeader
          title="Add Room"
          description="Add photos, inventory details, pricing, and amenities to create a great listing."
          actions={
            onViewRooms ? (
              <button
                type="button"
                onClick={onViewRooms}
                className="press-scale inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3.5 py-2 text-xs font-semibold text-adaptive transition-colors hover:border-[var(--border-strong)]"
              >
                <List className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                <span>Rooms &amp; Inventory</span>
              </button>
            ) : (
              <Link
                to="/Owner/list-room"
                className="press-scale inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3.5 py-2 text-xs font-semibold text-adaptive transition-colors hover:border-[var(--border-strong)]"
              >
                <List className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                <span>Rooms &amp; Inventory</span>
              </Link>
            )
          }
        />
      )}

      <SectionCard bodyClassName="p-6">
        <form onSubmit={onSubmitHandler}>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div>
                <p className="mb-1 text-sm font-medium text-adaptive">Images</p>
                <p className="mb-3 text-xs text-muted">Upload up to 4 photos (first will be the cover).</p>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {Object.keys(images).map((key) => (
                    <label
                      htmlFor={`roomImage${key}`}
                      key={key}
                      className="group relative flex aspect-video cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-sunken transition-colors hover:border-[color:var(--accent)]"
                    >
                      {key === "1" && (
                        <span className="absolute left-2 top-2 z-10 rounded-full bg-gold px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-on-accent">
                          Cover
                        </span>
                      )}
                      {images[key] ? (
                        <>
                          <img src={URL.createObjectURL(images[key])} alt="Room preview" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            aria-label={`Remove image ${key}`}
                            onClick={(e) => {
                              e.preventDefault();
                              setImages((prev) => ({ ...prev, [key]: null }));
                            }}
                            className="press-scale absolute right-1.5 top-1.5 z-10 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white hover:bg-black"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-muted transition-colors group-hover:text-adaptive">
                          <Image className="h-5 w-5" aria-hidden="true" />
                          <span className="text-[11px]">Upload</span>
                        </div>
                      )}
                      <input type="file" accept="image/*" id={`roomImage${key}`} hidden
                        onChange={(e) => setImages({ ...images, [key]: e.target.files[0] })}
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-muted">Hotel Name</label>
                  <div className="relative">
                    <select
                      value={selectedHotel || ''}
                      onChange={(e) => setSelectedHotel(e.target.value)}
                      className="w-full cursor-pointer appearance-none rounded-lg border border-line bg-sunken py-2.5 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
                    >
                      <option value="">Select hotel</option>
                      {hotels.map((hotel) => (
                        <option key={hotel._id} value={hotel._id}>{hotel.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-muted">City</label>
                  <input
                    type="text"
                    value={hotels.find(h => h._id === selectedHotel)?.city || ''}
                    disabled
                    className="w-full rounded-lg border border-line bg-sunken/60 px-3 py-2.5 text-sm text-muted outline-none"
                    placeholder="Auto-filled"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-muted">Room Type</label>
                  <div className="relative">
                    <select
                      value={inputs.roomType}
                      onChange={(e) => setInputs({ ...inputs, roomType: e.target.value })}
                      className="w-full cursor-pointer appearance-none rounded-lg border border-line bg-sunken py-2.5 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)]"
                    >
                      <option value="">Select room type</option>
                      <option value="Single Bed">Single Bed</option>
                      <option value="Double Bed">Double Bed</option>
                      <option value="Deluxe Room">Deluxe Room</option>
                      <option value="Luxury Room">Luxury Room</option>
                      <option value="Family Suite">Family Suite</option>
                      <option value="Presidential Suite">Presidential Suite</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-muted">Price / night</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    className="w-full rounded-lg border border-line bg-sunken px-3 py-2.5 text-sm text-adaptive placeholder:text-subtle outline-none transition-colors focus:border-[color:var(--accent)] tabular-nums"
                    value={inputs.pricePerNight}
                    onChange={(e) => setInputs({ ...inputs, pricePerNight: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-line bg-sunken/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  Physical Inventory &amp; Capacity
                </p>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Room No. (auto)</label>
                    <input
                      type="text"
                      placeholder="Auto (e.g. 101)"
                      value={inputs.roomNumber}
                      onChange={(e) => setInputs({ ...inputs, roomNumber: e.target.value })}
                      className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none focus:border-[color:var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Bed Type</label>
                    <div className="relative">
                      <select
                        value={inputs.bedType}
                        onChange={(e) => setInputs({ ...inputs, bedType: e.target.value })}
                        className="w-full cursor-pointer appearance-none rounded-lg border border-line bg-sunken py-2 pl-3 pr-7 text-sm text-adaptive outline-none focus:border-[color:var(--accent)]"
                      >
                        {BED_TYPES.map((b) => (
                          <option key={b.value} value={b.value}>{b.label}</option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Max Guests</label>
                    <input
                      type="number"
                      min={1}
                      placeholder="2"
                      value={inputs.maxGuests}
                      onChange={(e) => setInputs({ ...inputs, maxGuests: e.target.value })}
                      className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none focus:border-[color:var(--accent)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Floor</label>
                    <input
                      type="number"
                      placeholder="1"
                      value={inputs.floor}
                      onChange={(e) => setInputs({ ...inputs, floor: e.target.value })}
                      className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none focus:border-[color:var(--accent)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Size (sq ft)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="350"
                      value={inputs.sizeSqFt}
                      onChange={(e) => setInputs({ ...inputs, sizeSqFt: e.target.value })}
                      className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive placeholder:text-subtle outline-none focus:border-[color:var(--accent)] tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-muted">Amenities</p>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(inputs.amenities).map((amenity) => {
                    const selected = inputs.amenities[amenity];
                    return (
                      <button
                        key={amenity}
                        type="button"
                        onClick={() =>
                          setInputs({
                            ...inputs,
                            amenities: { ...inputs.amenities, [amenity]: !inputs.amenities[amenity] },
                          })
                        }
                        className={`press-scale rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                          selected
                            ? "border-[color:var(--accent)]/40 bg-[var(--accent-soft)] text-gold"
                            : "border-line bg-sunken text-muted hover:text-adaptive"
                        }`}
                      >
                        {amenity}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  className="press-scale flex items-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
                  disabled={loading}
                  type="submit"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {loading ? "Adding..." : "Add Room"}
                </button>
                <p className="text-xs text-muted">Ensure pricing and amenities are accurate before publishing.</p>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-line bg-sunken p-4">
              <p className="text-sm font-semibold text-adaptive">Quick tips</p>
              <ul className="space-y-2 text-xs text-muted">
                {[
                  "Use bright cover photos.",
                  "Match price to room size and amenities.",
                  "Include WiFi and breakfast when available.",
                  "Keep at least one image under 1MB for speed.",
                ].map((tip, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 text-gold">•</span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </form>
      </SectionCard>
    </div>
  );
};

export default AddRoom;
