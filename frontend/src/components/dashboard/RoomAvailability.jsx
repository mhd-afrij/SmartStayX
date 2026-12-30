import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const RoomAvailability = ({ rooms = [], occupiedRooms = 0 }) => {
  const total = rooms.length;
  const maintenance = rooms.filter(
    (r) => String(r.maintenanceStatus || "").toLowerCase() === "out_of_order" || r.isAvailable === false
  ).length;
  const dirty = rooms.filter(
    (r) => String(r.housekeepingStatus || "").toLowerCase() === "dirty"
  ).length;
  const occupied = Math.min(total, Number(occupiedRooms || 0));
  const available = Math.max(0, total - occupied - maintenance);

  const segments = [
    { key: "available", label: "Available", count: available, color: "var(--success)" },
    { key: "occupied", label: "Occupied", count: occupied, color: "var(--accent)" },
    { key: "dirty", label: "Dirty", count: dirty, color: "var(--warning)" },
    { key: "maintenance", label: "Maintenance", count: maintenance, color: "var(--danger)" },
  ];

  const denominator = Math.max(total, 1);

  return (
    <section className="flex h-full flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text)]">Room Availability</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {total} total inventory units
          </p>
        </div>
        <Link
          to="/Owner/list-room"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
        >
          <span>Inventory</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        {total === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-muted)]">
            No rooms added yet.
          </p>
        ) : (
          <>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-sunken)]">
              {segments.map((seg) => {
                const widthPct = (seg.count / denominator) * 100;
                if (widthPct <= 0) return null;
                return (
                  <div
                    key={seg.key}
                    style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                    title={`${seg.label}: ${seg.count}`}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {segments.map((seg) => (
                <div
                  key={seg.key}
                  className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-3 py-2.5"
                >
                  <span className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span>{seg.label}</span>
                  </span>
                  <span className="tabular-nums text-sm font-semibold text-[var(--text)]">
                    {seg.count}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default RoomAvailability;
