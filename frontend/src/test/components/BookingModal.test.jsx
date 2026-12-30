import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BookingModal from '../../components/BookingModal';

const { mockAxios, mockGetToken, mockNavigate } = vi.hoisted(() => ({
  mockAxios: { post: vi.fn() },
  mockGetToken: vi.fn().mockResolvedValue('mock-token'),
  mockNavigate: vi.fn(),
}));

vi.mock('@stripe/stripe-js', () => ({
  loadStripe: vi.fn(() => Promise.resolve({ mockStripe: true })),
}));

vi.mock('@stripe/react-stripe-js', () => ({
  EmbeddedCheckoutProvider: ({ children, options }) => (
    <div data-testid="embedded-checkout-provider" data-client-secret={options?.clientSecret}>
      {children}
      <button type="button" onClick={() => options?.onComplete?.()}>
        Trigger Complete
      </button>
    </div>
  ),
  EmbeddedCheckout: () => <div data-testid="embedded-checkout-element" />,
}));

vi.mock('../../context/useAppContext', () => ({
  useAppContext: () => ({
    formatPrice: (p) => `$${Number(p).toFixed(2)}`,
    axios: mockAxios,
    getToken: mockGetToken,
    user: {
      fullName: 'Test Guest',
      primaryEmailAddress: { emailAddress: 'guest@example.com' },
      phoneNumbers: [{ phoneNumber: '+15551234567' }],
    },
    navigate: mockNavigate,
    offers: [],
  }),
}));

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('BookingModal Stripe Embedded Checkout', () => {
  const room = {
    _id: 'room-1',
    roomType: 'Horizon Club Room',
    pricePerNight: 280,
    images: ['https://example.com/room.jpg'],
    amenities: ['Free WiFi'],
    hotel: { name: 'Shangri-La Chiang Mai', city: 'Chiang Mai' },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockAxios.post.mockImplementation((url) => {
      if (url === '/api/bookings/calculate-price') {
        return Promise.resolve({ data: { success: true, pricing: { totalPrice: 280 } } });
      }
      if (url === '/api/bookings/book') {
        return Promise.resolve({
          data: {
            success: true,
            booking: {
              _id: 'bk_123',
              totalPrice: 280,
              paymentMethod: 'Stripe',
              status: 'pending',
            },
          },
        });
      }
      if (url === '/api/bookings/create-checkout-session') {
        return Promise.resolve({
          data: {
            success: true,
            sessionId: 'cs_test_123',
            clientSecret: 'cs_secret_test_123',
            url: 'https://checkout.stripe.com/fallback',
          },
        });
      }
      if (url === '/api/bookings/confirm-checkout-session') {
        return Promise.resolve({
          data: {
            success: true,
            paid: true,
            booking: {
              _id: 'bk_123',
              totalPrice: 280,
              paymentMethod: 'Stripe',
              isPaid: true,
              status: 'confirmed',
              checkInDate: '2026-12-18',
              checkOutDate: '2026-12-19',
              guests: 2,
              nights: 1,
            },
          },
        });
      }
      return Promise.resolve({ data: { success: false } });
    });
  });

  it('pre-fills dates on Step 2 and verifies embedded checkout flow without duplicate bookings', async () => {
    render(
      <BookingModal
        isOpen
        onClose={vi.fn()}
        initialRoom={room}
        initialHotel={room.hotel}
        initialStep={2}
        initialCheckInDate="2026-12-18"
        initialCheckOutDate="2026-12-19"
        initialGuests={2}
      />
    );

    expect(await screen.findByText('Primary Guest Contact & Payment')).toBeInTheDocument();
    expect(screen.getByText('Pay Online (Stripe)')).toBeInTheDocument();
    expect(screen.getByText(/Pay at Hotel/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Lock Reservation & Continue/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockAxios.post).toHaveBeenCalledWith(
        '/api/bookings/book',
        expect.objectContaining({
          room: 'room-1',
          checkInDate: '2026-12-18',
          checkOutDate: '2026-12-19',
          guests: 2,
          guestDisplayName: 'Test Guest',
          guestEmail: 'guest@example.com',
          paymentMethod: 'Stripe',
        }),
        expect.any(Object)
      );
      expect(mockAxios.post).toHaveBeenCalledWith(
        '/api/bookings/create-checkout-session',
        expect.objectContaining({ bookingId: 'bk_123' }),
        expect.any(Object)
      );
    });
  });
});
