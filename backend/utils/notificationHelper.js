// notificationHelper.js — Notification dispatch helper (email, push, in-app)
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import { clerkClient } from "@clerk/express";
import bookingConfig from "../config/bookingConfig.js";
import { sendEmail } from "../services/emailService.js";
import { enqueueEmailJob } from "../services/notificationQueueService.js";

// In-process idempotency guard to avoid duplicate emails across webhook + redirect races.
const dispatchedEmailKeys = new Set();

const isRealEmail = (email) => {
  if (typeof email !== "string") return false;
  const trimmed = email.trim();
  if (!trimmed || !trimmed.includes("@")) return false;
  return !trimmed.toLowerCase().endsWith(bookingConfig.placeholderEmailDomain.toLowerCase());
};

const formatDateLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().split("T")[0];
};

const buildBookingDetails = async (booking) => {
  let hotelName = typeof booking?.hotel === "object" ? booking.hotel?.name : "";
  if (!hotelName && booking?.hotel) {
    try {
      const hotelDoc = await Hotel.findById(booking.hotel).select("name").lean();
      hotelName = hotelDoc?.name || "";
    } catch {
      hotelName = "";
    }
  }

  let roomType = typeof booking?.room === "object" ? booking.room?.roomType : "";
  if (!roomType && booking?.room) {
    try {
      const roomDoc = await Room.findById(booking.room).select("roomType").lean();
      roomType = roomDoc?.roomType || "";
    } catch {
      roomType = "";
    }
  }

  const currency = (booking?.currency || bookingConfig.defaultCurrency || "USD").toUpperCase();
  const totalAmount = booking?.totalPrice !== undefined && booking?.totalPrice !== null
    ? `${currency} ${Number(booking.totalPrice).toFixed(2)}`
    : "";
  const checkIn = formatDateLabel(booking?.checkInDate);
  const checkOut = formatDateLabel(booking?.checkOutDate);
  const referenceCode = booking?.bookingRef || booking?.idempotencyKey || (booking?._id ? String(booking._id) : "");

  const startMs = booking?.checkInDate ? new Date(booking.checkInDate).getTime() : NaN;
  const endMs = booking?.checkOutDate ? new Date(booking.checkOutDate).getTime() : NaN;
  const nights = !Number.isNaN(startMs) && !Number.isNaN(endMs)
    ? Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)))
    : (booking?.nights || 1);
  const guests = Number(booking?.guests || 1);

  return {
    details: [
      { label: "Booking Reference", value: referenceCode },
      { label: "Hotel", value: hotelName },
      { label: "Room", value: roomType },
      { label: "Check-in", value: checkIn },
      { label: "Check-out", value: checkOut },
      { label: "Total", value: totalAmount },
    ],
    passMeta: {
      hotelName: hotelName || "SmartStayX Resort",
      roomType: roomType || "Deluxe Room",
      guestsAndNights: `${guests} ${guests === 1 ? "Guest" : "Guests"} · ${nights} ${nights === 1 ? "Night" : "Nights"}`,
      checkIn,
      checkOut,
      totalAmount: booking?.totalPrice !== undefined && booking?.totalPrice !== null ? `$${Number(booking.totalPrice).toFixed(0)}` : totalAmount,
      referenceCode,
      qrPayload: booking?._id ? `SMARTSTAYX:BOOKING:${booking._id}` : referenceCode,
    },
  };
};

