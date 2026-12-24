// invoiceController.js — Invoice listing, retrieval, and PDF download.
import Invoice from '../models/Invoice.js';
import Booking from '../models/Booking.js';
import { canAccessHotel, tenantFilter } from '../utils/tenantAccess.js';
import { generateInvoicePdfBuffer, getOrCreateInvoiceForBooking } from '../services/invoiceService.js';

const canAccessInvoice = async (user, invoice) => {
  if (String(invoice.user) === String(user._id)) return true;
  return canAccessHotel(user, invoice.hotel);
};

// Only generate an invoice from a booking id after the caller is proven to have access to that booking.
const invoiceForAuthorizedBooking = async (user, bookingId) => {
  if (typeof bookingId !== 'string' || !/^[a-f\d]{24}$/i.test(bookingId)) return null;
  const booking = await Booking.findById(bookingId).select('user hotel').lean();
  if (!booking) return null;
  if (String(booking.user) !== String(user._id) && !(await canAccessHotel(user, booking.hotel))) return null;
  return getOrCreateInvoiceForBooking(bookingId);
};

export const listInvoices = async (req, res) => {
  try {
    const filter = await tenantFilter(req.user);
    const invoices = await Invoice.find(filter).sort({ issuedAt: -1 }).limit(100).lean();
    return res.json({ success: true, invoices });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
export const getInvoiceById = async (req, res) => {
  try {
    let invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) {
      invoice = await invoiceForAuthorizedBooking(req.user, req.params.id);
    }
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (!(await canAccessInvoice(req.user, invoice))) {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot access this invoice' });
    }
    return res.json({ success: true, invoice });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const downloadInvoicePdf = async (req, res) => {
  try {
    let invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) {
      invoice = await invoiceForAuthorizedBooking(req.user, req.params.id);
    }
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (!(await canAccessInvoice(req.user, invoice))) {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot download this invoice' });
    }
    const pdfBuffer = generateInvoicePdfBuffer(invoice);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    return res.send(pdfBuffer);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
