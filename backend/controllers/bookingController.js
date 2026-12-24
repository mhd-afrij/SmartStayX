// bookingController.js — Booking lifecycle: availability, pricing, checkout, payment, cancellation
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import Booking from "../models/Booking.js";
import Room from "../models/Room.js";
import Hotel from "../models/Hotel.js";
import Review from "../models/Review.js";
import bookingService from "../services/bookingService.js";
import WebhookLog from "../models/WebhookLog.js";
import { constructEvent, getStripe } from "../utils/stripeUtil.js";
import { BOOKING_STATUS } from "../constants/bookingStatuses.js";
import { BOOKING_ERRORS, BOOKING_SUCCESS } from "../constants/messages.js";
import bookingConfig from "../config/bookingConfig.js";
import { notifyNewBooking, notifyPaymentReceived, notifyCancellation, notifyRefundRequest, notifyReservationChange } from "../utils/notificationHelper.js";
import { isHoldExpired } from "../utils/bookingHold.js";
import { buildPricingBreakdown } from "../utils/domainModel.js";
import { assertChargeableAmount, normalizeCurrency, resolvePaymentEvent, summarizeStripeEvent, PAYMENT_OUTCOME } from "../utils/paymentLedger.js";
import logger from "../utils/logger.js";

// ---------------------------------------------------------------------------
// Public booking actions — availability, pricing, creation
// ---------------------------------------------------------------------------

// Check if a room is available for given date range
export const checkAvailabilityAPI = async (req, res, next) => {
  try {
    const { room, checkInDate, checkOutDate } = req.body;
    const isAvailable = await bookingService.checkAvailability({ room, checkInDate, checkOutDate });
    res.json({ success: true, isAvailable });
  } catch (error) {
    next(error);
  }
};

// Calculate dynamic pricing for a room including discounts and offers
export const calculatePrice = async (req, res, next) => {
  try {
    const { roomId, checkInDate, checkOutDate, guests, offerId } = req.body;
    if (typeof roomId !== "string" || !mongoose.Types.ObjectId.isValid(roomId)) {
      return res.json({ success: false, message: BOOKING_ERRORS.ROOM_NOT_FOUND });
    }
    const roomData = await Room.findById(roomId).populate("hotel");
    if (!roomData) {
      return res.json({ success: false, message: BOOKING_ERRORS.ROOM_NOT_FOUND });
    }

    // Detect logged-in user (route is public, but Clerk auth is available)
    const auth = typeof req.auth === "function" ? req.auth() : req.auth;
    const userId = auth?.userId || undefined;

    const pricing = await bookingService.calculateBookingPricing({
      roomData,
      checkInDate,
      checkOutDate,
      guests: guests || 1,
      offerId: offerId || undefined,
      userId,
    });
    res.json({ success: true, pricing });
  } catch (error) {
    next(error);
  }
};

// Create a new booking with hold on room availability
export const createBooking = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const {
      room, checkInDate, checkOutDate, guests, offerId,
      guestEmail, guestPhone, specialRequests, ratePlan, addOns, paymentMethod,
    } = req.body;
    const guestDisplayName = req.body.guestDisplayName || req.user?.name || 'Guest';
    const result = await bookingService.createBooking({
      userId, room, checkInDate, checkOutDate, guests, offerId, guestDisplayName,
      guestEmail, guestPhone, specialRequests, ratePlan, addOns, paymentMethod,
    });
    notifyNewBooking(result.booking);
    res.json({
      success: true,
      message: BOOKING_SUCCESS.CREATED,
      booking: result.booking,
      pricing: result.pricing,
      idempotencyKey: result.idempotencyKey,
      holdExpiresAt: result.holdExpiresAt,
    });
  } catch (error) {
    next(error);
  }
};

// ---------------------------------------------------------------------------
// User booking management — cancel, refund, modify
// ---------------------------------------------------------------------------

// Fetch all bookings for the authenticated user
export const getUserBookings = async (req, res) => {
  try {
    const user = req.user._id;
    const bookings = await Booking.find({ user })
      .populate("room hotel")
      .sort({ createdAt: -1 });

    res.json({ success: true, bookings });
  } catch (error) {
    res.json({ success: false, message: BOOKING_ERRORS.FAILED_FETCH });
  }
};