const resolveGuestRecipient = async (booking, deps = {}) => {
  let userDoc = null;
  if (booking?.user) {
    try {
      userDoc = await User.findById(booking.user)
        .select("email username name notificationPreferences")
        .lean();
    } catch {
      userDoc = null;
    }
  }

  if (userDoc?.notificationPreferences?.email === false) {
    return { skip: true, reason: "User opted out of email notifications" };
  }

  let email = isRealEmail(booking?.guestEmail)
    ? booking.guestEmail.trim()
    : isRealEmail(userDoc?.email)
      ? userDoc.email.trim()
      : "";

  // Fallback to Clerk user profile when MongoDB only holds a placeholder.local email
  if (!email && booking?.user && (deps.fetchClerkUser || process.env.CLERK_SECRET_KEY)) {
    try {
      const fetchUser = deps.fetchClerkUser || ((id) => clerkClient.users.getUser(id));
      const clerkUser = await fetchUser(String(booking.user));
      const clerkEmail =
        clerkUser?.primaryEmailAddress?.emailAddress ||
        clerkUser?.emailAddresses?.[0]?.emailAddress ||
        "";
      if (isRealEmail(clerkEmail)) {
        email = clerkEmail.trim();
        User.updateOne({ _id: booking.user }, { $set: { email } }).catch(() => {});
      }
    } catch {
      // Non-fatal: skip email if Clerk lookup fails
    }
  }

  if (!email) {
    return { skip: true, reason: "No valid guest email available" };
  }

  const guestName = booking?.guestDisplayName || userDoc?.name || userDoc?.username || "Guest";
  return { skip: false, email, guestName };
};

export const dispatchGuestEmail = async (
  { booking, eventKey, subject, title, body, ctaText = "View My Bookings" },
  deps = {}
) => {
  try {
    if (!booking || !eventKey) return { sent: false, skipped: true, reason: "Missing booking or eventKey" };
    if (dispatchedEmailKeys.has(eventKey)) {
      return { sent: false, skipped: true, reason: "Duplicate email event suppressed" };
    }

    const recipient = await resolveGuestRecipient(booking, deps);
    if (recipient.skip) {
      return { sent: false, skipped: true, reason: recipient.reason };
    }

    const { details, passMeta } = await buildBookingDetails(booking);
    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
    const isPaid = Boolean(booking?.isPaid) || String(booking?.paymentState || "").toLowerCase() === "succeeded";
    const statusRaw = String(booking?.status || (isPaid ? "confirmed" : "pending"));
    const statusBadge = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1).replace("_", " ");
    const payload = {
      to: recipient.email,
      subject,
      title,
      greeting: `Hello ${recipient.guestName},`,
      body,
      details,
      reservationPass: {
        ...passMeta,
        primaryGuest: recipient.guestName,
        paymentBadge: isPaid ? "PAID" : "PENDING",
        statusBadge,
        paymentStatus: isPaid ? "PAID" : "Payment Pending",
      },
      ctaText,
      ctaUrl: `${frontendUrl}/my-bookings`,
    };

    dispatchedEmailKeys.add(eventKey);

    const queueFn = deps.enqueueEmailJob || enqueueEmailJob;
    const sendFn = deps.sendEmail || sendEmail;

    const queueResult = await queueFn(payload, eventKey).catch(() => ({ queued: false }));
    if (queueResult?.queued) {
      return { sent: true, queued: true, jobId: queueResult.jobId };
    }

    return await sendFn(payload);
  } catch (error) {
    console.error("Failed to dispatch guest email:", error.message);
    return { sent: false, error: error.message };
  }
};

export const _resetEmailDedupCacheForTest = () => {
  dispatchedEmailKeys.clear();
};

// Notification factory — creates in-app notifications for owners or guests on key booking events.
// Creates an in-app notification document for the given event
const createNotification = async ({ hotel, user, type, title, message, booking, room }) => {
  try {
    // Persist the notification to MongoDB
    await Notification.create({
      hotel,
      ...(user ? { user } : {}),
      type,
      title,
      message,
      booking,
      room,
    });
  } catch (error) {
    console.error("Failed to create notification:", error.message);
  }
};

// Creates an in-app notification for a guest; owner notifications leave `user` unset.
const createGuestNotification = async ({ booking, type, title, message }) => {
  if (!booking?.user || !booking?.hotel) return;
  await createNotification({
    hotel: booking.hotel,
    user: booking.user,
    type,
    title,
    message,
    booking: booking._id,
    room: booking.room,
  });
};

