// paymentController.js — Stripe Checkout, PaymentIntent, Webhook, and Refund handlers.
import Stripe from 'stripe';
import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import WebhookLog from '../models/WebhookLog.js';
import { ROLES, normalizeRole } from '../constants/roles.js';
import { recordAuditLog } from '../services/auditService.js';
import { canAccessHotel, tenantFilter } from '../utils/tenantAccess.js';
import { createCheckoutSession as legacyCreateCheckout, stripeWebhook as legacyStripeWebhook } from './bookingController.js';

const getStripe = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
};

export const createCheckout = async (req, res, next) => {
  return legacyCreateCheckout(req, res, next);
};

export const createPaymentIntent = async (req, res) => {
  try {
    const { bookingId } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey;

    if (typeof bookingId !== 'string') {
      return res.status(400).json({ success: false, message: 'bookingId is required' });
    }
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    const isOwnBooking = String(booking.user) === String(req.user._id);
    if (!isOwnBooking && !(await canAccessHotel(req.user, booking.hotel))) {
      return res.status(403).json({ success: false, message: 'Forbidden: not your booking' });
    }
    if (booking.isPaid) {
      return res.status(409).json({ success: false, message: 'Booking is already paid' });
    }

    if (idempotencyKey) {
      // Scoped to this booking so a key can never surface another tenant's payment.
      const existing = await Payment.findOne({ idempotencyKey: String(idempotencyKey), booking: booking._id }).lean();
      if (existing) {
        return res.json({ success: true, payment: existing, idempotent: true });
      }
    }

    const stripe = getStripe();
    if (!stripe) {
      return res.status(503).json({ success: false, message: 'Stripe is not configured' });
    }

    const amountCents = Math.round(Number(booking.totalPrice || 0) * 100);
    const currency = (booking.currency || 'usd').toLowerCase();

    const intent = await stripe.paymentIntents.create(
      {
        amount: amountCents,
        currency,
        metadata: { bookingId: String(booking._id), userId: String(req.user._id) },
      },
      idempotencyKey ? { idempotencyKey: String(idempotencyKey) } : undefined
    );

    const payment = await Payment.create({
      booking: booking._id,
      hotel: booking.hotel,
      user: booking.user,
      provider: 'STRIPE',
      stripePaymentIntentId: intent.id,
      transactionReference: intent.id,
      amount: Number(booking.totalPrice || 0),
      currency: currency.toUpperCase(),
      status: 'PENDING',
      idempotencyKey: idempotencyKey || undefined,
    });

    return res.status(201).json({
      success: true,
      clientSecret: intent.client_secret,
      payment,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listPayments = async (req, res) => {
  try {
    // Tenant-scoped: guests see their own, staff/owners only their hotels, never an unscoped query.
    const filter = await tenantFilter(req.user);
    const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, payments });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getPaymentById = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });

    const isOwn = String(payment.user) === String(req.user._id);
    if (!isOwn && !(await canAccessHotel(req.user, payment.hotel))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    return res.json({ success: true, payment });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getPaymentsByBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId).lean();
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    const isOwn = String(booking.user) === String(req.user._id);
    if (!isOwn && !(await canAccessHotel(req.user, booking.hotel))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    const payments = await Payment.find({ booking: booking._id }).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, payments });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const handlePaymentWebhook = async (req, res, next) => {
  return legacyStripeWebhook(req, res, next);
};

export const refundPayment = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });

    if (!(await canAccessHotel(req.user, payment.hotel))) {
      return res.status(403).json({ success: false, message: 'Forbidden: payment belongs to another hotel' });
    }

    if (payment.status === 'REFUNDED' || payment.refundStatus === 'SUCCEEDED') {
      return res.status(409).json({ success: false, message: 'Payment has already been refunded' });
    }
    if (payment.status !== 'SUCCEEDED' && payment.status !== 'PARTIALLY_REFUNDED') {
      return res.status(400).json({ success: false, message: 'Only succeeded payments can be refunded' });
    }

    const requestedAmount = req.body?.amount !== undefined ? Number(req.body.amount) : payment.amount - payment.refundAmount;
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || requestedAmount > payment.amount - payment.refundAmount) {
      return res.status(400).json({ success: false, message: 'Invalid refund amount' });
    }

    const stripe = getStripe();
    if (!stripe || !payment.stripePaymentIntentId) {
      return res.status(503).json({ success: false, message: 'Stripe refund cannot be processed without payment intent' });
    }

    // Atomic claim: two concurrent refund calls cannot both pass the check above.
    const claimed = await Payment.findOneAndUpdate(
      { _id: payment._id, refundStatus: { $ne: 'PROCESSING' } },
      { $set: { refundStatus: 'PROCESSING' } },
      { new: true }
    );
    if (!claimed) {
      return res.status(409).json({ success: false, message: 'A refund is already being processed for this payment' });
    }
    payment.refundStatus = 'PROCESSING';

    const priorRefundMinor = Math.round((payment.refundAmount || 0) * 100);
    let refund;
    try {
      const minorAmount = Math.round(requestedAmount * 100);
      refund = await stripe.refunds.create(
        {
          payment_intent: payment.stripePaymentIntentId,
          amount: minorAmount,
          reason: 'requested_by_customer',
        },
        { idempotencyKey: `refund_${payment._id}_${minorAmount}_${priorRefundMinor}` }
      );
    } catch (stripeError) {
      await Payment.updateOne({ _id: payment._id }, { $set: { refundStatus: payment.refundStatus === 'PROCESSING' ? 'FAILED' : payment.refundStatus } });
      throw stripeError;
    }

    payment.refundAmount = Number((payment.refundAmount + requestedAmount).toFixed(2));
    payment.stripeRefundId = refund.id;
    payment.refundReason = req.body?.reason || '';
    payment.refundStatus = refund.status === 'succeeded' ? 'SUCCEEDED' : 'PROCESSING';
    const isFullRefund = payment.refundAmount >= payment.amount;
    payment.status = isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    payment.refundedAt = new Date();
    await payment.save();

    if (payment.booking) {
      await Booking.updateOne(
        { _id: payment.booking },
        {
          $set: {
            refundStatus: isFullRefund ? 'refunded' : 'partial',
            isPaid: !isFullRefund,
            paymentState: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          },
        }
      );
    }

    await recordAuditLog({
      actorUserId: req.user._id,
      action: 'PAYMENT_REFUND',
      resourceType: 'Payment',
      resourceId: String(payment._id),
      hotelId: payment.hotel,
      metadata: { refundAmount: requestedAmount, refundStatus: payment.refundStatus },
    });

    return res.json({ success: true, payment });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
