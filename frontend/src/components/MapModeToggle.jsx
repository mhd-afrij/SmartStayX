import React from "react";
import { Globe, Map } from "lucide-react";

const MapModeToggle = ({ mapMode, onChange, className = "" }) => (
  <div
    role="group"
    aria-label="Map view mode"
    className={`inline-flex w-fit items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 ${className}`}
  >
    <button
      type="button"
      onClick={() => onChange("normal")}
      aria-pressed={mapMode === "normal"}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
        mapMode === "normal"
          ? "bg-[#D6B36A] text-[#121713] shadow-sm"
          : "text-[var(--text-muted)] hover:text-[var(--text)]"
      }`}
    >
      <Map className="h-3.5 w-3.5" />
      <span>Normal</span>
    </button>
    <button
      type="button"
      onClick={() => onChange("3d")}
      aria-pressed={mapMode === "3d"}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
        mapMode === "3d"
          ? "bg-[#D6B36A] text-[#121713] shadow-sm"
          : "text-[var(--text-muted)] hover:text-[var(--text)]"
      }`}
    >
      <Globe className="h-3.5 w-3.5" />
      <span>3D</span>
    </button>
  </div>
);

export default MapModeToggle;
