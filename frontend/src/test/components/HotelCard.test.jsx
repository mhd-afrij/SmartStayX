import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import HotelCard from '../../components/HotelCard';

const { navigateMock } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
}));

vi.mock('../../context/useAppContext', () => ({
  useAppContext: () => ({
    formatPrice: (value) => `$${value}`,
    navigate: navigateMock,
  }),
}));

const sampleRoom = {
  _id: 'room-1',
  hotelName: 'Hotel Indigo Bali Seminyak Beach',
  roomType: 'Ocean View Suite',
  hotelCity: 'Seminyak, Indonesia',
  pricePerNight: 370,
  maxGuests: 2,
  bedType: 'King Bed',
  sizeSqFt: 620,
  isAvailable: true,
  rating: 4.8,
  reviewCount: 842,
  bestRateGuarantee: true,
  images: ['/img1.jpg', '/img2.jpg', '/img3.jpg'],
  amenities: ['Free WiFi', 'Beach Resort', 'Spa & Wellness', 'Swimming Pool', 'Restaurant'],
};

const renderCard = (props = {}) =>
  render(
    <MemoryRouter>
      <HotelCard room={sampleRoom} {...props} />
    </MemoryRouter>
  );

describe('HotelCard', () => {
  beforeEach(() => {
    localStorage.clear();
    navigateMock.mockReset();
  });

  afterEach(() => cleanup());

  it('renders hotel details, rating, best rate guarantee, and gallery navigation', async () => {
    const user = userEvent.setup();
    renderCard();

    expect(screen.getByText('Hotel Indigo Bali Seminyak Beach')).toBeInTheDocument();
    expect(screen.getByText('Ocean View Suite')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();
    expect(screen.getByText('(842 reviews)')).toBeInTheDocument();
    expect(screen.getByText('Best Rate Guarantee')).toBeInTheDocument();
    expect(screen.getByText('$370')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next room image' }));
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
  });

  it('omits rating and best rate guarantee when not present in data', () => {
    const minimalRoom = {
      _id: 'room-2',
      hotelName: 'City Stay',
      roomType: 'Standard Room',
      pricePerNight: 120,
      isAvailable: false,
      images: ['/only.jpg'],
      amenities: ['Free WiFi'],
    };

    render(
      <MemoryRouter>
        <HotelCard room={minimalRoom} />
      </MemoryRouter>
    );

    expect(screen.getByText('Booked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unavailable' })).toBeDisabled();
    expect(screen.queryByText('Best Rate Guarantee')).not.toBeInTheDocument();
    expect(screen.queryByText(/reviews/i)).not.toBeInTheDocument();
  });

  it('expands amenities with +N More and toggles wishlist state', async () => {
    const user = userEvent.setup();
    const onBook = vi.fn();
    renderCard({ onBook });

    expect(screen.queryByText('Swimming Pool')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /\+2 More/i }));
    expect(screen.getByText('Swimming Pool')).toBeInTheDocument();

    const favBtn = screen.getByRole('button', { name: /Save Ocean View Suite to wishlist/i });
    await user.click(favBtn);
    expect(favBtn).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('smartstayx_wishlist'))).toContain('room-1');

    await user.click(screen.getByRole('button', { name: /Book Now/i }));
    expect(onBook).toHaveBeenCalledWith(sampleRoom);
  });
});