// Cancel a user's unpaid booking before check-in
export const cancelBooking = async (req, res) => {
  try {
    const user = req.user._id;
    const { bookingId } = req.body;

    if (typeof bookingId !== 'string') {
      return res.json({ success: false, message: "bookingId is required" });
    }

    const booking = await Booking.findOne({ _id: bookingId, user });
    if (!booking) {
      return res.json({ success: false, message: "Booking not found" });
    }

    if (booking.status === BOOKING_STATUS.CANCELLED) {
      return res.json({ success: true, message: BOOKING_ERRORS.ALREADY_CANCELLED, booking });
    }

    if (booking.isPaid) {
      return res.json({ success: false, message: BOOKING_ERRORS.PAID_CANNOT_CANCEL });
    }

    const now = new Date();
    if (new Date(booking.checkInDate) <= now) {
      return res.json({ success: false, message: BOOKING_ERRORS.CANCELLED_ON_AFTER_CHECKIN });
    }

    booking.status = BOOKING_STATUS.CANCELLED;
    await booking.save();
    notifyCancellation(booking);

    return res.json({ success: true, message: BOOKING_SUCCESS.CANCELLED, booking });
  } catch (error) {
    return res.json({ success: false, message: BOOKING_ERRORS.FAILED_CANCEL });
  }
};

// Request a refund for a paid booking
export const requestRefund = async (req, res) => {
  try {
    const user = req.user;
    const { bookingId } = req.body;

    if (typeof bookingId !== 'string') {
      return res.json({ success: false, message: BOOKING_ERRORS.BOOKING_ID_REQUIRED });
    }

    const booking = await Booking.findOne({ _id: bookingId, user: user._id }).populate("room hotel");
    if (!booking) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    }

    if (!booking.isPaid) {
      return res.json({ success: false, message: "Only paid bookings can request a refund" });
    }

    if (booking.refundStatus === "pending") {
      return res.json({ success: false, message: "A refund request is already pending for this booking" });
    }

    if (booking.refundStatus === "approved" || booking.refundStatus === "refunded") {
      return res.json({ success: false, message: "This booking has already been refunded" });
    }

    booking.refundStatus = "pending";
    await booking.save();

    notifyRefundRequest(booking, user);

    return res.json({ success: true, message: BOOKING_SUCCESS.REFUND_REQUESTED, booking });
  } catch (error) {
    logger.error('Refund request failed: %s', error.message);
    return res.json({ success: false, message: "Failed to submit refund request" });
  }
};

// Approve or deny a pending refund request (hotel owner action)
export const handleRefund = async (req, res) => {
  try {
    const ownerId = req.user._id;
    const { bookingId, action } = req.body;

    if (typeof bookingId !== 'string') {
      return res.json({ success: false, message: BOOKING_ERRORS.BOOKING_ID_REQUIRED });
    }

    if (!["approved", "denied"].includes(action)) {
      return res.json({ success: false, message: "action must be 'approved' or 'denied'" });
    }

    const booking = await Booking.findById(bookingId).populate("hotel");
    if (!booking) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    }

    if (String(booking.hotel.owner) !== String(ownerId)) {
      return res.json({ success: false, message: "Not authorized to handle this refund" });
    }

    if (booking.refundStatus !== "pending") {
      return res.json({ success: false, message: "No pending refund request for this booking" });
    }

    if (action === "approved") {
      const stripe = getStripe();
      if (!stripe) return res.json({ success: false, message: BOOKING_ERRORS.STRIPE_NOT_CONFIGURED });
      if (!booking.paymentIntentId) {
        return res.json({ success: false, message: "No Stripe payment to refund" });
      }
      if (![PAYMENT_OUTCOME.SUCCEEDED, PAYMENT_OUTCOME.PARTIALLY_REFUNDED].includes(booking.paymentState)) {
        return res.json({ success: false, message: "No successful Stripe payment to refund" });
      }
      // Stable key: a retried approval cannot issue a second refund.
      await stripe.refunds.create(
        { payment_intent: booking.paymentIntentId },
        { idempotencyKey: `refund_${booking._id}` }
      );
      booking.paymentState = PAYMENT_OUTCOME.REFUNDED;
      booking.refundStatus = "refunded";
      booking.isPaid = false;
      // Refunds close the stay; they must never leave or restore a confirmed state.
      if (![BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED].includes(booking.status)) {
        booking.status = BOOKING_STATUS.CANCELLED;
      }
    } else {
      booking.refundStatus = "denied";
    }
    await booking.save();

    await bookingService.recordFinancialAudit({
      eventKey: `refund_${action}:${booking._id}`,
      action: `refund.${action}`,
      outcome: action === "approved" ? PAYMENT_OUTCOME.REFUNDED : 'denied',
      booking,
      minorUnits: undefined,
      currency: normalizeCurrency(),
      paymentIntentId: booking.paymentIntentId,
      actor: ownerId.toString(),
      reason: '',
    });

    return res.json({ success: true, message: BOOKING_SUCCESS.REFUND_HANDLED, booking });
  } catch (error) {
    logger.error('Refund handling failed: %s', error.message);
    return res.json({ success: false, message: "Failed to process refund" });
  }
};

