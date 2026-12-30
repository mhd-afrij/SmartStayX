// RoomDetails — Detailed room view with gallery, facilities, reviews, and booking flow
import { useEffect, useState, useRef, useMemo } from "react";
import { assets, facilityIcons, roomCommonData } from "../assets/assets";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { useAppContext } from "../context/useAppContext";
import toast from "react-hot-toast";
import StarRating from "../components/StarRating";
import ReviewSection from "../components/ReviewSection";
import BookingModal from "../components/BookingModal";
import { Tag } from "lucide-react";
import DateRangePicker from "../components/ui/DateRangePicker";

// calcNights — Calculates the number of nights between check-in and check-out dates
const calcNights = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return 0;
  const diff = new Date(checkOut) - new Date(checkIn);
  return Math.max(0, Math.ceil(diff / (1000 * 3600 * 24)));
};

// getCallouts — Generates pricing callout messages (surcharge, saving, offer) for display
const getCallouts = (pricing) => {
  if (!pricing) return [];
  const calls = [];
  const mult = pricing.priceMultiplier;
  if (mult > 1) {
    const pct = Math.round((mult - 1) * 100);
    if (pct > 0) calls.push({ type: "surcharge", text: `${pct}% surcharge applied (weekend/seasonal)` });
  }
  if (pricing.basePricePerNight > pricing.dynamicPricePerNight && !pricing.offerDiscountPercent) {
    const saved = pricing.basePricePerNight - pricing.dynamicPricePerNight;
    const pct = Math.round((saved / pricing.basePricePerNight) * 100);
    if (pct > 0) calls.push({ type: "saving", text: `Save ${pct}% with long-stay / last-minute discount` });
  }
  if (pricing.offerDiscountPercent > 0) {
    calls.push({ type: "offer", text: `${pricing.offerDiscountPercent}% OFF offer applied` });
  }
  return calls;
};

// Skeleton — Loading skeleton placeholder for room details page
const Skeleton = () => (
  <div className="pt-24 min-h-screen bg-[var(--bg)]">
    <div className="mx-auto max-w-[1200px] px-4 md:px-8 lg:px-10 py-8 animate-pulse">
      <div className="h-4 w-48 rounded bg-[var(--surface-sunken)] mb-8" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <div className="h-8 w-64 rounded bg-[var(--surface-sunken)]" />
          <div className="aspect-[16/9] rounded-2xl bg-[var(--surface-sunken)]" />
          <div className="h-24 w-full rounded-xl bg-[var(--surface-sunken)]" />
        </div>
        <div className="lg:col-span-4">
          <div className="h-96 rounded-2xl bg-[var(--surface-sunken)]" />
        </div>
      </div>
    </div>
  </div>
);

