// operations.test.js — guards for the owner operations cockpit.
// Pure math and validation are exercised directly; ownership boundaries are source-guarded
// in the same style as the existing route/booking integrity tests.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { summarise, csvRows } from '../controllers/reportsController.js'
import operationsValidators from '../validators/operationsValidators.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = (file) => readFileSync(path.join(root, file), 'utf8')

const DAY = 24 * 3600 * 1000
const start = new Date('2026-06-01T00:00:00.000Z')
const end = new Date('2026-06-02T23:59:59.999Z')
const booking = (overrides = {}) => ({
  checkInDate: new Date('2026-06-01T12:00:00.000Z'),
  checkOutDate: new Date('2026-06-03T11:00:00.000Z'),
  status: 'confirmed',
  isPaid: true,
  totalPrice: 200,
  refundStatus: 'none',
  ...overrides,
})

test('report maths derive occupancy, ADR, RevPAR and conversion from paid stays', () => {
  const summary = summarise({
    bookings: [booking(), booking({ status: 'cancelled', isPaid: false }), booking({ status: 'checked_out', isPaid: true, totalPrice: 100 })],
    roomCount: 2, start, end, days: 2,
  })
  assert.equal(summary.totalBookings, 3)
  assert.equal(summary.revenue, 300)
  assert.equal(summary.occupiedRoomNights, 4)
  assert.equal(summary.availableRoomNights, 4)
  assert.equal(summary.occupancyPercent, 100)
  assert.equal(summary.averageDailyRate, 75)
  assert.equal(summary.revpar, 75)
  assert.equal(summary.cancellationRatePercent, 33.33)
  assert.deepEqual(summary.revenueTrends, [{ date: '2026-06-01', revenue: 300 }])
})

test('unpaid and closed bookings never count as revenue', () => {
  const summary = summarise({
    bookings: [
      booking({ isPaid: false }),
      booking({ status: 'expired' }),
      booking({ status: 'cancelled' }),
      booking({ checkInDate: new Date(start.getTime() - 5 * DAY), checkOutDate: new Date(start.getTime() - 3 * DAY) }),
    ],
    roomCount: 1, start, end, days: 2,
  })
  assert.equal(summary.revenue, 0)
  assert.equal(summary.averageDailyRate, 0)
  assert.equal(summary.revpar, 0)
})

test('tax report rows stay separate from net revenue', () => {
  const summary = summarise({ bookings: [booking()], roomCount: 1, start, end, days: 2, taxRate: 0.1 })
  const rows = csvRows('tax', summary)
  assert.deepEqual(rows.map((row) => row.metric), ['Taxable revenue', 'Tax rate', 'Tax collected', 'Net revenue'])
  assert.equal(rows[2].value, 20)
  assert.equal(rows[3].value, 180)
})

test('pricing validator bounds every owner rule', () => {
  const valid = { hotelId: 'a'.repeat(24), weekendSurcharge: 0.15, seasonalOverrides: [{ name: 'summer', start: '06-01', end: '08-31', multiplier: 1.2 }] }
  assert.equal(operationsValidators.pricingBody.safeParse(valid).success, true)
  assert.equal(operationsValidators.pricingBody.safeParse({ ...valid, hotelId: 'bad' }).success, false)
  assert.equal(operationsValidators.pricingBody.safeParse({ ...valid, weekendSurcharge: 5 }).success, false)
  assert.equal(operationsValidators.pricingBody.safeParse({ ...valid, seasonalOverrides: [{ name: 'x', start: 'Jun 1', end: '08-31', multiplier: 1 }] }).success, false)
  assert.equal(operationsValidators.pricingBody.safeParse({ ...valid, earlyBirdDiscount: -0.1 }).success, false)
})

test('housekeeping and walk-in validators reject unknown states and bad ids', () => {
  assert.equal(operationsValidators.housekeepingStatusBody.safeParse({ status: 'ready' }).success, true)
  assert.equal(operationsValidators.housekeepingStatusBody.safeParse({ status: 'unknown' }).success, false)
  assert.equal(operationsValidators.assignRoomBody.safeParse({ bookingId: 'x', roomId: 'a'.repeat(24) }).success, false)
  assert.equal(operationsValidators.walkInBody.safeParse({ hotelId: 'x', roomId: 'a'.repeat(24), guestName: 'A', checkInDate: '2026-06-01', checkOutDate: '2026-06-02' }).success, false)
})