// Modify an existing unpaid booking's dates, guests, or room
export const modifyBooking = async (req, res) => {
  try {
    const user = req.user._id;
    const { bookingId, checkInDate, checkOutDate, guests } = req.body;

    if (typeof bookingId !== 'string') {
      return res.json({ success: false, message: BOOKING_ERRORS.BOOKING_ID_REQUIRED });
    }

    const booking = await Booking.findOne({ _id: bookingId, user }).populate("room hotel");
    if (!booking) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    }

    if (booking.status === BOOKING_STATUS.CANCELLED) {
      return res.json({ success: false, message: BOOKING_ERRORS.CANCELLED_CANNOT_MODIFY });
    }

    if (booking.isPaid) {
      return res.json({ success: false, message: BOOKING_ERRORS.PAID_CANNOT_MODIFY });
    }

    const now = new Date();
    if (new Date(booking.checkInDate) <= now) {
      return res.json({ success: false, message: BOOKING_ERRORS.MODIFY_ON_AFTER_CHECKIN });
    }

    const nextCheckInDate = checkInDate || booking.checkInDate;
    const nextCheckOutDate = checkOutDate || booking.checkOutDate;
    const nextGuests = Number(guests ?? booking.guests);

    const isAvailable = await bookingService.checkAvailability({
      room: String(booking.room._id),
      checkInDate: nextCheckInDate,
      checkOutDate: nextCheckOutDate,
      excludeBookingId: booking._id,
    });

    if (!isAvailable) {
      return res.json({ success: false, message: BOOKING_ERRORS.ROOM_NOT_AVAILABLE });
    }

    const roomData = await Room.findById(booking.room._id).populate("hotel");
    if (!roomData) {
      return res.json({ success: false, message: BOOKING_ERRORS.ROOM_NOT_FOUND });
    }

    if (!Number.isFinite(nextGuests) || nextGuests < 1) {
      return res.json({ success: false, message: BOOKING_ERRORS.GUESTS_MINIMUM });
    }

    const pricing = await bookingService.calculateBookingPricing({
      roomData,
      checkInDate: nextCheckInDate,
      checkOutDate: nextCheckOutDate,
      guests: nextGuests,
      userId: user,
    });

    if (!pricing) {
      return res.json({ success: false, message: BOOKING_ERRORS.PRICING_FAILED });
    }

    booking.checkInDate = nextCheckInDate;
    booking.checkOutDate = nextCheckOutDate;
    booking.guests = pricing.guests;
    booking.nights = pricing.nights;
    booking.basePricePerNight = pricing.basePricePerNight;
    booking.dynamicPricePerNight = pricing.dynamicPricePerNight;
    booking.priceMultiplier = pricing.priceMultiplier;
    booking.totalPrice = pricing.totalPrice;
    booking.pricingBreakdown = buildPricingBreakdown({
      pricing,
      currency: booking.hotel?.currency || bookingConfig.defaultCurrency,
      capturedAt: new Date(),
    });
    booking.status = BOOKING_STATUS.PENDING;
    if (!booking.isPaid) {
      const holdMinutes = booking.hotel?.pricingRules?.holdMinutes || bookingConfig.holdMinutes;
      booking.holdExpiresAt = new Date(Date.now() + holdMinutes * 60 * 1000);
      booking.idempotencyKey = new mongoose.Types.ObjectId().toString();
    }

    await booking.save();
    notifyReservationChange(booking);

    return res.json({
      success: true,
      message: BOOKING_SUCCESS.MODIFIED,
      booking,
    });
  } catch (error) {
    return res.json({ success: false, message: BOOKING_ERRORS.FAILED_MODIFY });
  }
};

// ---------------------------------------------------------------------------
// Payment actions — manual pay, payment method selection
// ---------------------------------------------------------------------------

