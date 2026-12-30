// bookingService.js — Business logic for pricing, availability, and booking operations
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import Booking from '../models/Booking.js';
import Room from '../models/Room.js';
import Hotel from '../models/Hotel.js';
import Offer from '../models/Offer.js';
import Payment from '../models/Payment.js';
import FinancialAuditLog from '../models/FinancialAuditLog.js';
import { BOOKING_STATUS } from '../constants/bookingStatuses.js';
import bookingConfig from '../config/bookingConfig.js';
import { acquireLock, releaseLock, extendLock } from '../utils/redisClient.js';
import { isHoldExpired } from '../utils/bookingHold.js';
import {
  PAYMENT_OUTCOME, PAYMENT_STATE, canApplyPaymentState, isStalePaymentEvent,
  normalizeCurrency, toMinorUnits,
} from '../utils/paymentLedger.js';
import { buildPricingBreakdown, sanitizeAddOns } from '../utils/domainModel.js';

// -----------------------------------------------------------------------
// Helpers — date normalization, availability check, pricing rules
// -----------------------------------------------------------------------

const utcDay = (date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

// Validates and normalizes check-in/check-out dates; returns { checkIn, checkOut, nights } or null
export const normalizeBookingWindow = (checkInDate, checkOutDate) => {
  const checkIn = new Date(checkInDate);
  const checkOut = new Date(checkOutDate);

  if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) return null;
  if (checkOut <= checkIn) return null;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (checkIn < today) return null;

  const nights = Math.round((utcDay(checkOut) - utcDay(checkIn)) / (1000 * 3600 * 24));
  if (nights < 1) return null;
  return { checkIn, checkOut, nights };
};

// Checks whether a room is available for the given date range, optionally excluding a booking ID
const checkAvailability = async ({ room, checkInDate, checkOutDate, excludeBookingId }) => {
  const window = normalizeBookingWindow(checkInDate, checkOutDate);
  if (!window) return false;
  if (typeof room !== 'string') return false;

  const query = {
    room,
    checkInDate: { $lt: window.checkOut },
    checkOutDate: { $gt: window.checkIn },
    status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED] },
  };
  if (excludeBookingId) query._id = { $ne: excludeBookingId };

  const count = await Booking.countDocuments(query);
  return count === 0;
};

// Fetches the hotel-specific pricing rules (seasonal overrides, discounts, surcharges)
const getHotelPricingRules = async (hotelId) => {
  try {
    const hotel = await Hotel.findById(hotelId).select('pricingRules currency').lean();
    return hotel?.pricingRules || {};
  } catch {
    return {};
  }
};

// Determines if a date falls within a seasonal rule's start/end range (supports year-crossing)
const isInSeason = (date, rule) => {
  const [startM, startD] = rule.start.split('-').map(Number);
  const [endM, endD] = rule.end.split('-').map(Number);
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();

  if (startM <= endM) {
    return (m > startM || (m === startM && d >= startD)) &&
           (m < endM || (m === endM && d <= endD));
  }
  return (m > startM || (m === startM && d >= startD)) ||
         (m < endM || (m === endM && d <= endD));
};

// Returns the seasonal price multiplier for a given check-in date, defaulting to 1
const getSeasonalMultiplier = (checkIn, hotelRules) => {
  const overrides = hotelRules.seasonalOverrides || [];
  const rules = overrides.length > 0 ? overrides : bookingConfig.seasonalRules;
  for (const rule of rules) {
    if (isInSeason(checkIn, rule)) return rule.multiplier;
  }
  return 1;
};

// Returns the best length-of-stay discount percentage based on number of nights
const getLosDiscount = (nights, hotelRules) => {
  const discounts = hotelRules.lengthOfStayDiscounts || bookingConfig.lengthOfStayDiscounts;
  let best = 0;
  for (const d of discounts) {
    if (nights >= d.minNights && d.discount > best) best = d.discount;
  }
  return best;
};

// Returns the last-minute discount if check-in is within the last-minute window
const getLastMinuteDiscount = (checkIn, hotelRules) => {
  const now = Date.now();
  const hoursTillCheckin = (checkIn.getTime() - now) / (1000 * 3600);
  const window = bookingConfig.lastMinuteWindowHours;
  if (hoursTillCheckin > 0 && hoursTillCheckin <= window) {
    return hotelRules.lastMinuteDiscount ?? bookingConfig.lastMinuteDiscount;
  }
  return 0;
};

