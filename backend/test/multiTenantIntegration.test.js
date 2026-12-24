import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import Hotel from '../models/Hotel.js'
import Payment from '../models/Payment.js'
import Booking from '../models/Booking.js'
import Invoice from '../models/Invoice.js'
import { getAccessibleHotelIds, canAccessHotel, tenantFilter } from '../utils/tenantAccess.js'
import { resolveHotelFilter } from '../utils/ownerScope.js'
import { listPayments, getPaymentById, getPaymentsByBooking, refundPayment, createPaymentIntent } from '../controllers/paymentController.js'
import { listInvoices, getInvoiceById } from '../controllers/invoiceController.js'
import { ROLES } from '../constants/roles.js'

const HOTEL_A = '65a0000000000000000000a1'
const HOTEL_B = '65a0000000000000000000b2'
const BOOKING_B = '65b0000000000000000000b2'
const PAYMENT_B = '65c0000000000000000000b2'
const INVOICE_B = '65d0000000000000000000b2'

const ownerA = { _id: 'owner-a', role: ROLES.HOTEL_OWNER }
const managerA = { _id: 'mgr-a', role: ROLES.HOTEL_MANAGER, assignedHotelId: HOTEL_A }
const staffA = { _id: 'staff-a', role: ROLES.HOTEL_STAFF, assignedHotelId: HOTEL_A }
const guestA = { _id: 'guest-a', role: ROLES.GUEST }

const mockRes = () => {
  const res = { statusCode: 200, body: null }
  res.status = (code) => { res.statusCode = code; return res }
  res.json = (data) => { res.body = data; return res }
  return res
}

test('Multi-tenant isolation across two independent hotels (A vs B) for all roles', async (t) => {
  t.after(() => mock.restoreAll())

  // Stub Hotel.find so ownerA owns ONLY HOTEL_A
  mock.method(Hotel, 'find', () => ({
    select: () => ({ lean: async () => [{ _id: HOTEL_A }] }),
  }))

  // 1. Hotel access checks for Owner A, Manager A, Staff A, Guest A
  for (const actor of [ownerA, managerA, staffA]) {
    assert.equal(await canAccessHotel(actor, HOTEL_A), true)
    assert.equal(await canAccessHotel(actor, HOTEL_B), false)
    assert.deepEqual(await getAccessibleHotelIds(actor), [HOTEL_A])
    const filter = await tenantFilter(actor)
    assert.deepEqual(filter, { hotel: { $in: [HOTEL_A] } })
  }

  assert.equal(await canAccessHotel(guestA, HOTEL_A), false)
  assert.equal(await canAccessHotel(guestA, HOTEL_B), false)
  assert.deepEqual(await tenantFilter(guestA), { user: 'guest-a' })

  // 2. ownerScope.resolveHotelFilter returns [] when ownerA requests HOTEL_B (never falls back to HOTEL_A)
  assert.deepEqual(await resolveHotelFilter('owner-a', HOTEL_B), [])
  assert.deepEqual(await resolveHotelFilter('owner-a', HOTEL_A), [HOTEL_A])

  // 3. Payment read/refund/intent endpoints block Hotel A from accessing Hotel B's payment/booking
  mock.method(Payment, 'findById', () => ({
    lean: async () => ({ _id: PAYMENT_B, hotel: HOTEL_B, user: 'guest-b', status: 'SUCCEEDED', amount: 200, refundAmount: 0 }),
  }))
  for (const actor of [ownerA, managerA, staffA, guestA]) {
    const res = mockRes()
    await getPaymentById({ user: actor, params: { id: PAYMENT_B } }, res)
    assert.equal(res.statusCode, 403)
  }

  // Refund cross-tenant blocked
  mock.method(Payment, 'findById', async () => ({
    _id: PAYMENT_B, hotel: HOTEL_B, user: 'guest-b', status: 'SUCCEEDED', amount: 200, refundAmount: 0,
  }))
  const refundRes = mockRes()
  await refundPayment({ user: ownerA, params: { id: PAYMENT_B }, body: {} }, refundRes)
  assert.equal(refundRes.statusCode, 403)

  // Payment by booking cross-tenant blocked
  mock.method(Booking, 'findById', () => ({
    lean: async () => ({ _id: BOOKING_B, hotel: HOTEL_B, user: 'guest-b' }),
  }))
  for (const actor of [ownerA, managerA, staffA, guestA]) {
    const res = mockRes()
    await getPaymentsByBooking({ user: actor, params: { bookingId: BOOKING_B } }, res)
    assert.equal(res.statusCode, 403)
  }

  // Payment intent cross-tenant blocked
  mock.method(Booking, 'findById', async () => ({
    _id: BOOKING_B, hotel: HOTEL_B, user: 'guest-b', isPaid: false, totalPrice: 200,
  }))
  const intentRes = mockRes()
  await createPaymentIntent({ user: ownerA, body: { bookingId: BOOKING_B }, headers: {} }, intentRes)
  assert.equal(intentRes.statusCode, 403)

  // 4. List payments always injects Hotel A scope (never unscoped {})
  let capturedPaymentFilter = null
  mock.method(Payment, 'find', (q) => {
    capturedPaymentFilter = q
    return { sort: () => ({ limit: () => ({ lean: async () => [] }) }) }
  })
  const listPayRes = mockRes()
  await listPayments({ user: ownerA }, listPayRes)
  assert.equal(listPayRes.statusCode, 200)
  assert.deepEqual(capturedPaymentFilter, { hotel: { $in: [HOTEL_A] } })

  // 5. Invoice list and getInvoiceById enforce Hotel A isolation
  let capturedInvoiceFilter = null
  mock.method(Invoice, 'find', (q) => {
    capturedInvoiceFilter = q
    return { sort: () => ({ limit: () => ({ lean: async () => [] }) }) }
  })
  const listInvRes = mockRes()
  await listInvoices({ user: ownerA }, listInvRes)
  assert.equal(listInvRes.statusCode, 200)
  assert.deepEqual(capturedInvoiceFilter, { hotel: { $in: [HOTEL_A] } })

  mock.method(Invoice, 'findById', () => ({
    lean: async () => ({ _id: INVOICE_B, hotel: HOTEL_B, user: 'guest-b' }),
  }))
  for (const actor of [ownerA, managerA, staffA, guestA]) {
    const res = mockRes()
    await getInvoiceById({ user: actor, params: { id: INVOICE_B } }, res)
    assert.equal(res.statusCode, 403)
  }
})