test('every operations route enforces authentication and role-based guards', () => {
  const routes = source('routes/operationsRoutes.js')
  assert.match(routes, /const frontDeskStaff = \[\s*protect,\s*requireActiveAccount,\s*authorizeRoles\(/, 'frontDeskStaff guard bundle must be defined')
  assert.match(routes, /const housekeepingStaff = \[\s*protect,\s*requireActiveAccount,\s*authorizeRoles\(/, 'housekeepingStaff guard bundle must be defined')
  assert.match(routes, /const managerOrOwner = \[\s*protect,\s*requireActiveAccount,\s*authorizeRoles\(/, 'managerOrOwner guard bundle must be defined')
  const declarations = routes.split('\n').filter((line) => line.includes('operationsRouter.'))
  assert.ok(declarations.length >= 14, 'all cockpit endpoints must be registered')
  for (const line of declarations) {
    assert.match(line, /\.\.\.(frontDeskStaff|housekeepingStaff|managerOrOwner)/, 'route must use an authentication + role guard bundle')
  }
})

test('room assignment always passes an availability check', () => {
  const service = source('services/frontDeskService.js')
  assert.ok(service.includes('assertRoomAssignable'), 'shared availability gate must exist')
  assert.ok(service.includes('await assertRoomAssignable('), 'walk-in and assignment must use the gate')
  assert.ok(service.includes('room.maxGuests'), 'capacity gate must be enforced')
  const controller = source('controllers/frontDeskController.js')
  assert.ok(controller.includes('resolveHotelFilter('), 'front desk reads must be hotel-scoped')
  assert.ok(controller.includes('status === BOOKING_STATUS.CHECKED_IN'), 'status updates must recognise check-in')
  assert.ok(controller.includes('frontDeskService.assertRoomAssignable('), 'generic check-in must also validate availability')
})

test('reports and pricing stay inside the owner boundary', () => {
  for (const file of ['controllers/reportsController.js', 'controllers/pricingController.js', 'controllers/housekeepingController.js']) {
    const code = source(file)
    assert.match(code, /req\.user\?\._id/, `${file} must identify the owner`)
    assert.match(code, /resolveHotelFilter|getOwnedHotelIds|ownsRoom|owner: ownerId/, `${file} must scope by ownership`)
  }
  const pricing = source('controllers/pricingController.js')
  assert.ok(!pricing.includes('Hotel.findById('), 'a requested hotel must be matched with its owner, not fetched blindly')
})

test('pay-at-hotel check-in and payment settlement preserve checked-in status', () => {
  assert.equal(operationsValidators.bookingActionBody.safeParse({ bookingId: 'a'.repeat(24) }).success, true)
  assert.equal(operationsValidators.bookingActionBody.safeParse({ bookingId: 'a'.repeat(24), markPaid: true }).success, true)
  assert.equal(operationsValidators.bookingActionBody.safeParse({ bookingId: 'a'.repeat(24), markPaid: 'yes' }).success, false)

  const bookingCtrl = source('controllers/bookingController.js')
  assert.ok(
    bookingCtrl.includes('if ([BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED].includes(booking.status))'),
    'updateOwnerBookingPayment must preserve checked_in and checked_out statuses'
  )

  const frontDeskSvc = source('services/frontDeskService.js')
  assert.ok(frontDeskSvc.includes('markPaid = false'), 'checkIn must support optional markPaid')
  assert.ok(frontDeskSvc.includes("reason: 'pay_at_hotel_checkin'"), 'atomic pay-at-hotel check-in must record financial audit')
  assert.ok(frontDeskSvc.includes('notifyPaymentReceived(booking)'), 'atomic pay-at-hotel check-in must notify guest')
})

test('hotel registration and update persist wizard metadata fields', () => {
  const hotelModel = source('models/Hotel.js')
  assert.ok(hotelModel.includes('amenities:'), 'Hotel schema must store amenities')
  assert.ok(hotelModel.includes('isActive:'), 'Hotel schema must store isActive')

  const hotelCtrl = source('controllers/hotelController.js')
  assert.ok(hotelCtrl.includes('extractHotelMetadata'), 'hotelController must extract wizard metadata')
  assert.ok(hotelCtrl.includes('meta.operationalSettings'), 'updateOwnerHotel must persist operationalSettings')

  const hotelRoutes = source('routes/hotelRoutes.js')
  assert.match(hotelRoutes, /hotelRouter\.post\("\/",.*upload\.single\("image"\).*registerHotel/, 'POST /api/hotels must accept optional cover image upload')
})
