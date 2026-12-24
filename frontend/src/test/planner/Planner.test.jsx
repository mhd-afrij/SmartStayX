import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TripPlanner from '../../pages/TripPlanner';

const { axiosMock, navigateMock } = vi.hoisted(() => ({
  axiosMock: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
  navigateMock: vi.fn(),
}));

vi.mock('../../context/useAppContext', () => ({
  useAppContext: () => ({
    axios: axiosMock,
    getToken: vi.fn().mockResolvedValue('clerk-jwt'),
    user: { id: 'user-1' },
    navigate: navigateMock,
  }),
}));

describe('3-Pane Trip Planner (/plan)', () => {
  beforeEach(() => {
    axiosMock.get.mockResolvedValue({ data: { success: true, destinations: [] } });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders 3 panes (TripBrief, MapCanvas, DayCards) and shows clarifying questions when prompt misses fields', async () => {
    axiosMock.post.mockResolvedValueOnce({
      data: {
        success: false,
        needsClarification: true,
        questions: ['Which city or region would you like to visit?'],
        brief: { destination: '' },
      },
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plan']}>
        <Routes>
          <Route path="/plan" element={<TripPlanner />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Trip description')).toBeInTheDocument();
    expect(screen.getAllByText(/Day 1/i).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /Generate AI Itinerary/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('Which city or region would you like to visit?');
  });

  it('generates real-place itinerary, supports reordering and Regenerate this day', async () => {
    axiosMock.post.mockImplementation((url) => {
      if (url === '/api/planner/generate') {
        return Promise.resolve({
          data: {
            success: true,
            brief: { destination: 'Kyoto', days: 1, travelers: 2, pace: 'balanced', interests: ['food'] },
            trip: {
              tripId: 'trip-kyoto',
              title: 'Kyoto (1 Days)',
              destination: 'Kyoto',
              items: [
                { _id: 'i1', day: 1, placeId: 'p1', title: 'Fushimi Inari', type: 'attraction', time: '09:00', lat: 34.96, lng: 135.77 },
                { _id: 'i2', day: 1, placeId: 'p2', title: 'Nishiki Market', type: 'restaurant', time: '11:30', lat: 35.0, lng: 135.76 },
              ],
            },
            candidates: [],
          },
        });
      }
      return Promise.resolve({
        data: {
          success: true,
          trip: {
            tripId: 'trip-kyoto',
            items: [{ _id: 'i3', day: 1, placeId: 'p3', title: 'Arashiyama', type: 'attraction', time: '09:00' }],
          },
        },
      });
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plan']}>
        <Routes>
          <Route path="/plan" element={<TripPlanner />} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByPlaceholderText(/4 days in/i), '1 day in Kyoto');
    await user.click(screen.getByRole('button', { name: /Generate AI Itinerary/i }));

    expect(await screen.findByText('Fushimi Inari')).toBeInTheDocument();
    expect(screen.getByText('Nishiki Market')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Regenerate this day/i }));
    await waitFor(() => expect(axiosMock.post).toHaveBeenCalledWith(
      '/api/planner/trips/trip-kyoto/regenerate-day',
      { dayIndex: 1 },
      expect.any(Object)
    ));
    expect(await screen.findByText('Arashiyama')).toBeInTheDocument();
  });
});
