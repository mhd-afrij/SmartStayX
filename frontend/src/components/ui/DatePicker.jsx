import React from 'react';
import { DatePicker as HeroDatePicker, DateField, Label, Calendar } from '@heroui/react';

// DatePicker — controlled HeroUI v3 date picker.
// value: @internationalized/date CalendarDate | null, onChange: (CalendarDate | null) => void.
const DatePicker = ({ value, onChange, minValue, label, ...props }) => (
  <HeroDatePicker {...props} value={value} minValue={minValue} onChange={onChange}>
    {label ? (
      <Label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text)]">
        {label}
      </Label>
    ) : null}
    <DateField.Group
      fullWidth
      className="border-none bg-transparent px-0 shadow-none"
    >
      <DateField.Input>
        {(segment) => <DateField.Segment segment={segment} />}
      </DateField.Input>
      <DateField.Suffix>
        <HeroDatePicker.Trigger>
          <HeroDatePicker.TriggerIndicator />
        </HeroDatePicker.Trigger>
      </DateField.Suffix>
    </DateField.Group>
    <HeroDatePicker.Popover className="z-50">
      <Calendar aria-label={props['aria-label'] || label}>
        <Calendar.Header>
          <Calendar.YearPickerTrigger>
            <Calendar.YearPickerTriggerHeading />
            <Calendar.YearPickerTriggerIndicator />
          </Calendar.YearPickerTrigger>
          <Calendar.NavButton slot="previous" />
          <Calendar.NavButton slot="next" />
        </Calendar.Header>
        <Calendar.Grid>
          <Calendar.GridHeader>
            {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
          </Calendar.GridHeader>
          <Calendar.GridBody>
            {(date) => <Calendar.Cell date={date} />}
          </Calendar.GridBody>
        </Calendar.Grid>
        <Calendar.YearPickerGrid>
          <Calendar.YearPickerGridBody>
            {({ year }) => <Calendar.YearPickerCell year={year} />}
          </Calendar.YearPickerGridBody>
        </Calendar.YearPickerGrid>
      </Calendar>
    </HeroDatePicker.Popover>
  </HeroDatePicker>
);

export default DatePicker;
