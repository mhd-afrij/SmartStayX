import test from 'node:test';
import assert from 'node:assert/strict';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Room from '../models/Room.js';
import { renderEmailTemplate } from '../services/emailService.js';
import {
  notifyNewBooking,
  notifyPaymentReceived,
  notifyReservationChange,
  _resetEmailDedupCacheForTest,
} from '../utils/notificationHelper.js';
import { startEmailWorker } from '../services/notificationQueueService.js';

const mockFindById = (Model, doc) => {
  const orig = Model.findById;
  Model.findById = () => ({
    select() {
      return this;
    },
    lean: async () => doc,
  });
  return () => {
    Model.findById = orig;
  };
};

test('notifyPaymentReceived scopes guest Notification to user and dispatches confirmation email', async () => {
  _resetEmailDedupCacheForTest();
  const createdNotifications = [];
  const origCreate = Notification.create;
  Notification.create = async (payload) => {
    createdNotifications.push(payload);
    return payload;
  };

  const restoreUser = mockFindById(User, {
    _id: 'user_1',
    email: 'guest@example.com',
    name: 'Afrij',
    notificationPreferences: { email: true },
  });
  const restoreHotel = mockFindById(Hotel, { name: 'Ocean View Resort' });
  const restoreRoom = mockFindById(Room, { roomType: 'Deluxe Suite' });

  const sentPayloads = [];
  try {
    const booking = {
      _id: 'bk_1001',
      bookingRef: 'SSX-1001',
      hotel: 'hotel_1',
      room: 'room_1',
      user: 'user_1',
      guestEmail: 'guest@example.com',
      guestDisplayName: 'Afrij',
      checkInDate: '2026-12-20T00:00:00.000Z',
      checkOutDate: '2026-12-23T00:00:00.000Z',
      totalPrice: 450,
      currency: 'USD',
    };

    const result = await notifyPaymentReceived(booking, {
      enqueueEmailJob: async () => ({ queued: false, reason: 'Redis not configured' }),
      sendEmail: async (payload) => {
        sentPayloads.push(payload);
        return { sent: true, messageId: 'msg-1' };
      },
    });

    assert.equal(result.sent, true);
    assert.equal(createdNotifications.length, 2);
    assert.equal(createdNotifications[0].user, undefined);
    assert.equal(createdNotifications[1].user, 'user_1');

    assert.equal(sentPayloads.length, 1);
    assert.equal(sentPayloads[0].to, 'guest@example.com');
    assert.match(sentPayloads[0].subject, /Payment Confirmed/);
    assert.ok(sentPayloads[0].details.some((d) => d.label === 'Booking Reference' && d.value === 'SSX-1001'));
    assert.ok(sentPayloads[0].details.some((d) => d.label === 'Total' && d.value === 'USD 450.00'));
  } finally {
    Notification.create = origCreate;
    restoreUser();
    restoreHotel();
    restoreRoom();
  }
});

test('notifyPaymentReceived suppresses duplicate emails for the same booking', async () => {
  _resetEmailDedupCacheForTest();
  const origCreate = Notification.create;
  Notification.create = async (payload) => payload;
  const restoreUser = mockFindById(User, {
    _id: 'user_2',
    email: 'guest2@example.com',
    notificationPreferences: { email: true },
  });
  const restoreHotel = mockFindById(Hotel, { name: 'City Inn' });
  const restoreRoom = mockFindById(Room, { roomType: 'King Room' });

  let sendCount = 0;
  try {
    const booking = {
      _id: 'bk_dup_1',
      hotel: 'hotel_2',
      room: 'room_2',
      user: 'user_2',
      guestEmail: 'guest2@example.com',
      totalPrice: 200,
    };
    const deps = {
      enqueueEmailJob: async () => ({ queued: false }),
      sendEmail: async () => {
        sendCount += 1;
        return { sent: true };
      },
    };

    const first = await notifyPaymentReceived(booking, deps);
    const second = await notifyPaymentReceived(booking, deps);

    assert.equal(first.sent, true);
    assert.equal(second.skipped, true);
    assert.equal(sendCount, 1);
  } finally {
    Notification.create = origCreate;
    restoreUser();
    restoreHotel();
    restoreRoom();
  }
});

test('notifyReservationChange skips email when user opted out or email is placeholder', async () => {
  _resetEmailDedupCacheForTest();
  const origCreate = Notification.create;
  Notification.create = async (payload) => payload;
  const restoreUserOptOut = mockFindById(User, {
    _id: 'user_optout',
    email: 'optout@example.com',
    notificationPreferences: { email: false },
  });

  let sendCalled = false;
  try {
    const resOptOut = await notifyReservationChange(
      {
        _id: 'bk_optout',
        hotel: 'hotel_3',
        user: 'user_optout',
        guestEmail: 'optout@example.com',
      },
      {
        enqueueEmailJob: async () => ({ queued: false }),
        sendEmail: async () => {
          sendCalled = true;
          return { sent: true };
        },
      }
    );

    assert.equal(resOptOut.skipped, true);
    assert.equal(sendCalled, false);
  } finally {
    Notification.create = origCreate;
    restoreUserOptOut();
  }
});

test('renderEmailTemplate escapes HTML characters and renders booking details safely', () => {
  const html = renderEmailTemplate({
    title: 'Booking <Confirmed>',
    greeting: 'Hello <Guest>,',
    body: 'Paid & confirmed.',
    details: [{ label: 'Booking Ref', value: 'SSX-<1>' }],
    ctaText: 'View "Stay"',
    ctaUrl: 'https://smartstayx.com/my-bookings',
  });

  assert.ok(!html.includes('<Confirmed>'));
  assert.ok(html.includes('&lt;Confirmed&gt;'));
  assert.ok(html.includes('SSX-&lt;1&gt;'));
  assert.ok(html.includes('https://smartstayx.com/my-bookings'));
});

