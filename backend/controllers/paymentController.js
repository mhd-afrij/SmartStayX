// paymentController.js — Stripe Checkout, PaymentIntent, Webhook, and Refund handlers.
import Stripe from 'stripe';
import Payment from '../models/Payment.js';
import Booking from '../models/Booking.js';
import WebhookLog from '../models/WebhookLog.js';
import { ROLES, normalizeRole } from '../constants/roles.js';
import { recordAuditLog } from '../services/auditService.js';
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

    if (idempotencyKey) {
      const existing = await Payment.findOne({ idempotencyKey }).lean();
      if (existing) {
        return res.json({ success: true, payment: existing, idempotent: true });
      }
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (String(booking.user) !== String(req.user._id) && normalizeRole(req.user.role) === ROLES.GUEST) {
      return res.status(403).json({ success: false, message: 'Forbidden: not your booking' });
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
    const role = normalizeRole(req.user.role);
    const filter = {};
    if (role === ROLES.GUEST) {
      filter.user = req.user._id;
    } else if (role !== ROLES.SUPER_ADMIN && req.user.assignedHotelId) {
      filter.hotel = req.user.assignedHotelId;
    }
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

    const role = normalizeRole(req.user.role);
    if (role === ROLES.GUEST && String(payment.user) !== String(req.user._id)) {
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

    const role = normalizeRole(req.user.role);
    if (role === ROLES.GUEST && String(booking.user) !== String(req.user._id)) {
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

    payment.refundStatus = 'PROCESSING';
    await payment.save();

    const refund = await stripe.refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      amount: Math.round(requestedAmount * 100),
      reason: 'requested_by_customer',
    });

    payment.refundAmount = Number((payment.refundAmount + requestedAmount).toFixed(2));
    payment.stripeRefundId = refund.id;
    payment.refundReason = req.body?.reason || '';
    payment.refundStatus = refund.status === 'succeeded' ? 'SUCCEEDED' : 'PROCESSING';
    payment.status = payment.refundAmount >= payment.amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    payment.refundedAt = new Date();
    await payment.save();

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
