import React, { useState } from "react";
import {
  Wifi,
  Waves,
  Umbrella,
  Sparkles,
  Utensils,
  Car,
  Dumbbell,
  Wind,
  Coffee,
  Compass,
  Users,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const AMENITY_ICONS = [
  { match: /wifi|internet/i, Icon: Wifi },
  { match: /pool|swim/i, Icon: Waves },
  { match: /beach|ocean|sea/i, Icon: Umbrella },
  { match: /spa|wellness|massage/i, Icon: Sparkles },
  { match: /restaurant|dining|breakfast/i, Icon: Utensils },
  { match: /excursion|adventure|tour/i, Icon: Compass },
  { match: /family/i, Icon: Users },
  { match: /parking|valet|airport/i, Icon: Car },
  { match: /gym|fitness/i, Icon: Dumbbell },
  { match: /ac|air/i, Icon: Wind },
  { match: /coffee|tea|bar/i, Icon: Coffee },
];

const getAmenityIcon = (label) => {
  const found = AMENITY_ICONS.find((entry) => entry.match.test(String(label || "")));
  return found ? found.Icon : Check;
};

const AmenityChips = ({ amenities = [], maxVisible = 3 }) => {
  const [expanded, setExpanded] = useState(false);
  if (!Array.isArray(amenities) || amenities.length === 0) return null;

  const visible = expanded ? amenities : amenities.slice(0, maxVisible);
  const hiddenCount = amenities.length - maxVisible;

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Room amenities">
      {visible.map((amenity) => {
        const Icon = getAmenityIcon(amenity);
        return (
          <span
            key={amenity}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 py-1 text-[11px] font-medium text-[var(--text)]"
          >
            <Icon className="h-3 w-3 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} aria-hidden="true" />
            <span>{amenity}</span>
          </span>
        );
      })}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:border-[var(--accent)] hover:bg-[var(--surface)] enabled:active:scale-[0.96]"
        >
          <span>{expanded ? "Show Less" : `+${hiddenCount} More`}</span>
          {expanded ? (
            <ChevronUp className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
};

export default AmenityChips;
