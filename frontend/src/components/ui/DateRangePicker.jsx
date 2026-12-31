import React, { useLayoutEffect, useRef, useState } from 'react';
import DatePicker from './DatePicker';
import { DateRangePicker as HeroDateRangePicker, DateField, Label, RangeCalendar } from '@heroui/react';
import { parseDate } from '@internationalized/date';

const toDateValue = (date) => {
  if (!date) return null;
  try {
    return parseDate(date);
  } catch {
    return null;
  }
};

// DateRangePicker — paired check-in / check-out pickers, or unified HeroUI range calendar when mode="range".
const DateRangePicker = ({
  checkIn = '',
  checkOut = '',
  onCheckInChange,
  onCheckOutChange,
  min = new Date().toISOString().slice(0, 10),
  mode = 'split',
  label = 'Stay dates',
  disabled = false,
  className = '',
}) => {
  const containerRef = useRef(null);
  const [isDarkSurface, setIsDarkSurface] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setIsDarkSurface(Boolean(el.closest('.legacy-dark, .dark, [data-theme="dark"]')));
  }, []);

  if (mode === 'range') {
    const startVal = toDateValue(checkIn);
    const endVal = toDateValue(checkOut);
    const rangeValue = startVal && endVal ? { start: startVal, end: endVal } : null;

    return (
      <div ref={containerRef} className={`w-full min-w-0 ${className}`}>
        <HeroDateRangePicker
          aria-label={label}
          className="w-full outline-none focus-within:outline-none"
          value={rangeValue}
          minValue={toDateValue(min)}
          isDisabled={disabled}
          onChange={(range) => {
            onCheckInChange?.(range?.start ? range.start.toString() : '');
            onCheckOutChange?.(range?.end ? range.end.toString() : '');
          }}
        >
          {label ? (
            <Label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
              {label}
            </Label>
          ) : null}
          <DateField.Group
            fullWidth
            className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 text-sm tabular-nums text-[var(--text)] shadow-none outline-none ring-0 focus-within:border-[var(--accent)] focus-within:outline-none focus-within:ring-0"
          >
            <DateField.Input slot="start" className="min-w-0 text-sm text-[var(--text)]">
              {(segment) => (
                <DateField.Segment
                  segment={segment}
                  className="rounded px-0.5 text-[var(--text)] data-[placeholder]:text-[var(--text-muted)] focus:bg-[var(--accent-soft)] focus:text-[var(--text)] focus:outline-none"
                />
              )}
            </DateField.Input>
            <HeroDateRangePicker.RangeSeparator className="px-1 text-[var(--text-muted)]">
              →
            </HeroDateRangePicker.RangeSeparator>
            <DateField.Input slot="end" className="min-w-0 text-sm text-[var(--text)]">
              {(segment) => (
                <DateField.Segment
                  segment={segment}
                  className="rounded px-0.5 text-[var(--text)] data-[placeholder]:text-[var(--text-muted)] focus:bg-[var(--accent-soft)] focus:text-[var(--text)] focus:outline-none"
                />
              )}
            </DateField.Input>
            <DateField.Suffix className="ml-auto flex shrink-0 items-center pl-2">
              <HeroDateRangePicker.Trigger className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text)]">
                <HeroDateRangePicker.TriggerIndicator className="text-[var(--text-muted)]" />
              </HeroDateRangePicker.Trigger>
            </DateField.Suffix>
          </DateField.Group>
          <HeroDateRangePicker.Popover
            className={`z-[120] rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 text-[var(--text)] shadow-[var(--shadow-lg)] ${
              isDarkSurface ? 'legacy-dark dark' : ''
            }`}
          >
            <RangeCalendar aria-label={label} className="bg-transparent text-[var(--text)]">
              <RangeCalendar.Header className="mb-2 flex items-center justify-between gap-2">
                <RangeCalendar.YearPickerTrigger className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-[var(--text)] hover:bg-[var(--accent-soft)]">
                  <RangeCalendar.YearPickerTriggerHeading />
                  <RangeCalendar.YearPickerTriggerIndicator />
                </RangeCalendar.YearPickerTrigger>
                <div className="flex items-center gap-1">
                  <RangeCalendar.NavButton
                    slot="previous"
                    className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
                  />
                  <RangeCalendar.NavButton
                    slot="next"
                    className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
                  />
                </div>
              </RangeCalendar.Header>
              <RangeCalendar.Grid>
                <RangeCalendar.GridHeader>
                  {(day) => (
                    <RangeCalendar.HeaderCell className="pb-1 text-center text-xs font-medium text-[var(--text-muted)]">
                      {day}
                    </RangeCalendar.HeaderCell>
                  )}
                </RangeCalendar.GridHeader>
                <RangeCalendar.GridBody>
                  {(date) => (
                    <RangeCalendar.Cell
                      date={date}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-sm text-[var(--text)] transition-colors hover:bg-[var(--accent-soft)] data-[selected]:bg-[var(--accent-soft)] data-[selected]:text-[var(--text)] data-[selection-start]:bg-[var(--accent)] data-[selection-start]:font-semibold data-[selection-start]:text-[var(--on-accent)] data-[selection-end]:bg-[var(--accent)] data-[selection-end]:font-semibold data-[selection-end]:text-[var(--on-accent)] data-[disabled]:cursor-not-allowed data-[disabled]:text-[var(--text-subtle)] data-[disabled]:opacity-40 data-[outside-month]:text-[var(--text-subtle)] data-[outside-month]:opacity-50"
                    />
                  )}
                </RangeCalendar.GridBody>
              </RangeCalendar.Grid>
              <RangeCalendar.YearPickerGrid>
                <RangeCalendar.YearPickerGridBody>
                  {({ year }) => (
                    <RangeCalendar.YearPickerCell
                      year={year}
                      className="cursor-pointer rounded-lg px-3 py-1.5 text-center text-sm text-[var(--text)] transition-colors hover:bg-[var(--accent-soft)] data-[selected]:bg-[var(--accent)] data-[selected]:font-semibold data-[selected]:text-[var(--on-accent)]"
                    />
                  )}
                </RangeCalendar.YearPickerGridBody>
              </RangeCalendar.YearPickerGrid>
            </RangeCalendar>
          </HeroDateRangePicker.Popover>
        </HeroDateRangePicker>
      </div>
    );
  }

  return (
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
};

export default DateRangePicker;
