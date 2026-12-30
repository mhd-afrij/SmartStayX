import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { loadStripe } from '@stripe/stripe-js';
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from '@stripe/react-stripe-js';
import { QRCodeSVG } from 'qrcode.react';
import {
  Calendar,
  Users,
  CreditCard,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  X,
  Printer,
  MapPin,
  BedDouble,
} from 'lucide-react';
import { useAppContext } from '../context/useAppContext';
import toast from 'react-hot-toast';
import { StatusBadge } from './ui/StatusBadge';
import Button from './ui/Button';
import DateRangePicker from './ui/DateRangePicker';

// ============================================================
// BookingModal — 3-Step Integrated Booking Workflow
// SmartStayX — Editorial Luxury Hospitality
// ============================================================

const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null;

const COUNTRY_CODES = [
  { code: '+1', label: 'US / CA (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+94', label: 'LK (+94)' },
  { code: '+91', label: 'IN (+91)' },
  { code: '+971', label: 'AE (+971)' },
  { code: '+65', label: 'SG (+65)' },
  { code: '+60', label: 'MY (+60)' },
  { code: '+66', label: 'TH (+66)' },
  { code: '+61', label: 'AU (+61)' },
  { code: '+49', label: 'DE (+49)' },
  { code: '+33', label: 'FR (+33)' },
  { code: '+81', label: 'JP (+81)' },
  { code: '+86', label: 'CN (+86)' },
  { code: '+966', label: 'SA (+966)' },
];

