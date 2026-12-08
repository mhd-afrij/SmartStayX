import React from 'react';
import DatePicker from './DatePicker';
import { parseDate } from '@internationalized/date';

const toDateValue = (date) => (date ? parseDate(date) : null);

// DateRangePicker — paired check-in / check-out pickers with a valid minimum stay.
const DateRangePicker = ({
  checkIn = '',
  checkOut = '',
  onCheckInChange,
  onCheckOutChange,
  min = new Date().toISOString().slice(0, 10),
  className = '',
}) => (
  <div className={`grid gap-3 sm:grid-cols-2 ${className}`}>
    <DatePicker
      label="Check in"
      aria-label="Check-in date"
      value={toDateValue(checkIn)}
      minValue={toDateValue(min)}
      onChange={(value) => onCheckInChange?.(value ? value.toString() : '')}
    />
    <DatePicker
      label="Check out"
      aria-label="Check-out date"
      value={toDateValue(checkOut)}
      minValue={checkIn ? parseDate(checkIn).add({ days: 1 }) : toDateValue(min)}
      onChange={(value) => onCheckOutChange?.(value ? value.toString() : '')}
    />
  </div>
);

export default DateRangePicker;
