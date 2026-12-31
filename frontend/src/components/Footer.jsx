import React, { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { assets } from "../assets/assets";

// Footer — Deep forest green editorial footer with navigation, support, and inline newsletter
const Footer = () => {
  const [email, setEmail] = useState("");

  const handleSubscribe = (event) => {
    event.preventDefault();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Please enter a valid email address.");
      return;
    }
    toast.success("Subscribed! Welcome to SmartStayX.");
    setEmail("");
  };

  return (
    <footer className="border-t border-[#263830] bg-[#14221C] px-4 pt-16 pb-20 text-[#F4F0E6] sm:px-6 sm:pb-10 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand column */}
          <div className="space-y-4 lg:col-span-4">
            <Link to="/" className="inline-block">
              <img
                src={assets.logoLight}
                alt="SmartStayX"
                width={140}
                height={40}
                loading="lazy"
                decoding="async"
                className="h-10 w-auto object-contain"
              />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed !text-[#C7D0CA]">
              Curated luxury accommodations, live room availability, and AI-assisted trip planning for discerning travelers.
            </p>
            <div className="flex items-center gap-3 pt-2">
              {[
                { icon: assets.instagramIcon, label: "Instagram", href: "https://www.instagram.com" },
                { icon: assets.facebookIcon, label: "Facebook", href: "https://www.facebook.com" },
                { icon: assets.twitterIcon, label: "Twitter", href: "https://x.com" },
                { icon: assets.linkendinIcon, label: "LinkedIn", href: "https://www.linkedin.com" },
              ].map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 transition-colors hover:border-[#D6B36A]/60 hover:bg-white/10"
                >
                  <img src={social.icon} alt="" width={16} height={16} loading="lazy" decoding="async" className="h-4 w-4 brightness-0 invert opacity-85" />
                </a>
              ))}
            </div>
          </div>

          {/* Explore column */}
          <div className="lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D6B36A]">
              Explore
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/" className="!text-[#D3DDD7] transition-colors hover:!text-white">Home</Link></li>
              <li><Link to="/rooms" className="!text-[#D3DDD7] transition-colors hover:!text-white">Rooms & Suites</Link></li>
              <li><Link to="/trip-planner" className="!text-[#D3DDD7] transition-colors hover:!text-white">Trip Planner</Link></li>
              <li><Link to="/about" className="!text-[#D3DDD7] transition-colors hover:!text-white">About Us</Link></li>
              <li><Link to="/blog" className="!text-[#D3DDD7] transition-colors hover:!text-white">Journal</Link></li>
            </ul>
          </div>

          {/* Guest Support column */}
          <div className="lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D6B36A]">
              Guest Care
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/my-bookings" className="!text-[#D3DDD7] transition-colors hover:!text-white">My Bookings</Link></li>
              <li><Link to="/my-account" className="!text-[#D3DDD7] transition-colors hover:!text-white">My Account</Link></li>
              <li><Link to="/experience" className="!text-[#D3DDD7] transition-colors hover:!text-white">Experiences</Link></li>
              <li><Link to="/contact" className="!text-[#D3DDD7] transition-colors hover:!text-white">Contact &amp; Support</Link></li>
            </ul>
          </div>

          {/* Newsletter column */}
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D6B36A]">
              Stay Inspired
            </p>
            <p className="mt-4 text-sm leading-relaxed !text-[#C7D0CA]">
              Receive seasonal offers, new sanctuary openings, and travel notes.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                aria-label="Email address"
                className="h-11 flex-1 rounded-[var(--radius-md)] border border-white/15 bg-white/8 px-3.5 text-sm text-white outline-none transition-colors focus:border-[#D6B36A]"
              />
              <button
                type="submit"
                aria-label="Subscribe"
                className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] bg-[#D6B36A] px-5 text-xs font-semibold uppercase tracking-[0.12em] text-[#121713] transition-colors hover:bg-[#E5C785] cursor-pointer"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs !text-[#B8C6BE] sm:flex-row lg:pr-20">
          <p className="!text-[#B8C6BE]">
            &copy; {new Date().getFullYear()} SmartStayX. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link to="/privacy" className="!text-[#D3DDD7] transition-colors hover:!text-white">Privacy Policy</Link>
            <Link to="/terms" className="!text-[#D3DDD7] transition-colors hover:!text-white">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
