import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Users,
  CreditCard,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  X,
  Printer,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import toast from 'react-hot-toast';
import { StatusBadge } from './ui/StatusBadge';
import Button from './ui/Button';

// ============================================================
// BookingModal — 3-Step Integrated Booking Workflow
// SmartStayX — Editorial Luxury Hospitality
// ============================================================

const BookingModal = ({ isOpen, onClose, initialRoom, initialHotel }) => {
  const { formatPrice, axios, getToken, user, navigate, offers } = useAppContext();

  // Step state: 1: Dates & Rate, 2: Guest & Payment, 3: Confirmation
  const [step, setStep] = useState(1);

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
  const [paymentChoice, setPaymentChoice] = useState('stripe');
  const [isSubmittingStep2, setIsSubmittingStep2] = useState(false);

  // Step 3: Confirmation
  const [bookingResult, setBookingResult] = useState(null);
  const [isPaymentPending, setIsPaymentPending] = useState(false);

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
  const roomOffers = useMemo(() => {
    if (!initialRoom?._id || !offers?.length) return [];
    return offers.filter((offer) => (offer.room?._id || offer.room) === initialRoom._id);
  }, [initialRoom?._id, offers]);

  // ============================================================
  // EFFECTS
  // ============================================================

  // Sync initial user details when modal opens
  useEffect(() => {
    if (!isOpen) return;

    setAvailabilityStatus(null);
    setPriceCalculation(null);
    setSelectedOfferId(roomOffers[0]?._id || null);
    setGuestDetails({
      name: user?.fullName || user?.firstName || 'Guest',
      email: user?.primaryEmailAddress?.emailAddress || '',
      phone: user?.phoneNumbers?.[0]?.phoneNumber || '',
      specialRequests: '',
    });

    // Default dates: tomorrow to 3 days after
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date();
    dayAfter.setDate(dayAfter.getDate() + 4);

    setCheckInDate(tomorrow.toISOString().split('T')[0]);
    setCheckOutDate(dayAfter.toISOString().split('T')[0]);
  }, [isOpen, initialRoom, user, roomOffers]);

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

    if (!isOpen) return null;

return () => { active = false; };
  }, [isOpen, initialRoom?._id, checkInDate, checkOutDate, guests, selectedOfferId]);

  // Reset availability state when leaving step 1
  useEffect(() => {
    if (step !== 1) {
      setAvailabilityStatus(null);
    }
  }, [step]);


