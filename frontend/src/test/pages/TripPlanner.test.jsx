import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TripPlanner from '../../pages/TripPlanner';

const mockNavigate = vi.fn();
const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockGetToken = vi.fn(async () => 'test-token');

vi.mock('../../context/useAppContext', () => ({
  useAppContext: () => ({
    axios: { get: mockGet, post: mockPost, put: mockPut },
    getToken: mockGetToken,
    user: { id: 'user-1', fullName: 'Test Guest' },
    navigate: mockNavigate,
  }),
}));

describe('TripPlanner Redesigned UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockImplementation((url) => {
      if (url === '/api/destinations') {
        return Promise.resolve({
          data: {
            success: true,
            destinations: [
              { _id: 'd1', name: 'Kyoto', country: 'Japan', description: 'Historic temples', featured: true },
              { _id: 'd2', name: 'Kandy', country: 'Sri Lanka', description: 'Cultural capital', featured: false },
            ],
          },
        });
      }
      if (url === '/api/planner/places/search') {
        return Promise.resolve({
          data: {
            success: true,
            results: [
              {
                placeId: 'p1',
                name: 'Kinkaku-ji',
                address: 'Kyoto, Japan',
                category: 'attraction',
                lat: 35.0394,
                lng: 135.7292,
                rating: 4.8,
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { success: true, destinations: [] } });
    });
  });

  const renderPlanner = () =>
    render(
      <MemoryRouter initialEntries={['/plan']}>
        <Routes>
          <Route path="/plan" element={<TripPlanner />} />
        </Routes>
      </MemoryRouter>
    );

  it('renders full-screen map, floating panels, and recommended trips', async () => {
    renderPlanner();

    expect(screen.getByText('Plan Your Trip')).toBeInTheDocument();
    expect(screen.getByText(/Best Route/i)).toBeInTheDocument();
    expect(screen.getByText(/Your 3-Day Itinerary/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Places/i }));
    await waitFor(() => {
      expect(screen.getByText('Kinkaku-ji')).toBeInTheDocument();
    });
    expect(screen.getByText('Recommended Trips')).toBeInTheDocument();

    // Collapse & reopen left floating panel
    fireEvent.click(screen.getByLabelText('Collapse configuration panel'));
    expect(screen.queryByText('Plan Your Trip')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Open trip configuration panel'));
    expect(screen.getByText('Plan Your Trip')).toBeInTheDocument();
  });

  it('adds a popular place into Day 1 itinerary and updates stop count', async () => {
    renderPlanner();

    fireEvent.click(screen.getByRole('button', { name: /Places/i }));
    await waitFor(() => {
      expect(screen.getByLabelText('Add Kinkaku-ji')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Add Kinkaku-ji'));

    expect(screen.getByText('1 planned stop')).toBeInTheDocument();
    expect(screen.getByLabelText('Remove Kinkaku-ji')).toBeInTheDocument();
  });

  it('navigates to /rooms with destination and guests on Book Stay click', async () => {
    renderPlanner();

    fireEvent.click(screen.getByRole('button', { name: /Book Stay/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/rooms?destination=Kyoto&guests=2');
  });
});
