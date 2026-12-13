// invoiceController.js — Invoice listing, retrieval, and PDF download.
import Invoice from '../models/Invoice.js';
import { ROLES, normalizeRole } from '../constants/roles.js';
import { generateInvoicePdfBuffer, getOrCreateInvoiceForBooking } from '../services/invoiceService.js';

const canAccessInvoice = (user, invoice) => {
  const role = normalizeRole(user.role);
  if (role === ROLES.SUPER_ADMIN) return true;
  if (role === ROLES.GUEST) return String(invoice.user) === String(user._id);
  if (user.assignedHotelId && String(invoice.hotel) === String(user.assignedHotelId)) return true;
  return String(invoice.user) === String(user._id);
};

export const listInvoices = async (req, res) => {
  try {
    const role = normalizeRole(req.user.role);
    const filter = {};
    if (role === ROLES.GUEST) {
      filter.user = req.user._id;
    } else if (role !== ROLES.SUPER_ADMIN && req.user.assignedHotelId) {
      filter.hotel = req.user.assignedHotelId;
    }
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
      invoice = await getOrCreateInvoiceForBooking(req.params.id);
    }
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (!canAccessInvoice(req.user, invoice)) {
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
      invoice = await getOrCreateInvoiceForBooking(req.params.id);
    }
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (!canAccessInvoice(req.user, invoice)) {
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
