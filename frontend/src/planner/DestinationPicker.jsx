import React, { useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import PlannerService from './PlannerService';

const FALLBACK_AREAS = ['Kandy', 'Galle', 'Colombo'];

export default function DestinationPicker({
  axios,
  value,
  suggestedCities = [],
  onSelect,
  disabled = false,
}) {
  const [options, setOptions] = useState([]);
  const [open, setOpen] = useState(false);
  const shortcuts = suggestedCities.length > 0 ? suggestedCities : FALLBACK_AREAS;

  const handleSearch = async (val) => {
    onSelect({ name: val });
    if (val.trim().length < 2) {
      setOptions([]);
      return;
    }
    try {
      const rows = await PlannerService.autocompleteDestinations(axios, val);
      setOptions(rows);
      setOpen(true);
    } catch {
      setOptions([]);
    }
  };

  const pick = (dest) => {
    setOpen(false);
    onSelect(dest);
  };

  return (
    <div className="relative space-y-2">
      <label className="block text-xs font-semibold text-[var(--text)]">Destination</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="text"
          disabled={disabled}
          value={value || ''}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search city or region..."
          aria-label="Destination"
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] pl-9 pr-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      {open && options.length > 0 && (
        <div className="absolute z-20 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] shadow-lg max-h-44 overflow-y-auto">
          {options.map((opt) => (
            <button
              key={opt.id || opt.name}
              type="button"
              onMouseDown={() => pick(opt)}
              className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs text-[var(--text)] hover:bg-[var(--surface)]"
            >
              <MapPin className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span className="truncate">
                {opt.name}
                {opt.country ? `, ${opt.country}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {shortcuts.map((city) => {
          const active = value === city;
          return (
            <button
              key={city}
              type="button"
              disabled={disabled}
              onClick={() => pick({ name: city })}
              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                active
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                  : 'border border-[var(--border)] bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]'
              }`}
            >
              {city}
            </button>
          );
        })}
      </div>
    </div>
  );
}
