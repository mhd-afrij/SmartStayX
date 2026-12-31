// MyBookings — User's booking history, status tracking, and management actions
import { useCallback, useEffect, useRef, useState } from 'react'
import Title from '../components/Title'
import { assets, placeholderImage } from '../assets/assets'
import { useAppContext } from '../context/useAppContext'
import toast from 'react-hot-toast'
import ServicePortal from '../components/ServicePortal'
import BookingModal from '../components/BookingModal'
import BookingService from '../services/BookingService'
import { BOOKING_STATUS } from '../constants/bookingStatuses'
import { FALLBACK_VALUES } from '../constants/pricingConfig'

const SATISFACTION_OPTIONS = [
  { value: "very_satisfied", label: "Very Satisfied" },
  { value: "satisfied", label: "Satisfied" },
  { value: "neutral", label: "Neutral" },
  { value: "dissatisfied", label: "Dissatisfied" },
  { value: "very_dissatisfied", label: "Very Dissatisfied" },
]

const StarInput = ({ value, onChange }) => (
  <div className="flex items-center gap-1">
    {[1, 2, 3, 4, 5].map((star) => (
      <button
        key={star}
        type="button"
        onClick={() => onChange(star)}
        className="p-0.5 transition-transform hover:scale-110"
      >
        <svg className={`w-6 h-6 ${star <= value ? "text-gold" : "text-muted/35"}`} fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      </button>
    ))}
  </div>
)

