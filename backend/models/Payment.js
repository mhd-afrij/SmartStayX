// Payment.js — Dedicated Payment & Refund ledger (never stores card numbers or CVV).
import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    user: { type: String, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['STRIPE', 'PAY_AT_HOTEL'], default: 'STRIPE' },
    stripeSessionId: { type: String, default: '', index: true },
    stripePaymentIntentId: { type: String, default: '', index: true },
    transactionReference: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'],
      default: 'PENDING',
      index: true,
    },
    refundStatus: {
      type: String,
      enum: ['NONE', 'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED'],
      default: 'NONE',
    },
    refundAmount: { type: Number, default: 0, min: 0 },
    refundReason: { type: String, default: '' },
    stripeRefundId: { type: String, default: '' },
    idempotencyKey: { type: String, unique: true, sparse: true },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

paymentSchema.index({ hotel: 1, createdAt: -1 });

const Payment = mongoose.model('Payment', paymentSchema);

export default Payment;
