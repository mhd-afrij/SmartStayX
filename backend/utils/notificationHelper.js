// notificationHelper.js — Notification dispatch helper (email, push, in-app)
import Notification from "../models/Notification.js";

// Notification factory — creates in-app notifications for owners on key booking events.
// Creates an in-app notification document for the given event
export const createNotification = async ({ hotel, type, title, message, booking, room }) => {
  try {
    // Persist the notification to MongoDB
    await Notification.create({ hotel, type, title, message, booking, room });
  } catch (error) {
    console.error("Failed to create notification:", error.message);
  }
};

// Creates an in-app notification for a guest; owner notifications leave `user` unset.
export const createGuestNotification = async ({ booking, type, title, message }) => {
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
export const notifyNewBooking = async (booking) => {
  if (!booking?.hotel) return;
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
    title: "Booking Confirmed",
    message: "Your reservation has been received. Complete payment to secure your stay.",
  });
};

// Notifies owner when payment for a booking is received
export const notifyPaymentReceived = async (booking) => {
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
};

// Notifies owner when a booking is cancelled
export const notifyCancellation = async (booking) => {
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
};

// Notifies a guest when their reservation dates or guest count change
export const notifyReservationChange = async (booking) => {
  await createGuestNotification({
    booking,
    type: "reservation_change",
    title: "Reservation Updated",
    message: "Your reservation details have been updated. Review the new dates and total.",
  });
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
