import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getAccessibleHotelIds, canAccessHotel } from '../utils/tenantAccess.js'

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')

test('SUPER_ADMIN is unrestricted, guests get no hotel access', async () => {
  assert.equal(await getAccessibleHotelIds({ _id: 'a', role: 'SUPER_ADMIN' }), null)
  assert.deepEqual(await getAccessibleHotelIds({ _id: 'g', role: 'GUEST' }), [])
  assert.equal(await canAccessHotel({ _id: 'g', role: 'GUEST' }, 'h1'), false)
})

test('hotel staff can only access assigned hotels (no DB lookup needed)', async () => {
  const staff = { _id: 's', role: 'HOTEL_MANAGER', assignedHotelId: 'h1', assignedHotels: ['h2'] }
  assert.equal(await canAccessHotel(staff, 'h1'), true)
  assert.equal(await canAccessHotel(staff, 'h2'), true)
  assert.equal(await canAccessHotel(staff, 'h3'), false)
  assert.equal(await canAccessHotel({ _id: 'x', role: 'HOTEL_STAFF' }, 'h1'), false)
})

test('payment and invoice controllers enforce tenant scope (no unscoped staff queries)', () => {
  const pay = read('../controllers/paymentController.js')
  const inv = read('../controllers/invoiceController.js')
  assert.match(pay, /tenantFilter\(req\.user\)/)
  assert.match(pay, /canAccessHotel\(req\.user, payment\.hotel\)/)
  assert.match(pay, /canAccessHotel\(req\.user, booking\.hotel\)/)
  assert.doesNotMatch(pay, /role === ROLES\.GUEST && String\((payment|booking)\.user\)/)
  assert.match(inv, /tenantFilter\(req\.user\)/)
  assert.match(inv, /invoiceForAuthorizedBooking/)
  assert.doesNotMatch(inv, /user\.assignedHotelId && String\(invoice\.hotel\)/)
})

test('refunds are claimed atomically', () => {
  assert.match(read('../controllers/paymentController.js'), /findOneAndUpdate\(\s*\{ _id: payment\._id, refundStatus: \{ \$ne: 'PROCESSING' \}/)
})
