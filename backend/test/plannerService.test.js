import test from 'node:test';
import assert from 'node:assert/strict';
import plannerRouter from '../routes/plannerRoutes.js';
import {
  parseTripBrief,
  generateItineraryFromCandidates,
  validateGeneratedAgainstCandidates,
  regenerateDayPreservingPinned,
} from '../services/planner/plannerService.js';

test('parseTripBrief extracts destination, days, party size, interests, and pace', () => {
  const brief = parseTripBrief('4 days in Kyoto with my partner, food and temples, mid-budget');
  assert.equal(brief.destination, 'Kyoto');
  assert.equal(brief.days, 4);
  assert.equal(brief.travelers, 2);
  assert.equal(brief.budgetTier, 'mid');
  assert.ok(brief.interests.includes('food'));
  assert.ok(brief.interests.includes('temples'));
  assert.deepEqual(brief.missingFields, []);
});

test('parseTripBrief returns clarifying questions instead of guessing when destination or days missing', () => {
  const brief = parseTripBrief('I want a relaxing beach holiday');
  assert.ok(brief.missingFields.includes('destination'));
  assert.ok(brief.missingFields.includes('days'));
  assert.ok(brief.questions.length >= 2);
});

test('validateGeneratedAgainstCandidates drops any hallucinated placeId not in candidates', () => {
  const candidates = [
    { placeId: 'p1', name: 'Fushimi Inari', category: 'attraction', lat: 34.9671, lng: 135.7727 },
    { placeId: 'p2', name: 'Nishiki Market', category: 'restaurant', lat: 35.005, lng: 135.7649 },
  ];
  const generated = generateItineraryFromCandidates({ days: 1, pace: 'balanced' }, candidates);
  assert.equal(generated.length, 2);

  const mixed = [...generated, { day: 1, placeId: 'fake-llm-id', title: 'Invented Place' }];
  const validated = validateGeneratedAgainstCandidates(mixed, candidates);
  assert.equal(validated.length, 2);
  assert.equal(validated.some((i) => i.placeId === 'fake-llm-id'), false);
});

test('regenerateDayPreservingPinned keeps user-pinned items and other days untouched', () => {
  const existing = [
    { day: 1, placeId: 'p1', title: 'Kiyomizu', time: '09:00', source: 'ai' },
    { day: 2, placeId: 'p2', title: 'User Pin', time: '10:00', source: 'user' },
    { day: 2, placeId: 'p3', title: 'Old AI Stop', time: '14:00', source: 'ai' },
  ];
  const candidates = [
    { placeId: 'p4', name: 'Arashiyama', category: 'attraction', lat: 35.0094, lng: 135.6668 },
  ];
  const updated = regenerateDayPreservingPinned(existing, 2, candidates, 'relaxed');
  assert.ok(updated.some((i) => i.day === 1 && i.placeId === 'p1'));
  assert.ok(updated.some((i) => i.day === 2 && i.placeId === 'p2' && i.source === 'user'));
  assert.equal(updated.some((i) => i.placeId === 'p3'), false);
  assert.ok(updated.some((i) => i.day === 2 && i.placeId === 'p4'));
});

test('plannerRoutes protects write/AI routes while keeping shared trip read-only route public', () => {
  const protectedPaths = ['/brief/parse', '/generate', '/trips/:tripId/regenerate-day', '/trips/:tripId/share'];
  const stack = plannerRouter.stack.filter((l) => l.route);
  for (const path of protectedPaths) {
    const layer = stack.find((l) => l.route.path === path);
    assert.ok(layer, `Missing route ${path}`);
    assert.ok(layer.route.stack.some((s) => s.name === 'protect'), `Missing protect on ${path}`);
  }
  const shared = stack.find((l) => l.route.path === '/shared/:shareToken');
  assert.ok(shared);
  assert.equal(shared.route.stack.some((s) => s.name === 'protect'), false);
});
