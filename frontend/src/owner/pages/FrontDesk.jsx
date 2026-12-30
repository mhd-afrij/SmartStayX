import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { Search, LogIn, LogOut, UserPlus, BedDouble, RefreshCw, QrCode, CheckCircle2, X } from "lucide-react";
import { useAppContext } from "../../context/useAppContext";
import API_ENDPOINTS from "../../config/endpoints";
import { Button, Input, Select, Modal, StatusBadge, KpiCard, EmptyState } from "../../components/ui";
import { TableSkeleton } from "../../components/ui/Skeletons";
import DataTable from "../../components/ui/DataTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import DateRangePicker from "../../components/ui/DateRangePicker";
import useOperationsApi from "../services/useOperationsApi";
import { toDateInput, tomorrowInput, formatMoney } from "../utils/operations";

const E = API_ENDPOINTS.operations;
const STATUSES = ["pending", "confirmed", "checked_in", "checked_out", "cancelled", "expired"];
const isPayAtHotelUnpaid = (booking) =>
  Boolean(
    booking &&
    !booking.isPaid &&
    booking.paymentMethod !== "Stripe" &&
    !["cancelled", "expired"].includes(booking.status)
  );

// FrontDesk — today's movements, in-house guests, search and walk-in check-in.
const FrontDesk = () => {
  const { currency, dashboardData, selectedHotelId, axios, getToken } = useAppContext();
  const request = useOperationsApi();
  const [board, setBoard] = useState({ arrivals: [], departures: [], inHouse: [], rooms: [], stats: {} });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [guests, setGuests] = useState([]);
  const [hasSearchedGuests, setHasSearchedGuests] = useState(false);
  const [qrInput, setQrInput] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [verifiedBooking, setVerifiedBooking] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState("");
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
      setBoard({
        arrivals: Array.isArray(frontDesk?.arrivals) ? frontDesk.arrivals : [],
        departures: Array.isArray(frontDesk?.departures) ? frontDesk.departures : [],
        inHouse: Array.isArray(frontDesk?.inHouse) ? frontDesk.inHouse : [],
        rooms: Array.isArray(frontDesk?.rooms) ? frontDesk.rooms : [],
        stats: frontDesk?.stats && typeof frontDesk.stats === "object" ? frontDesk.stats : {},
      });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) load();
    });
    return () => { cancelled = true; };
  }, [load]);

  const hotelId = selectedHotelId && selectedHotelId !== "all"
    ? selectedHotelId
    : (dashboardData?.hotel?._id || dashboardData?.allHotels?.[0]?._id || "");

  const activeRooms = (board.rooms || []).filter(
    (room) =>
      room &&
      room.isAvailable &&
      room.housekeepingStatus !== "maintenance" &&
      (!hotelId || !room.hotel || String(room.hotel) === String(hotelId))
  );
  const roomOptions = activeRooms.map((room) => ({
    value: room._id,
    label: `${room.roomNumber || "Room"} · ${room.roomType}`,
  }));

  const search = async (event) => {
    event.preventDefault();
    if (!query.trim()) {
      setHasSearchedGuests(false);
      setGuests([]);
      return;
    }
    try {
      const { guests: found } = await request("get", E.guestSearch, { params: { q: query.trim() } });
      setGuests(found || []);
      setHasSearchedGuests(true);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const lookupReservation = useCallback(async (rawCode) => {
    const code = String(rawCode || "").trim();
    if (!code) return;
    setLookingUp(true);
    try {
      const { booking } = await request("get", E.frontDeskLookup, { params: { code } });
      setVerifiedBooking(booking || null);
      if (booking) {
        toast.success("Reservation verified");
      }
    } catch (error) {
      setVerifiedBooking(null);
      toast.error(error.message || "No matching reservation found");
    } finally {
      setLookingUp(false);
    }
  }, [request]);

  const handleQrSubmit = async (event) => {
    event.preventDefault();
    await lookupReservation(qrInput);
  };

  useEffect(() => {
    if (!scannerOpen) return undefined;
    let cancelled = false;
    let qrInstance = null;

    (async () => {
      setScannerError("");
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        qrInstance = new Html5Qrcode("frontdesk-qr-reader");
        await qrInstance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          async (decodedText) => {
            if (cancelled) return;
            setQrInput(decodedText);
            setScannerOpen(false);
            await lookupReservation(decodedText);
          },
          () => {}
        );
      } catch (err) {
        if (!cancelled) {
          setScannerError(err?.message || "Camera access is unavailable. Paste or scan with a USB scanner instead.");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (qrInstance) {
        Promise.resolve(qrInstance.stop()).catch(() => {}).finally(() => {
          try { qrInstance.clear(); } catch { /* ignore */ }
        });
      }
    };
  }, [scannerOpen, lookupReservation]);

  const runAction = useCallback(async (key, method, path, body, successMessage) => {
    setBusy(key);
    try {
      await request(method, path, { body });
      toast.success(successMessage);
      await load();
      if (verifiedBooking?._id) {
        await lookupReservation(verifiedBooking._id);
      }
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    } finally {
      setBusy("");
    }
  }, [request, load, verifiedBooking, lookupReservation]);

  const markPaid = useCallback(async (bookingId) => {
    setBusy(`pay-${bookingId}`);
    try {
      const { data } = await axios.post(
        "/api/bookings/owner/update-payment",
        { bookingId, isPaid: true },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      );
      if (data?.success) {
        toast.success(data.message || "Marked as paid");
        await load();
        if (verifiedBooking?._id === bookingId) {
          await lookupReservation(bookingId);
        }
      } else {
        toast.error(data?.message || "Failed to update payment");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Failed to update payment");
    } finally {
      setBusy("");
    }
  }, [axios, getToken, load, verifiedBooking, lookupReservation]);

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

  const buildMovementColumns = useCallback(
    (primaryAction) => [
      {
        accessorKey: "guestDisplayName",
        header: "Guest",
        cell: ({ row }) => {
          const b = row.original;
          return (
            <div className="min-w-[140px]">
              <p className="font-medium text-foreground">{b.guestDisplayName || "Guest"}</p>
              <p className="text-[11px] text-muted-foreground">{b.guestEmail || "No email"}</p>
            </div>
          );
        },
      },
      {
        accessorKey: "room",
        header: "Room & Dates",
        cell: ({ row }) => {
          const b = row.original;
          return (
            <div className="min-w-[160px]">
              <p className="text-foreground">
                {b.room?.roomNumber || "Unassigned"} · {b.room?.roomType || "Room"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {b.checkInDate ? new Date(b.checkInDate).toLocaleDateString() : "—"} → {b.checkOutDate ? new Date(b.checkOutDate).toLocaleDateString() : "—"}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const b = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={b.status} />
              {b.source === "walk_in" && <StatusBadge status="assigned" label="Walk-in" />}
            </div>
          );
        },
      },
      {
        accessorKey: "totalPrice",
        header: "Total",
        cell: ({ row }) => {
          const b = row.original;
          return (
            <div>
              <p className="font-mono font-medium text-foreground">{formatMoney(b.totalPrice, currency)}</p>
              <p className={`text-[11px] font-medium ${b.isPaid ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                {b.isPaid ? "Paid" : "Unpaid"}
              </p>
            </div>
          );
        },
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => {
          const b = row.original;
          return (
            <div className="flex flex-wrap items-center gap-2">
              {primaryAction(b)}
              <Select
                aria-label="Booking status"
                value={b.status || "pending"}
                options={STATUSES.map((status) => ({ value: status, label: status.replace("_", " ") }))}
                onChange={(event) => runAction(`status-${b._id}`, "patch", E.bookingStatus(b._id), { status: event.target.value }, "Status updated")}
                className="min-w-[8.5rem] py-1 text-xs"
              />
            </div>
          );
        },
      },
    ],
    [currency, runAction]
  );

  const arrivalCols = useMemo(
    () =>
      buildMovementColumns((b) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {b.status === "checked_in" ? (
            <StatusBadge status="checked_in" />
          ) : b.status === "pending" && isPayAtHotelUnpaid(b) ? (
            <Button
              size="sm"
              icon={LogIn}
              loading={busy === `checkin-${b._id}`}
              onClick={() => runAction(`checkin-${b._id}`, "post", E.checkIn, { bookingId: b._id, markPaid: true }, "Payment collected and guest checked in")}
            >
              Pay &amp; Check in
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              icon={LogIn}
              loading={busy === `checkin-${b._id}`}
              onClick={() => runAction(`checkin-${b._id}`, "post", E.checkIn, { bookingId: b._id }, "Guest checked in")}
            >
              Check in
            </Button>
          )}
          {isPayAtHotelUnpaid(b) && b.status !== "pending" && (
            <Button
              size="sm"
              variant="secondary"
              loading={busy === `pay-${b._id}`}
              onClick={() => markPaid(b._id)}
            >
              Mark Paid
            </Button>
          )}
        </div>
      )),
    [buildMovementColumns, busy, runAction, markPaid]
  );

  const departureCols = useMemo(
    () =>
      buildMovementColumns((b) => (
        <Button
          size="sm"
          variant="secondary"
          icon={LogOut}
          loading={busy === `checkout-${b._id}`}
          onClick={() => runAction(`checkout-${b._id}`, "post", E.checkOut, { bookingId: b._id }, "Guest checked out")}
        >
          Check out
        </Button>
      )),
    [buildMovementColumns, busy, runAction]
  );

  const inHouseCols = useMemo(
    () =>
      buildMovementColumns((b) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            icon={BedDouble}
            onClick={() => {
              setAssigning(b);
              setAssignRoomId(String(b.room?._id || ""));
            }}
          >
            Assign room
          </Button>
          {isPayAtHotelUnpaid(b) && (
            <Button
              size="sm"
              variant="secondary"
              loading={busy === `pay-${b._id}`}
              onClick={() => markPaid(b._id)}
            >
              Mark Paid
            </Button>
          )}
        </div>
      )),
    [buildMovementColumns, busy, markPaid]
  );

  return (
    <div className="space-y-6 text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-playfair text-2xl font-semibold text-foreground sm:text-3xl">Front Desk</h1>
          <p className="mt-1 text-sm text-muted-foreground">Today&apos;s arrivals, departures and guests currently in the house.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={QrCode} onClick={() => setScannerOpen(true)}>Scan QR</Button>
          <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>Refresh</Button>
          <Button icon={UserPlus} onClick={() => setWalkInOpen(true)}>Walk-in check-in</Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard title="Arrivals today" value={board.stats?.arrivals || 0} icon={LogIn} />
        <KpiCard title="Departures today" value={board.stats?.departures || 0} icon={LogOut} />
        <KpiCard title="In house" value={board.stats?.inHouse || 0} icon={BedDouble} />
      </div>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={search} className="flex flex-col gap-3 sm:flex-row">
            <Input
              label="Guest search"
              placeholder="Name, email, or reference"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="flex-1"
            />
            <div className="flex items-end">
              <Button type="submit" variant="secondary" icon={Search}>Search</Button>
            </div>
          </form>

          <form onSubmit={handleQrSubmit} className="flex flex-col gap-3 sm:flex-row">
            <Input
              label="QR / Reference code lookup"
              placeholder="Scan QR or paste Booking ID / Reference"
              value={qrInput}
              onChange={(event) => setQrInput(event.target.value)}
              className="flex-1"
            />
            <div className="flex items-end">
              <Button type="submit" variant="secondary" icon={QrCode} loading={lookingUp}>Find</Button>
            </div>
          </form>
        </div>

        {verifiedBooking && (
          <div className="space-y-3 rounded-xl border border-[var(--accent)]/40 bg-background/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                  <p className="font-semibold text-foreground">{verifiedBooking.guestDisplayName || "Guest"}</p>
                  <StatusBadge status={verifiedBooking.status} />
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${verifiedBooking.isPaid ? "bg-[var(--success-bg)] text-[var(--success)]" : "bg-[var(--warning-bg)] text-[var(--warning)]"}`}>
                    {verifiedBooking.isPaid ? "Paid" : `Unpaid · ${verifiedBooking.paymentMethod || "Pay At Hotel"}`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {verifiedBooking.hotel?.name || "Property"} · {verifiedBooking.room?.roomNumber || "Room unassigned"} ({verifiedBooking.room?.roomType || "Room"}) · {new Date(verifiedBooking.checkInDate).toLocaleDateString()} → {new Date(verifiedBooking.checkOutDate).toLocaleDateString()}
                </p>
                <p className="text-xs text-muted-foreground">
                  {verifiedBooking.guestEmail || "No email"} · {formatMoney(verifiedBooking.totalPrice, currency)} · Ref: <span className="font-mono text-[var(--accent)]">{verifiedBooking.idempotencyKey || verifiedBooking._id}</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close verified reservation"
                onClick={() => setVerifiedBooking(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-[var(--surface-sunken)] hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!["checked_in", "checked_out", "cancelled", "expired"].includes(verifiedBooking.status) && (
                isPayAtHotelUnpaid(verifiedBooking) ? (
                  <>
                    <Button
                      size="sm"
                      icon={LogIn}
                      loading={busy === `checkin-${verifiedBooking._id}`}
                      onClick={() => runAction(`checkin-${verifiedBooking._id}`, "post", E.checkIn, { bookingId: verifiedBooking._id, markPaid: true }, "Payment collected and guest checked in")}
                    >
                      Pay &amp; Check in
                    </Button>
                    {verifiedBooking.status === "confirmed" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={LogIn}
                        loading={busy === `checkin-${verifiedBooking._id}`}
                        onClick={() => runAction(`checkin-${verifiedBooking._id}`, "post", E.checkIn, { bookingId: verifiedBooking._id }, "Guest checked in")}
                      >
                        Check in (Pay Later)
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    size="sm"
                    icon={LogIn}
                    loading={busy === `checkin-${verifiedBooking._id}`}
                    onClick={() => runAction(`checkin-${verifiedBooking._id}`, "post", E.checkIn, { bookingId: verifiedBooking._id }, "Guest checked in")}
                  >
                    Check in
                  </Button>
                )
              )}
              {verifiedBooking.status === "checked_in" && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={LogOut}
                  loading={busy === `checkout-${verifiedBooking._id}`}
                  onClick={() => runAction(`checkout-${verifiedBooking._id}`, "post", E.checkOut, { bookingId: verifiedBooking._id }, "Guest checked out")}
                >
                  Check out
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                icon={BedDouble}
                onClick={() => { setAssigning(verifiedBooking); setAssignRoomId(String(verifiedBooking.room?._id || "")); }}
              >
                Assign room
              </Button>
              {isPayAtHotelUnpaid(verifiedBooking) && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy === `pay-${verifiedBooking._id}`}
                  onClick={() => markPaid(verifiedBooking._id)}
                >
                  Mark Paid
                </Button>
              )}
            </div>
          </div>
        )}

        {guests.length > 0 ? (
          <ul className="mt-4 divide-y divide-border">
            {guests.map((guest) => (
              <li key={guest._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-medium text-foreground">{guest.guestDisplayName || "Guest"} <span className="font-normal text-muted-foreground">{guest.guestEmail}</span></span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={guest.status} />
                  <span className="text-muted-foreground">{guest.room?.roomNumber || "—"}</span>
                  <Button size="sm" variant="ghost" onClick={() => lookupReservation(guest._id)}>Verify</Button>
                </span>
              </li>
            ))}
          </ul>
        ) : hasSearchedGuests ? (
          <EmptyState
            title="No matching guests"
            description="Try searching with a different guest name, email, or booking reference."
          />
        ) : null}
      </section>

      <Tabs defaultValue="arrivals">
        <TabsList>
          <TabsTrigger value="arrivals">Arrivals today ({board.arrivals.length})</TabsTrigger>
          <TabsTrigger value="departures">Departures today ({board.departures.length})</TabsTrigger>
          <TabsTrigger value="inhouse">In house ({board.inHouse.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="arrivals">
          <div className="rounded-xl border border-border bg-card p-4">
            {loading ? (
              <TableSkeleton rows={4} />
            ) : (
              <DataTable
                columns={arrivalCols}
                data={board.arrivals}
                searchPlaceholder="Filter arrivals..."
                emptyTitle="No arrivals today"
                emptyDescription="No pending or confirmed arrivals scheduled for today."
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="departures">
          <div className="rounded-xl border border-border bg-card p-4">
            {loading ? (
              <TableSkeleton rows={4} />
            ) : (
              <DataTable
                columns={departureCols}
                data={board.departures}
                searchPlaceholder="Filter departures..."
                emptyTitle="No departures today"
                emptyDescription="No scheduled check-outs for today."
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="inhouse">
          <div className="rounded-xl border border-border bg-card p-4">
            {loading ? (
              <TableSkeleton rows={4} />
            ) : (
              <DataTable
                columns={inHouseCols}
                data={board.inHouse}
                searchPlaceholder="Filter in-house guests..."
                emptyTitle="No guests in house"
                emptyDescription="Checked-in guests will appear here."
              />
            )}
          </div>
        </TabsContent>
      </Tabs>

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

      <Modal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} title="Scan Reservation QR" subtitle="Point your camera at the guest's QR Reservation Pass.">
        <div className="space-y-4">
          <div id="frontdesk-qr-reader" className="w-full overflow-hidden rounded-xl border border-line bg-black/40 min-h-[260px]" />
          {scannerError && (
            <p className="text-xs text-amber-300">{scannerError}</p>
          )}
          <div className="flex justify-end">
            <Button type="button" variant="ghost" onClick={() => setScannerOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default FrontDesk;
