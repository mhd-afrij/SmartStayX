// auditService.js — Centralized audit logging helper with sensitive-field redaction.
import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'authorization',
  'secret',
  'apikey',
  'api_key',
  'card',
  'cardnumber',
  'cvv',
  'cvc',
  'ssn',
]);

export const redactMetadata = (obj) => {
  if (!obj || typeof obj !== 'object') return {};
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) continue;
    clean[key] = value && typeof value === 'object' && !Array.isArray(value)
      ? redactMetadata(value)
      : value;
  }
  return clean;
};

export const recordAuditLog = async ({
  actorUserId = 'system',
  action,
  resourceType,
  resourceId = '',
  hotelId = null,
  requestId = '',
  status = 'SUCCESS',
  metadata = {},
}) => {
  if (!action || !resourceType) return null;
  if (mongoose.connection.readyState !== 1) return null;
  try {
    return await AuditLog.create({
      actorUserId: String(actorUserId),
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : '',
      hotelId: hotelId || null,
      requestId: requestId ? String(requestId) : '',
      status,
      metadata: redactMetadata(metadata),
    });
  } catch {
    return null;
  }
};