const BookingModal = ({
  isOpen,
  onClose,
  initialRoom,
  initialHotel,
  initialConfirmedBooking = null,
  initialStep = 1,
  initialCheckInDate = '',
  initialCheckOutDate = '',
  initialGuests = null,
  initialOfferId = null,
}) => {
  const { formatPrice, axios, getToken, user, navigate, offers } = useAppContext();

  // Step state: 1: Dates & Rate, 2: Guest & Payment, 3: Confirmation
  const [step, setStep] = useState(initialStep);

  // ============================================================
  // STATE — 3-Step Booking Workflow
  // ============================================================

  // Step 1: Dates & Rate
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [guests, setGuests] = useState(2);
  const [selectedOfferId, setSelectedOfferId] = useState(null);
  const [availabilityStatus, setAvailabilityStatus] = useState(null);
  const [priceCalculation, setPriceCalculation] = useState(null);
  const [isVerifyingAvailability, setIsVerifyingAvailability] = useState(false);

  // Step 2: Guest & Payment
  const [guestDetails, setGuestDetails] = useState({
    name: '',
    email: '',
    phone: '',
    specialRequests: '',
  });
  const [countryCode, setCountryCode] = useState('+1');
  const [paymentChoice, setPaymentChoice] = useState('stripe');
  const [isSubmittingStep2, setIsSubmittingStep2] = useState(false);
  const [pendingBooking, setPendingBooking] = useState(null);
  const [embeddedClientSecret, setEmbeddedClientSecret] = useState('');
  const [embeddedSessionId, setEmbeddedSessionId] = useState('');
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  // Step 3: Confirmation
  const [bookingResult, setBookingResult] = useState(null);
  const qrContainerRef = useRef(null);

  // ============================================================
  // MEMOIZED DERIVED STATE
  // ============================================================

  const hotel = initialHotel || initialRoom?.hotel || {};
  const hotelName = hotel.name || 'SmartStayX Luxury Resort';
  const basePricePerNight = Number(initialRoom?.pricePerNight) || 0;

  // Calculate nights
  const nights = useMemo(() => {
    if (!checkInDate || !checkOutDate) return 0;
    const start = new Date(checkInDate);
    const end = new Date(checkOutDate);
    const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }, [checkInDate, checkOutDate]);

  const roomTotal = useMemo(() => basePricePerNight * Math.max(nights, 1), [basePricePerNight, nights]);

  // Server pricing (authoritative)
  const chargedTotal = priceCalculation?.pricing?.totalPrice ?? roomTotal;
  const isServerPriced = Boolean(priceCalculation?.pricing?.totalPrice);

  // Room offers filtered to this room
  const initialRoomId = initialRoom?._id;
  const roomOffers = useMemo(() => {
    if (!initialRoomId || !offers?.length) return [];
    return offers.filter((offer) => (offer.room?._id || offer.room) === initialRoomId);
  }, [initialRoomId, offers]);

  // ============================================================
  // EFFECTS
  // ============================================================

  // Sync initial user details or pre-confirmed Stripe booking when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;

      if (initialConfirmedBooking) {
        setBookingResult(initialConfirmedBooking);
        setStep(3);
        if (initialConfirmedBooking.checkInDate) {
          setCheckInDate(new Date(initialConfirmedBooking.checkInDate).toISOString().split('T')[0]);
        }
        if (initialConfirmedBooking.checkOutDate) {
          setCheckOutDate(new Date(initialConfirmedBooking.checkOutDate).toISOString().split('T')[0]);
        }
        if (initialConfirmedBooking.guests) {
          setGuests(Number(initialConfirmedBooking.guests));
        }
        return;
      }

      setBookingResult(null);
      setPendingBooking(null);
      setEmbeddedClientSecret('');
      setEmbeddedSessionId('');
      setIsConfirmingPayment(false);
      setPaymentError('');
      setStep(initialStep || 1);
      setAvailabilityStatus(null);
      setPriceCalculation(null);
      setSelectedOfferId(initialOfferId ?? roomOffers[0]?._id ?? null);
      if (initialGuests) {
        setGuests(Number(initialGuests));
      }
      setGuestDetails({
        name: user?.fullName || user?.firstName || 'Guest',
        email: user?.primaryEmailAddress?.emailAddress || '',
        phone: user?.phoneNumbers?.[0]?.phoneNumber || '',
        specialRequests: '',
      });

      if (initialCheckInDate && initialCheckOutDate) {
        setCheckInDate(initialCheckInDate);
        setCheckOutDate(initialCheckOutDate);
      } else {
        // Default dates: tomorrow to 3 days after
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const dayAfter = new Date();
        dayAfter.setDate(dayAfter.getDate() + 4);

        setCheckInDate(tomorrow.toISOString().split('T')[0]);
        setCheckOutDate(dayAfter.toISOString().split('T')[0]);
      }
    });

    return () => { cancelled = true; };
  }, [isOpen, initialRoom, user, roomOffers, initialConfirmedBooking, initialStep, initialCheckInDate, initialCheckOutDate, initialGuests, initialOfferId]);

  // Calculate price when dates/offer change
  useEffect(() => {
    if (!isOpen || !initialRoom?._id || !checkInDate || !checkOutDate) return;

    let active = true;
    const payload = {
      roomId: initialRoom._id,
      checkInDate,
      checkOutDate,
      guests,
    };
    if (selectedOfferId) payload.offerId = selectedOfferId;

    axios.post('/api/bookings/calculate-price', payload).then(({ data }) => {
      if (active && data?.success && data.pricing?.totalPrice != null) {
        setPriceCalculation(data);
      }
    }).catch(() => {
      // silently fail - price will fall back to roomTotal
    });

    return () => { active = false; };
  }, [isOpen, initialRoom?._id, checkInDate, checkOutDate, guests, selectedOfferId, axios]);

  // Reset availability state when leaving step 1
  useEffect(() => {
    if (step !== 1) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) setAvailabilityStatus(null);
      });
      return () => { cancelled = true; };
    }
  }, [step]);


