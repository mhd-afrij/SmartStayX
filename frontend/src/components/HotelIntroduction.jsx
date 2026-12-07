import React from "react";
import { Link } from "react-router-dom";
import Title from "./Title";

const SERVICE_PILLARS = [
  {
    title: "Curated Boutique Stays",
    description: "Every property is vetted for architectural character, restful comfort, and attentive hospitality.",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
      </svg>
    ),
  },
  {
    title: "Live Availability & Transparent Rates",
    description: "Real-time room inventory, dynamic pricing clarity, and secure Stripe checkout with instant confirmation.",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
  {
    title: "AI Concierge & Trip Planning",
    description: "Tailored multi-day itineraries, dining recommendations, and 24/7 booking support built into your stay.",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

// HotelIntroduction — Consolidated brand story, hospitality services, and trust metrics
const HotelIntroduction = () => {
  return (
    <section className="luxury-section bg-[var(--bg)]">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.92fr_1.08fr]">
        {/* Left: Editorial hotel photography */}
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border)]">
          <img
            src={`${import.meta.env.BASE_URL}frames/frame-001.webp`}
            alt="Aerial view of a SmartStayX luxury resort"
            loading="lazy"
            className="h-full w-full object-cover"
            style={{ aspectRatio: "4/3" }}
          />
        </div>

        {/* Right: Brand story + consolidated service pillars */}
        <div className="space-y-7">
          <Title
            align="left"
            title="Thoughtful stays, shaped around you"
            subtitle="SmartStayX brings together independent boutique hotels, transparent booking, and intelligent trip planning in one calm experience."
          />

          <div className="space-y-4 border-t border-[var(--border)] pt-6">
            {SERVICE_PILLARS.map((pillar) => (
              <div key={pillar.title} className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]">
                  {pillar.icon}
                </div>
                <div>
                  <h3 className="font-playfair text-lg font-medium text-[var(--text)]">
                    {pillar.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-[var(--text-muted)]">
                    {pillar.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t border-[var(--border)] pt-6">
            <div>
              <p className="num font-playfair text-2xl font-medium text-[var(--text)]">500+</p>
              <p className="text-xs uppercase tracking-[0.1em] text-[var(--text-subtle)]">Curated Stays</p>
            </div>
            <div className="h-8 w-px bg-[var(--border)]" aria-hidden="true" />
            <div>
              <p className="num font-playfair text-2xl font-medium text-[var(--text)]">50+</p>
              <p className="text-xs uppercase tracking-[0.1em] text-[var(--text-subtle)]">Destinations</p>
            </div>
            <div className="h-8 w-px bg-[var(--border)]" aria-hidden="true" />
            <div>
              <p className="num font-playfair text-2xl font-medium text-[var(--text)]">99%</p>
              <p className="text-xs uppercase tracking-[0.1em] text-[var(--text-subtle)]">Guest Satisfaction</p>
            </div>
            <Link to="/about" className="ghost-button ml-auto">
              Our Story
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HotelIntroduction;