// Set or update the payment method for a booking
export const setPaymentMethod = async (req, res) => {
  try {
    const user = req.user._id;
    const { bookingId, paymentMethod } = req.body;

    if (typeof bookingId !== 'string' || !paymentMethod) {
      return res.json({ success: false, message: BOOKING_ERRORS.BOOKING_ID_AND_METHOD_REQUIRED });
    }
    if (!["Stripe", "Pay At Hotel"].includes(paymentMethod)) {
      return res.json({ success: false, message: "Unsupported payment method" });
    }

    const booking = await Booking.findOne({ _id: bookingId, user });
    if (!booking) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    }
    if (booking.isPaid || booking.paymentIntentId || booking.paymentState !== "unpaid") {
      return res.json({ success: false, message: "Payment method cannot change after payment starts" });
    }

    booking.paymentMethod = paymentMethod;
    await booking.save();

    res.json({ success: true, booking });
  } catch (error) {
    res.json({ success: false, message: BOOKING_ERRORS.FAILED_UPDATE_PAYMENT });
  }
};

// ---------------------------------------------------------------------------
// Stripe — checkout session, session confirmation, webhooks
// ---------------------------------------------------------------------------

// Create a Stripe Checkout session for a pending booking
export const createCheckoutSession = async (req, res, next) => {
  try {
    const stripe = getStripe();
    if (!stripe) return res.json({ success: false, message: BOOKING_ERRORS.STRIPE_NOT_CONFIGURED });

    const user = req.user._id;
    const { bookingId, uiMode } = req.body;
    if (typeof bookingId !== 'string') return res.json({ success: false, message: BOOKING_ERRORS.BOOKING_ID_REQUIRED });

    const booking = await Booking.findOne({ _id: bookingId, user }).populate("room hotel");
    if (!booking) return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    if (booking.isPaid) return res.json({ success: false, message: BOOKING_ERRORS.ALREADY_PAID });
    const isPayableStatus =
      booking.status === BOOKING_STATUS.PENDING || booking.status === BOOKING_STATUS.CONFIRMED;
    if (!isPayableStatus) return res.json({ success: false, message: BOOKING_ERRORS.NOT_PENDING });
    if (booking.holdExpiresAt && new Date(booking.holdExpiresAt) <= new Date()) {
      return res.json({ success: false, message: BOOKING_ERRORS.HOLD_EXPIRED });
    }

    // Only trust the request Origin when it is one of the configured frontends (no open redirect after payment).
    const allowedFrontends = String(process.env.FRONTEND_URL || '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
    const requestOrigin = String(req.headers.origin || '').replace(/\/+$/, '');
    const frontendBaseUrl = allowedFrontends.includes(requestOrigin) ? requestOrigin : (allowedFrontends[0] || '');
    if (!frontendBaseUrl) return res.status(500).json({ success: false, message: BOOKING_ERRORS.FRONTEND_URL_NOT_CONFIGURED });

    // Amounts come only from the persisted server-side total; the client sends just bookingId.
    const currency = normalizeCurrency();
    const unitAmount = assertChargeableAmount(booking.totalPrice, currency);
    const userId = user.toString();
    const isEmbedded = uiMode === 'embedded';

    const sessionParams = {
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: unitAmount,
            product_data: {
              name: `${booking.hotel?.name || "Hotel"} - ${booking.room?.roomType || "Room"}`,
              description: `Booking ${new Date(booking.checkInDate).toDateString()} to ${new Date(booking.checkOutDate).toDateString()}`,
            },
          },
        },
      ],
      ...(isEmbedded
        ? {
            ui_mode: "embedded_page",
            return_url: `${frontendBaseUrl}/my-bookings?payment=success&session_id={CHECKOUT_SESSION_ID}`,
          }
        : {
            success_url: `${frontendBaseUrl}/my-bookings?payment=success&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${frontendBaseUrl}/my-bookings?payment=cancelled`,
          }),
      // PaymentIntent metadata lets non-session events (payment_failed, refunds) find the booking.
      payment_intent_data: { metadata: { bookingId, userId } },
      metadata: { bookingId, userId, idempotencyKey: booking.idempotencyKey || "" },
      // Retrying this request returns the same session instead of creating a second payable one.
    };

    const idempotencyKey = isEmbedded
      ? `checkout_embedded_page_${booking.idempotencyKey || bookingId}`
      : `checkout_${booking.idempotencyKey || bookingId}`;

    const session = await stripe.checkout.sessions.create(sessionParams, { idempotencyKey });

    await bookingService.recordFinancialAudit({
      eventKey: `checkout_created:${session.id}`,
      action: 'checkout.session.create',
      outcome: 'created',
      booking,
      minorUnits: unitAmount,
      currency,
      stripeEventId: session.id,
      actor: userId,
      reason: isEmbedded ? 'embedded' : '',
    });
    if (isEmbedded) {
      return res.json({
        success: true,
        sessionId: session.id,
        clientSecret: session.client_secret,
        uiMode: 'embedded',
      });
    }
    return res.json({ success: true, sessionId: session.id, url: session.url });
  } catch (error) {
    next(error);
  }
};

