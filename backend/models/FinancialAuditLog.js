// FinancialAuditLog.js — Append-only audit trail for every money state transition.
import mongoose from 'mongoose';

const financialAuditLogSchema = new mongoose.Schema(
  {
    // Stable keys make retried events and refund decisions idempotent; manual toggles use a UUID.
    eventKey: { type: String, required: true, unique: true },
    action: { type: String, required: true },
    outcome: { type: String, required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel' },
    user: { type: String, ref: 'User' },
    amount: { type: Number }, // Major units, as stored on the booking.
    minorUnits: { type: Number },
    currency: { type: String },
    paymentIntentId: { type: String },
    stripeEventId: { type: String },
    actor: { type: String, required: true }, // Clerk user ID or 'stripe'.
    reason: { type: String, default: '' },
    metadata: { type: Object, default: {} },
    occurredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

financialAuditLogSchema.index({ booking: 1, occurredAt: -1 });

const FinancialAuditLog = mongoose.model('FinancialAuditLog', financialAuditLogSchema);

export default FinancialAuditLog;
