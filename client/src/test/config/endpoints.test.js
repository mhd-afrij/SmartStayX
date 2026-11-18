// Guards against tests/UI drifting onto URLs the server does not expose.
import { describe, it, expect } from 'vitest';
import API_ENDPOINTS, { getEndpoint } from '../../config/endpoints';

describe('booking endpoints', () => {
  it('creates a booking on /book', () => {
    expect(API_ENDPOINTS.bookings.book).toBe('/api/bookings/book');
  });

  it('confirms the real checkout session route', () => {
    expect(API_ENDPOINTS.bookings.confirmCheckout).toBe('/api/bookings/confirm-checkout-session');
  });

  it('passes hotelId as the query param the server reads', () => {
    expect(getEndpoint('bookings', 'hotel', 'hotel-1')).toBe('/api/bookings/hotel?hotelId=hotel-1');
  });

  it('does not expose a self-pay endpoint', () => {
    expect(API_ENDPOINTS.bookings.pay).toBeUndefined();
  });
});
