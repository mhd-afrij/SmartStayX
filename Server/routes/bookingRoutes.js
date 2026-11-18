// bookingRoutes.js — Booking CRUD, availability, checkout, and payment routes
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import bookingValidators from "../validators/bookingValidators.js";
import { checkAvailabilityAPI, createBooking, createCheckoutSession, confirmCheckoutSession, cancelBooking, requestRefund, handleRefund, modifyBooking, setPaymentMethod, getUserBookings, getHotelBookings, deleteOwnerBooking, updateOwnerBookingPayment, updateOwnerBookingStatus, calculatePrice } from "../controllers/bookingController.js";

// Booking API routes.
const bookingRouter = express.Router();

// POST /check-availability — Check room availability for given dates
bookingRouter.post("/check-availability", validateRequest({ body: bookingValidators.checkAvailabilityBody }), checkAvailabilityAPI);
// POST /calculate-price — Calculate the total price for a booking
bookingRouter.post("/calculate-price", validateRequest({ body: bookingValidators.calculatePriceBody }), calculatePrice);
// POST /book — Create a new booking (auth required)
bookingRouter.post("/book", protect, validateRequest({ body: bookingValidators.createBookingBody }), createBooking);
// POST /create-checkout-session — Create a Stripe checkout session for payment (auth required)
bookingRouter.post("/create-checkout-session", protect, validateRequest({ body: bookingValidators.bookingIdBody }), createCheckoutSession);
// POST /confirm-checkout-session — Confirm a completed Stripe checkout session (auth required)
bookingRouter.post("/confirm-checkout-session", protect, validateRequest({ body: bookingValidators.sessionIdBody }), confirmCheckoutSession);
// POST /cancel — Cancel an existing booking (auth required)
bookingRouter.post("/cancel", protect, validateRequest({ body: bookingValidators.bookingIdBody }), cancelBooking);
// POST /refund-request — Request a refund for a cancelled booking (auth required)
bookingRouter.post("/refund-request", protect, validateRequest({ body: bookingValidators.bookingIdBody }), requestRefund);
// POST /handle-refund — Process/handle a refund manually (auth required)
bookingRouter.post("/handle-refund", protect, handleRefund);
// POST /modify — Modify an existing booking (dates, rooms, etc.) (auth required)
bookingRouter.post("/modify", protect, validateRequest({ body: bookingValidators.modifyBookingBody }), modifyBooking);
// POST /payment-method — Set or update the payment method for a booking (auth required)
bookingRouter.post("/payment-method", protect, validateRequest({ body: bookingValidators.paymentMethodBody }), setPaymentMethod);
// GET /user — Get all bookings for the authenticated user
bookingRouter.get("/user", protect, getUserBookings);
// GET /hotel — Get all bookings for the owner's hotel (auth required)
bookingRouter.get("/hotel", protect, getHotelBookings);
// DELETE /owner/:bookingId — Delete a booking (owner only)
bookingRouter.delete("/owner/:bookingId", protect, deleteOwnerBooking);
// POST /owner/update-payment — Update payment details for a booking (owner only)
bookingRouter.post("/owner/update-payment", protect, updateOwnerBookingPayment);
// PATCH /owner/:bookingId/status — Update booking status (owner only)
bookingRouter.patch("/owner/:bookingId/status", protect, updateOwnerBookingStatus);

export default bookingRouter;
