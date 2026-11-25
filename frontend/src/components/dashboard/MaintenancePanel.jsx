import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wrench,
  AlertTriangle,
  Circle,
  Plus,
} from "lucide-react";

// Style config for maintenance priority levels
const priorityConfig = {
  high: { label: "High", color: "text-alert bg-alert/10 border-alert/20" },
  medium: { label: "Medium", color: "text-warn bg-warn/10 border-warn/20" },
  low: { label: "Low", color: "text-ok bg-ok/10 border-ok/20" },
};

// MaintenancePanel — Room maintenance management with toggle availability and issue reporting
const MaintenancePanel = ({ rooms = [], onToggle, togglingId, onReport, submittingReport = false }) => {
  const [showForm, setShowForm] = useState(false);
  const [newIssue, setNewIssue] = useState("");
  const [newRoom, setNewRoom] = useState("");

  const maintenanceItems = rooms
    .filter((r) => !r.isAvailable)
    .slice(0, 5);

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.35 }}
      className="relative rounded-2xl border border-adaptive/[0.06] bg-adaptive/[0.04] backdrop-blur-xl overflow-hidden"
    >
      <div className="absolute top-0 right-0 w-32 h-32 bg-alert/5 rounded-full blur-3xl" />

      <div className="relative z-10 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-warn/10 border border-warn/20 flex items-center justify-center">
              <Wrench className="w-4 h-4 text-warn" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-adaptive">Maintenance</h3>
              <p className="text-xs text-adaptive/40">
                {rooms.filter((r) => !r.isAvailable).length} issues
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-adaptive/[0.06] text-adaptive/60 hover:text-adaptive hover:bg-adaptive/[0.06] transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Report
          </button>
        </div>

        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden mb-4"
            >
              <div className="space-y-2 p-3 rounded-xl border border-adaptive/[0.06] bg-adaptive/[0.04]">
                <input
                  type="text"
                  placeholder="Issue title..."
                  value={newIssue}
                  onChange={(e) => setNewIssue(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-adaptive/[0.06] bg-adaptive/[0.04] text-adaptive/70 placeholder:text-adaptive/30 outline-none focus:border-warn/30 transition-colors"
                />
                <select
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-adaptive/[0.06] bg-ink text-adaptive/70 outline-none focus:border-warn/30 transition-colors"
                >
                  <option value="" className="bg-ink">Select room</option>
                  {rooms.map((r) => (
                    <option key={r._id} value={r._id} className="bg-ink">
                      {r.roomType}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    if (onReport) onReport(newIssue, newRoom);
                  }}
                  disabled={submittingReport || !newIssue.trim() || !newRoom}
                  className="w-full py-2 text-xs font-medium rounded-lg bg-warn/10 text-warn border border-warn/20 hover:bg-warn/20 transition-colors disabled:opacity-50"
                >
                  {submittingReport ? "Submitting…" : "Submit Report"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2">
          {maintenanceItems.length === 0 && (
            <div className="text-center py-6">
              <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-ok/30" />
              <p className="text-xs text-adaptive/30">All rooms are operational</p>
            </div>
          )}
          {maintenanceItems.map((room, i) => (
            <motion.div
              key={room._id}
              initial={false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-center justify-between p-3 rounded-xl border border-adaptive/[0.06] bg-adaptive/[0.04] hover:bg-adaptive/[0.06] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-alert/10 flex items-center justify-center shrink-0">
                  <Wrench className="w-4 h-4 text-alert" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-adaptive/80 truncate">{room.roomType}</p>
                  <p className="text-[10px] text-adaptive/30 font-space">Room #{room.roomNumber || "—"}</p>
                </div>
              </div>
              <button
                onClick={() => onToggle(room._id)}
                disabled={togglingId === room._id}
                className="shrink-0 px-3 py-1 text-[10px] font-medium rounded-lg border border-adaptive/[0.06] text-adaptive/50 hover:text-adaptive hover:bg-adaptive/[0.06] transition-all disabled:opacity-50"
              >
                {togglingId === room._id ? "..." : "Resume"}
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default MaintenancePanel;
