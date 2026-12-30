// ListRoom — Owner panel for viewing, editing, and deleting existing rooms
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppContext } from '../../../context/useAppContext';
import toast from 'react-hot-toast';
import { runOptimistic } from '../../../utils/optimistic';
import { List, Edit3, Trash2, ChevronDown, X, Plus, Search, BedDouble, Users, Maximize2 } from 'lucide-react';
import PageHeader from '../../../components/dashboard/shared/PageHeader';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import { BED_TYPES } from '../../utils/operations';

// AMENITY_OPTIONS — Available amenity choices for room editing
const AMENITY_OPTIONS = [
  'Free Wifi', 'Free Breakfast', 'Room Service', 'Mountain View', 'Pool Access',
];

const MAINTENANCE_OPTIONS = [
  { value: 'operational', label: 'Operational' },
  { value: 'needs_attention', label: 'Needs attention' },
  { value: 'out_of_service', label: 'Out of service' },
];

// ListRoom — Owner panel for viewing, filtering, editing, and deleting existing rooms
const ListRoom = ({ embedded = false, onAddRoom } = {}) => {
  const [rooms, setRooms] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [hotelFilter, setHotelFilter] = useState(null);
  const [roomTypeFilter, setRoomTypeFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [maintenanceFilter, setMaintenanceFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(false);
  const isLoadingRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    roomType: '', pricePerNight: '', amenities: {}, isAvailable: true,
    roomNumber: '', bedType: 'unknown', maxGuests: '', floor: '', sizeSqFt: '', maintenanceStatus: 'operational',
  });
  const { axios, getToken, user, currency, selectedHotelId } = useAppContext();

  const hotelOptions = Array.from(
    new Map(
      rooms
        .filter((r) => r.hotel?._id || r.hotel)
        .map((r) => [
          String(r.hotel?._id || r.hotel),
          r.hotel?.name || r.hotelName || 'Hotel',
        ])
    ).entries()
  ).map(([id, name]) => ({ id, name }));

  const activeHotelFilter =
    hotelFilter !== null
      ? hotelFilter
      : selectedHotelId && selectedHotelId !== 'all'
        ? selectedHotelId
        : 'all';

  const scopedRooms = activeHotelFilter !== 'all'
    ? rooms.filter((room) => String(room.hotel?._id || room.hotel) === String(activeHotelFilter))
    : rooms;

  const roomTypeOptions = [
    'all', ...Array.from(new Set(scopedRooms.map((room) => room.roomType).filter(Boolean))),
  ];

  const filteredRooms = scopedRooms.filter((room) => {
    if (roomTypeFilter !== 'all' && room.roomType !== roomTypeFilter) return false;
    if (availabilityFilter === 'available' && !room.isAvailable) return false;
    if (availabilityFilter === 'unavailable' && room.isAvailable) return false;
    if (maintenanceFilter !== 'all' && (room.maintenanceStatus || 'operational') !== maintenanceFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${room.roomNumber || ''} ${String(room._id || '').slice(-4)} ${room.roomType || ''} ${room.hotel?.name || ''} ${room.bedType || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // fetchRooms — Loads all rooms owned by the current user
  const fetchRooms = useCallback(async () => {
    if (isLoadingRef.current) return;
    try {
      isLoadingRef.current = true;
      setIsLoading(true);
      const token = await getToken();
      const { data } = await axios.get('/api/rooms/Owner', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success) {
        setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch rooms');
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  }, [axios, getToken]);

  // toggleAvailability — Optimistically toggles a room's availability and rolls back on failure
  const toggleAvailability = async (roomId) => {
    const prevRooms = rooms;
    await runOptimistic({
      apply: () =>
        setRooms((current) =>
          current.map((r) => (r._id === roomId ? { ...r, isAvailable: !r.isAvailable } : r))
        ),
      rollback: () => setRooms(prevRooms),
      request: async () => {
        const { data } = await axios.post(
          '/api/rooms/toggle-availability',
          { roomId },
          { headers: { Authorization: `Bearer ${await getToken()}` } }
        );
        return data;
      },
      successMessage: 'Availability updated',
      errorMessage: 'Failed to update availability',
    });
  };

  // deleteRoom — Deletes a room listing permanently
  const deleteRoom = async (roomId) => {
    try {
      const { data } = await axios.delete(`/api/rooms/${roomId}`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        toast.success(data.message);
        setRooms((prev) => prev.filter((r) => r._id !== roomId));
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete room');
    }
  };

  // openEditModal — Populates the edit form modal with room data
  const openEditModal = (room) => {
    const amenityMap = {};
    AMENITY_OPTIONS.forEach((amenity) => {
      amenityMap[amenity] = (room.amenities || []).includes(amenity);
    });
    setEditForm({
      roomType: room.roomType || '',
      pricePerNight: room.pricePerNight ?? '',
      amenities: amenityMap,
      isAvailable: Boolean(room.isAvailable),
      roomNumber: room.roomNumber || '',
      bedType: room.bedType || 'unknown',
      maxGuests: room.maxGuests ?? '',
      floor: room.floor ?? '',
      sizeSqFt: room.sizeSqFt ?? '',
      maintenanceStatus: room.maintenanceStatus || 'operational',
    });
    setEditingRoom(room);
  };

  // closeEditModal — Closes the edit modal and resets edit state
  const closeEditModal = () => {
    setEditingRoom(null);
    setIsSaving(false);
  };

  // submitRoomEdit — Saves edited room details (type, price, inventory, amenities, availability)
  const submitRoomEdit = async (e) => {
    e.preventDefault();
    if (!editingRoom) return;
    if (!editForm.roomType || editForm.pricePerNight === '') {
      toast.error('Room type and price are required');
      return;
    }
    const payload = {
      roomType: editForm.roomType,
      pricePerNight: Number(editForm.pricePerNight),
      isAvailable: editForm.isAvailable,
      amenities: Object.keys(editForm.amenities).filter((key) => editForm.amenities[key]),
      roomNumber: editForm.roomNumber.trim(),
      bedType: editForm.bedType || 'unknown',
      maintenanceStatus: editForm.maintenanceStatus || 'operational',
      ...(editForm.maxGuests !== '' ? { maxGuests: Number(editForm.maxGuests) } : {}),
      ...(editForm.floor !== '' ? { floor: Number(editForm.floor) } : {}),
      ...(editForm.sizeSqFt !== '' ? { sizeSqFt: Number(editForm.sizeSqFt) } : {}),
    };
    if (Number.isNaN(payload.pricePerNight) || payload.pricePerNight < 0) {
      toast.error('Please enter a valid price');
      return;
    }
    try {
      setIsSaving(true);
      const { data } = await axios.put(`/api/rooms/${editingRoom._id}`, payload, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        toast.success(data.message || 'Room updated');
        setRooms((prev) =>
          prev.map((room) =>
            room._id === editingRoom._id
              ? { ...room, ...payload }
              : room
          )
        );
        closeEditModal();
      } else {
        toast.error(data.message || 'Failed to update room');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update room');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchRooms();
    });
    return () => { cancelled = true; };
  }, [user, fetchRooms]);

  const filterControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          type="search"
          aria-label="Search rooms"
          placeholder="Room # or type..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-44 rounded-lg border border-line bg-panel py-2 pl-8 pr-3 text-sm text-adaptive placeholder:text-muted outline-none focus:border-[color:var(--accent)]"
        />
      </div>
      <div className="relative">
        <select
          aria-label="Filter by hotel"
          value={activeHotelFilter}
          onChange={(e) => setHotelFilter(e.target.value)}
          className="appearance-none rounded-lg border border-line bg-panel py-2 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)] cursor-pointer"
        >
          <option value="all">All Hotels</option>
          {hotelOptions.map((h) => (
            <option key={h.id} value={h.id}>{h.name}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
      <div className="relative">
        <select
          aria-label="Filter by room type"
          value={roomTypeFilter}
          onChange={(e) => setRoomTypeFilter(e.target.value)}
          className="appearance-none rounded-lg border border-line bg-panel py-2 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)] cursor-pointer"
        >
          {roomTypeOptions.map((option) => (
            <option key={option} value={option}>
              {option === 'all' ? 'All Room Types' : option}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
      <div className="relative">
        <select
          aria-label="Filter by availability"
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
          className="appearance-none rounded-lg border border-line bg-panel py-2 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)] cursor-pointer"
        >
          <option value="all">All Availability</option>
          <option value="available">Available</option>
          <option value="unavailable">Unavailable</option>
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
      <div className="relative">
        <select
          aria-label="Filter by maintenance"
          value={maintenanceFilter}
          onChange={(e) => setMaintenanceFilter(e.target.value)}
          className="appearance-none rounded-lg border border-line bg-panel py-2 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)] cursor-pointer"
        >
          <option value="all">All States</option>
          {MAINTENANCE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
      {onAddRoom ? (
        <button
          type="button"
          onClick={onAddRoom}
          className="press-scale inline-flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-xs font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Room</span>
        </button>
      ) : (
        <Link
          to="/Owner/add-room"
          className="press-scale inline-flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-xs font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Room</span>
        </Link>
      )}
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {filterControls}
        </div>
      ) : (
        <PageHeader
          title="Rooms & Inventory"
          description="Manage room listings, physical inventory, pricing, and availability."
          actions={filterControls}
        />
      )}

      {rooms.length === 0 && !isLoading ? (
        <div className="rounded-xl border border-line bg-panel p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--accent)]/30 bg-[var(--accent-soft)]">
            <List className="h-5 w-5 text-gold" aria-hidden="true" />
          </div>
          <p className="text-sm text-muted">No rooms listed yet. Add your first room to get started.</p>
          {onAddRoom ? (
            <button
              type="button"
              onClick={onAddRoom}
              className="press-scale mt-4 inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-on-accent"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Room</span>
            </button>
          ) : (
            <Link
              to="/Owner/add-room"
              className="press-scale mt-4 inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-on-accent"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Room</span>
            </Link>
          )}
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="rounded-xl border border-line bg-panel p-12 text-center">
          <p className="text-sm text-muted">No rooms match the selected room type.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRooms.map((room) => (
            <article
              key={room._id}
              className="group overflow-hidden rounded-xl border border-line bg-panel transition-colors hover:border-[var(--border-strong)]"
            >
              {room.images && room.images[0] ? (
                <div className="aspect-video overflow-hidden bg-sunken img-hairline">
                  <img src={room.images[0]} alt={room.roomType} width={400} height={225} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
              ) : (
                <div className="flex aspect-video items-center justify-center bg-sunken">
                  <span className="text-sm text-muted">No image</span>
                </div>
              )}

              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-adaptive">{room.roomType}</h3>
                    {room.hotel?.name && (
                      <p className="truncate text-xs text-muted">{room.hotel.name}</p>
                    )}
                    <p className="mt-1 text-lg font-semibold text-gold tabular-nums">
                      {currency}{room.pricePerNight}
                      <span className="text-xs font-normal text-muted"> / night</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        room.isAvailable
                          ? "border-[color:var(--success)]/30 bg-[var(--success-bg)] text-[color:var(--success)]"
                          : "border-alert/30 bg-[var(--danger-bg)] text-alert"
                      }`}
                    >
                      {room.isAvailable ? "Available" : "Unavailable"}
                    </span>
                    {room.maintenanceStatus && room.maintenanceStatus !== "operational" && (
                      <span className="rounded-full border border-warn/30 bg-warn/10 px-2 py-0.5 text-[10px] font-medium text-warn capitalize">
                        {room.maintenanceStatus.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                </div>

                {(room.bedType && room.bedType !== "unknown") || room.maxGuests || room.sizeSqFt || room.floor !== undefined ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    {room.bedType && room.bedType !== "unknown" && (
                      <span className="inline-flex items-center gap-1 capitalize">
                        <BedDouble className="h-3 w-3" aria-hidden="true" />
                        {room.bedType}
                      </span>
                    )}
                    {room.maxGuests ? (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="h-3 w-3" aria-hidden="true" />
                        {room.maxGuests} guests
                      </span>
                    ) : null}
                    {room.sizeSqFt ? (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                        {room.sizeSqFt} sq ft
                      </span>
                    ) : null}
                    {room.floor !== undefined && room.floor !== null && room.floor !== "" && (
                      <span className="tabular-nums">Floor {room.floor}</span>
                    )}
                  </div>
                ) : null}

                {room.amenities && room.amenities.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {room.amenities.slice(0, 3).map((amenity, idx) => (
                      <span key={idx} className="rounded bg-sunken px-2 py-0.5 text-[11px] text-muted">
                        {amenity}
                      </span>
                    ))}
                    {room.amenities.length > 3 && (
                      <span className="px-2 py-0.5 text-[11px] text-subtle">
                        +{room.amenities.length - 3} more
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-line pt-3">
                  <label className="flex cursor-pointer items-center gap-2">
                    <span className="text-xs text-muted">Available</span>
                    <span className="relative inline-flex items-center">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={room.isAvailable}
                        onChange={() => toggleAvailability(room._id)}
                      />
                      <span className="h-5 w-9 rounded-full border border-line bg-sunken transition-colors peer-checked:border-[color:var(--success)]/40 peer-checked:bg-[var(--success-bg)] peer-focus-visible:ring-2 peer-focus-visible:ring-[color:var(--accent)]" />
                      <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-muted transition-transform duration-150 peer-checked:translate-x-4 peer-checked:bg-[color:var(--success)]" />
                    </span>
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-[color:var(--accent)]/40 hover:text-gold"
                      onClick={() => openEditModal(room)}
                      aria-label={`Edit ${room.roomType}`}
                      title="Edit"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="press-scale rounded-lg border border-line bg-sunken p-1.5 text-muted transition-colors hover:border-alert/40 hover:bg-[var(--danger-bg)] hover:text-alert"
                      onClick={() => setDeleteTarget(room)}
                      aria-label={`Delete ${room.roomType}`}
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-[var(--overlay)] p-4">
          <form
            onSubmit={submitRoomEdit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-room-title"
            className="w-full max-w-xl space-y-5 rounded-xl border border-line bg-panel p-6 shadow-[var(--shadow-lg)]"
          >
            <div className="flex items-start justify-between border-b border-line pb-4">
              <div>
                <h3 id="edit-room-title" className="text-lg font-semibold text-adaptive">Edit Room</h3>
                <p className="text-sm text-muted">Update room details and save changes.</p>
              </div>
              <button type="button" onClick={closeEditModal} aria-label="Close modal" className="press-scale rounded-lg p-1.5 text-muted transition-colors hover:bg-sunken hover:text-adaptive">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-muted">Room Type</label>
                <div className="relative">
                  <select
                    value={editForm.roomType}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, roomType: e.target.value }))}
                    className="w-full appearance-none rounded-lg border border-line bg-sunken py-2.5 pl-3 pr-8 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)] cursor-pointer"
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
                  value={editForm.pricePerNight}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, pricePerNight: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2.5 text-sm text-adaptive outline-none transition-colors focus:border-[color:var(--accent)] tabular-nums"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Room No.</label>
                <input
                  type="text"
                  placeholder="101"
                  value={editForm.roomNumber}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, roomNumber: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Bed Type</label>
                <div className="relative">
                  <select
                    value={editForm.bedType}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, bedType: e.target.value }))}
                    className="w-full appearance-none rounded-lg border border-line bg-sunken py-2 pl-3 pr-7 text-sm text-adaptive outline-none focus:border-[color:var(--accent)] cursor-pointer"
                  >
                    {BED_TYPES.map((b) => (
                      <option key={b.value} value={b.value}>{b.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Maintenance</label>
                <div className="relative">
                  <select
                    value={editForm.maintenanceStatus}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, maintenanceStatus: e.target.value }))}
                    className="w-full appearance-none rounded-lg border border-line bg-sunken py-2 pl-3 pr-7 text-sm text-adaptive outline-none focus:border-[color:var(--accent)] cursor-pointer"
                  >
                    {MAINTENANCE_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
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
                  value={editForm.maxGuests}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, maxGuests: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Floor</label>
                <input
                  type="number"
                  placeholder="1"
                  value={editForm.floor}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, floor: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Size (sq ft)</label>
                <input
                  type="number"
                  min={0}
                  placeholder="350"
                  value={editForm.sizeSqFt}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, sizeSqFt: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm text-adaptive outline-none focus:border-[color:var(--accent)] tabular-nums"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-muted">Amenities</p>
              <div className="flex flex-wrap gap-2">
                {AMENITY_OPTIONS.map((amenity) => (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({
                        ...prev,
                        amenities: { ...prev.amenities, [amenity]: !prev.amenities[amenity] },
                      }))
                    }
                    className={`press-scale rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      editForm.amenities[amenity]
                        ? "border-[color:var(--accent)]/40 bg-[var(--accent-soft)] text-gold"
                        : "border-line bg-sunken text-muted hover:text-adaptive"
                    }`}
                  >
                    {amenity}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={editForm.isAvailable}
                onChange={(e) => setEditForm((prev) => ({ ...prev, isAvailable: e.target.checked }))}
                className="h-4 w-4 rounded border-line bg-sunken accent-[var(--accent)]"
              />
              <span className="text-sm text-adaptive">Room is available for booking</span>
            </label>

            <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={closeEditModal}
                className="press-scale rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium text-adaptive transition-colors hover:bg-sunken"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="press-scale rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Room"
        message={`Are you sure you want to delete "${deleteTarget?.roomType}"? This action cannot be undone.`}
        confirmLabel="Delete Room"
        onConfirm={() => {
          const id = deleteTarget?._id;
          setDeleteTarget(null);
          if (id) deleteRoom(id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default ListRoom;
