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
