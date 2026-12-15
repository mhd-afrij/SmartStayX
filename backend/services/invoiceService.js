// invoiceService.js — Invoice generation & PDF rendering service.
import Invoice from '../models/Invoice.js';
import Booking from '../models/Booking.js';

const escapePdfText = (str) =>
  String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');

export const generateInvoicePdfBuffer = (invoice) => {
  const lines = [
    'SMARTSTAYX - OFFICIAL INVOICE',
    '------------------------------------------------------------',
    `Invoice Number: ${invoice.invoiceNumber}`,
    `Booking Reference: ${invoice.bookingReference}`,
    `Issue Date: ${new Date(invoice.issuedAt || Date.now()).toISOString().slice(0, 10)}`,
    '',
    `Hotel: ${invoice.hotelSnapshot?.name || 'SmartStayX Partner Hotel'}`,
    `Location: ${invoice.hotelSnapshot?.city || ''} ${invoice.hotelSnapshot?.address || ''}`.trim(),
    `Guest: ${invoice.guestSnapshot?.name || 'Guest'} (${invoice.guestSnapshot?.email || ''})`,
    `Room: ${invoice.roomSnapshot?.roomType || 'Standard'} ${invoice.roomSnapshot?.roomNumber ? '#' + invoice.roomSnapshot.roomNumber : ''}`.trim(),
    `Check-In: ${new Date(invoice.checkInDate).toISOString().slice(0, 10)}`,
    `Check-Out: ${new Date(invoice.checkOutDate).toISOString().slice(0, 10)}`,
    '',
    'PRICE BREAKDOWN',
    `Subtotal: ${invoice.currency || 'USD'} ${Number(invoice.subtotal || 0).toFixed(2)}`,
    `Taxes: ${invoice.currency || 'USD'} ${Number(invoice.taxes || 0).toFixed(2)}`,
    `Fees: ${invoice.currency || 'USD'} ${Number(invoice.fees || 0).toFixed(2)}`,
    `Total Amount: ${invoice.currency || 'USD'} ${Number(invoice.totalAmount || 0).toFixed(2)}`,
    '',
    `Payment Status: ${invoice.paymentStatus || 'PENDING'}`,
    `Transaction Ref: ${invoice.transactionReference || 'N/A'}`,
  ];

  const textOps = lines
    .map((line, idx) => `BT /F1 11 Tf 50 ${760 - idx * 18} Td (${escapePdfText(line)}) Tj ET`)
    .join('\n');

  const streamContent = `${textOps}\n`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
};

export const getOrCreateInvoiceForBooking = async (bookingId) => {
  const existing = await Invoice.findOne({ booking: bookingId });
  if (existing) return existing;

  const booking = await Booking.findById(bookingId)
    .populate('hotel', 'name address city contact')
    .populate('room', 'roomType roomNumber')
    .populate('user', 'name email');

  if (!booking) return null;

  const totalAmount = Number(booking.totalPrice || 0);
  const taxes = Number(booking.taxAmount || 0);
  const fees = Number(booking.feeAmount || 0);
  const subtotal = Math.max(0, Number((totalAmount - taxes - fees).toFixed(2)));
  const invoiceNumber = `INV-${String(booking._id).slice(-6).toUpperCase()}-${Date.now().toString().slice(-4)}`;

  return Invoice.create({
    invoiceNumber,
    booking: booking._id,
    bookingReference: String(booking._id),
    hotel: booking.hotel?._id || booking.hotel,
    user: booking.user?._id || booking.user,
    hotelSnapshot: {
      name: booking.hotel?.name || '',
      address: booking.hotel?.address || '',
      city: booking.hotel?.city || '',
      contact: booking.hotel?.contact || '',
    },
    guestSnapshot: {
      name: booking.user?.name || '',
      email: booking.user?.email || '',
    },
    roomSnapshot: {
      roomType: booking.room?.roomType || '',
      roomNumber: booking.room?.roomNumber || '',
    },
    checkInDate: booking.checkInDate,
    checkOutDate: booking.checkOutDate,
    subtotal,
    taxes,
    fees,
    totalAmount,
    currency: booking.currency || 'USD',
    paymentStatus: booking.isPaid ? 'PAID' : 'PENDING',
    transactionReference: booking.stripePaymentIntentId || booking.stripeSessionId || '',
  });
};