// Verify Stripe session payment status and confirm booking
export const confirmCheckoutSession = async (req, res, next) => {
  try {
    const stripe = getStripe();
    if (!stripe) return res.json({ success: false, message: BOOKING_ERRORS.STRIPE_NOT_CONFIGURED });

    const user = req.user._id;
    const { sessionId } = req.body;
    if (!sessionId) return res.json({ success: false, message: "sessionId is required" });

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const bookingId = session?.metadata?.bookingId;
    const sessionUserId = session?.metadata?.userId;

    if (!bookingId) return res.json({ success: false, message: BOOKING_ERRORS.SESSION_NOT_FOUND });
    if (sessionUserId && sessionUserId !== user.toString()) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_AUTHORIZED_PAYMENT });
    }

    const booking = await Booking.findOne({ _id: bookingId, user });
    if (!booking) return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });

    if (session.payment_status === "paid") {
      // The redirect is only a hint: Stripe is re-queried and the same ledger rules as the
      // webhook decide whether this payment may change the booking.
      const holdExpired = isHoldExpired(booking);
      const result = await bookingService.confirmPayment({
        bookingId: booking._id.toString(),
        paymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : undefined,
        amount: session.amount_total,
        currency: session.currency,
        eventCreated: session.created,
        eventId: `session_${session.id}`,
        actor: user.toString(),
      });
      if (result.applied) notifyPaymentReceived(result.booking);
      if (result.reason === "amount_mismatch") {
        return res.json({ success: false, message: "Payment amount does not match this booking" });
      }
      return res.json({
        success: true,
        paid: Boolean(result.booking?.isPaid),
        holdExpired: Boolean(holdExpired || result.holdExpired),
        booking: result.booking,
      });
    }

    return res.json({ success: true, paid: false, message: BOOKING_ERRORS.PAYMENT_NOT_COMPLETED });
  } catch (error) {
    next(error);
  }
};

// Handle Stripe webhook events: signature, atomic idempotency, ledger state, audit.
export const stripeWebhook = async (req, res, next) => {
  try {
    if (!process.env.STRIPE_WEBHOOK_SECRET) return res.status(500).send("Stripe webhook is not configured");

    const sig = req.headers["stripe-signature"];
    let event;
    try {
      // req.body is the raw Buffer from express.raw() — never re-serialize before verifying.
      event = constructEvent(req.body, sig);
    } catch (err) {
      logger.warn('Stripe webhook signature rejected: %s', err.message);
      return res.status(400).send('Webhook signature verification failed');
    }

    const context = resolvePaymentEvent(event);

    // Claim the event atomically. The unique index on eventId makes concurrent
    // duplicate deliveries safe; a duplicate gets 200 without reprocessing.
    try {
      await WebhookLog.create({
        eventId: event.id,
        type: event.type,
        status: 'processing',
        payload: summarizeStripeEvent(event, context),
      });
    } catch (err) {
      if (err.code === 11000) return res.status(200).json({ received: true, duplicate: true });
      throw err;
    }

    try {
      const financialOutcomes = [
        PAYMENT_OUTCOME.SUCCEEDED, PAYMENT_OUTCOME.FAILED,
        PAYMENT_OUTCOME.PARTIALLY_REFUNDED, PAYMENT_OUTCOME.REFUNDED,
      ];
      if (financialOutcomes.includes(context.outcome)) {
        const result = context.outcome === PAYMENT_OUTCOME.SUCCEEDED
          ? await bookingService.confirmPayment({
            bookingId: context.bookingId,
            paymentIntentId: context.paymentIntentId,
            amount: context.amount,
            currency: context.currency,
            eventCreated: context.eventCreated,
            eventId: context.eventId,
          })
          : await bookingService.applyPaymentEvent({ context });

        if (result.applied && context.outcome === PAYMENT_OUTCOME.SUCCEEDED) {
          notifyPaymentReceived(result.booking);
        }
      }

      // Only a fully handled event is marked processed.
      await WebhookLog.updateOne(
        { eventId: event.id },
        { $set: { status: 'processed', processedAt: new Date() } }
      );
      return res.status(200).json({ received: true, outcome: context.outcome });
    } catch (err) {
      // Release the claim so Stripe's retry can process the event again.
      await WebhookLog.deleteOne({ eventId: event.id });
      throw err;
    }
  } catch (error) {
    next(error);
  }
};

