import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { Search, LogIn, LogOut, UserPlus, BedDouble, RefreshCw } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import API_ENDPOINTS from "../../config/endpoints";
import { Button, Input, Select, Modal, StatusBadge, KpiCard, EmptyState } from "../../components/ui";
import DateRangePicker from "../../components/ui/DateRangePicker";
import useOperationsApi from "../services/useOperationsApi";
import { toDateInput, tomorrowInput, formatMoney } from "../utils/operations";

const E = API_ENDPOINTS.operations;
const STATUSES = ["pending", "confirmed", "checked_in", "checked_out", "cancelled", "expired"];

// FrontDesk — today's movements, in-house guests, search and walk-in check-in.
const FrontDesk = () => {
  const { currency, dashboardData, selectedHotelId } = useAppContext();
  const request = useOperationsApi();
  const [board, setBoard] = useState({ arrivals: [], departures: [], inHouse: [], rooms: [], stats: {} });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [guests, setGuests] = useState([]);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [assigning, setAssigning] = useState(null);
  const [busy, setBusy] = useState("");
  const [form, setForm] = useState({
    guestName: "", guestEmail: "", guests: 1,
    checkInDate: toDateInput(), checkOutDate: tomorrowInput(),
    roomId: "", paymentMethod: "Pay At Hotel", isPaid: false,
  });
  const [assignRoomId, setAssignRoomId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { frontDesk } = await request("get", E.frontDesk);
      setBoard(frontDesk || { arrivals: [], departures: [], inHouse: [], rooms: [], stats: {} });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const hotelId = selectedHotelId && selectedHotelId !== "all"
    ? selectedHotelId
    : (dashboardData?.hotel?._id || dashboardData?.allHotels?.[0]?._id || "");

  const activeRooms = (board.rooms || []).filter((room) => room.isAvailable && room.housekeepingStatus !== "maintenance");
  const roomOptions = activeRooms.map((room) => ({
    value: room._id,
    label: `${room.roomNumber || "Room"} · ${room.roomType}`,
  }));

  const search = async (event) => {
    event.preventDefault();
    if (!query.trim()) return;
    try {
      const { guests: found } = await request("get", E.guestSearch, { params: { q: query.trim() } });
      setGuests(found || []);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const runAction = async (key, method, path, body, successMessage) => {
    setBusy(key);
    try {
      await request(method, path, { body });
      toast.success(successMessage);
      await load();
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    } finally {
      setBusy("");
    }
  };

  const submitWalkIn = async (event) => {
    event.preventDefault();
    if (!hotelId) {
      toast.error("Select a single property before checking in a walk-in guest");
      return;
    }
    const ok = await runAction("walk-in", "post", E.walkIn, { ...form, hotelId, roomId: form.roomId || activeRooms[0]?._id }, "Walk-in checked in");
    if (ok) { setWalkInOpen(false); setQuery(""); setGuests([]); }
  };

  const submitAssignment = async (event) => {
    event.preventDefault();
    const ok = await runAction(`assign-${assigning._id}`, "post", E.assignRoom, {
      bookingId: assigning._id, roomId: assignRoomId,
    }, "Room assigned");
    if (ok) setAssigning(null);
  };

  const renderBooking = (booking, actions) => (
    <div key={booking._id} className="flex flex-col gap-3 rounded-xl border border-line bg-panel/60 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-ivory">{booking.guestDisplayName || "Guest"}</p>
          <StatusBadge status={booking.status} />
          {booking.source === "walk_in" && <StatusBadge status="assigned" label="Walk-in" />}
        </div>
        <p className="text-sm text-ivory/60">
          {booking.room?.roomNumber || "Room unassigned"} · {booking.room?.roomType || "—"} · {new Date(booking.checkInDate).toLocaleDateString()} → {new Date(booking.checkOutDate).toLocaleDateString()}
        </p>
        <p className="text-sm text-ivory/70">{formatMoney(booking.totalPrice, currency)} · {booking.guestEmail || "No email"}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <Select
          aria-label="Booking status"
          value={booking.status}
          options={STATUSES.map((status) => ({ value: status, label: status.replace("_", " ") }))}
          onChange={(event) => runAction(`status-${booking._id}`, "patch", E.bookingStatus(booking._id), { status: event.target.value }, "Status updated")}
          className="min-w-[9rem] py-1.5 text-sm"
        />
      </div>
    </div>
  );

  return (
    <div className="luxury-section space-y-6 text-ivory">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="luxury-kicker">Operations</p>
          <h1 className="luxury-title">Front Desk</h1>
          <p className="luxury-copy">Today's arrivals, departures and guests currently in the house.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>Refresh</Button>
          <Button icon={UserPlus} onClick={() => setWalkInOpen(true)}>Walk-in check-in</Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard title="Arrivals today" value={board.stats.arrivals || 0} icon={LogIn} />
        <KpiCard title="Departures today" value={board.stats.departures || 0} icon={LogOut} />
        <KpiCard title="In house" value={board.stats.inHouse || 0} icon={BedDouble} />
      </div>

      <section className="rounded-2xl border border-line bg-panel/50 p-5">
        <form onSubmit={search} className="flex flex-col gap-3 sm:flex-row">
          <Input
            label="Guest search"
            placeholder="Name or email"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="flex-1"
          />
          <div className="flex items-end">
            <Button type="submit" variant="secondary" icon={Search}>Search</Button>
          </div>
        </form>
        {guests.length > 0 && (
          <ul className="mt-4 divide-y divide-line">
            {guests.map((guest) => (
              <li key={guest._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium text-ivory">{guest.guestDisplayName || "Guest"} <span className="font-normal text-ivory/70">{guest.guestEmail}</span></span>
                <span className="flex items-center gap-2"><StatusBadge status={guest.status} /> <span className="text-ivory/60">{guest.room?.roomNumber || "—"}</span></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        {[
          { title: "Arrivals today", items: board.arrivals, action: (b) => (
            <Button size="sm" variant="secondary" icon={LogIn} loading={busy === `checkin-${b._id}`}
              onClick={() => runAction(`checkin-${b._id}`, "post", E.checkIn, { bookingId: b._id }, "Guest checked in")}>
              Check in
            </Button>
          ) },
          { title: "Departures today", items: board.departures, action: (b) => (
            <Button size="sm" variant="secondary" icon={LogOut} loading={busy === `checkout-${b._id}`}
              onClick={() => runAction(`checkout-${b._id}`, "post", E.checkOut, { bookingId: b._id }, "Guest checked out")}>
              Check out
            </Button>
          ) },
          { title: "In house", items: board.inHouse, action: (b) => (
            <Button size="sm" variant="secondary" icon={BedDouble} onClick={() => { setAssigning(b); setAssignRoomId(String(b.room?._id || "")); }}>Assign room</Button>
          ) },
        ].map((column) => (
          <section key={column.title} className="space-y-3">
            <h2 className="text-lg font-semibold text-ivory">{column.title} <span className="text-ivory/70">({column.items.length})</span></h2>
            {column.items.length === 0
              ? <EmptyState title="Nothing here" description={`No ${column.title.toLowerCase()} right now.`} />
              : column.items.map((booking) => renderBooking(booking, [column.action(booking)]))}
          </section>
        ))}
      </div>

      <Modal isOpen={walkInOpen} onClose={() => setWalkInOpen(false)} title="Walk-in check-in" subtitle="Creates a checked-in booking with live availability validation.">
        <form onSubmit={submitWalkIn} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Guest name" required value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} />
            <Input label="Email" type="email" value={form.guestEmail} onChange={(e) => setForm({ ...form, guestEmail: e.target.value })} />
            <DateRangePicker
              checkIn={form.checkInDate}
              checkOut={form.checkOutDate}
              onCheckInChange={(value) => setForm({ ...form, checkInDate: value })}
              onCheckOutChange={(value) => setForm({ ...form, checkOutDate: value })}
              min={toDateInput()}
              className="sm:col-span-2"
            />
            <Input label="Guests" type="number" min="1" value={form.guests} onChange={(e) => setForm({ ...form, guests: Number(e.target.value) })} />
            <Select label="Room" options={roomOptions} value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} />
            <Select label="Payment method" options={[{ value: "Pay At Hotel", label: "Pay At Hotel" }, { value: "Cash", label: "Cash" }, { value: "Card", label: "Card" }]}
              value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} />
            <Select label="Payment" options={[{ value: "false", label: "Unpaid" }, { value: "true", label: "Paid" }]}
              value={String(form.isPaid)} onChange={(e) => setForm({ ...form, isPaid: e.target.value === "true" })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setWalkInOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy === "walk-in"}>Check in guest</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(assigning)} onClose={() => setAssigning(null)} title="Assign a room" subtitle="Only free, operational rooms are offered.">
        <form onSubmit={submitAssignment} className="space-y-4">
          <Select label="Room" options={roomOptions} value={assignRoomId} onChange={(e) => setAssignRoomId(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAssigning(null)}>Cancel</Button>
            <Button type="submit" loading={busy === `assign-${assigning?._id}`}>Assign room</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default FrontDesk;