// Returns the early-bird discount if check-in is far enough in advance
const getEarlyBirdDiscount = (checkIn, hotelRules) => {
  const now = Date.now();
  const daysTillCheckin = (checkIn.getTime() - now) / (1000 * 3600 * 24);
  const window = hotelRules.earlyBirdWindowDays ?? bookingConfig.earlyBirdWindowDays;
  if (daysTillCheckin >= window) {
    return hotelRules.earlyBirdDiscount ?? bookingConfig.earlyBirdDiscount;
  }
  return 0;
};

// Returns a repeat-guest discount if the user has prior completed bookings
const getRepeatGuestDiscount = async (userId, hotelRules) => {
  if (!userId) return 0;
  try {
    const pastCount = await Booking.countDocuments({
      user: userId,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.CHECKED_OUT] },
    });
    if (pastCount > 0) {
      return hotelRules.repeatGuestDiscount ?? bookingConfig.repeatGuestDiscount;
    }
  } catch {
    // Silently fail — discount is a bonus, not a blocker
  }
  return 0;
};

// -----------------------------------------------------------------------
// Pricing calculation — applies all dynamic pricing rules:
// weekend surcharge, high-occupancy, seasonal, last-minute,
// length-of-stay, early-bird, repeat-guest, and offer discounts.
// -----------------------------------------------------------------------

// Calculates the full dynamic pricing for a booking: base price, multipliers, discounts, and offer
const calculateBookingPricing = async ({ roomData, checkInDate, checkOutDate, guests, offerId, userId }) => {
  const window = normalizeBookingWindow(checkInDate, checkOutDate);
  if (!window) throw Object.assign(new Error('Invalid booking dates'), { status: 400 });

  const { checkIn, nights } = window;
  const basePrice = Number(roomData.pricePerNight) || 0;
  let multiplier = 1;
  let adjustments = [];

  const hotelId = String(roomData.hotel?._id || roomData.hotel || '');
  if (!mongoose.Types.ObjectId.isValid(hotelId) && hotelId.length !== 24) {
    throw Object.assign(new Error('Invalid hotel reference'), { status: 400 });
  }
  const hotelRules = await getHotelPricingRules(hotelId);

  // 1) Weekend surcharge — Fri/Sat check-in adds a premium
  const weekendCharge = hotelRules.weekendSurcharge ?? bookingConfig.weekendSurcharge;
  const dayOfWeek = checkIn.getDay();
  if (dayOfWeek === 5 || dayOfWeek === 6) {
    multiplier += weekendCharge;
    adjustments.push({ type: 'weekendSurcharge', label: 'Weekend Premium', value: weekendCharge });
  }

  // 2) High-occupancy surcharge — applies when rooms are mostly booked
  const [totalRooms, activeBookings] = await Promise.all([
    Room.countDocuments({ hotel: hotelId }),
    Booking.countDocuments({
      hotel: hotelId,
      checkInDate: { $lte: checkIn },
      checkOutDate: { $gte: checkIn },
      status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED] },
    }),
  ]);

  const occThreshold = hotelRules.highOccupancyThreshold ?? bookingConfig.highOccupancyThreshold;
  const occSurcharge = hotelRules.highOccupancySurcharge ?? bookingConfig.highOccupancySurcharge;
  if (totalRooms > 0 && activeBookings / totalRooms > occThreshold) {
    multiplier += occSurcharge;
    adjustments.push({ type: 'highOccupancy', label: 'High Demand', value: occSurcharge });
  }

  // 3) Seasonal multiplier — peak seasons (holidays, summer) boost rate
  const seasonalMult = getSeasonalMultiplier(checkIn, hotelRules);
  if (seasonalMult !== 1) {
    multiplier *= seasonalMult;
    adjustments.push({ type: 'seasonal', label: 'Seasonal Rate', value: seasonalMult, isMultiplicative: true });
  }

  // 4) Last-minute discount — incentive for bookings within the window
  const lastMinuteDisc = getLastMinuteDiscount(checkIn, hotelRules);
  if (lastMinuteDisc > 0) {
    multiplier -= lastMinuteDisc;
    adjustments.push({ type: 'lastMinute', label: 'Last-Minute Savings', value: -lastMinuteDisc });
  }

  // 5) Length-of-stay discount — weekly/monthly tiers
  const losDisc = getLosDiscount(nights, hotelRules);
  if (losDisc > 0) {
    multiplier -= losDisc;
    adjustments.push({ type: 'lengthOfStay', label: `Longer Stay Savings (${nights} nights)`, value: -losDisc });
  }

  // 6) Early-bird discount — booking far in advance
  const earlyBirdDisc = getEarlyBirdDiscount(checkIn, hotelRules);
  if (earlyBirdDisc > 0) {
    multiplier -= earlyBirdDisc;
    adjustments.push({ type: 'earlyBird', label: 'Early Bird Savings', value: -earlyBirdDisc });
  }

  // 7) Repeat guest discount — loyalty incentive for returning customers
  const repeatDisc = await getRepeatGuestDiscount(userId, hotelRules);
  if (repeatDisc > 0) {
    multiplier -= repeatDisc;
    adjustments.push({ type: 'repeatGuest', label: 'Returning Guest Reward', value: -repeatDisc });
  }

  const finalMultiplier = Math.max(0.5, Number(multiplier.toFixed(2)));
  let dynamicPrice = Number((basePrice * finalMultiplier).toFixed(2));

  // 8) Offer discount — promotional percentage off after all dynamic adjustments
  let offerDiscountPercent = 0;
  if (offerId && mongoose.Types.ObjectId.isValid(offerId)) {
    const offer = await Offer.findOne({
      _id: offerId,
      room: roomData._id,
      hotel: hotelId,
      isActive: true,
      expiryDate: { $gte: new Date() },
    });
    if (offer) {
      offerDiscountPercent = offer.discountPercent;
      dynamicPrice = Number((dynamicPrice * (1 - offerDiscountPercent / 100)).toFixed(2));
      adjustments.push({ type: 'offer', label: `Offer (${offerDiscountPercent}% off)`, value: -(offerDiscountPercent / 100) });
    }
  }

  const totalPrice = Number((dynamicPrice * nights).toFixed(2));
  const baseTotal = Number((basePrice * nights).toFixed(2));
  const totalSavings = Number(((baseTotal - totalPrice) / baseTotal * 100).toFixed(1));

  return {
    guests: Math.max(1, Number(guests) || 1),
    nights,
    basePricePerNight: basePrice,
    dynamicPricePerNight: dynamicPrice,
    priceMultiplier: finalMultiplier,
    totalPrice,
    baseTotal,
    totalSavingsPercent: totalSavings,
    adjustments,
    offerDiscountPercent,
    originalPricePerNight: offerDiscountPercent > 0
      ? Number((basePrice * finalMultiplier).toFixed(2))
      : undefined,
  };
};