// ============================================================
// STEP RENDERER
// ============================================================

  // Reset step-specific state when step changes
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (step === 1) {
        setAvailabilityStatus(null);
        setPriceCalculation(null);
      }
      if (step === 2 && user) {
        setGuestDetails((prev) => ({
          name: user.fullName || user.firstName || prev.name,
          email: user.primaryEmailAddress?.emailAddress || prev.email,
          phone: user.phoneNumbers?.[0]?.phoneNumber || prev.phone,
          specialRequests: prev.specialRequests,
        }));
      }
    });
    return () => { cancelled = true; };
  }, [step, user]);

  const handleVerifyDates = async () => {
    if (!checkInDate || !checkOutDate || nights <= 0) {
      toast.error('Please select valid check-in and check-out dates.');
      return;
    }
    setIsVerifyingAvailability(true);
    setAvailabilityStatus(null);
    try {
      const { data } = await axios.post('/api/bookings/check-availability', {
        room: initialRoom?._id,
        checkInDate,
        checkOutDate,
      });
      if (data?.isAvailable) {
        setAvailabilityStatus('available');
        setStep(2);
      } else {
        setAvailabilityStatus('unavailable');
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Could not verify room availability.');
    } finally {
      setIsVerifyingAvailability(false);
    }
  };

  const handleEmbeddedComplete = useCallback(async () => {
    if (!embeddedSessionId) return;
    setIsConfirmingPayment(true);
    setPaymentError('');
    try {
      const token = await getToken();
      const { data } = await axios.post(
        '/api/bookings/confirm-checkout-session',
        { sessionId: embeddedSessionId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data?.success && data?.paid && data?.booking) {
        setBookingResult(data.booking);
        setPendingBooking(null);
        setEmbeddedClientSecret('');
        setEmbeddedSessionId('');
        setStep(3);
        toast.success('Payment confirmed! Your reservation is locked.');
      } else {
        setPaymentError(data?.message || 'Payment verification is pending. Please check My Bookings.');
      }
    } catch (error) {
      setPaymentError(error?.response?.data?.message || 'Unable to verify payment right now. Check My Bookings.');
    } finally {
      setIsConfirmingPayment(false);
    }
  }, [embeddedSessionId, getToken, axios]);

  const embeddedOptions = useMemo(
    () => (embeddedClientSecret ? { clientSecret: embeddedClientSecret, onComplete: handleEmbeddedComplete } : null),
    [embeddedClientSecret, handleEmbeddedComplete]
  );

  const handleFinalizeBooking = async () => {
    if (isSubmittingStep2 || isConfirmingPayment) return;
    if (!guestDetails.name?.trim() || !guestDetails.email?.trim()) {
      toast.error('Please enter your name and email address.');
      return;
    }
    setIsSubmittingStep2(true);
    setPaymentError('');
    try {
      const token = await getToken();
      let createdBooking = pendingBooking;

      if (!createdBooking?._id) {
        const formattedPhone = guestDetails.phone?.trim().startsWith('+')
          ? guestDetails.phone.trim()
          : `${countryCode} ${guestDetails.phone?.trim() || ''}`.trim();

        const { data } = await axios.post(
          '/api/bookings/book',
          {
            room: initialRoom?._id,
            checkInDate,
            checkOutDate,
            guests,
            guestDisplayName: guestDetails.name?.trim() || undefined,
            guestEmail: guestDetails.email?.trim() || undefined,
            guestPhone: formattedPhone || undefined,
            specialRequests: guestDetails.specialRequests?.trim() || undefined,
            paymentMethod: paymentChoice === 'stripe' ? 'Stripe' : 'Pay At Hotel',
            offerId: selectedOfferId || undefined,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!data?.success) {
          toast.error(data?.message || 'Failed to complete booking.');
          return;
        }
        createdBooking = data.booking || data;
      }

      if (paymentChoice === 'stripe') {
        setPendingBooking(createdBooking);
        const useEmbedded = Boolean(stripePromise);
        const checkoutRes = await axios.post(
          '/api/bookings/create-checkout-session',
          { bookingId: createdBooking._id, uiMode: useEmbedded ? 'embedded' : 'hosted' },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (useEmbedded && checkoutRes.data?.success && checkoutRes.data?.clientSecret) {
          setEmbeddedSessionId(checkoutRes.data.sessionId || '');
          setEmbeddedClientSecret(checkoutRes.data.clientSecret);
          return;
        }
        if (checkoutRes.data?.success && checkoutRes.data?.url) {
          window.location.assign(checkoutRes.data.url);
          return;
        }
        const errMsg = checkoutRes.data?.message || 'Unable to start Stripe checkout. Complete payment from My Bookings.';
        setPaymentError(errMsg);
        toast.error(errMsg);
        return;
      }

      setBookingResult(createdBooking);
      setStep(3);
    } catch (error) {
      const errMsg = error?.response?.data?.message || 'Failed to complete booking.';
      setPaymentError(errMsg);
      toast.error(errMsg);
    } finally {
      setIsSubmittingStep2(false);
    }
  };

  // STEP 3: Booking Confirmed
  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const step3 = () => {
    if (!bookingResult) return null;

    const paymentMethod = bookingResult.paymentMethod || 'Pay At Hotel';
    const isPaid = Boolean(bookingResult.isPaid);
    const status = bookingResult.status || 'confirmed';
    const bookingId = bookingResult._id || bookingResult.idempotencyKey || '';
    const referenceCode = bookingResult.idempotencyKey || bookingResult._id || '';
    const qrPayload = bookingId ? `SMARTSTAYX:BOOKING:${bookingId}` : referenceCode;
    const displayCheckIn = checkInDate || (bookingResult.checkInDate ? new Date(bookingResult.checkInDate).toISOString().split('T')[0] : '');
    const displayCheckOut = checkOutDate || (bookingResult.checkOutDate ? new Date(bookingResult.checkOutDate).toISOString().split('T')[0] : '');
    const displayGuests = bookingResult.guests || guests;
    const displayNights = bookingResult.nights || nights || 1;
    const displayTotal = bookingResult.totalPrice ?? chargedTotal;
    const displayHotel = bookingResult.hotel?.name || hotelName;
    const displayRoom = bookingResult.room?.roomType || initialRoom?.roomType || 'Deluxe Sanctuary';
    const paymentLabel =
      paymentMethod === 'Stripe' || paymentMethod === 'stripe'
        ? isPaid ? 'Paid' : 'Payment Pending (Stripe)'
        : isPaid ? 'Paid' : 'Payment Pending';

    const handlePrintPass = () => {
      const qrSvg = qrContainerRef.current?.querySelector('svg')?.outerHTML || '';
      const win = window.open('', '_blank', 'width=840,height=920');
      if (!win) {
        toast.error('Please allow pop-ups to print your reservation pass.');
        return;
      }
      const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Reservation Pass — ${escapeHtml(referenceCode)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #161815; background: #ffffff; }
    .pass { max-width: 720px; margin: 0 auto; border: 1.5px solid #d4af6a; border-radius: 18px; overflow: hidden; }
    .header { background: #161815; color: #ffffff; padding: 22px 28px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #d4af6a; font-weight: 700; }
    .hotel { font-size: 22px; font-weight: 700; margin: 4px 0 2px; }
    .room { font-size: 13px; color: #d5d7d2; }
    .ref-box { text-align: right; }
    .ref-label { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #a7aca3; }
    .ref-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; font-weight: 700; color: #d4af6a; margin-top: 3px; }
    .body { padding: 26px 28px; display: grid; grid-template-columns: 1fr 190px; gap: 24px; align-items: center; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .field-label { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #6b7068; margin-bottom: 3px; }
    .field-val { font-size: 14px; font-weight: 600; color: #161815; }
    .total-row { margin-top: 18px; padding-top: 14px; border-top: 1px solid #e4e6e1; display: flex; justify-content: space-between; align-items: baseline; }
    .total-val { font-size: 22px; font-weight: 700; color: #9c7a38; }
    .qr-panel { border: 1px solid #e4e6e1; border-radius: 14px; padding: 14px; text-align: center; background: #faf9f6; }
    .qr-panel svg { width: 148px; height: 148px; display: block; margin: 0 auto; }
    .qr-hint { font-size: 11px; color: #555952; margin-top: 10px; line-height: 1.4; }
    .footer { background: #f6f4ee; padding: 12px 28px; font-size: 11px; color: #5f635c; border-top: 1px solid #e4e6e1; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } .pass { border-color: #b8934f; } }
  </style>
</head>
<body>
  <div class="pass">
    <div class="header">
      <div>
        <div class="brand">SmartStayX · Reservation Pass</div>
        <div class="hotel">${escapeHtml(displayHotel)}</div>
        <div class="room">${escapeHtml(displayRoom)}${(bookingResult.hotel?.city || hotel?.city) ? ` · ${escapeHtml(bookingResult.hotel?.city || hotel?.city)}` : ''}</div>
      </div>
      <div class="ref-box">
        <div class="ref-label">Reference Code</div>
        <div class="ref-code">${escapeHtml(referenceCode)}</div>
      </div>
    </div>
    <div class="body">
      <div>
        <div class="grid">
          <div>
            <div class="field-label">Primary Guest</div>
            <div class="field-val">${escapeHtml(bookingResult.guestDisplayName || guestDetails.name || 'Guest')}</div>
          </div>
          <div>
            <div class="field-label">Guests &amp; Stay</div>
            <div class="field-val">${escapeHtml(displayGuests)} Guests · ${escapeHtml(displayNights)} Night${displayNights === 1 ? '' : 's'}</div>
          </div>
          <div>
            <div class="field-label">Check-in</div>
            <div class="field-val">${escapeHtml(displayCheckIn)}</div>
          </div>
          <div>
            <div class="field-label">Check-out</div>
            <div class="field-val">${escapeHtml(displayCheckOut)}</div>
          </div>
          <div>
            <div class="field-label">Payment</div>
            <div class="field-val" style="color:${isPaid ? '#15803d' : '#b45309'};">${escapeHtml(paymentLabel)}</div>
          </div>
          <div>
            <div class="field-label">Status</div>
            <div class="field-val" style="text-transform:capitalize;">${escapeHtml(status.replace('_', ' '))}</div>
          </div>
        </div>
        <div class="total-row">
          <span class="field-label" style="margin:0;">Total Amount</span>
          <span class="total-val">${escapeHtml(formatPrice(displayTotal))}</span>
        </div>
        ${!isPaid ? `<div style="margin-top:12px;padding:10px 12px;border-radius:10px;background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-size:11px;line-height:1.45;"><strong>Caution:</strong> Payment is pending. Please pay at the hotel on your confirmed check-in date (${escapeHtml(displayCheckIn)}), otherwise your booking will be automatically cancelled.</div>` : ''}
      </div>
      <div class="qr-panel">
        ${qrSvg}
        <div class="qr-hint">Show this QR code at the Front Desk for express check-in.</div>
      </div>
    </div>
    <div class="footer">
      <span>Generated ${escapeHtml(new Date().toLocaleDateString())}</span>
      <span>${escapeHtml(guestDetails.email || bookingResult.guestEmail || '')}</span>
    </div>
  </div>
</body>
</html>`;
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 150);
    };

    if (!isOpen) return null;

    return (
      <motion.div initial={false} animate={{ opacity: 1, scale: 1 }} className="space-y-5">
        <div className="rounded-2xl border border-gold/40 bg-white dark:bg-espresso/90 p-5 sm:p-6 shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-center">
            {/* Left: Reservation Details */}
            <div className="min-w-0 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/10 dark:border-white/10 pb-3.5">
                <div className="min-w-0">
                  <h3 className="font-playfair text-xl font-bold text-black dark:text-white truncate">
                    {displayHotel}
                  </h3>
                  <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
                    {displayRoom}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                      isPaid
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isPaid ? 'Paid' : 'Payment Pending'}
                  </span>
                  <StatusBadge status={status} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-x-4 gap-y-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-black/50 dark:text-white/50 block">Primary Guest</span>
                  <span className="font-semibold text-black dark:text-white">
                    {bookingResult.guestDisplayName || guestDetails.name || 'Guest'}
                  </span>
                </div>
                <div>
                  <span className="text-black/50 dark:text-white/50 block">Guests &amp; Nights</span>
                  <span className="font-semibold text-black dark:text-white">
                    {displayGuests} Guests · {displayNights} Night{displayNights !== 1 ? 's' : ''}
                  </span>
                </div>
                <div>
                  <span className="text-black/50 dark:text-white/50 block">Check-in</span>
                  <span className="font-semibold font-space text-black dark:text-white">{displayCheckIn}</span>
                </div>
                <div>
                  <span className="text-black/50 dark:text-white/50 block">Check-out</span>
                  <span className="font-semibold font-space text-black dark:text-white">{displayCheckOut}</span>
                </div>
                <div>
                  <span className="text-black/50 dark:text-white/50 block">Payment</span>
                  <span className={`font-semibold uppercase ${isPaid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-300'}`}>
                    {paymentLabel}
                  </span>
                </div>
                <div>
                  <span className="text-black/50 dark:text-white/50 block">Total</span>
                  <span className="text-base font-bold font-space text-gold">
                    {formatPrice(displayTotal)}
                  </span>
                </div>
              </div>

              {!isPaid && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                  <strong className="font-semibold">Caution — Payment Pending:</strong> Please complete your payment at the hotel on your confirmed check-in date (<strong>{displayCheckIn}</strong>). If payment is not made on that date, your reservation will be <strong>automatically cancelled</strong>.
                </div>
              )}
            </div>

            {/* Right: Scannable QR Pass Stub */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-black/10 dark:border-white/15 bg-ivory/70 dark:bg-ink/60 p-4 text-center md:w-48">
              <div
                ref={qrContainerRef}
                className="rounded-xl bg-white p-2.5 shadow-sm border border-black/5"
              >
                <QRCodeSVG
                  value={qrPayload}
                  size={128}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#121713"
                />
              </div>
              <span className="mt-2.5 text-[10px] uppercase tracking-widest text-black/50 dark:text-white/50">
                Reference Code
              </span>
              <span className="mt-0.5 max-w-full truncate font-mono text-[11px] font-semibold text-gold">
                {referenceCode}
              </span>
              <span className="mt-1 text-[11px] text-black/60 dark:text-white/60">
                Show QR at Front Desk
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            variant="ghost"
            onClick={handlePrintPass}
            icon={Printer}
          >
            Print details
          </Button>

          <Button
            variant="primary"
            onClick={() => {
              onClose();
              navigate('/my-bookings');
            }}
          >
            View in My Bookings
          </Button>
        </div>
      </motion.div>
    );
  };
  // STEP 2: Guest & Payment
  const step2 = () => {
    const isStripe = paymentChoice === 'stripe';
    const isPayAtHotel = paymentChoice === 'pay_at_hotel';

    if (!isOpen) return null;

    if (embeddedOptions && stripePromise) {
      return (
        <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-playfair text-xl font-semibold text-black dark:text-white">
                Complete Secure Payment
              </h3>
              <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
                {hotelName} · {initialRoom?.roomType || 'Deluxe Sanctuary'} · {formatPrice(chargedTotal)}
              </p>
            </div>
            <Button
              variant="ghost"
              disabled={isConfirmingPayment}
              onClick={() => {
                setEmbeddedClientSecret('');
                setEmbeddedSessionId('');
                setPaymentError('');
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Change Method
            </Button>
          </div>

          {paymentError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-400">
              {paymentError}
            </div>
          )}

          {isConfirmingPayment ? (
            <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-ivory/60 dark:bg-espresso/70 p-10 text-center space-y-2">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-gold border-t-transparent" />
              <p className="text-sm font-medium text-black dark:text-white">
                Verifying your payment and issuing reservation pass...
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-white p-2">
              <EmbeddedCheckoutProvider stripe={stripePromise} options={embeddedOptions}>
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            </div>
          )}
        </motion.div>
      );
    }

    return (
      <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-5">
        <div>
          <h3 className="font-playfair text-xl font-semibold text-black dark:text-white">
            Primary Guest Contact & Payment
          </h3>
          <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
            Your reservation confirmation will be sent to this contact.
          </p>
        </div>

        {paymentError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-400">
            {paymentError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-5 items-start">
          {/* LEFT COLUMN: Guest Information & Payment Choice */}
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={guestDetails.name}
                onChange={(e) => setGuestDetails({ ...guestDetails, name: e.target.value })}
                className="luxury-input h-11"
                placeholder="Eleanor Vance"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={guestDetails.email}
                onChange={(e) => setGuestDetails({ ...guestDetails, email: e.target.value })}
                className="luxury-input h-11"
                placeholder="name@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                Mobile Phone Number *
              </label>
              <div className="grid grid-cols-[8.25rem_minmax(0,1fr)] gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="luxury-select h-11 !w-full"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  value={guestDetails.phone}
                  onChange={(e) => setGuestDetails({ ...guestDetails, phone: e.target.value })}
                  className="luxury-input h-11 min-w-0 !w-full"
                  placeholder="(555) 234-5678"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <span className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                Payment Method
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentChoice('stripe')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isStripe
                      ? 'border-gold bg-gold/15 text-gold'
                      : 'border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-gold/40'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5 shrink-0" />
                  Pay Online (Stripe)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentChoice('pay_at_hotel')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isPayAtHotel
                      ? 'border-gold bg-gold/15 text-gold'
                      : 'border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-gold/40'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Pay at Hotel
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Booking Summary */}
          <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-ivory/60 dark:bg-espresso/70 p-5">
            <h4 className="font-playfair text-lg font-semibold text-gold mb-4">
              Booking Summary
            </h4>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-black/60 dark:text-white/60 shrink-0">Hotel</dt>
                <dd className="font-semibold text-black dark:text-white text-right">{hotelName}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-black/60 dark:text-white/60 shrink-0">Room</dt>
                <dd className="font-semibold text-black dark:text-white text-right">
                  {initialRoom?.roomType || 'Deluxe Sanctuary'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-black/60 dark:text-white/60 shrink-0">Check-in</dt>
                <dd className="font-medium font-space text-black dark:text-white">{checkInDate}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-black/60 dark:text-white/60 shrink-0">Check-out</dt>
                <dd className="font-medium font-space text-black dark:text-white">{checkOutDate}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-black/60 dark:text-white/60 shrink-0">Guests</dt>
                <dd className="font-medium text-black dark:text-white">
                  {guests} {guests === 1 ? 'Person' : 'Persons'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-black/60 dark:text-white/60 shrink-0">Nights</dt>
                <dd className="font-medium font-space text-black dark:text-white">{nights}</dd>
              </div>
            </dl>

            <div className="mt-4 pt-3.5 border-t border-black/10 dark:border-white/10 flex items-baseline justify-between gap-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-black/60 dark:text-white/60">
                {isServerPriced ? 'Confirmed Total' : 'Estimated Total'}
              </span>
              <span className="text-xl font-bold font-space text-gold">
                {formatPrice(chargedTotal)}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            onClick={() => setStep(1)}
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>

          <Button
            variant="primary"
            size="lg"
            loading={isSubmittingStep2}
            onClick={handleFinalizeBooking}
            disabled={isSubmittingStep2}
          >
            Lock Reservation & Continue <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </motion.div>
    );
  };
  // STEP 1: Stay & Rate
  const previewImage = initialRoom?.images?.[0] || hotel?.image || '';
  const hotelCity = hotel?.city || initialRoom?.hotelCity || '';
  const amenitiesPreview = Array.isArray(initialRoom?.amenities) ? initialRoom.amenities.slice(0, 3) : [];

  const step1 = () => (
    <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-4">
      {/* Hotel & Room Preview Card */}
      <div className="flex flex-col sm:flex-row gap-3.5 rounded-xl border border-black/10 dark:border-white/10 bg-ivory/60 dark:bg-espresso/70 p-3">
        <div className="relative h-24 w-full sm:h-20 sm:w-32 shrink-0 overflow-hidden rounded-lg bg-black/10 dark:bg-white/5">
          {previewImage ? (
            <img
              src={previewImage}
              alt={initialRoom?.roomType || hotelName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-gold/60">
              <BedDouble className="h-6 w-6" />
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-playfair text-base font-semibold text-black dark:text-white">
                {initialRoom?.roomType || 'Deluxe Sanctuary'}
              </h3>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-black/60 dark:text-white/60">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-gold" />
                <span className="truncate">
                  {hotelName}{hotelCity ? ` · ${hotelCity}` : ''}
                </span>
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className="font-space text-base font-bold text-gold">
                {formatPrice(basePricePerNight)}
              </span>
              <span className="block text-[11px] text-black/50 dark:text-white/50">per night</span>
            </div>
          </div>

          {amenitiesPreview.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {amenitiesPreview.map((amenity) => (
                <span
                  key={amenity}
                  className="rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-black/70 dark:text-white/70"
                >
                  {amenity}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div>
        <h3 className="font-playfair text-lg font-semibold text-black dark:text-white">
          Select Dates & Occupancy
        </h3>
        <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
          Pick your check-in and check-out range to verify live availability and rate.
        </p>
      </div>

      <DateRangePicker
        mode="range"
        label="Check-in & Check-out Dates"
        checkIn={checkInDate}
        checkOut={checkOutDate}
        onCheckInChange={setCheckInDate}
        onCheckOutChange={setCheckOutDate}
        disabled={isVerifyingAvailability}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
            Number of Guests
          </label>
          <select
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="luxury-select h-11 w-full"
            disabled={isVerifyingAvailability}
          >
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <option key={num} value={num}>
                {num} Guest{num > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="h-11 rounded-xl border border-black/10 dark:border-white/10 bg-ivory/70 dark:bg-espresso px-4 flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-[11px] uppercase tracking-wider text-black/55 dark:text-white/55">Stay</span>
            <span className="text-sm font-bold font-space text-gold">
              {nights} Night{nights !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="flex items-baseline gap-2 text-right">
            <span className="text-[11px] uppercase tracking-wider text-black/55 dark:text-white/55">Est.</span>
            <span className="text-sm font-bold font-space text-black dark:text-white">
              {formatPrice(roomTotal)}
            </span>
          </div>
        </div>
      </div>

      {availabilityStatus === 'unavailable' && (
        <div className="pt-3 p-4 rounded-2xl bg-white/90 dark:bg-espresso/80 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
          <strong>Room unavailable</strong> for the selected dates. Please choose different dates.
        </div>
      )}

      <div className="pt-4 flex justify-end">
        <Button
          variant="primary"
          size="lg"
          loading={isVerifyingAvailability}
          onClick={handleVerifyDates}
          disabled={!checkInDate || !checkOutDate}
        >
          Check Live Availability <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </motion.div>
  );

const steps = [
  step1,
  step2,
  step3,
];

if (!isOpen) return null;

return (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-md overflow-y-auto"
    onClick={onClose}
  >
    <motion.div
      initial={false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 15 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full max-w-3xl bg-panel dark:bg-ink border border-ivory dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden my-6"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Modal Top Banner */}
      <div className="bg-gold text-on-accent px-6 py-3.5 flex items-center justify-between border-b border-gold">
        <h2 className="font-playfair text-lg sm:text-xl font-semibold leading-tight truncate pr-4">
          {initialRoom?.roomType || 'Deluxe Sanctuary'} — {hotelName}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking modal"
          className="p-1.5 rounded-full hover:bg-black/10 text-on-accent/80 hover:text-on-accent transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Step Progression Bar */}
      <div className="px-6 py-3 bg-ivory/50 dark:bg-ink border-b border-ivory dark:border-white/10 flex items-center justify-between overflow-x-auto text-xs">
        {[
          { id: 1, label: '1. Dates & Rate' },
          { id: 2, label: '2. Guest & Payment' },
          { id: 3, label: '3. Confirmation' },
        ].map((st) => (
          <div
            key={st.id}
            className={`flex items-center gap-1.5 whitespace-nowrap px-2 py-1 rounded-full font-medium ${
              step === st.id
                ? 'bg-gold text-on-accent shadow-xs'
                : step > st.id
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-black/40 dark:text-white/40'
            }`}
          >
            <span>{st.label}</span>
          </div>
        ))}
      </div>

      {/* Dynamic Wizard Body */}
      <div className="p-6 md:p-8 max-h-[75vh] overflow-y-auto">
        {steps[step - 1]()}
      </div>
    </motion.div>
  </div>
);
};

export default BookingModal;