test('renderEmailTemplate renders Reservation Pass card with PAID badge and QR cid', () => {
  const html = renderEmailTemplate({
    title: 'Payment Confirmed',
    body: 'Your stay is locked.',
    reservationPass: {
      hotelName: 'Hotel Indigo Bali Seminyak Beach',
      roomType: 'Ocean View Suite',
      paymentBadge: 'PAID',
      statusBadge: 'Confirmed',
      primaryGuest: 'afrij alpha',
      guestsAndNights: '2 Guests · 2 Nights',
      checkIn: '2026-12-16',
      checkOut: '2026-12-18',
      paymentStatus: 'PAID',
      totalAmount: '$740',
      referenceCode: '6b226cfd1b46b0c457821bd1',
      qrCid: 'reservation-qr',
    },
  });

  assert.ok(html.includes('Hotel Indigo Bali Seminyak Beach'));
  assert.ok(html.includes('PAID'));
  assert.ok(html.includes('Confirmed'));
  assert.ok(html.includes('cid:reservation-qr'));
  assert.ok(html.includes('Show QR at Front Desk'));
});

test('startEmailWorker returns null safely when REDIS_URL is not configured', () => {
  const prevRedis = process.env.REDIS_URL;
  delete process.env.REDIS_URL;
  try {
    assert.equal(startEmailWorker(), null);
  } finally {
    if (prevRedis !== undefined) process.env.REDIS_URL = prevRedis;
  }
});

test('notifyPaymentReceived falls back to Clerk user email when User has placeholder.local', async () => {
  _resetEmailDedupCacheForTest();
  const origCreate = Notification.create;
  const origUpdateOne = User.updateOne;
  Notification.create = async (payload) => payload;
  User.updateOne = () => ({ catch: () => {} });

  const restoreUser = mockFindById(User, {
    _id: 'user_clerk_1',
    email: 'user_clerk_1@placeholder.local',
    notificationPreferences: { email: true },
  });
  const restoreHotel = mockFindById(Hotel, { name: 'Ocean View Resort' });
  const restoreRoom = mockFindById(Room, { roomType: 'Suite' });

  const sentPayloads = [];
  try {
    const res = await notifyPaymentReceived(
      {
        _id: 'bk_clerk_fallback',
        hotel: 'hotel_1',
        room: 'room_1',
        user: 'user_clerk_1',
        totalPrice: 300,
      },
      {
        fetchClerkUser: async () => ({
          primaryEmailAddress: { emailAddress: 'real.guest@gmail.com' },
        }),
        enqueueEmailJob: async () => ({ queued: false }),
        sendEmail: async (payload) => {
          sentPayloads.push(payload);
          return { sent: true };
        },
      }
    );

    assert.equal(res.sent, true);
    assert.equal(sentPayloads.length, 1);
    assert.equal(sentPayloads[0].to, 'real.guest@gmail.com');
  } finally {
    Notification.create = origCreate;
    User.updateOne = origUpdateOne;
    restoreUser();
    restoreHotel();
    restoreRoom();
  }
});

test('notifyNewBooking sends PENDING QR pass email for Pay At Hotel and skips email for Stripe until paid', async () => {
  _resetEmailDedupCacheForTest();
  const origCreate = Notification.create;
  Notification.create = async (payload) => payload;
  const restoreUser = mockFindById(User, {
    _id: 'user_pah',
    email: 'guest.pah@example.com',
    notificationPreferences: { email: true },
  });
  const restoreHotel = mockFindById(Hotel, { name: 'Galle Face Hotel' });
  const restoreRoom = mockFindById(Room, { roomType: 'Ocean Suite' });

  const sentPayloads = [];
  const deps = {
    enqueueEmailJob: async () => ({ queued: false }),
    sendEmail: async (payload) => {
      sentPayloads.push(payload);
      return { sent: true };
    },
  };

  try {
    await notifyNewBooking(
      {
        _id: 'bk_pah_1',
        hotel: 'hotel_1',
        room: 'room_1',
        user: 'user_pah',
        guestDisplayName: 'Nadia Silva',
        guestEmail: 'nadia@example.com',
        paymentMethod: 'Pay At Hotel',
        status: 'confirmed',
        isPaid: false,
        totalPrice: 320,
      },
      deps
    );

    assert.equal(sentPayloads.length, 1);
    assert.equal(sentPayloads[0].to, 'nadia@example.com');
    assert.equal(sentPayloads[0].reservationPass.paymentBadge, 'PENDING');
    assert.equal(sentPayloads[0].reservationPass.qrPayload, 'SMARTSTAYX:BOOKING:bk_pah_1');

    await notifyNewBooking(
      {
        _id: 'bk_stripe_1',
        hotel: 'hotel_1',
        room: 'room_1',
        user: 'user_pah',
        guestEmail: 'nadia@example.com',
        paymentMethod: 'Stripe',
        status: 'pending',
        isPaid: false,
        totalPrice: 320,
      },
      deps
    );

    assert.equal(sentPayloads.length, 1, 'Stripe booking creation must wait until payment succeeds before emailing pass');
  } finally {
    Notification.create = origCreate;
    restoreUser();
    restoreHotel();
    restoreRoom();
  }
});
