import React, { useEffect, useState, useMemo } from 'react';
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

// BookingModal — 2026 Editorial Luxury 9-Step Integrated Booking Engine
const BookingModal = ({ isOpen, onClose, initialRoom, initialHotel }) => {
  const { formatPrice, axios, getToken, user, navigate, offers } = useAppContext();

  // Booking wizard step state: 1: Dates & Occupancy, 2: Rate Plan, 3: Add-ons, 4: Guest Info, 5: Summary & Dynamic Breakdown, 6: Payment, 7: Confirmation
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Form State
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [guests, setGuests] = useState(2);
  const [guestDetails, setGuestDetails] = useState({
    name: '',
    email: '',
    phone: '',
    specialRequests: '',
  });
  const [paymentChoice, setPaymentChoice] = useState('stripe'); // 'stripe' or 'pay_at_hotel'
  const [selectedOfferId, setSelectedOfferId] = useState(null);

  // Booking Creation Results
  const [bookingResult, setBookingResult] = useState(null);
  const [dynamicPricing, setDynamicPricing] = useState(null);
  const [pricingDetails, setPricingDetails] = useState(null);

  const hotel = initialHotel || initialRoom?.hotel || {};
  const hotelName = hotel.name || 'SmartStayX Luxury Resort';
  const basePricePerNight = Number(initialRoom?.pricePerNight) || 0;

  // Only real offers tied to this room are offered as packages
  const roomOffers = useMemo(() => {
    if (!initialRoom?._id || !offers?.length) return [];
    return offers.filter((offer) => (offer.room?._id || offer.room) === initialRoom._id);
  }, [initialRoom?._id, offers]);

  // Sync initial user details when modal opens
  useEffect(() => {
    if (!isOpen) return;

    setStep(1);
    setLoading(false);
    setBookingResult(null);
    setDynamicPricing(null);
    setPricingDetails(null);
    setSelectedOfferId(roomOffers[0]?._id || null);

    if (user) {
      setGuestDetails((prev) => ({
        ...prev,
        name: user.fullName || user.firstName || 'Guest',
        email: user.primaryEmailAddress?.emailAddress || '',
      }));
    }

    // Default dates: tomorrow to 3 days after
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date();
    dayAfter.setDate(dayAfter.getDate() + 4);

    setCheckInDate(tomorrow.toISOString().split('T')[0]);
    setCheckOutDate(dayAfter.toISOString().split('T')[0]);
  }, [isOpen, initialRoom, user, roomOffers]);

  // Calculate nights
  const nights = useMemo(() => {
    if (!checkInDate || !checkOutDate) return 0;
    const start = new Date(checkInDate);
    const end = new Date(checkOutDate);
    const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }, [checkInDate, checkOutDate]);

  // The server owns pricing; the client only displays what it will charge.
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
        setPricingDetails(data.pricing);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [isOpen, initialRoom?._id, checkInDate, checkOutDate, guests, selectedOfferId]);

  const roomTotal = useMemo(() => basePricePerNight * Math.max(nights, 1), [basePricePerNight, nights]);
  const chargedTotal = dynamicPricing?.totalPrice ?? pricingDetails?.totalPrice ?? roomTotal;
  const isServerPriced = Boolean(dynamicPricing?.totalPrice || pricingDetails?.totalPrice);

  if (!isOpen) return null;

  // Step 1 Check Availability
  const handleVerifyDates = async () => {
    if (!checkInDate || !checkOutDate) {
      toast.error('Please specify both check-in and check-out dates.');
      return;
    }
    if (new Date(checkOutDate) <= new Date(checkInDate)) {
      toast.error('Check-out date must follow after check-in date.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await axios.post('/api/bookings/check-availability', {
        room: initialRoom?._id,
        checkInDate: new Date(checkInDate),
        checkOutDate: new Date(checkOutDate),
      });

      if (data?.isAvailable !== false) {
        toast.success('Room is available for your chosen dates!');
        setStep(2);
      } else {
        toast.error('This room is occupied during the selected dates. Please select alternative dates.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not verify availability. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 4 Submit & Create Hold
  const handleFinalizeBooking = async () => {
    if (!user) {
      toast.error('Please sign in to complete this booking.');
      return;
    }
    if (!guestDetails.name || !guestDetails.email) {
      toast.error('Please provide guest full name and contact email.');
      return;
    }

    setLoading(true);
    try {
      const token = await getToken();
      const payload = {
        room: initialRoom?._id,
        checkInDate,
        checkOutDate,
        guests: parseInt(guests, 10),
        offerId: selectedOfferId || undefined,
        guestDisplayName: guestDetails.name,
        guestEmail: guestDetails.email,
        guestPhone: guestDetails.phone,
        specialRequests: guestDetails.specialRequests,
        paymentMethod: paymentChoice === 'stripe' ? 'Stripe' : 'Pay At Hotel',
      };

      const { data } = await axios.post('/api/bookings/book', payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (data?.success) {
        setBookingResult(data.booking);
        setDynamicPricing(data.pricing);
        setStep(6);
        toast.success('Reservation held! Proceed to payment.');
      } else {
        toast.error(data?.message || 'Could not place reservation hold.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not place the reservation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 6 Execute Stripe Checkout or Hotel Settlement
  const handleExecutePayment = async () => {
    if (paymentChoice === 'pay_at_hotel') {
      setStep(7);
      toast.success('Reservation placed. Payment is due at check-in.');
      return;
    }

    setLoading(true);
    try {
      const token = await getToken();
      const bookingId = bookingResult?._id;
      const { data } = await axios.post(
        '/api/bookings/create-checkout-session',
        { bookingId },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (data?.success && data?.url) {
        window.location.assign(data.url);
        return;
      }
      toast.error(data?.message || 'Could not start payment. Please try again.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not start payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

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
            { id: 1, label: '1. Dates' },
            { id: 2, label: '2. Rate Plan' },
            { id: 3, label: '3. Add-ons' },
            { id: 4, label: '4. Guest' },
            { id: 5, label: '5. Summary' },
            { id: 6, label: '6. Payment' },
            { id: 7, label: '7. Pass' },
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
          {/* STEP 1: Dates & Guests */}
          {step === 1 && (
            <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-6">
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
                    onChange={(e) => setGuests(e.target.value)}
                    className="luxury-select"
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

              <div className="pt-4 flex justify-end">
                <Button variant="primary" size="lg" loading={loading} onClick={handleVerifyDates}>
                  Check Live Availability <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: Rate Plan Selection */}
          {step === 2 && (
            <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-6">
              <div>
                <h3 className="font-playfair text-2xl font-semibold text-black dark:text-white">
                  Choose your rate or package
                </h3>
                <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                  Standard rate, plus the active packages that apply to this room. Meal plans and add-ons are arranged with the property.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <button
                  type="button"
                  onClick={() => setSelectedOfferId(null)}
                  aria-pressed={!selectedOfferId}
                  className={`p-5 rounded-2xl border-2 text-left transition-colors ${!selectedOfferId ? 'border-gold dark:border-gold bg-white dark:bg-espresso' : 'border-ivory dark:border-white/10'}`}
                >
                  <span className="block font-semibold text-base text-black dark:text-white">Standard rate</span>
                  <span className="text-lg font-bold font-space text-gold dark:text-gold">
                    {formatPrice(basePricePerNight)} <span className="text-xs font-normal text-black/50">/ night</span>
                  </span>
                </button>

                {roomOffers.map((offer) => (
                  <button
                    key={offer._id}
                    type="button"
                    onClick={() => setSelectedOfferId(offer._id)}
                    aria-pressed={selectedOfferId === offer._id}
                    className={`p-5 rounded-2xl border-2 text-left transition-colors ${selectedOfferId === offer._id ? 'border-gold dark:border-gold bg-white dark:bg-espresso' : 'border-ivory dark:border-white/10'}`}
                  >
                    <span className="block font-semibold text-base text-black dark:text-white">
                      {offer.title} · {offer.discountPercent}% off
                    </span>
                    <span className="block text-xs text-black/60 dark:text-white/60 mt-1">{offer.description}</span>
                  </button>
                ))}
              </div>

              <div className="pt-4 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                <Button variant="primary" onClick={() => setStep(3)}>
                  Continue to Concierge <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: Add-on Services */}
          {step === 3 && (
            <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-6">
              <div>
                <h3 className="font-playfair text-2xl font-semibold text-black dark:text-white">
                  Enhance Your Stay Experience
                </h3>
                <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                  Extras are not part of this reservation total.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-espresso border border-ivory dark:border-white/10 text-xs text-black/60 dark:text-white/60">
                Meal plans, transfers, spa access, and other extras are not priced by the reservation API.
                Arrange them directly with the property.
              </div>

              <div className="pt-4 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(2)}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                <Button variant="primary" onClick={() => setStep(4)}>
                  Continue to Guest Info <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 4: Guest Information */}
          {step === 4 && (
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
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={guestDetails.name}
                    onChange={(e) => setGuestDetails({ ...guestDetails, name: e.target.value })}
                    className="luxury-input"
                    placeholder="e.g. Eleanor Vance"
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
                    className="luxury-input"
                    placeholder="name@example.com"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                  Mobile Phone Number
                </label>
                <input
                  type="tel"
                  value={guestDetails.phone}
                  onChange={(e) => setGuestDetails({ ...guestDetails, phone: e.target.value })}
                  className="luxury-input"
                  placeholder="+1 (555) 234-5678"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                  Special Requests (Optional)
                </label>
                <textarea
                  rows={2}
                  value={guestDetails.specialRequests}
                  onChange={(e) => setGuestDetails({ ...guestDetails, specialRequests: e.target.value })}
                  className="luxury-input !h-auto py-2.5"
                  placeholder="Dietary requirements, late arrival notes, high-floor preference..."
                />
              </div>

              <div className="pt-4 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(3)}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                <Button variant="primary" onClick={() => setStep(5)}>
                  Review Breakdown <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 5: Booking Review & Transparent Dynamic Pricing Breakdown */}
          {step === 5 && (
            <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-6">
              <div>
                <h3 className="font-playfair text-2xl font-semibold text-black dark:text-white">
                  Review Folio & Dynamic Rate Breakdown
                </h3>
                <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                  Transparent itemized accounting prior to payment submission.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-espresso border border-ivory dark:border-white/10 space-y-3.5">
                <div className="flex justify-between items-center pb-3 border-b border-black/5 dark:border-white/5">
                  <div>
                    <span className="font-semibold text-sm text-black dark:text-white block">
                      {initialRoom?.roomType}
                    </span>
                    <span className="text-xs text-black/50 dark:text-white/50">
                      {nights} Night{nights > 1 ? 's' : ''} ({checkInDate} to {checkOutDate}) · {guests} Guests
                    </span>
                  </div>
                  <span className="font-mono font-bold text-sm text-black dark:text-white">
                    {formatPrice(chargedTotal)}
                  </span>
                </div>

                {pricingDetails ? (
                  <div className="space-y-2 text-xs text-black/70 dark:text-white/70">
                    <div className="flex justify-between gap-4">
                      <span>Base rate × nights</span>
                      <span>{formatPrice(pricingDetails.basePricePerNight)} × {pricingDetails.nights}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span>Rate multiplier</span>
                      <span>×{pricingDetails.priceMultiplier ?? 1}</span>
                    </div>
                    {(pricingDetails.adjustments || []).map((adjustment) => (
                      <div key={adjustment.type} className="flex justify-between gap-4">
                        <span>{adjustment.label}</span>
                        <span>
                          {adjustment.isMultiplicative
                            ? `×${adjustment.value}`
                            : `${adjustment.value > 0 ? '+' : ''}${Math.round(adjustment.value * 100)}%`}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between gap-4 border-t border-black/5 dark:border-white/5 pt-2">
                      <span>Nightly rate after adjustments</span>
                      <span>{formatPrice(pricingDetails.dynamicPricePerNight)}</span>
                    </div>
                    <p className="text-[11px] text-black/50 dark:text-white/50">
                      Taxes and incidentals are not itemized by the reservation API; the property will show any applicable charges at check-in.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-black/50 dark:text-white/50">
                    Estimate only. The reservation system confirms the final total before payment.
                  </p>
                )}

                <div className="flex justify-between items-center pt-2">
                  <div>
                    <span className="text-base font-bold text-black dark:text-white block">
                      {isServerPriced ? 'Total from reservation system' : 'Estimated total'}
                    </span>
                  </div>
                  <span className="text-2xl font-bold font-space text-gold dark:text-gold">
                    {formatPrice(chargedTotal)}
                  </span>
                </div>
              </div>

              {/* Payment Method Choice */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                  Payment Method
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => setPaymentChoice('stripe')}
                    className={`p-4 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                      paymentChoice === 'stripe'
                        ? 'border-gold dark:border-gold bg-white dark:bg-espresso shadow-xs'
                        : 'border-ivory dark:border-white/10'
                    }`}
                  >
                    <CreditCard className="w-5 h-5 text-gold" />
                    <div>
                      <p className="font-semibold text-xs text-black dark:text-white">Pay Online via Stripe</p>
                      <p className="text-[10px] text-black/50">Credit / Debit / Apple Pay</p>
                    </div>
                  </div>

                  <div
                    onClick={() => setPaymentChoice('pay_at_hotel')}
                    className={`p-4 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                      paymentChoice === 'pay_at_hotel'
                        ? 'border-gold dark:border-gold bg-white dark:bg-espresso shadow-xs'
                        : 'border-ivory dark:border-white/10'
                    }`}
                  >
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    <div>
                      <p className="font-semibold text-xs text-black dark:text-white">Pay At Hotel</p>
                      <p className="text-[10px] text-black/50">Settlement upon check-in</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(4)}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                <Button variant="accent" size="lg" loading={loading} onClick={handleFinalizeBooking}>
                  Lock Reservation & Continue <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 6: Payment Execution */}
          {step === 6 && (
            <motion.div initial={false} animate={{ opacity: 1 }} className="space-y-6">
              <div className="text-center py-4">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 mx-auto flex items-center justify-center mb-3">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <h3 className="font-playfair text-2xl font-semibold text-black dark:text-white">
                  Reservation placed
                </h3>
                <p className="text-xs text-black/60 dark:text-white/60 mt-1 max-w-md mx-auto">
                  Pay online to secure the stay, or review the pay-at-hotel details below. Final confirmation comes from the reservation system.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-ivory/50 dark:bg-ink border border-ivory dark:border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-xs text-black/50 block">Amount to Settle</span>
                  <span className="text-2xl font-bold font-space text-gold dark:text-gold">
                    {formatPrice(chargedTotal)}
                  </span>
                </div>
                <StatusBadge status={bookingResult?.status || 'pending'} />
              </div>

              <div className="pt-4 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(5)}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                <Button variant="primary" size="lg" loading={loading} onClick={handleExecutePayment}>
                  {paymentChoice === 'stripe' ? 'Proceed to Secure Stripe Gateway' : 'Review pay-at-hotel details'}
                </Button>
              </div>
            </motion.div>
          )}

          {/* STEP 7: Reservation record from the server */}
          {step === 7 && (
            <motion.div initial={false} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
              {/* Reservation details */}
              <div
                id="booking-summary"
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
                      {bookingResult?.idempotencyKey || bookingResult?._id}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-3 text-xs border-b border-black/10 dark:border-white/10">
                  <div>
                    <span className="text-black/50 block">Guest</span>
                    <span className="font-semibold text-black dark:text-white">{guestDetails.name}</span>
                  </div>
                  <div>
                    <span className="text-black/50 block">Dates</span>
                    <span className="font-semibold text-black dark:text-white">
                      {checkInDate} — {checkOutDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-black/50 block">Guests</span>
                    <span className="font-semibold text-black dark:text-white">{guests} Persons</span>
                  </div>
                  <div>
                    <span className="text-black/50 block">Payment</span>
                    <span className="font-semibold text-gold dark:text-gold uppercase">
                      {bookingResult?.isPaid ? 'Paid online' : paymentChoice === 'stripe' ? 'Awaiting Stripe payment' : 'Pay at hotel'}
                    </span>
                  </div>
                </div>

                <div className="pt-4 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={bookingResult?.status || 'pending'} />
                    <span className="text-xs font-medium text-black/60 dark:text-white/60">
                      Status reported by the reservation system
                    </span>
                  </div>
                  <span className="text-xl font-bold font-space text-gold dark:text-gold">
                    {formatPrice(chargedTotal)}
                  </span>
                </div>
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
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default BookingModal;
