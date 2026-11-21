import React from 'react';
import { Search } from 'lucide-react';
import Button from './Button';
import DateRangePicker from './DateRangePicker';
import GuestCounter from './GuestCounter';

// AvailabilitySearchBar — shared search controls for public discovery pages.
export const AvailabilitySearchBar = ({
  destinations = [],
  destination,
  onDestinationChange,
  checkIn,
  checkOut,
  onCheckInChange,
  onCheckOutChange,
  guests = 2,
  onGuestsChange,
  onSubmit,
  loading = false,
  className = '',
}) => {
  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit?.({ destination, checkIn, checkOut, guests });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`luxury-card grid gap-4 p-5 md:grid-cols-2 lg:grid-cols-[1.2fr_1.6fr_0.8fr_auto] lg:items-end ${className}`}
    >
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-adaptive/70">Destination</span>
        <select
          className="luxury-select"
          value={destination}
          aria-label="Destination"
          onChange={(event) => onDestinationChange?.(event.target.value)}
        >
          <option value="">All destinations</option>
          {destinations.map((item) => {
            const value = typeof item === 'string' ? item : item.value ?? item.name ?? item._id;
            const label = typeof item === 'string' ? item : item.label ?? item.name ?? value;
            return <option key={value} value={value}>{label}</option>;
          })}
        </select>
      </label>

      <DateRangePicker
        checkIn={checkIn}
        checkOut={checkOut}
        onCheckInChange={onCheckInChange}
        onCheckOutChange={onCheckOutChange}
      />

      <div className="rounded-md border border-line bg-surface px-4 py-2">
        <GuestCounter label="Guests" value={guests} onChange={onGuestsChange} min={1} max={12} />
      </div>

      <Button type="submit" variant="accent" loading={loading} icon={Search} className="w-full lg:w-auto">
        Search stays
      </Button>
    </form>
  );
};

export default AvailabilitySearchBar;
