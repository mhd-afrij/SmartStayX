import React, { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { assets, cities } from "../assets/assets";
import { useAppContext } from "../context/AppContext";
import ScrollSequence from "./ScrollSequence";

// Staggered animation variants for hero content
const motionItem = {
  hidden: { opacity: 0, y: 20 },
  visible: (custom) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay: custom, ease: "easeOut" }
  })
};

// Hero — Landing page hero with search bar, backdrop animation, and booking CTAs
const Hero = () => {
  const { navigate } = useAppContext();
  const [destination, setDestination] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("2");

  // Build search params and navigate to rooms page
  const handleSearch = (event) => {
    event.preventDefault();
    const target = destination.trim();
    const searchParams = new URLSearchParams();

    if (target) searchParams.set("destination", target);
    if (checkIn) searchParams.set("checkIn", checkIn);
    if (checkOut) searchParams.set("checkOut", checkOut);
    if (guests) searchParams.set("guests", guests);

    if (target) {
      navigate(`/rooms?${searchParams.toString()}`);
      return;
    }
    navigate("/rooms");
  };

  return (
    <ScrollSequence>
      <div className="luxury-shell relative isolate flex h-full w-full items-center justify-center pt-20 pb-4 md:pt-24 md:pb-6 lg:py-0">
        <div className="absolute inset-0 image-scrim" />

        {/* Hero copy and booking form */}
        <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-6 px-4 sm:px-6 md:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10 lg:px-12 items-center">
          <motion.div
            variants={motionItem}
            initial={false}
            animate="visible"
            custom={0.05}
            className="max-w-2xl"
          >
            {/* Intro kicker badge */}
            <div className="luxury-kicker inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs text-white/80">
              <span className="h-px w-6 bg-gradient-to-r from-transparent via-[var(--color-primary)] to-transparent" />
              The Ultimate Hotel Experience
            </div>

            {/* Editorial headline */}
            <h1 className="font-playfair mt-3 md:mt-4 max-w-3xl text-[clamp(2rem,4vw,3.6rem)] leading-[1.06] tracking-[-0.04em] text-white">
              Discover Your Perfect <span className="text-gold">Gateway</span> Destination
            </h1>

            {/* Subtitle description */}
            <p className="luxury-copy mt-3 md:mt-4 max-w-xl text-sm md:text-base leading-relaxed text-white/75">
              Browse handpicked resorts, cinematic city escapes, and private sanctuaries designed for travelers who expect calm, comfort, and ceremony in every stay.
            </p>

            {/* Primary Action Buttons — fully visible within viewport */}
            <div className="mt-5 md:mt-6 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link to="/rooms" className="gold-button px-6 py-3 md:px-7 md:py-3.5 text-sm shadow-lg shadow-[var(--color-primary)]/20">
                Explore Stays
                <img src={assets.arrowIcon} alt="arrow" className="w-4" />
              </Link>
              <Link to="/trip-planner" className="ghost-button px-6 py-3 md:px-7 md:py-3.5 text-sm font-semibold text-white/92 hover:text-white">
                Plan a Luxury Trip
              </Link>
            </div>
          </motion.div>

          <motion.div
            variants={motionItem}
            initial={false}
            animate="visible"
            custom={0.15}
            className="relative"
          >
            {/* Search form card */}
            <div className="luxury-card relative overflow-hidden p-4 md:p-5 shadow-[0_30px_100px_rgba(0,0,0,0.38)]">
              <form onSubmit={handleSearch} className="relative space-y-3.5">
                {/* Search filters */}
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_0.9fr]">
                  <label className="space-y-1.5">
                    <span className="luxury-kicker text-[11px] text-white/55">Destination</span>
                    <select
                      value={destination}
                      onChange={(event) => setDestination(event.target.value)}
                      className="luxury-select text-sm py-2.5 px-3"
                    >
                      <option value="" className="bg-ink">Where are you going?</option>
                      {cities.map((city) => (
                        <option key={city} value={city} className="bg-ink">
                          {city}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="luxury-kicker text-[11px] text-white/55">Check-in</span>
                    <input
                      type="date"
                      value={checkIn}
                      onChange={(event) => setCheckIn(event.target.value)}
                      className="luxury-input text-sm py-2.5 px-3"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="luxury-kicker text-[11px] text-white/55">Check-out</span>
                    <input
                      type="date"
                      value={checkOut}
                      onChange={(event) => setCheckOut(event.target.value)}
                      className="luxury-input text-sm py-2.5 px-3"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="luxury-kicker text-[11px] text-white/55">Guests</span>
                    <select
                      value={guests}
                      onChange={(event) => setGuests(event.target.value)}
                      className="luxury-select text-sm py-2.5 px-3"
                    >
                      {[1, 2, 3, 4, 5, 6].map((guestCount) => (
                        <option key={guestCount} value={guestCount} className="bg-ink">
                          {guestCount} Guest{guestCount > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Submit action */}
                <button
                  type="submit"
                  className="gold-button mt-1 w-full px-6 py-3 md:py-3.5 text-xs md:text-sm uppercase tracking-[0.2em] shadow-md shadow-[var(--color-primary)]/15"
                >
                  <img src={assets.searchIcon} alt="search" className="w-4" />
                  Search Luxury Stays
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </ScrollSequence>
  );
};

export default Hero;