// ============================================================
// STEP RENDERER
// ============================================================

  // Reset step-specific state when step changes
  useEffect(() => {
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

  const handleFinalizeBooking = async () => {
    if (!guestDetails.name?.trim() || !guestDetails.email?.trim()) {
      toast.error('Please enter your name and email address.');
      return;
    }
    setIsSubmittingStep2(true);
    try {
      const token = await getToken();
      const { data } = await axios.post(
        '/api/bookings/book',
        {
          room: initialRoom?._id,
          checkInDate,
          checkOutDate,
          guests,
          guestDetails,
          paymentMethod: paymentChoice === 'stripe' ? 'Stripe' : 'Pay At Hotel',
          offerId: selectedOfferId || undefined,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data?.success) {
        setBookingResult(data.booking || data);
        setStep(3);
      } else {
        toast.error(data?.message || 'Failed to complete booking.');
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to complete booking.');
    } finally {
      setIsSubmittingStep2(false);
    }
  };

  // STEP 3: Booking Confirmed
  const step3 = () => {
    if (!bookingResult) return null;

    const paymentMethod = bookingResult.paymentMethod || 'Pay At Hotel';
    const isPaid = bookingResult.isPaid;
    const status = bookingResult.status || 'pending';

    if (!isOpen) return null;

return (
      <motion.div initial={false} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
        <div
          className="p-6 md:p-8 rounded-3xl bg-white dark:bg-espresso border-2 border-gold dark:border-gold shadow-xl relative overflow-hidden"
        >
          <div className="flex justify-between items-start border-b pb-4 mb-4 border-black/10 dark:border-white/10">
            <div>
              <span className="luxury-kicker text-gold">Reservation Details</span>
              <h3 className="font-playfair text-2xl font-bold text-black dark:text-white mt-1">
                {hotelName}
              </h3>
              <p className="text-xs text-black/60 dark:text-white/60">{initialRoom?.roomType}</p>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold tracking-widest text-black/40 dark:text-white/40 block">
                Reference Code
              </span>
              <span className="text-base font-mono font-bold text-gold dark:text-gold">
                {bookingResult.idempotencyKey || bookingResult._id}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-3 text-xs border-b border-black/10 dark:border-white/10">
            <div>
              <span className="text-black/50 block">Guest</span>
              <span className="font-semibold text-black dark:text-white">
                {bookingResult.guestDisplayName || 'Guest'}
              </span>
            </div>
            <div>
              <span className="text-black/50 block">Dates</span>
              <span className="font-semibold text-black dark:text-white">
                {checkInDate} — {checkOutDate}
              </span>
            </div>
            <div>
              <span className="text-black/50 block">Guests</span>
              <span className="font-semibold text-black dark:text-white">
                {guests} Persons
              </span>
            </div>
            <div>
              <span className="text-black/50 block">Payment</span>
              <span className="font-semibold text-gold dark:text-gold uppercase">
                {paymentMethod === 'stripe'
                  ? isPaid ? 'Paid online' : 'Awaiting Stripe payment'
                  : 'Pay at hotel'}
              </span>
            </div>
          </div>

          <div className="pt-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <StatusBadge status={status} />
              <span className="text-xs font-medium text-black/60 dark:text-white/60">
                Status reported by the reservation system
              </span>
            </div>
            <span className="text-xl font-bold font-space text-gold dark:text-gold">
              {formatPrice(chargedTotal)}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 flex flex-wrap gap-3 justify-end">
            <Button
              variant="ghost"
              onClick={() => window.print()}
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
        </div>
      </motion.div>
    );
  };
  // STEP 2: Guest & Payment
  const step2 = () => {
    const isStripe = paymentChoice === 'stripe';
    const isPayAtHotel = paymentChoice === 'pay_at_hotel';

    if (!isOpen) return null;

return (
      <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-6">
        <div>
          <h3 className="font-playfair text-2xl font-semibold text-black dark:text-white">
            Primary Guest Contact
          </h3>
          <p className="text-xs text-black/60 dark:text-white/60 mt-1">
            Your reservation confirmation will be sent here.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* LEFT COLUMN: Guest Information */}
          <div>
            <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={guestDetails.name}
              onChange={(e) => setGuestDetails({ ...guestDetails, name: e.target.value })}
              className="luxury-input"
              placeholder="e. Eleanor Vance"
            />
            <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={guestDetails.email}
              onChange={(e) => setGuestDetails({ ...guestDetails, email: e.target.value })}
              className="luxury-input"
              placeholder="name@example.com"
            />
            <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
              Mobile Phone Number *
            </label>
            <input
              type="tel"
              value={guestDetails.phone}
              onChange={(e) => setGuestDetails({ ...guestDetails, phone: e.target.value })}
              className="luxury-input"
              placeholder="+1 (555) 234-5678"
            />
          </div>

          {/* RIGHT COLUMN: Booking Summary */}
          <div className="sticky top-6 self-start md:sticky md:top-6 max-w-sm">
            <div className="p-5 rounded-2xl bg-ivory/30 dark:bg-ink/30 border border-ivory/20 dark:border-white/20 h-full">
              <h4 className="font-playfair text-lg font-semibold text-gold dark:text-gold mb-3">
                Booking Summary
              </h4>

              <div className="space-y-3 text-sm text-black/80 dark:text-white/50">
                <div>
                  <span className="font-medium text-black dark:text-white">Hotel</span>
                  <span className="font-bold text-gold dark:text-gold">{hotelName}</span>
                </div>
                <div>
                  <span className="font-medium text-black dark:text-white">Room</span>
                  <span className="font-bold text-gold dark:text-gold">{initialRoom?.roomType || 'Deluxe Sanctuary'}</span>
                </div>
                <div>
                  <span className="font-medium text-black dark:text-white">Check-in</span>
                  <span className="font-bold text-gold dark:text-gold">{checkInDate}</span>
                </div>
                <div>
                  <span className="font-medium text-black dark:text-white">Check-out</span>
                  <span className="font-bold text-gold dark:text-gold">{checkOutDate}</span>
                </div>
                <div>
                  <span className="font-medium text-black dark:text-white">Guests</span>
                  <span className="font-bold text-gold dark:text-gold">{guests} Persons</span>
                </div>
                <div className="border-t pt-3">
                  <span className="font-medium text-black dark:text-white">Nights</span>
                  <span className="font-bold text-gold dark:text-gold">{nights}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 flex justify-between">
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
  const step1 = () => (    <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h3 className="font-playfair text-2xl font-semibold text-black dark:text-white">
          Select Dates & Occupancy
        </h3>
        <p className="text-xs text-black/60 dark:text-white/60 mt-1">
          Check live availability and the current rate before continuing.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
            Check-in Date
          </label>
          <input
            type="date"
            value={checkInDate}
            onChange={(e) => setCheckInDate(e.target.value)}
            className="luxury-input"
            min={new Date().toISOString().split('T')[0]}
            disabled={isVerifyingAvailability}
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
            Check-out Date
          </label>
          <input
            type="date"
            value={checkOutDate}
            onChange={(e) => setCheckOutDate(e.target.value)}
            className="luxury-input"
            min={new Date().toISOString().split('T')[0]}
            disabled={isVerifyingAvailability}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
            Number of Guests
          </label>
          <select
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="luxury-select"
            disabled={isVerifyingAvailability}
          >
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <option key={num} value={num}>
                {num} Guest{num > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="p-4 rounded-2xl bg-ivory dark:bg-espresso flex items-center justify-between">
          <div>
            <span className="text-xs text-black/60 dark:text-white/60 block">Stay Duration</span>
            <span className="text-lg font-bold font-space text-gold dark:text-gold">
              {nights} Night{nights !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="text-right">
            <span className="text-xs text-black/60 dark:text-white/60 block">Base Rate</span>
            <span className="text-lg font-bold font-space text-gold dark:text-gold">
              {formatPrice(basePricePerNight)}/nt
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
      <div className="bg-gold text-on-accent px-6 py-4 flex items-center justify-between border-b border-gold">
        <div className="flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-gold animate-pulse" />
          <div>
            <p className="luxury-kicker text-gold text-[10px]">SmartStayX Booking Engine</p>
            <h2 className="font-playfair text-xl font-semibold leading-tight">
              {initialRoom?.roomType || 'Deluxe Sanctuary'} — {hotelName}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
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
