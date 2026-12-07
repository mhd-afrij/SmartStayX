import { useState } from "react";
import { Wrench, CheckCircle2, Plus } from "lucide-react";
import Button from "../ui/Button";

// MaintenancePanel — rooms taken out of service, plus issue reporting.
const MaintenancePanel = ({ rooms = [], onToggle, togglingId, onReport, submittingReport = false }) => {
  const [showForm, setShowForm] = useState(false);
  const [issue, setIssue] = useState("");
  const [roomId, setRoomId] = useState("");
  const [error, setError] = useState("");

  const unavailable = rooms.filter((room) => !room.isAvailable);

  const submit = async () => {
    if (!issue.trim() || !roomId) {
      setError("Describe the issue and choose a room.");
      return;
    }
    setError("");
    const saved = await onReport?.(issue.trim(), roomId);
    if (saved) {
      setIssue("");
      setRoomId("");
      setShowForm(false);
    }
  };

  return (
    <section className="rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold text-adaptive">Rooms out of service</h2>
          <p className="mt-0.5 text-xs text-muted">
            {unavailable.length === 0
              ? "Every room is available."
              : `${unavailable.length} room${unavailable.length === 1 ? "" : "s"} unavailable`}
          </p>
        </div>
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => setShowForm((open) => !open)} aria-expanded={showForm}>
          Report issue
        </Button>
      </div>

      {showForm && (
        <div className="space-y-2 border-b border-line bg-sunken px-4 py-3 sm:px-5">
          <div className="grid gap-2 sm:grid-cols-[1fr_14rem]">
            <div>
              <label htmlFor="maintenance-issue" className="sr-only">
                Issue description
              </label>
              <input
                id="maintenance-issue"
                type="text"
                placeholder="What is wrong?"
                value={issue}
                onChange={(event) => setIssue(event.target.value)}
                className="h-9 w-full rounded-md border border-line bg-panel px-3 text-[13px] text-adaptive outline-none placeholder:text-[var(--text-subtle)] focus:border-[var(--action)]"
              />
            </div>
            <div>
              <label htmlFor="maintenance-room" className="sr-only">
                Room
              </label>
              <select
                id="maintenance-room"
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
                className="h-9 w-full rounded-md border border-line bg-panel px-2 text-[13px] text-adaptive outline-none focus:border-[var(--action)]"
              >
                <option value="">Select room…</option>
                {rooms.map((room) => (
                  <option key={room._id} value={room._id}>
                    {room.roomType}
                    {room.roomNumber ? ` · ${room.roomNumber}` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {error && <p className="text-xs font-medium text-alert" role="alert">{error}</p>}
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" onClick={submit} loading={submittingReport}>
              Submit report
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {unavailable.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
          <CheckCircle2 className="h-6 w-6 text-[var(--success)]" aria-hidden="true" />
          <p className="text-sm text-muted">No maintenance holds right now.</p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {unavailable.slice(0, 6).map((room) => (
            <li key={room._id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--danger)]/25 bg-[var(--danger-bg)] text-alert">
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-adaptive">
                    {room.roomType}
                    {room.roomNumber ? ` · ${room.roomNumber}` : ""}
                  </p>
                  <p className="text-[11px] text-muted">Unavailable to guests</p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onToggle?.(room._id)}
                loading={togglingId === room._id}
              >
                Return to service
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default MaintenancePanel;
