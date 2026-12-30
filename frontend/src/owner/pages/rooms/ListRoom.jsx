// ListRoom — Owner panel for viewing, editing, and deleting existing rooms
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '../../../context/useAppContext';
import toast from 'react-hot-toast';
import { runOptimistic } from '../../../utils/optimistic';
import { motion } from 'framer-motion';
import { List, Edit3, Trash2, ChevronDown, X } from 'lucide-react';

// AMENITY_OPTIONS — Available amenity choices for room editing
const AMENITY_OPTIONS = [
  'Free Wifi', 'Free Breakfast', 'Room Service', 'Mountain View', 'Pool Access',
];

// ListRoom — Owner panel for viewing, filtering, editing, and deleting existing rooms
const ListRoom = () => {
  const [rooms, setRooms] = useState([]);
  const [roomTypeFilter, setRoomTypeFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(false);
  const isLoadingRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [editForm, setEditForm] = useState({
    roomType: '', pricePerNight: '', amenities: {}, isAvailable: true,
  });
  const { axios, getToken, user, currency, selectedHotelId } = useAppContext();

  const scopedRooms = selectedHotelId && selectedHotelId !== 'all'
    ? rooms.filter((room) => (room.hotel?._id || room.hotel) === selectedHotelId)
    : rooms;

  const roomTypeOptions = [
    'all', ...Array.from(new Set(scopedRooms.map((room) => room.roomType).filter(Boolean))),
  ];

  const filteredRooms = scopedRooms.filter((room) =>
    roomTypeFilter === 'all' ? true : room.roomType === roomTypeFilter
  );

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
        setRooms(data.rooms);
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
    });
    setEditingRoom(room);
  };

  // closeEditModal — Closes the edit modal and resets edit state
  const closeEditModal = () => {
    setEditingRoom(null);
    setIsSaving(false);
  };

  // submitRoomEdit — Saves edited room details (type, price, amenities, availability)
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

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      className="space-y-6 pb-10"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-adaptive tracking-tight">Room Listings</h1>
          <p className="text-sm text-adaptive/40 mt-1">
            Manage all your room listings, update pricing, and control availability.
          </p>
        </div>
        <div className="relative">
          <select
            value={roomTypeFilter}
            onChange={(e) => setRoomTypeFilter(e.target.value)}
            className="appearance-none pl-3 pr-8 py-2 text-sm rounded-xl border border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/70 outline-none focus:border-gold/30 transition-colors cursor-pointer"
          >
            {roomTypeOptions.map((option) => (
              <option key={option} value={option} className="bg-ink">
                {option === 'all' ? 'All Room Types' : option}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-adaptive/30 pointer-events-none" />
        </div>
      </div>

      {rooms.length === 0 && !isLoading ? (
        <div className="rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl p-12 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
            <List className="w-6 h-6 text-gold/60" />
          </div>
          <p className="text-adaptive/50">No rooms listed yet. Add your first room to get started.</p>
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl p-12 text-center">
          <p className="text-adaptive/50">No rooms match the selected room type.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRooms.map((room) => (
            <motion.div
              key={room._id}
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              className="group rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl overflow-hidden hover:border-adaptive/[0.12] transition-all"
            >
              {room.images && room.images[0] ? (
                <div className="aspect-video bg-adaptive/[0.02] overflow-hidden">
                  <img src={room.images[0]} alt={room.roomType} width={400} height={225} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
              ) : (
                <div className="aspect-video bg-gradient-to-br from-white/[0.04] to-white/[0.02] flex items-center justify-center">
                  <span className="text-adaptive/20 text-sm">No image</span>
                </div>
              )}

              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-adaptive">{room.roomType}</h3>
                    {room.hotel?.name && (
                      <p className="text-xs text-adaptive/40">{room.hotel.name}</p>
                    )}
                    <p className="text-lg font-bold text-gold font-space mt-1">
                      {currency}{room.pricePerNight}
                      <span className="text-xs text-adaptive/30 font-normal"> / night</span>
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-medium rounded-full border ${
                      room.isAvailable
                        ? "border-ok/20 bg-ok/10 text-ok"
                        : "border-alert/20 bg-alert/10 text-alert"
                    }`}
                  >
                    {room.isAvailable ? "Available" : "Unavailable"}
                  </span>
                </div>

                {room.amenities && room.amenities.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {room.amenities.slice(0, 3).map((amenity, idx) => (
                      <span key={idx} className="text-[10px] bg-adaptive/[0.04] text-adaptive/50 px-2 py-0.5 rounded">
                        {amenity}
                      </span>
                    ))}
                    {room.amenities.length > 3 && (
                      <span className="text-[10px] text-adaptive/30 px-2 py-0.5">
                        +{room.amenities.length - 3} more
                      </span>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-adaptive/[0.06] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-adaptive/40">Available</span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={room.isAvailable}
                        onChange={() => toggleAvailability(room._id)}
                      />
                      <div className="h-5 w-9 rounded-full bg-adaptive/[0.08] peer peer-checked:bg-ok/30 transition-colors" />
                      <span className="absolute left-0.5 top-0.5 w-4 h-4 bg-adaptive/60 rounded-full transition-transform duration-200 peer-checked:translate-x-4 peer-checked:bg-ok" />
                    </label>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      className="p-1.5 rounded-lg border border-adaptive/[0.06] text-adaptive/40 hover:text-gold hover:border-gold/20 hover:bg-gold/10 transition-all"
                      onClick={() => openEditModal(room)}
                      title="Edit"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="p-1.5 rounded-lg border border-adaptive/[0.06] text-adaptive/40 hover:text-alert hover:border-alert/20 hover:bg-alert/10 transition-all"
                      onClick={() => window.confirm('Are you sure you want to delete this room?') && deleteRoom(room._id)}
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {editingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.form
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            onSubmit={submitRoomEdit}
            className="w-full max-w-xl rounded-2xl border border-adaptive/[0.06] bg-ink/95 backdrop-blur-xl p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-adaptive">Edit Room</h3>
                <p className="text-sm text-adaptive/40">Update room details and save changes.</p>
              </div>
              <button type="button" onClick={closeEditModal} className="p-1 rounded-lg hover:bg-adaptive/[0.06] transition-colors">
                <X className="w-4 h-4 text-adaptive/40" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-adaptive/60 mb-1.5">Room Type</p>
                <div className="relative">
                  <select
                    value={editForm.roomType}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, roomType: e.target.value }))}
                    className="w-full appearance-none pl-3 pr-8 py-2.5 text-sm rounded-xl border border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/70 outline-none focus:border-gold/30 transition-colors cursor-pointer"
                  >
                    <option value="" className="bg-ink">Select room type</option>
                    <option value="Single Bed" className="bg-ink">Single Bed</option>
                    <option value="Double Bed" className="bg-ink">Double Bed</option>
                    <option value="Luxury Room" className="bg-ink">Luxury Room</option>
                    <option value="Family Suite" className="bg-ink">Family Suite</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-adaptive/30 pointer-events-none" />
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-adaptive/60 mb-1.5">Price / night</p>
                <input
                  type="number"
                  min={0}
                  value={editForm.pricePerNight}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, pricePerNight: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/70 outline-none focus:border-gold/30 transition-colors"
                />
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-adaptive/60 mb-2">Amenities</p>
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
                    className={`px-3 py-2 rounded-lg border text-xs font-medium transition-all ${
                      editForm.amenities[amenity]
                        ? "border-gold/30 bg-gold/10 text-gold"
                        : "border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/50"
                    }`}
                  >
                    {amenity}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.isAvailable}
                onChange={(e) => setEditForm((prev) => ({ ...prev, isAvailable: e.target.checked }))}
                className="w-4 h-4 rounded border-adaptive/[0.08] bg-adaptive/[0.04] text-gold focus:ring-gold/30"
              />
              <span className="text-sm text-adaptive/70">Room is available for booking</span>
            </label>

            <div className="pt-2 border-t border-adaptive/[0.06] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeEditModal}
                className="px-4 py-2 text-sm font-medium rounded-xl border border-adaptive/[0.06] text-adaptive/50 hover:text-adaptive hover:bg-adaptive/[0.06] transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium rounded-xl bg-gold text-on-accent hover:shadow-lg hover:shadow-gold/20 transition-all disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </motion.div>
  );
};

export default ListRoom;
