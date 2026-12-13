import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Notification from '../models/Notification.js';
import Announcement from '../models/Announcement.js';
import { ROLES } from '../constants/roles.js';
import { canJoinHotelRoom } from '../services/socketService.js';
import { renderEmailTemplate, sendEmail } from '../services/emailService.js';
import { enqueueEmailJob, enqueueReminderJob } from '../services/notificationQueueService.js';

test('Notification and Announcement models include Phase 4 fields', () => {
  assert.ok(Notification.schema.path('recipientId'));
  assert.ok(Notification.schema.path('category'));
  assert.ok(Notification.schema.path('channels'));
  assert.ok(Notification.schema.path('deliveryStatus'));
  assert.ok(Announcement.schema.path('targetAudience'));
  assert.ok(Announcement.schema.path('isPromotional'));
});

test('Socket room isolation blocks cross-hotel joins and allows assigned/super-admin', async () => {
  assert.equal(await canJoinHotelRoom({ _id: 'sa1', role: ROLES.SUPER_ADMIN }, 'hotel-B'), true);
  assert.equal(await canJoinHotelRoom({ _id: 'm1', role: ROLES.HOTEL_MANAGER, assignedHotelId: 'hotel-A' }, 'hotel-A'), true);
  assert.equal(await canJoinHotelRoom({ _id: 'm1', role: ROLES.HOTEL_MANAGER, assignedHotelId: 'hotel-A' }, 'hotel-B'), false);
  assert.equal(await canJoinHotelRoom({ _id: 'g1', role: ROLES.GUEST }, 'hotel-A'), false);
});

test('Email service renders Dark Glassmorphism HTML template and skips safely without SMTP', async () => {
  const html = renderEmailTemplate({
    title: 'Booking Confirmed',
    body: 'Your stay at Oceanic Grand is confirmed.',
    ctaText: 'View Booking',
    ctaUrl: 'https://smartstayx.example/bookings/1',
  });
  assert.match(html, /#080C12/);
  assert.match(html, /#00D6A0/);
  assert.match(html, /Booking Confirmed/);

  const res = await sendEmail({ to: 'guest@example.com', subject: 'Test', body: 'Hello' });
  assert.equal(res.skipped, true);
});

test('BullMQ queue service degrades safely when Redis is not configured', async () => {
  const emailRes = await enqueueEmailJob({ to: 'a@b.com' }, 'dedup-1');
  assert.equal(emailRes.queued, false);
  const remRes = await enqueueReminderJob({ bookingId: 'b1' }, 60000, 'rem-1');
  assert.equal(remRes.queued, false);
});

test('notificationRoutes enforces NOTIFICATIONS_SEND permission on announcements', () => {
  const routes = fs.readFileSync(new URL('../routes/notificationRoutes.js', import.meta.url), 'utf8');
  assert.match(routes, /authorizePermissions\(PERMISSIONS\.NOTIFICATIONS_SEND\)/);
  assert.match(routes, /\/unread/);
  assert.match(routes, /\/preferences/);
  assert.match(routes, /\/announcements/);
});
