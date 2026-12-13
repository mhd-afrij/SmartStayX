// invoiceRoutes.js — Invoice listing, detail, and PDF download routes.
import express from 'express';
import { protect, requireActiveAccount } from '../middleware/authMiddleware.js';
import { listInvoices, getInvoiceById, downloadInvoicePdf } from '../controllers/invoiceController.js';

const invoiceRouter = express.Router();

invoiceRouter.get('/', protect, requireActiveAccount, listInvoices);
invoiceRouter.get('/:id', protect, requireActiveAccount, getInvoiceById);
invoiceRouter.get('/:id/download', protect, requireActiveAccount, downloadInvoicePdf);

export default invoiceRouter;
