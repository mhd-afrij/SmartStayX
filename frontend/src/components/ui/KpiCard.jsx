import React from 'react';

export const KpiCard = ({
  title,
  value,
  subtitle,
  change,
  changeType = 'positive',
  icon: Icon,
  className = '',
  loading = false,
}) => {
  if (loading) {
    return (
      <div className={`rounded-xl border border-line bg-panel p-5 animate-pulse ${className}`}>
        <div className="mb-3 h-3.5 w-24 rounded bg-sunken" />
        <div className="mb-2 h-7 w-28 rounded bg-sunken" />
        <div className="h-3 w-20 rounded bg-sunken" />
      </div>
    );
  }

  return (
    <div className={`flex flex-col justify-between rounded-xl border border-line bg-panel p-5 transition-colors hover:border-[var(--border-strong)] ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            {title}
          </p>
          <h3 className="mt-1.5 text-2xl font-semibold tracking-tight text-adaptive tabular-nums">
            {value}
          </h3>
        </div>
        {Icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-sunken text-gold">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>

      {(subtitle || change !== undefined) && (
        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs">
          {change !== undefined && (
            <span
              className={`inline-flex items-center gap-1 font-medium tabular-nums ${
                changeType === 'positive'
                  ? 'text-[color:var(--success)]'
                  : changeType === 'negative'
                  ? 'text-[color:var(--danger)]'
                  : 'text-muted'
              }`}
            >
              {changeType === 'positive' && '↑ '}
              {changeType === 'negative' && '↓ '}
              {change}
            </span>
          )}
          {subtitle && (
            <span className="truncate text-muted">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
};


