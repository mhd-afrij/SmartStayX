// role validation tests — centralized roles constant, isValidRole(), and enum enforcement
import test from 'node:test'
import assert from 'node:assert/strict'
import { ROLES, ALLOWED_ROLES, isValidRole } from '../constants/roles.js'

test('ROLES object has user, owner, and admin keys', () => {
  assert.ok(ROLES.USER)
  assert.ok(ROLES.OWNER)
  assert.ok(ROLES.ADMIN)
})

test('ALLOWED_ROLES array contains the three approved roles', () => {
  assert.deepStrictEqual(ALLOWED_ROLES, ['user', 'owner', 'admin'])
})

test('isValidRole returns true for approved roles', () => {
  assert.strictEqual(isValidRole('user'), true)
  assert.strictEqual(isValidRole('owner'), true)
  assert.strictEqual(isValidRole('admin'), true)
})

test('isValidRole returns false for disallowed roles', () => {
  assert.strictEqual(isValidRole('superuser'), false)
  assert.strictEqual(isValidRole(''), false)
  assert.strictEqual(isValidRole(null), false)
  assert.strictEqual(isValidRole(undefined), false)
  assert.strictEqual(isValidRole('hotelOwner'), false) // deprecated, not in approved list
})

test('isValidRole returns false for non-string input', () => {
  assert.strictEqual(isValidRole(123), false)
  assert.strictEqual(isValidRole(true), false)
  assert.strictEqual(isValidRole({}), false)
})

test('User model enum includes approved roles', () => {
  // Dynamically check the User schema enum against approved roles
  import('../models/User.js').then((mod) => {
    const enumValues = mod.default.schema.path('role').enumValues
    // All approved roles must be in the schema enum
    for (const role of ALLOWED_ROLES) {
      assert.ok(enumValues.includes(role), `${role} must be in User model enum`)
    }
    // hotelOwner should not be in the enum (it's deprecated/aliased)
    assert.ok(!enumValues.includes('hotelOwner'), 'hotelOwner must not be in User model enum')
  })
})

test('importing roles constants does not throw', () => {
  // already verified by above tests, but keep this as a smoke test
  assert.ok(true)
})