// RoomDetails — Full room view with image gallery, amenities, pricing, availability check, and booking flow
const RoomDetails = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { axios, user, formatPrice, offers } = useAppContext();
  const [room, setRoom] = useState(null);
  const [mainImage, setMainImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const initialGuests = Number(searchParams.get("guests"));
  const [formValues, setFormValues] = useState({
    checkInDate: searchParams.get("checkIn") || "",
    checkOutDate: searchParams.get("checkOut") || "",
    guests: Number.isFinite(initialGuests) && initialGuests >= 1 ? initialGuests : 1,
  });
  const [availabilityChecked, setAvailabilityChecked] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pricePreview, setPricePreview] = useState(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState(null);
  const priceTimer = useRef(null);

  // roomOffers — Memoized list of offers applicable to this room, sorted by discount
  const roomId = room?._id;
  const roomOffers = useMemo(() => {
    if (!roomId || !offers?.length) return [];
    return offers
      .filter((o) => o.room?._id === roomId || o.room === roomId)
      .sort((a, b) => b.discountPercent - a.discountPercent);
  }, [roomId, offers]);

  useEffect(() => {
    if (roomOffers.length > 0 && !selectedOfferId) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) setSelectedOfferId(roomOffers[0]._id);
      });
      return () => { cancelled = true; };
    }
  }, [roomOffers, selectedOfferId]);

  useEffect(() => {
    document.title = room?.hotel?.name
      ? `${room.hotel.name} — SmartStayX`
      : "Room Details — SmartStayX";
  }, [room]);

  useEffect(() => {
    const fetchRoom = async () => {
      try {
        setLoading(true);
        const { data } = await axios.get(`/api/rooms/${id}`);
        if (data.success) {
          setRoom(data.room);
          setMainImage(data.room.images?.[0] || null);
        } else {
          toast.error(data.message || "Failed to load room");
        }
      } catch (error) {
        toast.error(error.response?.data?.message || "Error loading room details");
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchRoom();
  }, [id, axios]);

  useEffect(() => {
    if (!room?._id) return;
    const saved = localStorage.getItem("bookingDraft");
    if (!saved) return;
    let cancelled = false;
    try {
      const draft = JSON.parse(saved);
      if (draft.roomId === room._id) {
        Promise.resolve().then(() => {
          if (cancelled) return;
          setFormValues({
            checkInDate: draft.checkInDate || "",
            checkOutDate: draft.checkOutDate || "",
            guests: draft.guests || 1,
          });
          setAvailabilityChecked(Boolean(draft.isAvailable));
          setIsAvailable(Boolean(draft.isAvailable));
        });
      }
    } catch {
      localStorage.removeItem("bookingDraft");
    }
    return () => { cancelled = true; };
  }, [room?._id]);

  useEffect(() => {
    let cancelled = false;
    if (priceTimer.current) clearTimeout(priceTimer.current);
    const { checkInDate, checkOutDate, guests } = formValues;
    if (!checkInDate || !checkOutDate || !room?._id) {
      Promise.resolve().then(() => {
        if (!cancelled) setPricePreview(null);
      });
      return () => { cancelled = true; };
    }
    const nights = calcNights(checkInDate, checkOutDate);
    if (nights < 1) {
      Promise.resolve().then(() => {
        if (!cancelled) setPricePreview(null);
      });
      return () => { cancelled = true; };
    }
    Promise.resolve().then(() => {
      if (!cancelled) setPriceLoading(true);
    });
    priceTimer.current = setTimeout(async () => {
      try {
        const payload = {
          roomId: room._id,
          checkInDate,
          checkOutDate,
          guests,
        };
        if (selectedOfferId) payload.offerId = selectedOfferId;
        const { data } = await axios.post("/api/bookings/calculate-price", payload);
        if (!cancelled && data.success) setPricePreview(data.pricing);
      } catch {
        if (!cancelled) setPricePreview(null);
      } finally {
        if (!cancelled) setPriceLoading(false);
      }
    }, 400);
    return () => {
      cancelled = true;
      if (priceTimer.current) clearTimeout(priceTimer.current);
    };
  }, [formValues, room?._id, selectedOfferId, axios]);

  // updateField — Updates a booking form field and resets availability state
  const updateField = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setAvailabilityChecked(false);
    setIsAvailable(false);
  };

  // handleAvailabilitySubmit — Checks room availability or creates booking if already verified
  const handleAvailabilitySubmit = async (event) => {
    event.preventDefault();
    if (!room?._id) return;

    const { checkInDate, checkOutDate, guests } = formValues;
    if (!checkInDate || !checkOutDate || !guests) {
      toast.error("Please fill in check-in, check-out, and guests.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (!availabilityChecked || !isAvailable) {
        const { data } = await axios.post("/api/bookings/check-availability", {
          room: room._id,
          checkInDate,
          checkOutDate,
        });

        if (data.success && data.isAvailable) {
          setAvailabilityChecked(true);
          setIsAvailable(true);
          localStorage.setItem("bookingDraft", JSON.stringify({
            roomId: room._id,
            checkInDate,
            checkOutDate,
            guests: Number(guests),
            isAvailable: true,
          }));
          toast.success("Room is available. You can book now.");
        } else {
          setAvailabilityChecked(true);
          setIsAvailable(false);
          toast.error("Room is not available for these dates.");
        }
      } else {
        if (!user) {
          toast.error("Please login to book this room.");
          return;
        }
        setShowBookingModal(true);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Request failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <Skeleton />;

  if (!room) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <div className="text-center">
          <p className="font-playfair text-2xl text-[var(--text)] mb-2">Room not found</p>
          <Link to="/rooms" className="press-scale gold-button inline-flex px-6 py-3 text-sm">Browse rooms</Link>
        </div>
      </div>
    );
  }

  const galleryImages = room.images?.filter(Boolean) || [];
  const secondaryImages = (() => {
    const rest = galleryImages.filter((img) => img !== mainImage);
    if (rest.length >= 2) return rest.slice(0, 2);
    if (!mainImage) return rest;
    return [...rest, ...Array(2 - rest.length).fill(mainImage)];
  })();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg)] text-[var(--text)] pt-24 pb-36 lg:pb-16">
      <div className="relative mx-auto max-w-[1200px] px-4 md:px-8 lg:px-10">
        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--text-subtle)]">
          <Link to="/" className="hover:text-[var(--accent)] transition-colors">Home</Link>
          <span>/</span>
          <Link to="/rooms" className="hover:text-[var(--accent)] transition-colors">Rooms</Link>
          <span>/</span>
          <span className="text-[var(--text-muted)]">{room.hotel?.name}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Gallery and info */}
          <div className="space-y-8 lg:col-span-8 min-w-0">
            <div className="space-y-3">
              <p className="luxury-kicker">Room</p>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl md:text-4xl font-playfair text-[var(--text)]">
                  {room.hotel?.name}
                </h1>
                <span className="text-xs uppercase tracking-widest font-semibold text-[var(--accent)] bg-[var(--accent-soft)] border border-[var(--border)] px-3 py-1 rounded-full">
                  {room.roomType}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                <StarRating />
                <span>200+ reviews</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                <img src={assets.locationIcon} alt="location-icon" className="w-4 h-4 opacity-60" />
                <span>{room.hotel?.address}</span>
              </div>
            </div>

            {/* Image gallery */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2 rounded-2xl overflow-hidden bg-[var(--surface-sunken)] aspect-[16/9] max-h-[360px] border border-[var(--border)]">
                {mainImage ? (
                  <img src={mainImage} alt="Room" className="img-hairline w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[var(--text-subtle)]">No image</div>
                )}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                {secondaryImages.map((image, index) => (
                  <button
                    type="button"
                    onClick={() => setMainImage(image)}
                    key={`${image}-${index}`}
                    className={`press-scale overflow-hidden rounded-xl border transition aspect-[16/9] ${
                      mainImage === image ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/25" : "border-[var(--border)]"
                    }`}
                  >
                    <img src={image} alt="Room Image" className="img-hairline w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Amenities */}
            <section className="space-y-4">
              <h2 className="text-2xl md:text-3xl font-playfair text-[var(--text)]">Experience understated luxury</h2>
              <div className="flex flex-wrap gap-2">
                {[...new Set(room.amenities || [])].map((item, index) => (
                  <div key={`${item}-${index}`} className="flex items-center gap-2 px-3 py-2 rounded-full bg-[var(--surface)] border border-[var(--border)]">
                    <img src={facilityIcons[item] || assets.badgeIcon} alt={item} className="w-4 h-4" />
                    <p className="text-xs text-[var(--text-muted)]">{item}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Room features */}
            <section className="space-y-4">
              {roomCommonData.map((spec, index) => (
                <div key={index} className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center shrink-0">
                    <img src={spec.icon} alt={`${spec.title}-icon`} className="w-5 h-5 opacity-70" />
                  </div>
                  <div>
                    <p className="text-base text-[var(--text)] font-medium">{spec.title}</p>
                    <p className="text-sm text-[var(--text-muted)]">{spec.description}</p>
                  </div>
                </div>
              ))}
            </section>

            {/* Description */}
            <div className="border-y border-[var(--border)] py-8 text-[var(--text-muted)]">
              <p>Guests will be allocated on the ground floor according to availability. You get a comfortable two bedroom apartment with a true city feeling. The price quoted is for two guests; please mark the number of guests to get the exact price for groups.</p>
            </div>

            {/* Host section */}
            <div className="luxury-card overflow-hidden p-6">
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <img
                  src={room.hotel?.owner?.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(room.hotel?.name || "H")}&background=0d1728&color=D4A85F&size=56`}
                  alt="Host"
                  className="img-hairline h-14 w-14 rounded-full object-cover border border-[var(--border)]"
                  onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(room.hotel?.name || "H")}&background=0d1728&color=D4A85F&size=56`; }}
                />
                <div>
                  <p className="text-lg text-[var(--text)]">Hosted by {room.hotel?.name}</p>
                  <div className="flex items-center gap-2 mt-1 text-sm text-[var(--text-muted)]">
                    <StarRating />
                    <span>200+ reviews</span>
                  </div>
                  {room.hotel?.address && (
                    <p className="text-xs text-[var(--text-subtle)] mt-1">{room.hotel.address}</p>
                  )}
                </div>
              </div>

              <button
                onClick={() => setShowContact(!showContact)}
                className="press-scale mt-6 ghost-button px-6 py-2.5 text-sm"
              >
                {showContact ? "Hide contact" : "Contact now"}
              </button>

              {showContact && (
                <div className="mt-4 pt-4 border-t border-[var(--border)] space-y-2 text-sm">
                  {room.hotel?.contact ? (
                    <div className="flex items-center gap-2 text-[var(--text-muted)]">
                      <svg className="w-4 h-4 text-[var(--accent)] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <a href={`tel:${room.hotel.contact}`} className="hover:text-[var(--accent)] transition-colors">{room.hotel.contact}</a>
                    </div>
                  ) : (
                    <p className="text-[var(--text-subtle)]">No contact information available.</p>
                  )}
                  {room.hotel?.address && (
                    <div className="flex items-center gap-2 text-[var(--text-muted)]">
                      <svg className="w-4 h-4 text-[var(--accent)] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span>{room.hotel?.address}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <ReviewSection roomId={id} />
          </div>

          {/* Booking sidebar */}
          <aside id="room-booking-card" className="space-y-4 lg:col-span-4 lg:sticky lg:top-24 h-fit w-full">
            <div className="luxury-card overflow-hidden p-5 sm:p-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="luxury-kicker">{pricePreview ? "Dynamic price" : "Base price"}</p>
                  <p className="tabular-nums text-3xl font-semibold text-[var(--text)]">
                    {pricePreview ? formatPrice(pricePreview.dynamicPricePerNight) : formatPrice(room.pricePerNight)}
                  </p>
                </div>
                <span className="text-sm text-[var(--text-muted)]">per night</span>
              </div>

              {pricePreview && (
                <div className="tabular-nums mt-4 space-y-2 text-xs text-[var(--text-muted)] bg-[var(--surface-sunken)] rounded-xl p-4 border border-[var(--border)]">
                  <div className="flex justify-between">
                    <span>Base rate</span>
                    <span className="text-[var(--text)]">{formatPrice(pricePreview.basePricePerNight)} / night</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Multiplier</span>
                    <span className="text-[var(--text)]">{pricePreview.priceMultiplier.toFixed(2)}x</span>
                  </div>
                  <div className="flex justify-between font-semibold text-[var(--text)] border-t border-[var(--border)] pt-2 mt-2">
                    <span>{pricePreview.nights} {pricePreview.nights > 1 ? "nights" : "night"} total</span>
                    <span>{formatPrice(pricePreview.totalPrice)}</span>
                  </div>
                </div>
              )}

              {priceLoading && (
                <div className="mt-2 text-xs text-[var(--text-subtle)] animate-pulse text-center">Calculating price...</div>
              )}

              {pricePreview && pricePreview.offerDiscountPercent > 0 && (
                <div className="tabular-nums mt-3 rounded-xl bg-[var(--success-bg)] border border-[var(--success)]/30 p-4">
                  <div className="flex items-center gap-2 text-[var(--success)] text-xs font-semibold mb-2">
                    <Tag className="w-3.5 h-3.5" />
                    Offer Applied
                  </div>
                  <div className="space-y-1 text-xs text-[var(--text-muted)]">
                    <div className="flex justify-between">
                      <span>Original price</span>
                      <span className="text-[var(--text-subtle)] line-through">{formatPrice(pricePreview.originalPricePerNight)} / night</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Discount</span>
                      <span className="text-[var(--success)]">-{pricePreview.offerDiscountPercent}%</span>
                    </div>
                    <div className="flex justify-between font-semibold text-[var(--success)] border-t border-[var(--success)]/20 pt-1 mt-1">
                      <span>Discounted price</span>
                      <span>{formatPrice(pricePreview.dynamicPricePerNight)} / night</span>
                    </div>
                  </div>
                </div>
              )}

              {pricePreview && getCallouts(pricePreview).length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {getCallouts(pricePreview).map((c, i) => (
                    <div key={i} className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full ${
                      c.type === "saving" || c.type === "offer"
                        ? "bg-[var(--success-bg)] text-[var(--success)]"
                        : "bg-[var(--warning-bg)] text-[var(--warning)]"
                    }`}>
                      <span>{c.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Room offers */}
              {roomOffers.length > 0 && !pricePreview?.offerDiscountPercent && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                    <Tag className="w-3 h-3" />
                    Available Offers
                  </p>
                  {roomOffers.map((offer) => (
                    <button
                      key={offer._id}
                      type="button"
                      onClick={() => setSelectedOfferId(selectedOfferId === offer._id ? null : offer._id)}
                      className={`press-scale w-full text-left rounded-xl border p-3 ${
                        selectedOfferId === offer._id
                          ? "border-[var(--success)] bg-[var(--success-bg)]"
                          : "border-[var(--border)] bg-[var(--surface-sunken)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-[var(--text)] truncate">{offer.title}</p>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">{offer.description}</p>
                        </div>
                        <span className="tabular-nums text-sm font-bold text-[var(--success)] shrink-0 ml-3">-{offer.discountPercent}%</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <form className="mt-6 space-y-4" onSubmit={handleAvailabilitySubmit}>
                <DateRangePicker
                  checkIn={formValues.checkInDate}
                  checkOut={formValues.checkOutDate}
                  onCheckInChange={(value) => updateField("checkInDate", value)}
                  onCheckOutChange={(value) => updateField("checkOutDate", value)}
                />
                <div>
                  <label htmlFor="guests" className="text-sm font-medium text-[var(--text-muted)]">Guests</label>
                  <input
                    type="number"
                    id="guests"
                    value={formValues.guests}
                    min={1}
                    onChange={(e) => updateField("guests", e.target.value)}
                    className="luxury-input mt-2"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="press-scale w-full rounded-lg bg-[var(--action)] py-3 text-sm font-semibold uppercase tracking-[0.14em] text-[var(--action-text)] hover:bg-[var(--action-hover)] disabled:opacity-70"
                >
                  {isAvailable ? "Book now" : "Check availability"}
                </button>
              </form>
            </div>

            <div className="luxury-card-soft p-5 text-sm text-[var(--text-muted)]">
              <p className="font-medium text-[var(--text)]">What you will love</p>
              <ul className="mt-3 space-y-2">
                <li>Instant confirmation on select dates</li>
                <li>Flexible check-in windows</li>
                <li>Concierge support during your stay</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile sticky booking bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border)] bg-[var(--surface-panel)]/95 backdrop-blur-md px-4 py-3 pr-20 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            {pricePreview ? `${pricePreview.nights} ${pricePreview.nights > 1 ? "nights" : "night"} total` : "Per night"}
          </p>
          <p className="tabular-nums text-lg font-semibold text-[var(--text)] truncate">
            {pricePreview
              ? `${formatPrice(pricePreview.totalPrice)} total`
              : `${formatPrice(room.pricePerNight)} / night`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (availabilityChecked && isAvailable) {
              if (!user) {
                toast.error("Please login to book this room.");
                return;
              }
              setShowBookingModal(true);
            } else {
              document.getElementById("room-booking-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }}
          className="gold-button shrink-0 px-5 py-2.5 text-xs uppercase tracking-[0.16em]"
        >
          {isAvailable ? "Book now" : "Select dates"}
        </button>
      </div>

      <BookingModal
        isOpen={showBookingModal}
        onClose={() => setShowBookingModal(false)}
        initialRoom={room}
        initialHotel={room.hotel}
        initialStep={2}
        initialCheckInDate={formValues.checkInDate}
        initialCheckOutDate={formValues.checkOutDate}
        initialGuests={Number(formValues.guests)}
        initialOfferId={selectedOfferId}
      />
    </div>
  );
};

export default RoomDetails;
