import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import KpiCards from '../../components/dashboard/KpiCards';
import BookingsTable from '../../components/dashboard/BookingsTable';

const booking = (overrides) => ({
  _id: 'b1',
  guestDisplayName: 'Ava Stone',
  guestEmail: 'ava@example.com',
  checkInDate: '2026-12-02T12:00:00Z',
  checkOutDate: '2026-12-05T12:00:00Z',
  totalPrice: 360,
  status: 'confirmed',
  isPaid: true,
  room: { roomType: 'Suite', roomNumber: '101' },
  ...overrides,
});

describe('owner dashboard primitives', () => {
  it('shows real headline measures and states each window', () => {
    render(
      <KpiCards
        data={{
          totalBookings: 12,
          upcomingBookings: 3,
          cancelledBookings: 1,
          revenue: { month: 4500, today: 200 },
          occupancyPercent: 75,
          occupiedRooms: 15,
          totalRooms: 20,
          avgRating: null,
        }}
        formatPrice={(value) => `$${value}`}
      />
    );

    expect(screen.getByText('$4500')).toBeInTheDocument();
    expect(screen.getByText('Today $200')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('15 of 20 rooms occupied')).toBeInTheDocument();
    expect(screen.getByText('No reviews yet')).toBeInTheDocument();
  });

  it('sorts, filters, and counts the reservation list', async () => {
    const user = userEvent.setup();
    render(
      <BookingsTable
        bookings={[
          booking({ _id: 'b1', guestDisplayName: 'Ava Stone' }),
          booking({ _id: 'b2', guestDisplayName: 'Noah Reed', checkInDate: '2026-12-09T12:00:00Z' }),
        ]}
        formatPrice={(value) => `$${value}`}
      />
    );

    expect(screen.getByText('1–2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /guest/i }));
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('Ava Stone')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search reservations'), 'noah');
    expect(screen.getByText('1–1')).toBeInTheDocument();
    expect(screen.queryByText('Ava Stone')).not.toBeInTheDocument();
  });

  it('explains an empty reservation list instead of showing a blank table', () => {
    render(<BookingsTable bookings={[]} formatPrice={(value) => `$${value}`} />);
    expect(screen.getByText('No reservations yet')).toBeInTheDocument();
  });
});