// -----------------------------------------------------------------------
// Booking creation with distributed lock (Redis) and MongoDB transaction
// -----------------------------------------------------------------------

// Creates a new booking with a distributed lock (Redis) and MongoDB transaction for atomicity
const createBooking = async ({ userId, room, checkInDate, checkOutDate, guests, holdMinutes, offerId, guestDisplayName, guestEmail, guestPhone, specialRequests, ratePlan, addOns, paymentMethod }) => {
  if (typeof room !== 'string' || !mongoose.Types.ObjectId.isValid(room)) {
    throw Object.assign(new Error('Invalid room id'), { status: 400 });
  }
  const roomId = new mongoose.Types.ObjectId(room).toString();

  const window = normalizeBookingWindow(checkInDate, checkOutDate);
  if (!window) throw Object.assign(new Error('Invalid booking dates'), { status: 400 });

  // Without the lock two requests can both pass the overlap check below.
  const lock = await acquireLock(roomId);
  if (!lock) throw Object.assign(new Error('Room is busy, please try again'), { status: 409 });

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Double-check for overlapping bookings within the transaction
    const overlapping = await Booking.findOne({
      room: roomId,
      checkInDate: { $lt: new Date(checkOutDate) },
      checkOutDate: { $gt: new Date(checkInDate) },
      status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED] },
    }).session(session);

    if (overlapping) throw Object.assign(new Error('Room not available'), { status: 409 });

    const roomData = await Room.findById(roomId).populate('hotel').session(session);
    if (!roomData) throw Object.assign(new Error('Room not found'), { status: 404 });

    const pricing = await calculateBookingPricing({ roomData, checkInDate, checkOutDate, guests, offerId, userId });

    const hotelId = String(roomData.hotel?._id || '');
    const hotelRules = await getHotelPricingRules(hotelId);
    const effectiveHoldMinutes = holdMinutes || hotelRules.holdMinutes || bookingConfig.holdMinutes;

    const now = new Date();
    const resolvedPaymentMethod = paymentMethod || 'Pay At Hotel';
    const isPayAtHotel = resolvedPaymentMethod === 'Pay At Hotel';
    const holdMs = effectiveHoldMinutes * 60 * 1000;
    const checkInDeadline = new Date(checkInDate);
    checkInDeadline.setUTCHours(23, 59, 59, 999);
    const holdExpiresAt = isPayAtHotel ? checkInDeadline : new Date(now.getTime() + holdMs);
    const initialStatus = isPayAtHotel ? BOOKING_STATUS.CONFIRMED : BOOKING_STATUS.PENDING;
    const idempotencyKey = new mongoose.Types.ObjectId().toString();

    const [booking] = await Booking.create([{
      user: userId,
      room: roomId,
      hotel: hotelId,
      guests: pricing.guests,
      checkInDate,
      checkOutDate,
      nights: pricing.nights,
      basePricePerNight: pricing.basePricePerNight,
      dynamicPricePerNight: pricing.dynamicPricePerNight,
      priceMultiplier: pricing.priceMultiplier,
      guestDisplayName: guestDisplayName || 'Guest',
      guestEmail: String(guestEmail || '').slice(0, 200),
      guestPhone: String(guestPhone || '').slice(0, 30),
      specialRequests: String(specialRequests || '').slice(0, 500),
      ratePlan: String(ratePlan || 'standard').slice(0, 60),
      addOns: sanitizeAddOns(addOns),
      assignedRoomNumber: String(roomData.roomNumber || ''),
      cancellationPolicySnapshot: {
        ...(roomData.hotel?.operationalSettings?.cancellation || {
          freeCancellationHours: null,
          penaltyPercent: null,
        }),
        capturedAt: now,
      },
      pricingBreakdown: buildPricingBreakdown({
        pricing,
        currency: roomData.hotel?.currency || bookingConfig.defaultCurrency,
        capturedAt: now,
      }),
      paymentMethod: resolvedPaymentMethod,
      totalPrice: pricing.totalPrice,
      holdExpiresAt,
      idempotencyKey,
      status: initialStatus,
      offer: pricing.offerDiscountPercent > 0 ? offerId : undefined,
      offerDiscountPercent: pricing.offerDiscountPercent > 0 ? pricing.offerDiscountPercent : undefined,
      originalPricePerNight: pricing.originalPricePerNight,
    }], { session });

    // Commit the transaction; booking is now persisted in MongoDB.
    await session.commitTransaction();

    if (lock) await releaseLock(lock.lockKey, lock.lockValue);

    return { booking, pricing, idempotencyKey, holdExpiresAt };
  } catch (error) {
    // Rollback transaction and release lock on failure
    await session.abortTransaction();
    await releaseLock(lock.lockKey, lock.lockValue);
    throw error;
  } finally {
    session.endSession();
  }
};

