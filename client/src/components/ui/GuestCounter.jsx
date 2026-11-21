import React from 'react';
import { Minus, Plus } from 'lucide-react';

// GuestCounter — accessible stepper for guests, rooms or any bounded count.
export const GuestCounter = ({ label = 'Guests', value, onChange, min = 0, max = 10, className = '' }) => {
  const current = Number(value) || 0;
  const clamp = (next) => Math.min(max, Math.max(min, next));

  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <span className="text-xs font-semibold uppercase tracking-wider text-adaptive/70">{label}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface transition-colors hover:border-gold disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onChange?.(clamp(current - 1))}
          disabled={current <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <output className="w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">{current}</output>
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface transition-colors hover:border-gold disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onChange?.(clamp(current + 1))}
          disabled={current >= max}
          aria-label={`Increase ${label.toLowerCase()}`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default GuestCounter;
