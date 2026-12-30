// Invoice.js — Persistent invoice metadata for bookings and payments.
import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true, index: true },
    bookingReference: { type: String, required: true },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    user: { type: String, ref: 'User', required: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    hotelSnapshot: {
      name: { type: String, default: '' },
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      contact: { type: String, default: '' },
    },
    guestSnapshot: {
      name: { type: String, default: '' },
      email: { type: String, default: '' },
    },
    roomSnapshot: {
      roomType: { type: String, default: '' },
      roomNumber: { type: String, default: '' },
    },
    checkInDate: { type: Date, required: true },
    checkOutDate: { type: Date, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    taxes: { type: Number, default: 0, min: 0 },
    fees: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    paymentStatus: { type: String, default: 'PENDING' },
    transactionReference: { type: String, default: '' },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

invoiceSchema.index({ hotel: 1, createdAt: -1 });

const Invoice = mongoose.model('Invoice', invoiceSchema);

export default Invoice;