// ---------------------------------------------------------------------------
// Owner Booking Management — delete, update payment/status
// ---------------------------------------------------------------------------

// Delete a booking from a hotel owned by the current owner
export const deleteOwnerBooking = async (req, res) => {
  try {
    const ownerId = req.user?._id;
    const { bookingId } = req.params;

    if (!ownerId) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_AUTHORIZED });
    }

    if (!bookingId) {
      return res.json({ success: false, message: BOOKING_ERRORS.BOOKING_ID_REQUIRED });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    }

    const ownerHotel = await Hotel.findOne({ _id: booking.hotel, owner: ownerId });
    if (!ownerHotel) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_AUTHORIZED_DELETE });
    }

    await Booking.findByIdAndDelete(bookingId);

    return res.json({ success: true, message: BOOKING_SUCCESS.BOOKING_DELETED });
  } catch (error) {
    return res.json({ success: false, message: BOOKING_ERRORS.FAILED_DELETE });
  }
};

// Update payment status of a booking (hotel owner action)
export const updateOwnerBookingPayment = async (req, res) => {
  try {
    const ownerId = req.user?._id;
    const { bookingId, isPaid } = req.body;

    if (!ownerId) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_AUTHORIZED });
    }

    if (typeof bookingId !== 'string' || typeof isPaid !== "boolean") {
      return res.json({ success: false, message: BOOKING_ERRORS.BOOKING_ID_AND_PAYMENT_REQUIRED });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    }

    const ownerHotel = await Hotel.findOne({ _id: booking.hotel, owner: ownerId });
    if (!ownerHotel) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_AUTHORIZED_UPDATE });
    }

    // Stripe's webhook is the only writer of Stripe payment state. This endpoint
    // exists for pay-at-hotel bookings, not as a shortcut around Stripe.
    if (booking.paymentMethod === "Stripe" || booking.paymentIntentId || booking.paymentState !== "unpaid") {
      return res.json({ success: false, message: "Stripe payments can only be updated by Stripe" });
    }

    const wasPaid = Boolean(booking.isPaid);
    booking.isPaid = isPaid;
    if (![BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED].includes(booking.status)) {
      booking.status = isPaid ? BOOKING_STATUS.CONFIRMED : BOOKING_STATUS.PENDING;
    }

    await booking.save();
    await bookingService.recordFinancialAudit({
      eventKey: `owner_payment:${randomUUID()}`,
      action: 'owner.payment.update',
      outcome: isPaid ? 'marked_paid' : 'marked_unpaid',
      booking,
      currency: normalizeCurrency(),
      actor: ownerId.toString(),
      reason: 'pay_at_hotel',
    });

    if (!wasPaid && isPaid) {
      notifyPaymentReceived(booking);
    }

    return res.json({ success: true, message: BOOKING_SUCCESS.PAYMENT_UPDATED, booking });
  } catch (error) {
    logger.error('Owner payment update failed: %s', error.message);
    return res.json({ success: false, message: BOOKING_ERRORS.FAILED_OWNER_UPDATE });
  }
};

// Update booking status (hotel owner action)
export const updateOwnerBookingStatus = async (req, res) => {
  try {
    const ownerId = req.user?._id;
    const { bookingId } = req.params;
    const { status } = req.body;

    if (!ownerId) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_AUTHORIZED });
    }
    if (!bookingId || !status) {
      return res.json({ success: false, message: "bookingId and status are required" });
    }

    const booking = await Booking.findById(bookingId).populate("room hotel user");
    if (!booking) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_FOUND });
    }

    const ownerHotel = await Hotel.findOne({ _id: booking.hotel, owner: ownerId });
    if (!ownerHotel) {
      return res.json({ success: false, message: BOOKING_ERRORS.NOT_AUTHORIZED_UPDATE });
    }

    // Owners cannot mint a confirmed stay without a payment, or reopen a closed one.
    if (status === BOOKING_STATUS.CONFIRMED && !booking.isPaid) {
      return res.json({ success: false, message: "An unpaid booking cannot be confirmed" });
    }
    if ([BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED].includes(booking.status) &&
        [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED].includes(status)) {
      return res.json({ success: false, message: "A closed booking cannot be reopened" });
    }

    booking.status = status;
    await booking.save();

    return res.json({ success: true, message: "Booking status updated", booking });
  } catch (error) {
    logger.error('Owner status update failed: %s', error.message);
    return res.json({ success: false, message: BOOKING_ERRORS.FAILED_OWNER_UPDATE });
  }
};

// ---------------------------------------------------------------------------
// Owner Dashboard — aggregated metrics, booking list, trends, ratings
// ---------------------------------------------------------------------------

