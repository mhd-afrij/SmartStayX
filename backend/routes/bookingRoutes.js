// bookingRoutes.js — Booking CRUD, availability, checkout, and payment routes
import express from "express";
import rateLimit from "express-rate-limit";
import { protect, requireActiveAccount, requireHotelOwner } from "../middleware/authMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import bookingValidators from "../validators/bookingValidators.js";
import { checkAvailabilityAPI, createBooking, createCheckoutSession, confirmCheckoutSession, cancelBooking, requestRefund, handleRefund, modifyBooking, setPaymentMethod, getUserBookings, getHotelBookings, getBookingById, deleteOwnerBooking, updateOwnerBookingPayment, updateOwnerBookingStatus, calculatePrice } from "../controllers/bookingController.js";

// Booking API routes.
const bookingRouter = express.Router();

// Money-moving endpoints get a tighter budget than ordinary browsing.
const financialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: "Too many payment requests, please try again later" },
});

// POST /check-availability — Check room availability for given dates
bookingRouter.post("/check-availability", validateRequest({ body: bookingValidators.checkAvailabilityBody }), checkAvailabilityAPI);
// POST /calculate-price — Calculate the total price for a booking
bookingRouter.post("/calculate-price", validateRequest({ body: bookingValidators.calculatePriceBody }), calculatePrice);
// POST /book — Create a new booking (auth required)
bookingRouter.post("/book", protect, requireActiveAccount, validateRequest({ body: bookingValidators.createBookingBody }), createBooking);
// POST /create-checkout-session — Create a Stripe checkout session for payment (auth required)
bookingRouter.post("/create-checkout-session", financialLimiter, protect, requireActiveAccount, validateRequest({ body: bookingValidators.checkoutSessionBody }), createCheckoutSession);
// POST /confirm-checkout-session — Reconcile a completed Stripe checkout session (auth required)
bookingRouter.post("/confirm-checkout-session", financialLimiter, protect, requireActiveAccount, validateRequest({ body: bookingValidators.sessionIdBody }), confirmCheckoutSession);
// POST /cancel — Cancel an existing booking (auth required)
bookingRouter.post("/cancel", protect, requireActiveAccount, validateRequest({ body: bookingValidators.bookingIdBody }), cancelBooking);
// POST /refund-request — Request a refund for a paid booking (auth required)
bookingRouter.post("/refund-request", financialLimiter, protect, requireActiveAccount, validateRequest({ body: bookingValidators.bookingIdBody }), requestRefund);
// POST /handle-refund — Approve or deny a refund (hotel owner only)
bookingRouter.post("/handle-refund", financialLimiter, protect, requireActiveAccount, requireHotelOwner, validateRequest({ body: bookingValidators.refundActionBody }), handleRefund);
// POST /modify — Modify an existing booking (dates, rooms, etc.) (auth required)
bookingRouter.post("/modify", protect, requireActiveAccount, validateRequest({ body: bookingValidators.modifyBookingBody }), modifyBooking);
// POST /payment-method — Set or update the payment method for a booking (auth required)
bookingRouter.post("/payment-method", protect, requireActiveAccount, validateRequest({ body: bookingValidators.paymentMethodBody }), setPaymentMethod);
// GET /user — Get all bookings for the authenticated user
bookingRouter.get("/user", protect, requireActiveAccount, getUserBookings);
// GET /hotel — Get all bookings for the owner's hotel (auth required)
bookingRouter.get("/hotel", protect, requireActiveAccount, requireHotelOwner, getHotelBookings);
// GET /:bookingId — Get a single booking by ID (guest owner or authorized hotel staff)
bookingRouter.get("/:bookingId", protect, requireActiveAccount, getBookingById);
// DELETE /owner/:bookingId — Delete a booking (owner only)
bookingRouter.delete("/owner/:bookingId", protect, requireActiveAccount, requireHotelOwner, deleteOwnerBooking);
// POST /owner/update-payment — Update payment details for a booking (owner only)
bookingRouter.post("/owner/update-payment", financialLimiter, protect, requireActiveAccount, requireHotelOwner, updateOwnerBookingPayment);
// PATCH /owner/:bookingId/status — Update booking status (owner only)
bookingRouter.patch("/owner/:bookingId/status", protect, requireActiveAccount, requireHotelOwner, updateOwnerBookingStatus);

export default bookingRouter;
