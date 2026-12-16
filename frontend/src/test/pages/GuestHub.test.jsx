import { describe, it, expect } from 'vitest';
import { classifyBookings, getPricing } from '../../utils/guestHubHelpers';

const now = new Date('2026-11-22T12:00:00Z');
const booking = (overrides) => ({
  checkInDate: '2026-12-01T14:00:00Z',
  checkOutDate: '2026-12-05T11:00:00Z',
  status: 'confirmed',
  totalPrice: 360,
  ...overrides,
});

describe('guest reservation grouping', () => {
  it('separates upcoming, in-progress, completed and cancelled stays', () => {
    const groups = classifyBookings([
      booking({}),
      booking({ status: 'checked_in' }),
      booking({ status: 'checked_out' }),
      booking({ status: 'cancelled' }),
      booking({ status: 'expired' }),
    ], now);

    expect(groups.upcoming).toHaveLength(1);
    expect(groups.current).toHaveLength(1);
    expect(groups.completed).toHaveLength(1);
    expect(groups.cancelled).toHaveLength(2);
  });

  it('groups by dates when status is stale', () => {
    const groups = classifyBookings([
      booking({ checkInDate: '2026-11-20T14:00:00Z', checkOutDate: '2026-11-25T11:00:00Z' }),
      booking({ checkInDate: '2026-11-10T14:00:00Z', checkOutDate: '2026-11-15T11:00:00Z' }),
    ], now);
    expect(groups.current).toHaveLength(1);
    expect(groups.completed).toHaveLength(1);
  });
});

describe('guest invoice pricing', () => {
  it('derives a breakdown from persisted booking fields', () => {
    const pricing = getPricing(booking({
      nights: 4,
      basePricePerNight: 100,
      dynamicPricePerNight: 90,
      priceMultiplier: 0.9,
    }));
    expect(pricing.baseTotal).toBe(400);
    expect(pricing.surgeAmount).toBe(-40);
    expect(pricing.multiplier).toBe(0.9);
  });
});
