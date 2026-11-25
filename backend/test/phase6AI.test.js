// Phase 6 guards: rule-first concierge, real-place itineraries, server-only AI keys.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { detectIntent, buildRuleReply, extractStayCriteria, sanitizeStay, getCopy } from '../services/conciergeService.js'
import { orderByProximity, buildItineraryItems, toStoredItem } from '../services/itineraryPlanner.js'
import { completeChat, normalizeLocale } from '../services/aiService.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repo = path.resolve(root, '..')
const source = (file) => readFileSync(path.join(root, file), 'utf8')

test('concierge intents are classified without a network call', () => {
  assert.equal(detectIntent('what is my booking status'), 'booking_status')
  assert.equal(detectIntent('can I get a refund'), 'cancellation')
  assert.equal(detectIntent('show me available rooms in Paris'), 'hotel_search')
  assert.equal(detectIntent('how do I pay by card'), 'payment')
  assert.equal(detectIntent('why does pricing change'), 'general')
})

test('rule replies are instant, localized and never expose guest identifiers', () => {
  const reply = buildRuleReply({ intent: 'cancellation', context: {}, locale: 'ar' })
  assert.ok(reply.includes('إلغاء'))
  assert.ok(!reply.includes('@'))
  assert.equal(getCopy('xx'), getCopy('en'))
  assert.equal(normalizeLocale('ZH'), 'zh')
})

test('stay criteria parsing and stay sanitization keep only public catalogue data', () => {
  const criteria = extractStayCriteria('Do you have rooms in Kyoto on 2026-12-01 2026-12-05?')
  assert.equal(criteria.city, 'Kyoto')
  assert.equal(criteria.checkInDate, '2026-12-01')
  assert.equal(criteria.checkOutDate, '2026-12-05')

  const stay = sanitizeStay({
    room: { _id: 'r1', hotelCity: 'Kyoto', roomType: 'Suite', pricePerNight: 300, amenities: ['wifi', 'spa', 'gym', 'pool'], images: [] },
    hotel: { _id: 'h1', name: 'Aoi House', city: 'Kyoto', currency: 'USD', image: '' },
  })
  assert.deepEqual(Object.keys(stay).sort(), [
    'amenities', 'city', 'currency', 'hotelId', 'hotelName', 'image', 'pricePerNight', 'roomId', 'roomType',
  ].sort())
  assert.equal(stay.amenities.length, 3)
})

test('planner orders stops geographically and assigns realistic day times', () => {
  const ordered = orderByProximity([
    { title: 'Far', lat: 10, lng: 10, rating: 4 },
    { title: 'Near', lat: 0.01, lng: 0.01, rating: 4.5 },
    { title: 'Mid', lat: 1, lng: 1, rating: 4.2 },
  ])
  assert.deepEqual(ordered.map((p) => p.title), ['Near', 'Mid', 'Far'])

  const items = buildItineraryItems({
    attractions: [
      { name: 'Museum', lat: 48.86, lng: 2.35, rating: 4.7 },
      { name: 'Gardens', lat: 48.87, lng: 2.36, rating: 4.5 },
      { name: 'Tower', lat: 48.84, lng: 2.29, rating: 4.4 },
    ],
    restaurants: [
      { name: 'Bistro', lat: 48.86, lng: 2.34, rating: 4.8 },
      { name: 'Trattoria', lat: 48.85, lng: 2.33, rating: 4.6 },
      { name: 'Cafe Lumiere', lat: 48.87, lng: 2.35, rating: 4.5 },
      { name: 'Maison Noire', lat: 48.84, lng: 2.30, rating: 4.4 },
    ],
    days: 2,
    startDate: '2026-12-01',
  })

  assert.ok(items.length > 0)
  assert.ok(items.length <= 10)
  assert.deepEqual([...new Set(items.map((i) => i.title))].sort(),
    ['Bistro', 'Cafe Lumiere', 'Gardens', 'Maison Noire', 'Museum', 'Tower', 'Trattoria'].sort(), 'no invented places')
  assert.ok(items.every((i) => /^\d{2}:\d{2}$/.test(i.time)))
  assert.ok(items.every((i) => i.day >= 1 && i.day <= 2))
  assert.equal(items.find((i) => i.slot === 'lunch')?.time, '13:00')
  assert.equal(items.find((i) => i.slot === 'evening')?.time, '19:00')
  assert.equal(items[0].date, '2026-12-01')
  assert.equal(items.find((i) => i.day === 2)?.date, '2026-12-02')
})

test('stored items drop invalid coordinates and cap free text', () => {
  const stored = toStoredItem({ title: 'Place', type: 'attraction', lat: '', lng: null, notes: 'x'.repeat(900) })
  assert.equal('lat' in stored, false)
  assert.equal('lng' in stored, false)
  assert.equal(stored.notes.length, 500)
})

test('AI calls are inert when the server key is absent', async () => {
  const previous = process.env.OPENAI_API_KEY
  delete process.env.OPENAI_API_KEY
  assert.equal(await completeChat({ system: 'test', userMessage: 'hello' }), null)
  if (previous !== undefined) process.env.OPENAI_API_KEY = previous
})

test('all itinerary routes stay authenticated and no OpenAI key reaches the client', () => {
  const routes = source('routes/itineraryRoutes.js')
  for (const declaration of [
    "itineraryRouter.get('/', protect",
    "itineraryRouter.get('/list', protect",
    "itineraryRouter.post('/generate', protect",
    "itineraryRouter.post('/', protect",
    "itineraryRouter.put('/:tripId', protect",
    "itineraryRouter.delete('/:tripId/items/:itemId', protect",
    "itineraryRouter.delete('/:tripId', protect",
  ]) {
    assert.ok(routes.includes(declaration), `missing protect on: ${declaration}`)
  }

  const clientFiles = [
    'frontend/src/components/ChatBot.jsx',
    'frontend/src/pages/TripPlanner.jsx',
    'frontend/src/components/tripPlanner/ItineraryTimeline.jsx',
  ]
  for (const file of clientFiles) {
    const text = readFileSync(path.join(repo, file), 'utf8')
    assert.ok(!/OPENAI_API_KEY|sk-proj-|sk-[A-Za-z0-9]{20}/.test(text), `${file} must not contain API keys`)
  }

  const chat = source('controllers/chatController.js')
  assert.ok(chat.includes('{ _id: conversationId, guest: userId }'), 'support writes must stay scoped to the owning guest')
})
