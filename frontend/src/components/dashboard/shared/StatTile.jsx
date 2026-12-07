import React from 'react';

const TONE = {
  default: 'text-adaptive',
  positive: 'text-ok',
  warning: 'text-warn',
  danger: 'text-alert',
  accent: 'text-gold',
};

// StatTile — compact metric: label, value, and the context the value needs.
const StatTile = ({ label, value, hint, icon: Icon, tone = 'default', className = '' }) => (
  <div className={`min-w-0 rounded-xl border border-line bg-panel px-4 py-3.5 ${className}`}>
    <div className="flex items-start justify-between gap-2">
      <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-muted">
        {label}
      </p>
      {Icon && <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
    </div>
    <p className={`num mt-1.5 truncate text-2xl font-semibold leading-8 tracking-tight ${TONE[tone] || TONE.default}`}>
      {value}
    </p>
    {hint && <p className="mt-0.5 truncate text-xs text-muted">{hint}</p>}
  </div>
);

export default StatTile;