// Modifies an existing unpaid booking under a distributed Redis lock and MongoDB transaction
const modifyBooking = async ({ userId, bookingId, checkInDate, checkOutDate, guests }) => {
  const existing = await Booking.findOne({ _id: bookingId, user: userId }).populate('room hotel');
  if (!existing) {
    throw Object.assign(new Error('Booking not found'), { status: 404, code: 'NOT_FOUND' });
  }
  if (existing.status === BOOKING_STATUS.CANCELLED) {
    throw Object.assign(new Error('Cancelled booking cannot be modified'), { status: 400, code: 'CANCELLED_CANNOT_MODIFY' });
  }
  if (existing.isPaid) {
    throw Object.assign(new Error('Paid booking cannot be modified'), { status: 400, code: 'PAID_CANNOT_MODIFY' });
  }
  const now = new Date();
  if (new Date(existing.checkInDate) <= now) {
    throw Object.assign(new Error('Cannot modify on or after check-in date'), { status: 400, code: 'MODIFY_ON_AFTER_CHECKIN' });
  }

  const roomId = String(existing.room?._id || existing.room || '');
  const nextCheckInDate = checkInDate || existing.checkInDate;
  const nextCheckOutDate = checkOutDate || existing.checkOutDate;
  const nextGuests = Number(guests ?? existing.guests);

  const window = normalizeBookingWindow(nextCheckInDate, nextCheckOutDate);
  if (!window) {
    throw Object.assign(new Error('Invalid booking dates'), { status: 400 });
  }
  if (!Number.isFinite(nextGuests) || nextGuests < 1) {
    throw Object.assign(new Error('Guests must be at least 1'), { status: 400, code: 'GUESTS_MINIMUM' });
  }

  const lock = await acquireLock(roomId);
  if (!lock) {
    throw Object.assign(new Error('Room is busy, please try again'), { status: 409, code: 'LOCK_CONTENTION' });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const booking = await Booking.findOne({ _id: bookingId, user: userId }).populate('room hotel').session(session);
    if (!booking) {
      throw Object.assign(new Error('Booking not found'), { status: 404, code: 'NOT_FOUND' });
    }
    if (booking.status === BOOKING_STATUS.CANCELLED) {
      throw Object.assign(new Error('Cancelled booking cannot be modified'), { status: 400, code: 'CANCELLED_CANNOT_MODIFY' });
    }
    if (booking.isPaid) {
      throw Object.assign(new Error('Paid booking cannot be modified'), { status: 400, code: 'PAID_CANNOT_MODIFY' });
    }

    const overlapping = await Booking.findOne({
      _id: { $ne: booking._id },
      room: roomId,
      checkInDate: { $lt: window.checkOut },
      checkOutDate: { $gt: window.checkIn },
      status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED] },
    }).session(session);

    if (overlapping) {
      throw Object.assign(new Error('Room not available for selected dates'), { status: 409, code: 'ROOM_NOT_AVAILABLE' });
    }

    const roomData = await Room.findById(roomId).populate('hotel').session(session);
    if (!roomData) {
      throw Object.assign(new Error('Room not found'), { status: 404, code: 'ROOM_NOT_FOUND' });
    }

    const pricing = await calculateBookingPricing({
      roomData,
      checkInDate: nextCheckInDate,
      checkOutDate: nextCheckOutDate,
      guests: nextGuests,
      userId,
    });
    if (!pricing) {
      throw Object.assign(new Error('Failed to calculate pricing'), { status: 400, code: 'PRICING_FAILED' });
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

    await booking.save({ session });
    await session.commitTransaction();
    return { booking, pricing };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    await releaseLock(lock.lockKey, lock.lockValue);
    session.endSession();
  }
};

