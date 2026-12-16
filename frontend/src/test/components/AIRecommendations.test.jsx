import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AIRecommendations from '../../components/AIRecommendations';

const { context } = vi.hoisted(() => ({
  context: {
    rooms: [],
    user: null,
    getToken: vi.fn(),
    axios: { get: vi.fn() },
    formatPrice: (value) => `$${value}`,
  },
}));

vi.mock('../../context/useAppContext', () => ({
  useAppContext: () => context,
}));

// jsdom has no IntersectionObserver; framer-motion's whileInView needs one to mount.
vi.stubGlobal('IntersectionObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

const rooms = [
  {
    _id: 'room-1',
    roomType: 'Garden Suite',
    pricePerNight: 120,
    images: ['https://example.com/garden.jpg'],
    hotel: { name: 'Hotel Lumiere', city: 'Paris' },
  },
];

const renderSection = () => render(
  <MemoryRouter>
    <AIRecommendations />
  </MemoryRouter>
);

describe('AI recommendations', () => {
  beforeEach(() => {
    context.rooms = rooms;
    context.user = null;
    context.axios = { get: vi.fn() };
    context.getToken = vi.fn().mockResolvedValue('mock-token');
  });
  afterEach(cleanup);

  it('shows curated rooms without calling the personal API for guests', () => {
    renderSection();

    expect(screen.getByText('AI-curated picks')).toBeInTheDocument();
    expect(screen.getByText('Garden Suite')).toBeInTheDocument();
    expect(context.axios.get).not.toHaveBeenCalled();
  });

  it('uses signed-in recommendations and renders their reason', async () => {
    context.user = { id: 'user-1' };
    context.axios.get.mockResolvedValue({
      data: {
        success: true,
        rooms: [{ ...rooms[0], recommendationReason: ['Matches your destination interests'] }],
      },
    });

    renderSection();

    expect(await screen.findByText('Matches your destination interests')).toBeInTheDocument();
    expect(screen.getByText('Personalised for you')).toBeInTheDocument();
    expect(context.axios.get).toHaveBeenCalledWith('/api/recommendations/user', {
      params: { limit: 3 },
      headers: { Authorization: 'Bearer mock-token' },
    });
  });

  it('falls back to curated rooms when the personal API fails', async () => {
    context.user = { id: 'user-1' };
    context.axios.get.mockRejectedValue(new Error('unauthorised'));

    renderSection();

    expect(await screen.findByText('Garden Suite')).toBeInTheDocument();
    expect(screen.getByText('AI-curated picks')).toBeInTheDocument();
  });
});
