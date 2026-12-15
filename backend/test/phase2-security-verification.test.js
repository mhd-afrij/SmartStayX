import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROLES, PERMISSIONS } from '../constants/roles.js';
import { enforceHotelAccess, authorizePermissions } from '../middleware/authMiddleware.js';

const mockRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.body = payload;
    return res;
  };
  return res;
};

test('Hotel Owner A cannot access Hotel B', async () => {
  const mw = enforceHotelAccess('hotelId');
  const res = mockRes();
  let nextCalled = false;
  await mw(
    {
      user: { _id: 'owner-A', role: ROLES.HOTEL_OWNER, assignedHotelId: 'hotel-A' },
      params: { hotelId: 'hotel-B' },
      headers: {},
      originalUrl: '/api/hotels/hotel-B',
    },
    res,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('Hotel Manager A cannot modify Hotel B', async () => {
  const mw = enforceHotelAccess('id');
  const res = mockRes();
  let nextCalled = false;
  await mw(
    {
      user: { _id: 'mgr-A', role: ROLES.HOTEL_MANAGER, assignedHotelId: 'hotel-A' },
      params: { id: 'hotel-B' },
      headers: {},
      originalUrl: '/api/hotels/hotel-B',
    },
    res,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('Receptionist A cannot access Hotel B bookings', async () => {
  const mw = enforceHotelAccess('hotelId');
  const res = mockRes();
  let nextCalled = false;
  await mw(
    {
      user: { _id: 'rec-A', role: ROLES.RECEPTIONIST, assignedHotelId: 'hotel-A' },
      query: { hotelId: 'hotel-B' },
      headers: {},
      originalUrl: '/api/bookings/hotel?hotelId=hotel-B',
    },
    res,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('Hotel Staff cannot access unauthorized guest or staff-manage records', async () => {
  const staffManageMw = authorizePermissions(PERMISSIONS.STAFF_MANAGE);
  const res1 = mockRes();
  await staffManageMw(
    { user: { _id: 'staff-1', role: ROLES.HOTEL_STAFF }, headers: {}, originalUrl: '/api/service/add-staff' },
    res1,
    () => {}
  );
  assert.equal(res1.statusCode, 403);

  const guestReadMw = authorizePermissions(PERMISSIONS.GUESTS_READ);
  const res2 = mockRes();
  await guestReadMw(
    { user: { _id: 'staff-1', role: ROLES.HOTEL_STAFF }, headers: {}, originalUrl: '/api/guests' },
    res2,
    () => {}
  );
  assert.equal(res2.statusCode, 403);
});

test('Super Admin can access any hotel', async () => {
  const mw = enforceHotelAccess('hotelId');
  let nextCalled = false;
  await mw(
    {
      user: { _id: 'sa-1', role: ROLES.SUPER_ADMIN },
      params: { hotelId: 'hotel-B' },
      headers: {},
      originalUrl: '/api/hotels/hotel-B',
    },
    mockRes(),
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, true);
});

test('hotelRoutes and serviceRoutes enforce RBAC and hotel isolation middleware', () => {
  const hotelRoutes = fs.readFileSync(new URL('../routes/hotelRoutes.js', import.meta.url), 'utf8');
  assert.match(hotelRoutes, /enforceHotelAccess/);
  assert.match(hotelRoutes, /authorizePermissions/);

  const serviceRoutes = fs.readFileSync(new URL('../routes/serviceRoutes.js', import.meta.url), 'utf8');
  assert.match(serviceRoutes, /authorizePermissions\(PERMISSIONS\.STAFF_MANAGE\)/);
  assert.match(serviceRoutes, /authorizePermissions\(PERMISSIONS\.STAFF_READ\)/);
});