// -----------------------------------------------------------------------
// Financial ledger — authoritative Stripe state, audit and out-of-order guards
// -----------------------------------------------------------------------

// Append-only audit write. A duplicate key means the same event was already audited.
const recordFinancialAudit = async ({ eventKey, action, outcome, booking, minorUnits, currency, paymentIntentId, stripeEventId, actor, reason = '' }) => {
  try {
    await FinancialAuditLog.create({
      eventKey,
      action,
      outcome,
      booking: booking?._id,
      hotel: booking?.hotel,
      user: booking?.user,
      amount: booking?.totalPrice,
      minorUnits,
      currency: currency || normalizeCurrency(),
      paymentIntentId,
      stripeEventId,
      actor,
      reason,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
};

// Applies one verified Stripe event to the booking. Returns { booking, applied, reason }.
// Idempotent by event ID (WebhookLog), by state machine, and by conditional update.
const applyPaymentEvent = async ({ context, actor = 'stripe' }) => {
  const { outcome, bookingId, paymentIntentId, eventCreated, eventId, reason = '' } = context;
  const booking = bookingId
    ? await Booking.findById(bookingId)
    : (paymentIntentId ? await Booking.findOne({ paymentIntentId }) : null);

  const currency = normalizeCurrency(context.currency || undefined);
  const minorUnits = context.amount != null && Number.isFinite(Number(context.amount))
    ? Number(context.amount)
    : undefined;
  const audit = (auditOutcome, auditReason) => recordFinancialAudit({
    eventKey: `${auditOutcome}:${eventId || randomUUID()}:${booking?._id || paymentIntentId || 'unknown'}`,
    action: context.eventType || 'payment.reconcile',
    outcome: auditOutcome,
    booking,
    minorUnits,
    currency,
    paymentIntentId,
    stripeEventId: eventId,
    actor,
    reason: auditReason,
  });

  if (!booking) {
    await audit('skipped', 'booking_not_found');
    return { booking: null, applied: false, reason: 'booking_not_found' };
  }

  // Compare Stripe's captured amount with the price stored on the booking.
  // Stripe amounts are already in minor units; never multiply them again.
  const expectedMinorUnits = toMinorUnits(booking.totalPrice, currency);
  if (outcome === PAYMENT_OUTCOME.SUCCEEDED && minorUnits != null && minorUnits !== expectedMinorUnits) {
    await audit('amount_mismatch', `expected ${expectedMinorUnits}, received ${minorUnits}`);
    return { booking, applied: false, reason: 'amount_mismatch' };
  }

  const eventAt = eventCreated ? new Date(Number(eventCreated) * 1000) : new Date();
  const stale = isStalePaymentEvent(eventCreated, booking.paymentEventAt);
  if (!canApplyPaymentState(booking.paymentState, outcome, stale)) {
    const skipReason = stale ? 'stale_event' : 'terminal_state';
    await audit('skipped', skipReason);
    return { booking, applied: false, reason: skipReason };
  }

  // Re-check at payment time: the room may have been released after the hold lapsed.
  const holdExpired = isHoldExpired(booking);
  const bookingCancelled = [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED].includes(booking.status);
  const update = { paymentState: outcome, paymentEventAt: eventAt, paymentEventId: eventId || null };

  if (outcome === PAYMENT_OUTCOME.SUCCEEDED) {
    update.isPaid = true;
    update.paymentMethod = 'Stripe';
    if (paymentIntentId) update.paymentIntentId = paymentIntentId;
    // Money received after hold expiry is recorded, but never reopens the hold.
    if (!holdExpired && !bookingCancelled) update.status = BOOKING_STATUS.CONFIRMED;
  } else if (outcome === PAYMENT_OUTCOME.FAILED) {
    update.isPaid = false;
    if (paymentIntentId) update.paymentIntentId = paymentIntentId;
  } else if (outcome === PAYMENT_OUTCOME.PARTIALLY_REFUNDED) {
    update.isPaid = true;
    update.refundStatus = 'partially_refunded';
  } else if (outcome === PAYMENT_OUTCOME.REFUNDED) {
    update.isPaid = false;
    update.refundStatus = 'refunded';
    // A refund never reactivates a cancelled/expired stay.
    if (!bookingCancelled) update.status = BOOKING_STATUS.CANCELLED;
  }

  const allowedStates = Object.values(PAYMENT_STATE).filter((state) => canApplyPaymentState(state, outcome));
  // `null` also matches legacy bookings written before paymentState existed.
  allowedStates.push(null);
  const result = await Booking.updateOne(
    {
      _id: booking._id,
      paymentState: { $in: allowedStates },
      $or: [{ paymentEventAt: { $exists: false } }, { paymentEventAt: { $lte: eventAt } }],
    },
    { $set: update }
  );

  if (!result.matchedCount) {
    await audit('skipped', 'concurrent_event');
    return { booking, applied: false, reason: 'concurrent_event' };
  }

  const updated = await Booking.findById(booking._id);

  if (outcome === PAYMENT_OUTCOME.REFUNDED || outcome === PAYMENT_OUTCOME.PARTIALLY_REFUNDED) {
    const isFullRefund = outcome === PAYMENT_OUTCOME.REFUNDED;
    await Payment.updateOne(
      { booking: booking._id, status: { $in: ['SUCCEEDED', 'PARTIALLY_REFUNDED'] } },
      {
        $set: {
          status: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          refundStatus: isFullRefund ? 'SUCCEEDED' : 'NONE',
          ...(isFullRefund ? { refundedAt: eventAt } : {}),
        },
      }
    );
  }

  await audit(outcome, [reason, holdExpired && outcome === PAYMENT_OUTCOME.SUCCEEDED ? 'paid_after_hold_expiry' : ''].filter(Boolean).join(';'));
  return { booking: updated, applied: true, holdExpired, reason };
};

// Marks a booking as paid from a verified Stripe source (webhook or session retrieval).
const confirmPayment = async ({ bookingId, paymentIntentId, amount, currency, eventCreated, eventId, actor = 'stripe' }) =>
  applyPaymentEvent({
    context: {
      outcome: PAYMENT_OUTCOME.SUCCEEDED, bookingId, paymentIntentId,
      amount, currency, eventCreated, eventId, eventType: 'payment.reconcile',
    },
    actor,
  });

export default {
  checkAvailability,
  calculateBookingPricing,
  createBooking,
  modifyBooking,
  applyPaymentEvent,
  confirmPayment,
  recordFinancialAudit,
};
