// AuditLog.js — Structured audit log for security, RBAC, and operational actions.
import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorUserId: { type: String, required: true, index: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true, index: true },
    resourceId: { type: String, default: '' },
    hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', default: null, index: true },
    requestId: { type: String, default: '' },
    status: { type: String, enum: ['SUCCESS', 'DENIED', 'FAILED'], default: 'SUCCESS' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ hotelId: 1, createdAt: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;