// MyBookings — Displays user bookings with payment, cancellation, refund, and service request actions
const MyBookings = () => {
    const { getToken, formatPrice, translate, axios } = useAppContext();
    const [bookings, setBookings] = useState([])
    const [loading, setLoading] = useState(true)
    const [payingId, setPayingId] = useState(null)
    const [cancelingId, setCancelingId] = useState(null)
    const [refundingId, setRefundingId] = useState(null)
    const [confirmedPass, setConfirmedPass] = useState(null)
    const [serviceModal, setServiceModal] = useState({ open: false, roomId: null, hotelId: null })
    const [reviewModal, setReviewModal] = useState({ open: false, booking: null })
    const [reviewForm, setReviewForm] = useState({ rating: 0, satisfaction: "", comment: "" })
    const [activeTab, setActiveTab] = useState('all')
    const [reviewSubmitting, setReviewSubmitting] = useState(false)

    const now = new Date();
    const upcomingBookings = bookings.filter((b) => b.status !== 'cancelled' && new Date(b.checkOutDate) >= now);
    const pastBookings = bookings.filter((b) => b.status !== 'cancelled' && new Date(b.checkOutDate) < now);
    const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');

    const displayedBookings =
      activeTab === 'upcoming'
        ? upcomingBookings
        : activeTab === 'past'
        ? pastBookings
        : activeTab === 'cancelled'
        ? cancelledBookings
        : bookings;

    const didRunCheckoutRef = useRef(false);

    // fetchBookings — Loads the current user's bookings from the API
    const fetchBookings = useCallback(async ({ showLoader = false } = {}) => {
        try {
            if (showLoader) setLoading(true);
            const token = await getToken();
            const data = await BookingService.fetchUserBookings(token);
            if (data.success) {
                setBookings(data.bookings || []);
            } else {
                toast.error(data.message || translate('fetchFailed'));
            }
        } catch (error) {
            toast.error(error.response?.data?.message || translate('fetchFailed'));
        } finally {
            if (showLoader) setLoading(false);
        }
    }, [getToken, translate]);

    useEffect(() => {
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) fetchBookings({ showLoader: true });
        });
        return () => { cancelled = true; };
    }, [fetchBookings]);

    // On mount, check for Stripe redirect — confirm checkout session if success param is present
    useEffect(() => {
        if (didRunCheckoutRef.current) return;
        didRunCheckoutRef.current = true;

        const params = new URLSearchParams(window.location.search);
        const payment = params.get('payment');
        const sessionId = params.get('session_id');

        if (payment === 'cancelled') {
            toast('Stripe payment was cancelled. Your booking is still awaiting payment.');
            const url = new URL(window.location.href);
            url.searchParams.delete('payment');
            window.history.replaceState({}, '', url.toString());
            return;
        }

        if (payment !== 'success' || !sessionId) return;

        const confirmCheckout = async () => {
            try {
                const token = await getToken();
                const data = await BookingService.confirmCheckoutSession(sessionId, token);

                if (data.success && data.paid) {
                    toast.success(translate('paymentConfirmed'));
                    if (data.booking) {
                        setConfirmedPass(data.booking);
                    }
                } else if (data.success && !data.paid) {
                    toast(translate('paymentProcessing'));
                } else {
                    toast.error(data.message || translate('confirmFailed'));
                }
            } catch (error) {
                toast.error(error.response?.data?.message || translate('confirmFailed'));
            } finally {
                await fetchBookings();

                const url = new URL(window.location.href);
                url.searchParams.delete('payment');
                url.searchParams.delete('session_id');
                window.history.replaceState({}, '', url.toString());
            }
        };

        confirmCheckout();
    }, [fetchBookings, getToken, translate]);

    // handlePayNow — Initiates Stripe checkout session for an unpaid booking
    const handlePayNow = async (bookingId) => {
        if (!bookingId) return;
        setPayingId(bookingId);
        try {
            const token = await getToken();
            const data = await BookingService.createCheckoutSession(bookingId, token);

            if (!data.success || !data.url) {
                toast.error(data.message || translate('stripeError'));
                return;
            }

            window.location.assign(data.url);
        } catch (error) {
            toast.error(error.response?.data?.message || translate('stripeError'));
        } finally {
            setPayingId(null);
        }
    };

    // handleCancelBooking — Cancels an unpaid booking before check-in
    const handleCancelBooking = async (bookingId) => {
        if (!bookingId) return;
        setCancelingId(bookingId);
        try {
            const token = await getToken();
            const data = await BookingService.cancel(bookingId, token);

            if (data.success) {
                toast.success(data.message || translate('cancelledSuccess'));
                await fetchBookings();
            } else {
                toast.error(data.message || translate('cancelFailed'));
            }
        } catch (error) {
            toast.error(error.response?.data?.message || translate('cancelFailed'));
        } finally {
            setCancelingId(null);
        }
    };

    // handleRefundRequest — Submits a refund request for a paid booking
    const handleRefundRequest = async (bookingId) => {
        if (!bookingId) return;
        setRefundingId(bookingId);
        try {
            const token = await getToken();
            const { data } = await axios.post(
                '/api/bookings/refund-request',
                { bookingId },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (data.success) {
                toast.success(data.message || "Refund request submitted");
                await fetchBookings();
            } else {
                toast.error(data.message || "Failed to request refund");
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to request refund");
        } finally {
            setRefundingId(null);
        }
    };

    // getPricingBreakdown — Computes nights, base/dynamic prices, multiplier, and surge amount
    const getPricingBreakdown = (booking) => {
        const checkIn = new Date(booking.checkInDate);
        const checkOut = new Date(booking.checkOutDate);
        const milliseconds = checkOut.getTime() - checkIn.getTime();
        const fallbackNights = Math.max(1, Math.ceil(milliseconds / (1000 * 3600 * 24)));

        const nights = booking.nights || fallbackNights;
        const basePerNight = booking.basePricePerNight ?? booking.room?.pricePerNight ?? 0;
        const dynamicPerNight = booking.dynamicPricePerNight ?? booking.totalPrice / nights;
        const multiplier = booking.priceMultiplier ?? (basePerNight > 0 ? dynamicPerNight / basePerNight : 1);

        const baseTotal = Number((basePerNight * nights).toFixed(2));
        const surgeAmount = Number((booking.totalPrice - baseTotal).toFixed(2));

        return { nights, basePerNight, dynamicPerNight, multiplier, surgeAmount };
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-ink">
                <div className="mx-auto max-w-6xl px-4 md:px-8 lg:px-10 pt-32 pb-16">
                    <div className="animate-pulse space-y-6">
                        <div className="h-6 w-48 rounded bg-sunken" />
                        <div className="h-4 w-64 rounded bg-sunken" />
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="h-32 rounded-2xl bg-sunken" />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen overflow-hidden bg-ink pt-24 pb-16">
            <div className="absolute inset-0 mesh-glow opacity-40" />

            <div className="relative mx-auto max-w-6xl px-4 md:px-8 lg:px-10">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <Title title={translate('myBookings')} subtitle={translate('myBookingsSubtitle')} />
                    
                    {/* Tab Selection */}
                    <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-panel border border-line text-xs">
                        {[
                            { id: 'all', label: 'All Stays', count: bookings.length },
                            { id: 'upcoming', label: 'Upcoming', count: upcomingBookings.length },
                            { id: 'past', label: 'Past', count: pastBookings.length },
                            { id: 'cancelled', label: 'Cancelled', count: cancelledBookings.length },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-3.5 py-1.5 rounded-xl font-medium transition-all ${
                                    activeTab === tab.id
                                        ? 'bg-gold text-on-accent shadow-xs'
                                        : 'text-muted hover:text-ivory hover:bg-sunken'
                                }`}
                            >
                                {tab.label} ({tab.count})
                            </button>
                        ))}
                    </div>
                </div>

                {displayedBookings.length === 0 && !loading && (
                    <div className="text-center py-16 luxury-card mt-8 p-8">
                        <p className="text-muted text-sm">No reservations found in this view.</p>
                    </div>
                )}

                <div className="mt-8 space-y-4">
                    {displayedBookings.map((booking) => {
                        const pricing = getPricingBreakdown(booking);
                        const nightLabel = pricing.nights > 1 ? translate('nights') : translate('night');
                        return (
                            <div key={booking._id} className="luxury-card overflow-hidden p-5 md:p-6">
                                <div className="flex flex-col md:flex-row md:items-start gap-5">

                                    {/* Hotel image */}
                                    <div className="w-full shrink-0 sm:w-auto">
                                        <img
                                            src={booking.room?.images?.[0] || placeholderImage}
                                            alt="hotel-img"
                                            width={176}
                                            height={128}
                                            loading="lazy"
                                            decoding="async"
                                            className="h-44 w-full rounded-2xl border border-[var(--border)] object-cover sm:h-32 sm:w-44"
                                        />
                                    </div>

                                    {/* Hotel details */}
                                    <div className="flex-1 min-w-0 space-y-2">
                                        <p className="font-playfair text-xl text-[var(--text)]">
                                            {booking.hotel?.name || FALLBACK_VALUES.HOTEL_NAME}
                                            <span className="ml-2 font-inter text-sm text-[var(--text-muted)]">
                                                ({booking.room?.roomType || FALLBACK_VALUES.ROOM_TYPE})
                                            </span>
                                        </p>
                                        <div className="flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                                            <img src={assets.locationIcon} alt="location-icon" width={16} height={16} loading="lazy" decoding="async" className="w-4 h-4 opacity-60 shrink-0" />
                                            <span className="break-words">{booking.hotel?.address || FALLBACK_VALUES.ADDRESS}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                                            <img src={assets.guestsIcon} alt="guest-icon" width={16} height={16} loading="lazy" decoding="async" className="w-4 h-4 opacity-60 shrink-0" />
                                            <span>{translate('guests')}: {booking.guests}</span>
                                        </div>
                                        <p className="mt-1 text-sm text-[var(--text)]">
                                            {translate('total')}: <span className="font-medium text-[var(--accent)]">{formatPrice(booking.totalPrice)}</span>
                                        </p>
                                        <div className="text-xs leading-5 text-[var(--text-muted)]">
                                            <p>{translate('base')}: {formatPrice(pricing.basePerNight)} x {pricing.nights} {nightLabel}</p>
                                            <p>{translate('dynamic')}: {formatPrice(pricing.dynamicPerNight)}/{translate('night')} ({pricing.multiplier.toFixed(2)}x)</p>
                                            {pricing.surgeAmount > 0 && <p>{translate('surge')}: +{formatPrice(pricing.surgeAmount)}</p>}
                                        </div>
                                    </div>

                                    {/* Dates */}
                                    <div className="flex flex-wrap gap-4 shrink-0 md:flex-col md:gap-2">
                                        <div>
                                            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">{translate('checkIn')}</p>
                                            <p className="mt-0.5 text-sm text-[var(--text)]">{new Date(booking.checkInDate).toDateString()}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">{translate('checkOut')}</p>
                                            <p className="mt-0.5 text-sm text-[var(--text)]">{new Date(booking.checkOutDate).toDateString()}</p>
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex flex-col items-start gap-2 shrink-0">
                                        {booking.status === BOOKING_STATUS.CANCELLED && (
                                            <p className="text-xs text-alert font-medium">{translate('bookingCancelled')}</p>
                                        )}
                                        <div className="flex flex-wrap items-center gap-2">
                                            <div className={`h-2.5 w-2.5 rounded-full ${booking.isPaid ? "bg-ok" : "bg-alert"}`} />
                                            <p className={`text-xs ${booking.isPaid ? "text-ok" : "text-alert"}`}>
                                                {booking.isPaid ? translate('paid') : translate('unpaid')}
                                            </p>
                                        </div>
                                        <p className="text-xs text-muted">{translate('method')}: {booking.paymentMethod || "Pay At Hotel"}</p>

                                        <div className="flex flex-col gap-1.5 mt-2">
                                            {!booking.isPaid && booking.status !== BOOKING_STATUS.CANCELLED && (
                                                <button
                                                    onClick={() => handlePayNow(booking._id)}
                                                    disabled={payingId === booking._id}
                                                    className="ghost-button text-xs px-4 py-2"
                                                >
                                                    {payingId === booking._id ? translate('processing') : translate('payWithStripe')}
                                                </button>
                                            )}
                                            {!booking.isPaid && booking.status !== BOOKING_STATUS.CANCELLED && new Date(booking.checkInDate) > new Date() && (
                                                <button
                                                    onClick={() => handleCancelBooking(booking._id)}
                                                    disabled={cancelingId === booking._id}
                                                    className="text-xs px-4 py-2 rounded-full border border-red-500/30 text-alert hover:bg-red-500/10 transition disabled:opacity-60"
                                                >
                                                    {cancelingId === booking._id ? translate('cancelling') : translate('cancelBooking')}
                                                </button>
                                            )}
                                            {booking.status === BOOKING_STATUS.CONFIRMED && (
                                                <button
                                                    onClick={() => setServiceModal({ open: true, roomId: booking.room?._id, hotelId: booking.hotel?._id })}
                                                    className="text-xs px-4 py-2 rounded-full border border-gold/30 text-ivory hover:bg-gold/10 transition"
                                                >
                                                    {translate('requestService')}
                                                </button>
                                            )}
                                            {booking.isPaid && booking.status === BOOKING_STATUS.CONFIRMED && (
                                                <button
                                                    onClick={() => {
                                                        setReviewForm({ rating: 0, satisfaction: "", comment: "" })
                                                        setReviewModal({ open: true, booking })
                                                    }}
                                                    className="text-xs px-4 py-2 rounded-full border border-gold/30 text-ivory hover:bg-gold/10 transition"
                                                >
                                                    Write a Review
                                                </button>
                                            )}
                                            {booking.isPaid && booking.refundStatus === "none" && (
                                                <button
                                                    onClick={() => handleRefundRequest(booking._id)}
                                                    disabled={refundingId === booking._id}
                                                    className="text-xs px-4 py-2 rounded-full border border-orange-500/30 text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 transition disabled:opacity-60"
                                                >
                                                    {refundingId === booking._id ? "Requesting..." : "Request Refund"}
                                                </button>
                                            )}
                                            {booking.refundStatus === "pending" && (
                                                <span className="text-[10px] text-amber-700 dark:text-amber-300 px-2 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-center">
                                                    Refund Pending
                                                </span>
                                            )}
                                            {booking.refundStatus === "approved" && (
                                                <span className="text-[10px] text-emerald-700 dark:text-emerald-300 px-2 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-center">
                                                    Refund Approved
                                                </span>
                                            )}
                                            {booking.refundStatus === "denied" && (
                                                <span className="text-[10px] text-red-700 dark:text-red-300 px-2 py-1 rounded-full border border-red-500/30 bg-red-500/10 text-center">
                                                    Refund Denied
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {serviceModal.open && (
                <ServicePortal
                    roomId={serviceModal.roomId}
                    hotelId={serviceModal.hotelId}
                    onClose={() => setServiceModal({ open: false, roomId: null, hotelId: null })}
                />
            )}

            {reviewModal.open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setReviewModal({ open: false, booking: null })}>
                    <div className="luxury-card w-full max-w-lg p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
                        <h3 className="text-lg font-playfair text-ivory">Write a Review</h3>
                        <form onSubmit={async (e) => {
                            e.preventDefault()
                            if (reviewForm.rating < 1) { toast.error("Please select a rating"); return }
                            if (!reviewForm.satisfaction) { toast.error("Please select your satisfaction level"); return }
                            setReviewSubmitting(true)
                            try {
                                const token = await getToken()
                                const { data } = await axios.post(
                                    `/api/reviews/room/${reviewModal.booking.room?._id}`,
                                    {
                                        rating: reviewForm.rating,
                                        satisfaction: reviewForm.satisfaction,
                                        comment: reviewForm.comment,
                                    },
                                    { headers: { Authorization: `Bearer ${token}` } }
                                )
                                if (data.success) {
                                    toast.success("Review submitted successfully")
                                    setReviewModal({ open: false, booking: null })
                                } else {
                                    toast.error(data.message || "Failed to submit review")
                                }
                            } catch (error) {
                                toast.error(error.response?.data?.message || "Failed to submit review")
                            } finally {
                                setReviewSubmitting(false)
                            }
                        }} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-ivory/80 mb-2">Rating</label>
                                <StarInput value={reviewForm.rating} onChange={(val) => setReviewForm((p) => ({ ...p, rating: val }))} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-ivory/80 mb-2">Satisfaction</label>
                                <select
                                    value={reviewForm.satisfaction}
                                    onChange={(e) => setReviewForm((p) => ({ ...p, satisfaction: e.target.value }))}
                                    className="luxury-select text-sm w-full"
                                >
                                    <option value="" className="bg-ink">Select satisfaction level</option>
                                    {SATISFACTION_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value} className="bg-ink">{opt.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-ivory/80 mb-2">
                                    Comment <span className="text-muted font-normal">({500 - reviewForm.comment.length} characters left)</span>
                                </label>
                                <textarea
                                    value={reviewForm.comment}
                                    onChange={(e) => setReviewForm((p) => ({ ...p, comment: e.target.value }))}
                                    maxLength={500}
                                    rows={4}
                                    placeholder="Share your experience about this room..."
                                    className="luxury-input mt-1 resize-none"
                                />
                            </div>
                            <div className="flex items-center gap-3">
                                <button type="submit" disabled={reviewSubmitting} className="gold-button px-8 py-2.5 text-sm uppercase tracking-[0.18em] disabled:opacity-70">
                                    {reviewSubmitting ? "Submitting..." : "Submit Review"}
                                </button>
                                <button type="button" onClick={() => setReviewModal({ open: false, booking: null })} className="text-sm text-muted hover:text-ivory transition">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <BookingModal
                isOpen={Boolean(confirmedPass)}
                onClose={() => setConfirmedPass(null)}
                initialConfirmedBooking={
                    confirmedPass
                        ? bookings.find((b) => b._id === confirmedPass._id) || confirmedPass
                        : null
                }
                initialRoom={(bookings.find((b) => b._id === confirmedPass?._id) || confirmedPass)?.room}
                initialHotel={(bookings.find((b) => b._id === confirmedPass?._id) || confirmedPass)?.hotel}
                initialStep={3}
            />
        </div>
    )
}

export default MyBookings