// Notifies owner when a new booking is created
export const notifyNewBooking = async (booking, deps = {}) => {
  if (!booking?.hotel) return;
  const isPayAtHotel = booking?.paymentMethod === "Pay At Hotel";
  await createNotification({
    hotel: booking.hotel,
    type: "new_booking",
    title: "New Booking Received",
    message: `A new booking has been made${booking.room ? ` for ${booking.room.roomType || "a room"}` : ""}.`,
    booking: booking._id,
    room: booking.room,
  });
  await createGuestNotification({
    booking,
    type: "new_booking",
    title: isPayAtHotel ? "Reservation Locked (Pay At Hotel)" : "Booking Confirmed",
    message: isPayAtHotel
      ? "Your reservation is locked. Please pay at the hotel on check-in and present your QR pass."
      : "Your reservation has been received. Complete payment to secure your stay.",
  });

  if (isPayAtHotel && booking?._id) {
    await dispatchGuestEmail(
      {
        booking,
        eventKey: `booking_hold:${booking._id}`,
        subject: "Reservation Locked — Pay At Hotel · SmartStayX",
        title: "Your Stay Is Reserved (Pay At Hotel)",
        body: "Your room reservation is locked. Please present the QR Reservation Pass below at the front desk on your check-in date to settle payment and check in. Unpaid Pay At Hotel holds expire at the end of the check-in date.",
      },
      deps
    );
  }
};

// Notifies owner and guest when payment for a booking is received
export const notifyPaymentReceived = async (booking, deps = {}) => {
  if (!booking?.hotel) return;
  await createNotification({
    hotel: booking.hotel,
    type: "payment_received",
    title: "Payment Received",
    message: `Payment of $${booking.totalPrice || 0} has been received.`,
    booking: booking._id,
  });
  await createGuestNotification({
    booking,
    type: "payment_received",
    title: "Payment Received",
    message: `Your payment of $${booking.totalPrice || 0} has been recorded.`,
  });
  return dispatchGuestEmail(
    {
      booking,
      eventKey: `payment_received:${booking._id}`,
      subject: "Payment Confirmed — SmartStayX Reservation",
      title: "Payment Received & Booking Confirmed",
      body: "Thank you for your payment. Your SmartStayX reservation has been confirmed and updated.",
      ctaText: "View Reservation & Invoice",
    },
    deps
  );
};

// Notifies owner when a booking is cancelled
export const notifyCancellation = async (booking, deps = {}) => {
  if (!booking?.hotel) return;
  await createNotification({
    hotel: booking.hotel,
    type: "cancellation",
    title: "Booking Cancelled",
    message: `A booking has been cancelled${booking.room ? ` for ${booking.room.roomType || "a room"}` : ""}.`,
    booking: booking._id,
    room: booking.room,
  });
  await createGuestNotification({
    booking,
    type: "cancellation",
    title: "Reservation Cancelled",
    message: "Your reservation has been cancelled.",
  });
  return dispatchGuestEmail(
    {
      booking,
      eventKey: `cancellation:${booking._id}`,
      subject: "Reservation Cancelled — SmartStayX",
      title: "Reservation Cancelled",
      body: "Your SmartStayX reservation has been cancelled. Check your booking history for refund or status details.",
    },
    deps
  );
};

// Notifies a guest when their reservation dates or guest count change
export const notifyReservationChange = async (booking, deps = {}) => {
  await createGuestNotification({
    booking,
    type: "reservation_change",
    title: "Reservation Updated",
    message: "Your reservation details have been updated. Review the new dates and total.",
  });
  const version = booking?.updatedAt ? new Date(booking.updatedAt).getTime() : "latest";
  return dispatchGuestEmail(
    {
      booking,
      eventKey: `reservation_change:${booking?._id}:${version}`,
      subject: "Reservation Updated — SmartStayX",
      title: "Reservation Updated",
      body: "Your SmartStayX reservation details have been updated. Review your updated dates and total below.",
    },
    deps
  );
};

// Notifies a guest once when check-in is within the next 24 hours
export const notifyCheckInReminder = async (booking) => {
  await createGuestNotification({
    booking,
    type: "check_in",
    title: "Check-in Tomorrow",
    message: "Your stay is coming up. Check-in details are available in your reservations.",
  });
};

// Notifies owner when a guest requests a refund
export const notifyRefundRequest = async (booking, user) => {
  if (!booking?.hotel) return;
  await createNotification({
    hotel: booking.hotel,
    type: "refund_request",
    title: "Refund Requested",
    message: `${user?.name || "A guest"} has requested a refund of $${booking.totalPrice || 0}.`,
    booking: booking._id,
    room: booking.room,
  });
};
