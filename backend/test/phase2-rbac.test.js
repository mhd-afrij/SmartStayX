import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLES,
  CANONICAL_ROLES,
  PERMISSIONS,
  normalizeRole,
  hasPermission,
  getPermissionsForRole,
} from '../constants/roles.js';
import {
  authorizeRoles,
  authorizePermissions,
  enforceHotelAccess,
  requireActiveAccount,
} from '../middleware/authMiddleware.js';
import { redactMetadata } from '../services/auditService.js';
import { openApiSpec } from '../config/swagger.js';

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

test('6-role system defines all canonical roles and normalizes legacy roles', () => {
  assert.equal(CANONICAL_ROLES.length, 6);
  assert.equal(normalizeRole('user'), ROLES.GUEST);
  assert.equal(normalizeRole('owner'), ROLES.HOTEL_OWNER);
  assert.equal(normalizeRole('hotelOwner'), ROLES.HOTEL_OWNER);
  assert.equal(normalizeRole('admin'), ROLES.SUPER_ADMIN);
  assert.equal(normalizeRole('HOTEL_MANAGER'), ROLES.HOTEL_MANAGER);
});

test('permission matrix enforces allowed and denied permissions across all 6 roles', () => {
  assert.equal(hasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.USERS_MANAGE_ROLES), true);
  assert.equal(hasPermission(ROLES.HOTEL_OWNER, PERMISSIONS.PAYMENTS_REFUND), true);
  assert.equal(hasPermission(ROLES.HOTEL_OWNER, PERMISSIONS.USERS_MANAGE_ROLES), false);
  assert.equal(hasPermission(ROLES.HOTEL_MANAGER, PERMISSIONS.STAFF_MANAGE), true);
  assert.equal(hasPermission(ROLES.HOTEL_MANAGER, PERMISSIONS.HOTELS_DELETE), false);
  assert.equal(hasPermission(ROLES.RECEPTIONIST, PERMISSIONS.BOOKINGS_CHECKIN), true);
  assert.equal(hasPermission(ROLES.RECEPTIONIST, PERMISSIONS.PAYMENTS_REFUND), false);
  assert.equal(hasPermission(ROLES.HOTEL_STAFF, PERMISSIONS.ROOMS_UPDATE), true);
  assert.equal(hasPermission(ROLES.HOTEL_STAFF, PERMISSIONS.ANALYTICS_READ), false);
  assert.equal(hasPermission(ROLES.GUEST, PERMISSIONS.AI_TRIP_PLANNER), true);
  assert.equal(hasPermission(ROLES.GUEST, PERMISSIONS.STAFF_MANAGE), false);
  assert.ok(getPermissionsForRole(ROLES.GUEST, [PERMISSIONS.ANALYTICS_READ]).includes(PERMISSIONS.ANALYTICS_READ));
});

test('authorizeRoles allows matching roles and denies unauthorized roles', async () => {
  const mw = authorizeRoles(ROLES.HOTEL_OWNER, ROLES.HOTEL_MANAGER);
  let nextCalled = false;
  await mw({ user: { _id: 'u1', role: ROLES.HOTEL_MANAGER }, headers: {}, originalUrl: '/test' }, mockRes(), () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);

  const res = mockRes();
  let deniedNext = false;
  await mw({ user: { _id: 'u2', role: ROLES.GUEST }, headers: {}, originalUrl: '/test' }, res, () => {
    deniedNext = true;
  });
  assert.equal(deniedNext, false);
  assert.equal(res.statusCode, 403);
});

test('authorizePermissions enforces granular permissions', async () => {
  const mw = authorizePermissions(PERMISSIONS.PAYMENTS_REFUND);
  let nextCalled = false;
  await mw({ user: { _id: 'u1', role: ROLES.HOTEL_OWNER }, headers: {}, originalUrl: '/refund' }, mockRes(), () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);

  const res = mockRes();
  await mw({ user: { _id: 'u2', role: ROLES.RECEPTIONIST }, headers: {}, originalUrl: '/refund' }, res, () => {});
  assert.equal(res.statusCode, 403);
});

test('requireActiveAccount blocks suspended and deactivated accounts', async () => {
  const res = mockRes();
  let nextCalled = false;
  await requireActiveAccount(
    { user: { _id: 'u1', accountStatus: 'SUSPENDED' }, headers: {}, originalUrl: '/api/bookings' },
    res,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);

  let activeNext = false;
  await requireActiveAccount(
    { user: { _id: 'u2', accountStatus: 'ACTIVE' }, headers: {}, originalUrl: '/api/bookings' },
    mockRes(),
    () => { activeNext = true; }
  );
  assert.equal(activeNext, true);
});

test('enforceHotelAccess isolates hotel data and allows SUPER_ADMIN', async () => {
  const mw = enforceHotelAccess('hotelId');
  let adminNext = false;
  await mw(
    { user: { _id: 'sa1', role: ROLES.SUPER_ADMIN }, params: { hotelId: 'hotel-B' }, headers: {}, originalUrl: '/h' },
    mockRes(),
    () => { adminNext = true; }
  );
  assert.equal(adminNext, true);

  let managerNext = false;
  await mw(
    {
      user: { _id: 'm1', role: ROLES.HOTEL_MANAGER, assignedHotelId: 'hotel-A' },
      params: { hotelId: 'hotel-A' },
      headers: {},
      originalUrl: '/h',
    },
    mockRes(),
    () => { managerNext = true; }
  );
  assert.equal(managerNext, true);

  const res = mockRes();
  await mw(
    {
      user: { _id: 'm1', role: ROLES.HOTEL_MANAGER, assignedHotelId: 'hotel-A' },
      params: { hotelId: 'hotel-B' },
      headers: {},
      originalUrl: '/h',
    },
    res,
    () => {}
  );
  assert.equal(res.statusCode, 403);
});

test('auditService redactMetadata strips sensitive fields', () => {
  const clean = redactMetadata({
    action: 'role_change',
    password: 'secret',
    token: 'jwt-123',
    nested: { cardNumber: '4242', role: 'HOTEL_MANAGER' },
  });
  assert.equal(clean.password, undefined);
  assert.equal(clean.token, undefined);
  assert.equal(clean.nested.cardNumber, undefined);
  assert.equal(clean.nested.role, 'HOTEL_MANAGER');
});

test('Swagger OpenAPI spec exposes ClerkBearerAuth and core endpoints', () => {
  assert.equal(openApiSpec.openapi, '3.0.3');
  assert.ok(openApiSpec.components.securitySchemes.ClerkBearerAuth);
  assert.ok(openApiSpec.paths['/user']);
  assert.ok(openApiSpec.paths['/bookings/book']);
  assert.ok(openApiSpec.paths['/operations/reports']);
});
