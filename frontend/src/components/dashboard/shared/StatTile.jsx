import React from 'react';

const TONE = {
  default: 'text-[var(--text)]',
  positive: 'text-[var(--success)]',
  warning: 'text-[var(--warning)]',
  danger: 'text-[var(--danger)]',
  accent: 'text-[var(--accent)]',
};

const ICON_BADGE = {
  default: 'bg-[var(--surface-raised)] text-[var(--text-muted)]',
  info: 'bg-[var(--info-bg)] text-[var(--info)]',
  warning: 'bg-[var(--warning-bg)] text-[var(--warning)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent)]',
  positive: 'bg-[var(--success-bg)] text-[var(--success)]',
  danger: 'bg-[var(--danger-bg)] text-[var(--danger)]',
};

const CircularRing = ({ value = 0, color = 'var(--success)', label = 'Progress' }) => {
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  const r = 15;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 38 38"
      role="img"
      aria-label={`${label}: ${Math.round(pct)}%`}
      className="shrink-0"
    >
      <circle
        cx="19"
        cy="19"
        r={r}
        fill="none"
        stroke="var(--surface-sunken)"
        strokeWidth="3.5"
      />
      <circle
        cx="19"
        cy="19"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 19 19)"
      />
    </svg>
  );
};

// StatTile — compact metric: label, value, optional circular ring, and operational context.
const StatTile = ({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
  colorRole,
  ringProgress,
  ringColor,
  className = '',
}) => {
  const badgeCls = ICON_BADGE[colorRole || tone] || ICON_BADGE.default;
  return (
    <div
      className={`flex min-w-0 flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 transition-colors hover:border-[var(--border-strong)] ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-[var(--text-muted)]">
          {label}
        </p>
        {Icon && (
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--border)] ${badgeCls}`}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={`num tabular-nums truncate text-2xl font-semibold leading-8 tracking-tight ${TONE[tone] || TONE.default}`}>
            {value}
          </p>
          {hint && <p className="mt-1 truncate text-xs text-[var(--text-muted)]">{hint}</p>}
        </div>
        {ringProgress !== undefined && (
          <CircularRing
            value={ringProgress}
            color={ringColor || (tone === 'danger' ? 'var(--danger)' : 'var(--success)')}
            label={label}
          />
        )}
      </div>
    </div>
  );
};

export default StatTile;
