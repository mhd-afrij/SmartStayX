// paymentRoutes.js — Payment, Checkout, Intent, and Refund routes.
import express from 'express';
import rateLimit from 'express-rate-limit';
import { protect, requireActiveAccount, authorizePermissions } from '../middleware/authMiddleware.js';
import { PERMISSIONS } from '../constants/roles.js';
import {
  createCheckout,
  createPaymentIntent,
  listPayments,
  getPaymentById,
  getPaymentsByBooking,
  refundPayment,
} from '../controllers/paymentController.js';

const paymentRouter = express.Router();

const financialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many payment requests, please try again later' },
});

paymentRouter.post('/create-checkout', financialLimiter, protect, requireActiveAccount, authorizePermissions(PERMISSIONS.PAYMENTS_CREATE), createCheckout);
paymentRouter.post('/create-intent', financialLimiter, protect, requireActiveAccount, authorizePermissions(PERMISSIONS.PAYMENTS_CREATE), createPaymentIntent);
paymentRouter.get('/', protect, requireActiveAccount, authorizePermissions(PERMISSIONS.PAYMENTS_READ), listPayments);
paymentRouter.get('/booking/:bookingId', protect, requireActiveAccount, authorizePermissions(PERMISSIONS.PAYMENTS_READ), getPaymentsByBooking);
paymentRouter.get('/:id', protect, requireActiveAccount, authorizePermissions(PERMISSIONS.PAYMENTS_READ), getPaymentById);
paymentRouter.post('/:id/refund', financialLimiter, protect, requireActiveAccount, authorizePermissions(PERMISSIONS.PAYMENTS_REFUND), refundPayment);

export default paymentRouter;
