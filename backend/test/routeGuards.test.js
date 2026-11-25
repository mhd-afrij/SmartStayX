// Guards the authorization fixes: routes that touch other users' data must stay protected,
// and the self-mark-paid endpoint must not come back.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = (file) => readFileSync(path.join(root, file), 'utf8')

test('no public route can mark a booking as paid', () => {
  const routes = source('routes/bookingRoutes.js')
  assert.ok(!routes.includes('"/pay"'), 'POST /api/bookings/pay must stay removed')
  assert.ok(!routes.includes("'/pay'"), 'POST /api/bookings/pay must stay removed')
})

test('every staff and service-status route keeps protect', () => {
  const routes = source('routes/serviceRoutes.js')
  const protectedRoutes = [
    'serviceRouter.post("/update-status", protect',
    'serviceRouter.post("/add-staff", protect',
    'serviceRouter.put("/staff/:id", protect',
    'serviceRouter.delete("/staff/:id", protect',
    'serviceRouter.patch("/staff/:id/toggle-availability", protect',
    'serviceRouter.get("/staff", protect',
    'serviceRouter.get("/history", protect',
    'serviceRouter.get("/stats", protect',
  ]
  for (const declaration of protectedRoutes) {
    assert.ok(routes.includes(declaration), `missing protect on: ${declaration}`)
  }
})

test('notification read routes keep protect', () => {
  const routes = source('routes/notificationRoutes.js')
  assert.ok(routes.includes('notificationRouter.put("/:notificationId/read", limiter, protect'))
  assert.ok(routes.includes('notificationRouter.put("/read-all", limiter, protect'))
})

test('owner checks are present in the controllers', () => {
  const services = source('controllers/serviceController.js')
  assert.ok(services.includes('ownsHotel('), 'staff/service mutations must check hotel ownership')

  const notifications = source('controllers/notificationController.js')
  assert.ok(notifications.includes('hotel: { $in: hotels.map((h) => h._id) }'),
    'markAsRead must stay scoped to owned hotels')

  const support = source('controllers/supportController.js')
  assert.ok(support.includes('Booking.findOne({ _id: bookingId, user: guestId })'),
    'support tickets must reference a booking belonging to the guest')
})
