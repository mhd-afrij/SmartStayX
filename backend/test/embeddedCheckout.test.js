import test from 'node:test';
import assert from 'node:assert/strict';
import bookingValidators from '../validators/bookingValidators.js';
import { resolvePaymentEvent, PAYMENT_OUTCOME } from '../utils/paymentLedger.js';
import { isHoldExpired } from '../utils/bookingHold.js';

test('checkoutSessionBody accepts embedded, hosted, and omitted uiMode while rejecting invalid values', () => {
  const validId = '507f1f77bcf86cd799439011';

  const embedded = bookingValidators.checkoutSessionBody.safeParse({
    bookingId: validId,
    uiMode: 'embedded',
  });
  assert.equal(embedded.success, true);
  assert.equal(embedded.data.uiMode, 'embedded');

  const hosted = bookingValidators.checkoutSessionBody.safeParse({
    bookingId: validId,
    uiMode: 'hosted',
  });
  assert.equal(hosted.success, true);
  assert.equal(hosted.data.uiMode, 'hosted');

  const omitted = bookingValidators.checkoutSessionBody.safeParse({
    bookingId: validId,
  });
  assert.equal(omitted.success, true);

  const invalid = bookingValidators.checkoutSessionBody.safeParse({
    bookingId: validId,
    uiMode: 'popup',
  });
  assert.equal(invalid.success, false);
});

test('checkoutSessionBody rejects missing or malformed bookingId', () => {
  assert.equal(bookingValidators.checkoutSessionBody.safeParse({}).success, false);
  assert.equal(
    bookingValidators.checkoutSessionBody.safeParse({ bookingId: 'not-an-id', uiMode: 'embedded' }).success,
    false
  );
});

test('isHoldExpired detects expired holds before checkout session creation', () => {
  const past = new Date(Date.now() - 60_000);
  const future = new Date(Date.now() + 60_000);
  assert.equal(isHoldExpired({ holdExpiresAt: past }), true);
  assert.equal(isHoldExpired({ holdExpiresAt: future }), false);
});

test('resolvePaymentEvent handles checkout.session.completed and async payment events', () => {
  const completed = resolvePaymentEvent({
    id: 'evt_comp_1',
    type: 'checkout.session.completed',
    created: 1700000000,
    data: {
      object: {
        id: 'cs_test_1',
        payment_intent: 'pi_1',
        amount_total: 28000,
        currency: 'usd',
        payment_status: 'paid',
        metadata: { bookingId: '507f1f77bcf86cd799439011', userId: 'user_1' },
      },
    },
  });
  assert.equal(completed.outcome, PAYMENT_OUTCOME.SUCCEEDED);
  assert.equal(completed.bookingId, '507f1f77bcf86cd799439011');

  const asyncSuccess = resolvePaymentEvent({
    id: 'evt_async_ok',
    type: 'checkout.session.async_payment_succeeded',
    created: 1700000010,
    data: {
      object: {
        id: 'cs_test_2',
        payment_intent: 'pi_2',
        amount_total: 28000,
        currency: 'usd',
        payment_status: 'paid',
        metadata: { bookingId: '507f1f77bcf86cd799439011', userId: 'user_1' },
      },
    },
  });
  assert.equal(asyncSuccess.outcome, PAYMENT_OUTCOME.SUCCEEDED);

  const asyncFailed = resolvePaymentEvent({
    id: 'evt_async_fail',
    type: 'checkout.session.async_payment_failed',
    created: 1700000020,
    data: {
      object: {
        id: 'cs_test_3',
        payment_intent: 'pi_3',
        amount_total: 28000,
        currency: 'usd',
        metadata: { bookingId: '507f1f77bcf86cd799439011', userId: 'user_1' },
      },
    },
  });
  assert.equal(asyncFailed.outcome, PAYMENT_OUTCOME.FAILED);
});
