import React from 'react';
import { DatePicker as HeroDatePicker, DateField, Label, Calendar } from '@heroui/react';

// DatePicker — controlled date picker.
// value: @internationalized/date CalendarDate | null, onChange: (CalendarDate | null) => void.
const DatePicker = ({ value, onChange, minValue, label, ...props }) => (
  <HeroDatePicker {...props} value={value} minValue={minValue} onChange={onChange}>
    {label ? <Label>{label}</Label> : null}
    <DateField.Root>
      <DateField.Group fullWidth>
        <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
        <DateField.Suffix>
          <HeroDatePicker.Trigger>
            <HeroDatePicker.TriggerIndicator />
          </HeroDatePicker.Trigger>
        </DateField.Suffix>
      </DateField.Group>
    </DateField.Root>
    <HeroDatePicker.Popover>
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
          <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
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