// Get aggregated booking dashboard data for hotel owner
export const getHotelBookings = async (req, res) => {
  try {
    const auth = typeof req.auth === "function" ? req.auth() : req.auth;
    const userId = auth?.userId;
    const { hotelId } = req.query;

    const allUserHotels = await Hotel.find({ owner: userId });

    if (!allUserHotels || allUserHotels.length === 0) {
      return res.json({
        success: true,
        dashboardData: {
          totalBookings: 0,
          totalRevenue: 0,
          activeStays: 0,
          occupiedRooms: 0,
          totalRooms: 0,
          occupancyPercent: 0,
          revenue: { today: 0, week: 0, month: 0 },
          avgRating: 0,
          upcomingBookings: 0,
          cancelledBookings: 0,
          lastMinuteBookings: 0,
          arrivalsToday: 0,
          departuresToday: 0,
          bookings: [],
          rooms: [],
          trends: [],
          hotel: null,
          allHotels: [],
        },
      });
    }

    const ownedHotelIds = allUserHotels.map((h) => h._id);
    let hotelMatch = { hotel: { $in: ownedHotelIds } };
    let selectedHotel = null;

    if (hotelId && hotelId !== "all") {
      // Only ever trust a caller-supplied hotel ID if this owner actually owns it.
      selectedHotel = ownedHotelIds.some((id) => id.toString() === hotelId)
        ? allUserHotels.find((h) => h._id.toString() === hotelId)
        : null;
      hotelMatch = selectedHotel
        ? { hotel: new mongoose.Types.ObjectId(hotelId) }
        : { hotel: { $in: [] } };
    }

    const now = new Date();
    const today = new Date(now.toDateString());
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = 50;
    const trendDays = 7;
    const revenueDays = 30;
    const weekAgo = new Date(now.getTime() - trendDays * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - revenueDays * 24 * 60 * 60 * 1000);

    // Single-pass MongoDB aggregation: total bookings, revenue, active stays,
    // revenue by period, upcoming/cancelled/last-minute counts.
    const [aggResult] = await Booking.aggregate([
      { $match: hotelMatch },
      {
        $facet: {
          metrics: [
            {
              $group: {
                _id: null,
                totalBookings: { $sum: 1 },
                totalRevenue: { $sum: { $cond: ["$isPaid", "$totalPrice", 0] } },
                activeStays: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $lte: ["$checkInDate", now] },
                          { $gte: ["$checkOutDate", now] },
                          { $ne: ["$status", BOOKING_STATUS.CANCELLED] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                revenueToday: {
                  $sum: { $cond: [{ $and: ["$isPaid", { $gte: ["$createdAt", today] }] }, "$totalPrice", 0] },
                },
                revenueWeek: {
                  $sum: { $cond: [{ $and: ["$isPaid", { $gte: ["$createdAt", weekAgo] }] }, "$totalPrice", 0] },
                },
                revenueMonth: {
                  $sum: { $cond: [{ $and: ["$isPaid", { $gte: ["$createdAt", monthAgo] }] }, "$totalPrice", 0] },
                },
                upcomingBookings: {
                  $sum: {
                    $cond: [
                      { $and: [{ $gt: ["$checkInDate", now] }, { $ne: ["$status", BOOKING_STATUS.CANCELLED] }] },
                      1,
                      0,
                    ],
                  },
                },
                cancelledBookings: {
                  $sum: { $cond: [{ $eq: ["$status", BOOKING_STATUS.CANCELLED] }, 1, 0] },
                },
                lastMinuteBookings: {
                  $sum: {
                    $cond: [
                      {
                        $let: {
                          vars: {
                            hoursDiff: {
                              $divide: [{ $subtract: ["$checkInDate", "$createdAt"] }, 1000 * 60 * 60],
                            },
                          },
                          in: { $and: [{ $gt: ["$$hoursDiff", 0] }, { $lte: ["$$hoursDiff", bookingConfig.lastMinuteWindowHours] }] },
                        },
                      },
                      1,
                      0,
                    ],
                  },
                },
                arrivalsToday: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $gte: ["$checkInDate", today] },
                          { $lt: ["$checkInDate", tomorrow] },
                          { $ne: ["$status", BOOKING_STATUS.CANCELLED] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                departuresToday: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $gte: ["$checkOutDate", today] },
                          { $lt: ["$checkOutDate", tomorrow] },
                          { $ne: ["$status", BOOKING_STATUS.CANCELLED] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    ]);

    const metrics = aggResult?.metrics[0] || {
      totalBookings: 0, totalRevenue: 0, activeStays: 0,
      revenueToday: 0, revenueWeek: 0, revenueMonth: 0,
      upcomingBookings: 0, cancelledBookings: 0, lastMinuteBookings: 0,
      arrivalsToday: 0, departuresToday: 0,
    };

    // Rooms
    const roomsMatch =
      hotelId && hotelId !== "all"
        ? selectedHotel
          ? { hotel: new mongoose.Types.ObjectId(hotelId) }
          : { hotel: { $in: [] } }
        : { hotel: { $in: ownedHotelIds } };

    const rooms = await Room.find(roomsMatch);
    const totalRooms = rooms.length;

    // Occupancy spans all active bookings, not just the current page.
    const occupiedRoomIds = await Booking.distinct("room", {
      ...hotelMatch,
      status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.CHECKED_OUT, BOOKING_STATUS.EXPIRED] },
      checkInDate: { $lte: now },
      checkOutDate: { $gte: now },
    });
    const occupiedRooms = occupiedRoomIds.length;
    const occupancyPercent = totalRooms ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    const rawBookings = await Booking.find(hotelMatch)
      .populate("room hotel user")
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    // Guest names come from the records already populated — no per-row external calls.
    const resolveGuestName = (booking) => {
      if (!booking?.user) return "Guest";

      const clean = (value) => (value ? String(value).trim() : "");
      const isPlaceholder = (value) => {
        const v = clean(value).toLowerCase();
        return !v || v === "guest" || v === "user";
      };

      const nameCandidate = clean(booking.user.name);
      if (!isPlaceholder(nameCandidate)) return nameCandidate;

      const usernameCandidate = clean(booking.user.username);
      if (!isPlaceholder(usernameCandidate)) return usernameCandidate;

      const emailCandidate = clean(booking.user.email || booking.guestEmail);
      if (emailCandidate && !emailCandidate.endsWith(bookingConfig.placeholderEmailDomain)) {
        return emailCandidate.split("@")[0];
      }

      const snapshotCandidate = clean(booking.guestDisplayName);
      if (!isPlaceholder(snapshotCandidate)) return snapshotCandidate;

      return "Guest";
    };

    const filteredBookings = rawBookings.map((booking) => {
      const bookingObj = booking.toObject();
      bookingObj.guestDisplayName = resolveGuestName(booking);
      return bookingObj;
    });

    // Trend stays page-independent; only the last 7 days are read.
    const trendBookings = await Booking.find({ ...hotelMatch, createdAt: { $gte: weekAgo } })
      .select("createdAt totalPrice isPaid")
      .lean();

    // Trend
    const trends = Array.from({ length: trendDays }).map((_, idx) => {
      const day = new Date();
      day.setDate(now.getDate() - (6 - idx));
      const dateStr = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      const label = `${day.getMonth() + 1}/${day.getDate()}`;
      const dayStart = new Date(day.toDateString());
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
      const dayBookings = trendBookings.filter(
        (b) => new Date(b.createdAt) >= dayStart && new Date(b.createdAt) < dayEnd,
      );
      const revenue = dayBookings.reduce((sum, b) => sum + (b.isPaid ? b.totalPrice || 0 : 0), 0);
      return { date: dateStr, label, bookings: dayBookings.length, revenue };
    });

    // Average rating from reviews for the matched hotels
    const [ratingResult] = await Review.aggregate([
      { $match: hotelMatch },
      { $group: { _id: null, avgRating: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    const avgRating = ratingResult ? Number(ratingResult.avgRating.toFixed(1)) : null;

    res.json({
      success: true,
      dashboardData: {
        totalBookings: metrics.totalBookings,
        totalRevenue: metrics.totalRevenue,
        activeStays: metrics.activeStays,
        occupiedRooms,
        totalRooms,
        occupancyPercent,
        revenue: {
          today: metrics.revenueToday,
          week: metrics.revenueWeek,
          month: metrics.revenueMonth,
        },
        avgRating: avgRating,
        upcomingBookings: metrics.upcomingBookings,
        cancelledBookings: metrics.cancelledBookings,
        lastMinuteBookings: metrics.lastMinuteBookings,
        arrivalsToday: metrics.arrivalsToday,
        departuresToday: metrics.departuresToday,
        bookings: filteredBookings,
        rooms,
        trends,
        hotel: selectedHotel || allUserHotels[0],
        allHotels: allUserHotels,
      },
    });
  } catch (error) {
    res.json({ success: false, message: BOOKING_ERRORS.FAILED_FETCH });
  }
};
