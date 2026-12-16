import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { assets } from "../assets/assets";
import { useAppContext } from "../context/useAppContext";
import DateRangePicker from "./ui/DateRangePicker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/Select";

// Hero — Full-bleed luxury hospitality hero with floating glassy horizontal pill search bar
const Hero = () => {
  const reduceMotion = useReducedMotion();

  const motionItem = {
    hidden: reduceMotion ? {} : { opacity: 0, y: 18 },
    visible: (delay) => ({
      opacity: 1,
      y: 0,
      transition: { duration: reduceMotion ? 0 : 0.55, delay, ease: [0.22, 1, 0.36, 1] },
    }),
  };

  const { navigate, rooms } = useAppContext();
  const availableCities = useMemo(() => {
    const set = new Set();
    (rooms || []).forEach((room) => {
      const city = room.hotel?.city || room.hotelCity;
      if (city && typeof city === "string") set.add(city.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rooms]);
  const [destination, setDestination] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("2");

  const handleSearch = (event) => {
    event.preventDefault();
    const target = destination.trim();
    const searchParams = new URLSearchParams();

    if (target) searchParams.set("destination", target);
    if (checkIn) searchParams.set("checkIn", checkIn);
    if (checkOut) searchParams.set("checkOut", checkOut);
    if (guests) searchParams.set("guests", guests);

    const query = searchParams.toString();
    navigate(query ? `/rooms?${query}` : "/rooms");
  };

  return (
    <div className="relative bg-[var(--bg)]">
      {/* Full-bleed Hero Canvas */}
      <section className="relative isolate flex min-h-[78vh] w-full items-center overflow-hidden pt-28 pb-24 md:min-h-[82vh] md:pt-32 md:pb-28">
        <video
          src={`${import.meta.env.BASE_URL}hero-bg.mp4`}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          className="absolute inset-0 -z-20 h-full w-full object-cover brightness-110 contrast-105"
        />
        {/* Editorial gradient scrim + soft bottom blend */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0D1410]/75 via-[#0D1410]/45 to-[#0D1410]/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-28 bg-gradient-to-t from-black/45 to-transparent"
        />

        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
          <motion.div
            variants={motionItem}
            initial={false}
            animate="visible"
            custom={0.04}
            className="max-w-2xl"
          >
            <h1 className="font-playfair text-[clamp(2.65rem,5vw,4.6rem)] font-normal leading-[1.05] tracking-[-0.02em] text-[#F4F0E6]">
              Discover Your Next{" "}
              <span className="italic text-[#D6B36A]">Sanctuary</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E2DDD0] md:text-lg">
              Handpicked boutique resorts, serene city escapes, and private suites
              designed for travelers who value calm, craft, and effortless stays.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/rooms"
                className="inline-flex h-12 items-center gap-2.5 rounded-full bg-[#D6B36A] px-7 text-xs font-semibold uppercase tracking-[0.14em] text-[#121713] transition-colors hover:bg-[#E5C785]"
              >
                <span>Explore Stays</span>
                <img src={assets.arrowIcon} alt="" className="h-3.5 w-3.5 invert" />
              </Link>
              <Link
                to="/trip-planner"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/30 bg-white/10 px-6 text-xs font-semibold uppercase tracking-[0.14em] text-[#F4F0E6] backdrop-blur-md transition-colors hover:bg-white/20"
              >
                Plan a Luxury Trip
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Floating Glassy Horizontal Pill Search Bar straddling the Hero bottom */}
      <motion.div
        variants={motionItem}
        initial={false}
        animate="visible"
        custom={0.14}
        className="relative z-20 mx-auto -mt-10 max-w-5xl px-4 sm:px-6 md:-mt-11"
      >
        <form
          onSubmit={handleSearch}
          className="flex flex-col gap-3 rounded-3xl border border-white/30 bg-[var(--surface)]/78 p-3 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.35)] backdrop-blur-2xl dark:border-white/15 md:flex-row md:items-center md:gap-0 md:rounded-full md:p-2 md:pl-6"
        >
          {/* Where */}
          <div className="flex flex-1 flex-col px-3 py-1.5 md:min-w-[170px]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text)]">
              Where
            </span>
            <Select
              value={destination}
              onValueChange={(val) => setDestination(val === "__all__" ? "" : val)}
            >
              <SelectTrigger
                aria-label="Destination"
                className="mt-0.5 h-auto border-0 bg-transparent px-0 py-0 text-sm text-[var(--text)] shadow-none focus:border-transparent focus:ring-0 data-[placeholder]:text-[var(--text-muted)]"
              >
                <SelectValue placeholder="Search destinations" />
              </SelectTrigger>
              <SelectContent align="start" className="legacy-dark dark min-w-[210px]">
                <SelectItem value="__all__" className="text-[var(--text-muted)]">
                  All destinations
                </SelectItem>
                {availableCities.map((city) => (
                  <SelectItem key={city} value={city}>
                    {city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <span aria-hidden="true" className="hidden h-8 w-px shrink-0 bg-[var(--border)] md:block" />

          {/* When: Check-in & Check-out */}
          <DateRangePicker
            checkIn={checkIn}
            checkOut={checkOut}
            onCheckInChange={(value) => {
              setCheckIn(value);
              if (checkOut && checkOut <= value) setCheckOut("");
            }}
            onCheckOutChange={setCheckOut}
          />

          <span aria-hidden="true" className="hidden h-8 w-px shrink-0 bg-[var(--border)] md:block" />

          {/* Who */}
          <div className="flex flex-[0.85] flex-col px-3 py-1.5 md:min-w-[130px]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text)]">
              Who
            </span>
            <Select value={guests} onValueChange={setGuests}>
              <SelectTrigger
                aria-label="Guests"
                className="mt-0.5 h-auto border-0 bg-transparent px-0 py-0 text-sm text-[var(--text)] shadow-none focus:border-transparent focus:ring-0 data-[placeholder]:text-[var(--text-muted)]"
              >
                <SelectValue placeholder="Guests" />
              </SelectTrigger>
              <SelectContent align="start" className="legacy-dark dark">
                {[1, 2, 3, 4, 5, 6].map((guestCount) => (
                  <SelectItem key={guestCount} value={String(guestCount)}>
                    {guestCount} Guest{guestCount > 1 ? "s" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Circular Glassy Action Button */}
          <button
            type="submit"
            aria-label="Search Hotels"
            className="flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--action)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--action-text)] shadow-md transition-all hover:scale-[1.03] hover:bg-[var(--action-hover)] cursor-pointer md:h-13 md:w-13"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z"
              />
            </svg>
            <span className="md:hidden">Search Hotels</span>
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default Hero;