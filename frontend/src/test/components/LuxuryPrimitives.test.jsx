import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GuestCounter from '../../components/ui/GuestCounter';
import DateRangePicker from '../../components/ui/DateRangePicker';

describe('Dark Luxe primitives', () => {
  it('clamps the guest counter to its bounds and exposes labelled controls', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<GuestCounter value={1} min={1} max={2} onChange={onChange} />);

    expect(screen.getByRole('button', { name: 'Decrease guests' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Increase guests' }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('requires check-out to be after check-in', () => {
    render(<DateRangePicker checkIn="2026-11-22" checkOut="" onCheckInChange={() => {}} onCheckOutChange={() => {}} />);
    expect(screen.getByLabelText('Check-out date')).toHaveAttribute('min', '2026-11-23');
  });
});
