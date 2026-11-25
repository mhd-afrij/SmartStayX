import React from 'react';

// StatusBadge — single status primitive; colours come from semantic status tokens.
const CONFIG = {
  pending:    { tone: 'warn',   text: 'Pending' },
  confirmed:  { tone: 'ok',     text: 'Confirmed' },
  checked_in: { tone: 'notice', text: 'Checked In' },
  in_house:   { tone: 'notice', text: 'In House' },
  checked_out:{ tone: 'gold',   text: 'Completed' },
  completed:  { tone: 'ok',     text: 'Completed' },
  expired:    { tone: 'gold',   text: 'Expired' },
  assigned:   { tone: 'gold',   text: 'Assigned' },
  visible:    { tone: 'ok',     text: 'Visible' },
  hidden:     { tone: 'alert',  text: 'Hidden' },
  cancelled:  { tone: 'alert',  text: 'Cancelled' },
  paid:       { tone: 'ok',     text: 'Paid' },
  unpaid:     { tone: 'alert',  text: 'Unpaid' },
  dirty:      { tone: 'alert',  text: 'Dirty' },
  cleaning:   { tone: 'warn',   text: 'Cleaning' },
  inspected:  { tone: 'notice', text: 'Inspected' },
  ready:      { tone: 'ok',     text: 'Ready' },
  maintenance:{ tone: 'gold',   text: 'Maintenance' },
};

const TONES = {
  ok:     'bg-ok/10 text-ok border-ok/30',
  warn:   'bg-warn/10 text-warn border-warn/30',
  alert:  'bg-alert/10 text-alert border-alert/30',
  notice: 'bg-notice/10 text-notice border-notice/30',
  gold:   'bg-gold/10 text-gold border-gold/30',
};

const SIZES = {
  xs: 'text-[10px] px-2 py-0.5 gap-1',
  sm: 'text-xs px-2.5 py-1 gap-1.5',
  md: 'text-sm px-3.5 py-1.5 gap-2',
};

export const StatusBadge = ({ status = 'pending', label, size = 'sm', className = '' }) => {
  const key = String(status).toLowerCase().replace(/\s+/g, '_');
  const current = CONFIG[key] || { tone: 'gold', text: status || 'Unknown' };

  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium ${TONES[current.tone]} ${SIZES[size] || SIZES.sm} ${className}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full bg-current`} aria-hidden="true" />
      <span>{label || current.text}</span>
    </span>
  );
};

export default StatusBadge;
