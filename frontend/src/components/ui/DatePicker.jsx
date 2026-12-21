import React, { useLayoutEffect, useRef, useState } from 'react';
import { DatePicker as HeroDatePicker, DateField, Label, Calendar } from '@heroui/react';

// DatePicker — controlled HeroUI v3 date picker.
// value: @internationalized/date CalendarDate | null, onChange: (CalendarDate | null) => void.
const DatePicker = ({ value, onChange, minValue, label, ...props }) => {
  const containerRef = useRef(null);
  const [isDarkSurface, setIsDarkSurface] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setIsDarkSurface(Boolean(el.closest('.legacy-dark, .dark, [data-theme="dark"]')));
  }, []);

  return (
    <div ref={containerRef} className="min-w-0">
      <HeroDatePicker {...props} value={value} minValue={minValue} onChange={onChange}>
        {label ? (
          <Label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text)]">
            {label}
          </Label>
        ) : null}
        <DateField.Group
          fullWidth
          className="border-none bg-transparent px-0 text-[var(--text)] shadow-none"
        >
          <DateField.Input className="text-sm text-[var(--text)]">
            {(segment) => (
              <DateField.Segment
                segment={segment}
                className="rounded px-0.5 text-[var(--text)] data-[placeholder]:text-[var(--text-muted)] focus:bg-[var(--accent-soft)] focus:text-[var(--text)] focus:outline-none"
              />
            )}
          </DateField.Input>
          <DateField.Suffix>
            <HeroDatePicker.Trigger className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text)]">
              <HeroDatePicker.TriggerIndicator className="text-[var(--text-muted)]" />
            </HeroDatePicker.Trigger>
          </DateField.Suffix>
        </DateField.Group>
        <HeroDatePicker.Popover
          className={`z-50 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 text-[var(--text)] shadow-[var(--shadow-lg)] ${
            isDarkSurface ? 'legacy-dark dark' : ''
          }`}
        >
          <Calendar aria-label={props['aria-label'] || label} className="bg-transparent text-[var(--text)]">
            <Calendar.Header className="mb-2 flex items-center justify-between gap-2">
              <Calendar.YearPickerTrigger className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-[var(--text)] hover:bg-[var(--accent-soft)]">
                <Calendar.YearPickerTriggerHeading />
                <Calendar.YearPickerTriggerIndicator />
              </Calendar.YearPickerTrigger>
              <div className="flex items-center gap-1">
                <Calendar.NavButton
                  slot="previous"
                  className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
                />
                <Calendar.NavButton
                  slot="next"
                  className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
                />
              </div>
            </Calendar.Header>
            <Calendar.Grid>
              <Calendar.GridHeader>
                {(day) => (
                  <Calendar.HeaderCell className="pb-1 text-center text-xs font-medium text-[var(--text-muted)]">
                    {day}
                  </Calendar.HeaderCell>
                )}
              </Calendar.GridHeader>
              <Calendar.GridBody>
                {(date) => (
                  <Calendar.Cell
                    date={date}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-sm text-[var(--text)] transition-colors hover:bg-[var(--accent-soft)] data-[selected]:bg-[var(--accent)] data-[selected]:font-semibold data-[selected]:text-[var(--on-accent)] data-[disabled]:cursor-not-allowed data-[disabled]:text-[var(--text-subtle)] data-[disabled]:opacity-40 data-[outside-month]:text-[var(--text-subtle)] data-[outside-month]:opacity-50"
                  />
                )}
              </Calendar.GridBody>
            </Calendar.Grid>
            <Calendar.YearPickerGrid>
              <Calendar.YearPickerGridBody>
                {({ year }) => (
                  <Calendar.YearPickerCell
                    year={year}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-center text-sm text-[var(--text)] transition-colors hover:bg-[var(--accent-soft)] data-[selected]:bg-[var(--accent)] data-[selected]:font-semibold data-[selected]:text-[var(--on-accent)]"
                  />
                )}
              </Calendar.YearPickerGridBody>
            </Calendar.YearPickerGrid>
          </Calendar>
        </HeroDatePicker.Popover>
      </HeroDatePicker>
    </div>
  );
};

export default DatePicker;
