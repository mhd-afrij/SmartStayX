import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TripPlanner from '../../pages/TripPlanner';

const { axiosMock } = vi.hoisted(() => ({ axiosMock: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

vi.mock('../../context/useAppContext', () => ({
  useAppContext: () => ({
    formatPrice: (value) => `$${value}`,
    navigate: vi.fn(),
    user: { id: 'guest-1' },
    getToken: vi.fn().mockResolvedValue('mock-token'),
    axios: axiosMock,
    selectedLanguage: 'en',
  }),
}));

vi.mock('../../components/tripPlanner/DestinationsGrid', () => ({ default: () => <div>Destinations</div> }));
vi.mock('../../components/tripPlanner/HotelPicker', () => ({ default: () => <div>Hotels</div> }));
vi.mock('../../components/tripPlanner/ItineraryTimeline', () => ({
  default: ({ items }) => <div data-testid="timeline">{(items || []).map((item) => item.title).join(',')}</div>,
}));

const savedTrip = {
  tripId: 'trip-1',
  destination: 'Paris',
  items: [
    { _id: 'i1', day: 1, date: '2026-12-01', time: '09:00', title: 'Louvre', type: 'attraction' },
  ],
};

describe('Trip planner backend wiring', () => {
  beforeEach(() => {
    axiosMock.get.mockImplementation((url) => {
      if (String(url).endsWith('/list')) return Promise.resolve({ data: { success: true, itineraries: [savedTrip] } });
      if (String(url).includes('/places/')) return Promise.resolve({ data: { success: true, attractions: [], restaurants: [] } });
      return Promise.resolve({ data: { success: true, itinerary: savedTrip } });
    });
    axiosMock.post.mockResolvedValue({ data: { success: true, itinerary: savedTrip } });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('generates through the itinerary API and renders the returned items instead of local mock data', async () => {
    const user = userEvent.setup();
    render(<TripPlanner />);

    await user.click(screen.getByRole('button', { name: /2\. Stay/ }));
    await user.click(screen.getByRole('button', { name: /Generate Complete Plan/ }));

    await waitFor(() => expect(axiosMock.post).toHaveBeenCalledWith(
      '/api/itinerary/generate',
      expect.objectContaining({ destination: 'Paris', days: expect.any(Number) }),
      expect.any(Object)
    ));
    expect(await screen.findByTestId('timeline')).toHaveTextContent('Louvre');
  });

  it('surfaces unavailable destination data instead of faking success', async () => {
    axiosMock.post.mockResolvedValue({ data: { success: false, message: 'Destination data is unavailable' } });
    const user = userEvent.setup();
    render(<TripPlanner />);

    await user.click(screen.getByRole('button', { name: /2\. Stay/ }));
    await user.click(screen.getByRole('button', { name: /Generate Complete Plan/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Destination data is unavailable');
    expect(screen.queryByTestId('timeline')).not.toBeInTheDocument();
  });
});
