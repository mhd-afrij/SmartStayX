import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { RefreshCw, Clock3, ChevronDown } from "lucide-react";
import API_ENDPOINTS from "../../config/endpoints";
import PageHeader from "../../components/dashboard/shared/PageHeader";
import { Button, Input, Select, StatusBadge, EmptyState } from "../../components/ui";
import useOperationsApi from "../services/useOperationsApi";
import { HOUSEKEEPING_STATES, groupRoomsByStatus } from "../utils/operations";

const E = API_ENDPOINTS.operations;
const PRIORITIES = ["low", "normal", "high", "urgent"].map((value) => ({ value, label: value }));

const RoomCard = ({ room, staff, onSave, saving }) => {
  const [status, setStatus] = useState(room.housekeepingStatus);
  const [priority, setPriority] = useState(room.housekeeping?.priority || "normal");
  const [assignedStaff, setAssignedStaff] = useState(room.housekeeping?.assignedStaff || "");
  const [notes, setNotes] = useState(room.housekeeping?.notes || "");

  return (
    <article className="space-y-3 rounded-lg border border-line bg-panel p-4 transition-colors hover:border-[var(--border-strong)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-adaptive">{room.roomNumber || "Unnumbered room"}</p>
          <p className="text-xs text-muted">{room.roomType}</p>
        </div>
        <StatusBadge status={status} />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Select aria-label={`Status for ${room.roomNumber || room._id}`} options={HOUSEKEEPING_STATES.map((s) => ({ value: s.key, label: s.label }))}
          value={status} onChange={(e) => setStatus(e.target.value)} className="py-1.5 text-xs" />
        <Select aria-label={`Priority for ${room.roomNumber || room._id}`} options={PRIORITIES}
          value={priority} onChange={(e) => setPriority(e.target.value)} className="py-1.5 text-xs" />
        <Select aria-label={`Assigned staff for ${room.roomNumber || room._id}`}
          options={[{ value: "", label: "Unassigned" }, ...staff.map((s) => ({ value: s.name, label: s.name }))]}
          value={assignedStaff} onChange={(e) => setAssignedStaff(e.target.value)} className="py-1.5 text-xs sm:col-span-2" />
      </div>

      <Input aria-label={`Notes for ${room.roomNumber || room._id}`} placeholder="Cleaning notes"
        value={notes} onChange={(e) => setNotes(e.target.value)} className="py-1.5 text-xs" />

      <p className="flex items-center gap-1 text-xs text-muted tabular-nums">
        <Clock3 size={12} aria-hidden="true" /> Updated {room.lastUpdated ? new Date(room.lastUpdated).toLocaleString() : "—"}
      </p>

      {room.housekeeping?.history?.length > 0 && (
        <details className="text-xs text-muted">
          <summary className="flex cursor-pointer items-center gap-1 hover:text-adaptive"><ChevronDown size={12} aria-hidden="true" /> Status history ({room.housekeeping.history.length})</summary>
          <ol className="mt-2 space-y-1 border-l border-line pl-3">
            {[...room.housekeeping.history].reverse().map((entry, index) => (
              <li key={`${entry.changedAt}-${index}`}>
                {entry.status} · {new Date(entry.changedAt).toLocaleString()}
                {entry.note ? ` · ${entry.note}` : ""}
              </li>
            ))}
          </ol>
        </details>
      )}

      <Button size="sm" variant="secondary" loading={saving} onClick={() => onSave(room._id, { status, priority, assignedStaff, notes })}>
        Save changes
      </Button>
    </article>
  );
};

// Housekeeping — five-state room board with staffing, priority, notes and history.
const Housekeeping = () => {
  const request = useOperationsApi();
  const [board, setBoard] = useState({ rooms: [], staff: [], counts: {} });
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { housekeeping } = await request("get", E.housekeeping);
      setBoard(housekeeping || { rooms: [], staff: [], counts: {} });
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

  const save = async (roomId, body) => {
    setSavingId(roomId);
    try {
      await request("patch", E.housekeepingRoom(roomId), { body });
      toast.success("Room status updated");
      await load();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingId("");
    }
  };

  const groups = groupRoomsByStatus(board.rooms);

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Housekeeping"
        description={`Room status board — ${board.rooms.length} rooms across ${board.staff.length} housekeeping staff.`}
        actions={<Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>Refresh</Button>}
      />

      {board.rooms.length === 0 && !loading ? (
        <EmptyState title="No rooms yet" description="Add rooms to your property to start the housekeeping board." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {HOUSEKEEPING_STATES.map((state) => (
            <section key={state.key} className="space-y-3 rounded-xl border border-line bg-sunken p-3">
              <h2 className="flex items-center justify-between px-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                {state.label} <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-xs font-medium text-adaptive tabular-nums">{groups[state.key].length}</span>
              </h2>
              {groups[state.key].length === 0
                ? <p className="px-1 py-4 text-xs text-muted">No rooms</p>
                : groups[state.key].map((room) => (
                  <RoomCard key={room._id} room={room} staff={board.staff} onSave={save} saving={savingId === room._id} />
                ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

export default Housekeeping;
