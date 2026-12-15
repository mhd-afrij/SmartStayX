import React from 'react';
import { Link } from 'react-router-dom';

export default function FinalBookingCta() {
  return (
    <section className="luxury-section bg-[var(--bg-subtle)]">
      <div className="mx-auto max-w-5xl luxury-card border-[var(--border-strong)] p-10 text-center md:p-14">
        <h2 className="font-playfair text-3xl font-normal text-[var(--text)] sm:text-4xl">
          Ready for Your Next Unforgettable Stay?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-muted)]">
          Discover verified luxury hotels, transparent rates, and AI-powered trip planning in one place.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link to="/rooms" className="gold-button">
            Explore Stays
          </Link>
          <Link
            to="/trip-planner"
            className="rounded-lg border border-[var(--border-strong)] px-6 py-3 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-raised)] transition"
          >
            Plan a Luxury Trip
          </Link>
        </div>
      </div>
    </section>
  );
}
