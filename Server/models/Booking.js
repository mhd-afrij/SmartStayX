// Booking.js — Booking schema: dates, pricing, payment, status, and guest info
import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    user: { type: String, ref: "User", required: true }, // Clerk user ID of the guest who booked
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true }, // Booked room reference
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true }, // Hotel the room belongs to
    checkInDate: { type: Date, required: true }, // Scheduled check-in date
    checkOutDate: { type: Date, required: true }, // Scheduled check-out date
    nights: { type: Number, min: 1 }, // Number of nights (computed or manual)
    basePricePerNight: { type: Number, min: 0 }, // Standard nightly rate before adjustments
    dynamicPricePerNight: { type: Number, min: 0 }, // Nightly rate after demand-based adjustments
    priceMultiplier: { type: Number, min: 1 }, // Multiplier applied to base price
    guestDisplayName: { type: String, default: "Guest" }, // Display name for the guest
    guestEmail: { type: String, default: "" }, // Guest's email for contact
    totalPrice: { type: Number, required: true }, // Final total price for the stay
    guests: { type: Number, required: true }, // Number of guests staying
    status: {
      type: String,
      enum: ["pending", "confirmed", "checked_in", "checked_out", "cancelled", "expired"],
      default: "pending",
    }, // Current booking lifecycle status
    holdExpiresAt: { type: Date }, // Timestamp when the booking hold expires
    idempotencyKey: { type: String, index: true }, // Unique key to prevent duplicate bookings
    paymentMethod: { type: String, required: true, default: "Pay At Hotel" }, // Chosen payment method
    isPaid: { type: Boolean, default: false }, // Whether payment has been completed
    paymentIntentId: { type: String }, // Stripe payment intent used for refunds
    refundStatus: {
      type: String,
      enum: ["none", "pending", "approved", "denied", "refunded"],
      default: "none",
    }, // Status of any refund request
    offer: { type: mongoose.Schema.Types.ObjectId, ref: "Offer" }, // Applied offer reference
    offerDiscountPercent: { type: Number, min: 0, max: 100 }, // Discount percentage from the offer
    originalPricePerNight: { type: Number, min: 0 }, // Price before any offer discount
  },
  { timestamps: true }
);

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;
