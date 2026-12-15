import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, ArrowRight } from 'lucide-react';

export default function TripPlannerPromo() {
  return (
    <section className="luxury-section bg-[var(--bg-subtle)]">
      <div className="mx-auto max-w-7xl luxury-card p-8 md:p-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <div>
            <h2 className="font-playfair text-3xl font-normal text-[var(--text)] sm:text-4xl">
              Craft Your Personalized Luxury Itinerary
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--text-muted)]">
              Share your destination, travel dates, and interests. Our AI Trip Planner builds a day-by-day schedule paired with curated SmartStayX accommodations.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/trip-planner" className="gold-button inline-flex items-center gap-2">
                Plan My Trip <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/rooms"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] px-5 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-raised)] transition"
              >
                Browse Stays
              </Link>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5 font-medium text-[var(--text)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" /> Sample 2-Day Preview
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Personalized Pace
              </span>
            </div>
            {[
              { day: 'Day 1 · 09:30', title: 'Coastal Heritage & Old Town Walk', tag: 'Culture' },
              { day: 'Day 1 · 19:00', title: 'Oceanfront Tasting Menu', tag: 'Dining' },
              { day: 'Day 2 · 10:00', title: 'Private Wellness & Spa Afternoon', tag: 'Wellness' },
            ].map((item) => (
              <div key={item.day} className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <div>
                  <div className="text-xs font-medium text-[var(--accent)]">{item.day}</div>
                  <div className="text-sm font-medium text-[var(--text)]">{item.title}</div>
                </div>
                <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs text-[var(--text-muted)]">{item.tag}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
