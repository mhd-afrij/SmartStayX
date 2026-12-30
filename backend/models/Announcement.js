// Announcement.js — Scheduled and immediate admin/hotel announcements.
import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', default: null, index: true },
    createdBy: { type: String, ref: 'User', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    targetAudience: {
      type: String,
      enum: ['ALL', 'GUESTS', 'STAFF', 'MANAGERS'],
      default: 'ALL',
    },
    isPromotional: { type: Boolean, default: false },
    scheduledAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['SCHEDULED', 'SENT', 'CANCELLED', 'FAILED'],
      default: 'SCHEDULED',
      index: true,
    },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

announcementSchema.index({ status: 1, createdAt: -1 });

const Announcement = mongoose.model('Announcement', announcementSchema);

export default Announcement;
