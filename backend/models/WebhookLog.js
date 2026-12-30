// WebhookLog.js — Webhook event log schema for auditing and debugging
import mongoose from 'mongoose';

const webhookLogSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true }, // Unique identifier for the webhook event
    type: { type: String, default: '' },
    // Claimed before processing; only marked processed after all handlers succeed.
    status: { type: String, enum: ['processing', 'processed'], default: 'processing' },
    processedAt: { type: Date, default: Date.now }, // Timestamp when the event was processed
    payload: { type: Object, default: {} }, // Redacted webhook summary (no card/customer PII)
  },
  { timestamps: true }
);

webhookLogSchema.index({ createdAt: 1 });

const WebhookLog = mongoose.model('WebhookLog', webhookLogSchema);

export default WebhookLog;
