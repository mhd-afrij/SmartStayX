import React from 'react';

const nextDay = (value) => {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
};

// DateRangePicker — paired check-in / check-out inputs with a valid minimum stay.
export const DateRangePicker = ({
  checkIn = '',
  checkOut = '',
  onCheckInChange,
  onCheckOutChange,
  min = new Date().toISOString().slice(0, 10),
  className = '',
}) => (
  <div className={`grid gap-3 sm:grid-cols-2 ${className}`}>
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-adaptive/70">Check in</span>
      <input
        type="date"
        className="luxury-input"
        value={checkIn}
        min={min}
        aria-label="Check-in date"
        onChange={(event) => onCheckInChange?.(event.target.value)}
      />
    </label>
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-adaptive/70">Check out</span>
      <input
        type="date"
        className="luxury-input"
        value={checkOut}
        min={nextDay(checkIn) || min}
        aria-label="Check-out date"
        onChange={(event) => onCheckOutChange?.(event.target.value)}
      />
    </label>
  </div>
);

export default DateRangePicker;
