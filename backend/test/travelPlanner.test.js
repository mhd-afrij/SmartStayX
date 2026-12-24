import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import travelRouter from '../routes/travelRoutes.js';
import TripItinerary from '../models/TripItinerary.js';
import Attraction from '../models/Attraction.js';
import TravelConversation from '../models/TravelConversation.js';
import SavedPlace from '../models/SavedPlace.js';
import { getTravelRoutes } from '../controllers/travelController.js';

test('travel models enforce required fields and validation enums', () => {
  const trip = new TripItinerary({
    user: 'user_123',
    tripId: 'trip-kandy-1',
    destination: 'Kandy',
    budget: { total: 100000, currency: 'LKR' },
    items: [{ type: 'attraction', title: 'Temple of the Tooth', day: 1, estimatedCost: 2000, verificationStatus: 'verified' }],
  });
  assert.equal(trip.validateSync(), undefined);

  const badTrip = new TripItinerary({
    user: 'user_123',
    tripId: 'trip-bad',
    status: 'invalid_status',
  });
  assert.ok(badTrip.validateSync());

  const att = new Attraction({ name: 'Peradeniya Garden', destination: 'Kandy', coordinates: { lat: 7.26, lng: 80.59 } });
  assert.equal(att.validateSync(), undefined);

  const conv = new TravelConversation({ userId: 'user_123', tripId: 'trip-kandy-1', messages: [{ role: 'user', content: 'Relax day 1' }] });
  assert.equal(conv.validateSync(), undefined);

  const saved = new SavedPlace({ userId: 'user_123', title: 'Galle Fort', destination: 'Galle' });
  assert.equal(saved.validateSync(), undefined);
});

test('travelRoutes protects every endpoint with Clerk middleware', () => {
  const app = express();
  app.use('/api/travel', travelRouter);
  const stack = travelRouter.stack.filter((layer) => layer.route);
  assert.ok(stack.length >= 12);
  stack.forEach((layer) => {
    const names = layer.route.stack.map((s) => s.name);
    assert.ok(names.includes('protect'), `Missing protect on ${layer.route.path}`);
  });
});

test('getTravelRoutes returns deterministic Haversine estimate', async () => {
  let payload = null;
  const req = { query: { fromLat: '7.2906', fromLng: '80.6337', toLat: '7.2686', toLng: '80.5967', mode: 'drive' } };
  const res = {
    json: (data) => { payload = data; },
    status: () => ({ json: (data) => { payload = data; } }),
  };
  await getTravelRoutes(req, res);
  assert.equal(payload.success, true);
  assert.ok(payload.distanceKm > 3 && payload.distanceKm < 6);
  assert.ok(payload.durationMinutes >= 5);
  assert.equal(payload.isEstimate, true);
});
