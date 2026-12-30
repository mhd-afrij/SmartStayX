// Booking.js — Booking schema: dates, pricing, payment, status, and guest info
import mongoose from "mongoose";
import { derivePaymentStatus } from "../utils/domainModel.js";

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
    priceMultiplier: { type: Number, min: 0 }, // Multiplier applied to base price; discounts produce values below 1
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
    checkInReminderSent: { type: Boolean, default: false }, // Guards the one-time guest check-in reminder
    idempotencyKey: { type: String, index: true }, // Unique key to prevent duplicate bookings
    paymentMethod: { type: String, required: true, default: "Pay At Hotel" }, // Chosen payment method
    isPaid: { type: Boolean, default: false }, // Whether payment has been completed
    paymentIntentId: { type: String }, // Stripe payment intent used for refunds
    // Authoritative Stripe state; isPaid/status are projections for the UI and reports.
    paymentState: {
      type: String,
      enum: ["unpaid", "succeeded", "failed", "partially_refunded", "refunded"],
      default: "unpaid",
    },
    paymentEventAt: { type: Date }, // Created time of the last applied Stripe event (out-of-order guard)
    paymentEventId: { type: String }, // Last applied Stripe event ID
    refundStatus: {
      type: String,
      enum: ["none", "pending", "approved", "denied", "partially_refunded", "refunded"],
      default: "none",
    }, // Status of any refund request
    offer: { type: mongoose.Schema.Types.ObjectId, ref: "Offer" }, // Applied offer reference
    offerDiscountPercent: { type: Number, min: 0, max: 100 }, // Discount percentage from the offer
    originalPricePerNight: { type: Number, min: 0 }, // Price before any offer discount

    // Additive guest/inventory snapshots. User.profile and Room remain the live sources.
    ratePlan: { type: String, default: "standard" }, // Rate plan chosen at booking time
    addOns: [{
      code: { type: String, default: "" },
      label: { type: String, default: "" },
      amount: { type: Number, min: 0, default: 0 }, // Informational; not added to totalPrice yet
    }],
    guestPhone: { type: String, default: "", maxlength: 30 }, // Snapshot, not a live User reference
    specialRequests: { type: String, default: "", maxlength: 500 }, // Snapshot of guest preferences
    assignedRoomNumber: { type: String, default: "" }, // Snapshot of Room.roomNumber
    cancellationPolicySnapshot: {
      freeCancellationHours: { type: Number, min: 0, default: null },
      penaltyPercent: { type: Number, min: 0, max: 100, default: null },
      capturedAt: Date,
    },
    // Snapshot of the pricing engine's adjustments; totals mirror the fields above.
    pricingBreakdown: {
      nights: Number,
      basePerNight: Number,
      dynamicPerNight: Number,
      multiplier: Number,
      baseTotal: Number,
      totalPrice: Number,
      totalSavingsPercent: Number,
      currency: { type: String, default: "USD" },
      adjustments: [{ type: Object }],
      capturedAt: Date,
    },

    // Front-desk lifecycle fields (additive; online bookings keep the defaults).
    source: { type: String, enum: ["online", "walk_in"], default: "online" },
    checkedInAt: { type: Date },
    checkedOutAt: { type: Date },
  },
  {
    timestamps: true,
    // Expose the read-only paymentStatus virtual in API responses without adding Mongoose's `id`.
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.id;
        return ret;
      },
    },
  }
);

// Read-only projection: paymentState is authoritative, so no stored duplicate is needed.
bookingSchema.virtual("paymentStatus").get(function paymentStatus() {
  return derivePaymentStatus(this);
});

// Overlap queries and guest history are the two hot read paths.
bookingSchema.index({ hotel: 1, checkInDate: 1, checkOutDate: 1, status: 1 });
bookingSchema.index({ room: 1, status: 1, checkInDate: 1, checkOutDate: 1 });
bookingSchema.index({ hotel: 1, createdAt: -1 });
bookingSchema.index({ user: 1, createdAt: -1 });

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;
