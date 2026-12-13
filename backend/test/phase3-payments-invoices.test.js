import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import { generateInvoicePdfBuffer } from '../services/invoiceService.js';

test('Payment model enforces status and refundStatus enums and stores no card fields', () => {
  assert.ok(Payment.schema.path('status').enumValues.includes('SUCCEEDED'));
  assert.ok(Payment.schema.path('refundStatus').enumValues.includes('PROCESSING'));
  assert.equal(Payment.schema.path('cardNumber'), undefined);
  assert.equal(Payment.schema.path('cvv'), undefined);
});

test('Invoice model has required fields and generateInvoicePdfBuffer produces valid PDF', () => {
  assert.ok(Invoice.schema.path('invoiceNumber'));
  assert.ok(Invoice.schema.path('bookingReference'));

  const buf = generateInvoicePdfBuffer({
    invoiceNumber: 'INV-TEST-001',
    bookingReference: 'BOOK-999',
    issuedAt: new Date('2026-12-13T00:00:00Z'),
    hotelSnapshot: { name: 'Oceanic Grand', city: 'Colombo', address: '123 Beach Rd' },
    guestSnapshot: { name: 'Jane Doe', email: 'jane@example.com' },
    roomSnapshot: { roomType: 'Deluxe Suite', roomNumber: '402' },
    checkInDate: new Date('2026-12-20T00:00:00Z'),
    checkOutDate: new Date('2026-12-22T00:00:00Z'),
    subtotal: 200,
    taxes: 24,
    fees: 10,
    totalAmount: 234,
    currency: 'USD',
    paymentStatus: 'PAID',
    transactionReference: 'pi_test_123',
  });

  const text = buf.toString('utf8');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.match(text, /SMARTSTAYX - OFFICIAL INVOICE/);
  assert.match(text, /INV-TEST-001/);
  assert.match(text, /USD 234\.00/);
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});

test('paymentRoutes and invoiceRoutes enforce RBAC and authentication', () => {
  const paymentRoutes = fs.readFileSync(new URL('../routes/paymentRoutes.js', import.meta.url), 'utf8');
  assert.match(paymentRoutes, /authorizePermissions\(PERMISSIONS\.PAYMENTS_CREATE\)/);
  assert.match(paymentRoutes, /authorizePermissions\(PERMISSIONS\.PAYMENTS_READ\)/);
  assert.match(paymentRoutes, /authorizePermissions\(PERMISSIONS\.PAYMENTS_REFUND\)/);

  const invoiceRoutes = fs.readFileSync(new URL('../routes/invoiceRoutes.js', import.meta.url), 'utf8');
  assert.match(invoiceRoutes, /requireActiveAccount/);
});

test('server.js mounts /api/payments/webhook with express.raw before express.json', () => {
  const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  const webhookIdx = server.indexOf("'/api/payments/webhook'");
  const jsonIdx = server.indexOf('app.use(express.json())');
  assert.ok(webhookIdx > 0);
  assert.ok(jsonIdx > webhookIdx);
});
