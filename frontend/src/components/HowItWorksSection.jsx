import React from 'react';
import Title from './Title';

const STEPS = [
  { step: 'Step 1', title: 'Discover Destinations', desc: 'Explore curated cities and beachfront retreats on our interactive 3D globe.' },
  { step: 'Step 2', title: 'Compare Hotels & Rooms', desc: 'Review live room availability, transparent nightly rates, and verified amenities.' },
  { step: 'Step 3', title: 'Book Securely', desc: 'Reserve instantly with Stripe-protected checkout and instant confirmation.' },
  { step: 'Step 4', title: 'Enjoy Your Stay', desc: 'Manage check-in, room requests, and AI concierge assistance in one place.' },
];

export default function HowItWorksSection() {
  return (
    <section className="luxury-section bg-[var(--bg)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <Title
          align="left"
          title="How SmartStayX Works"
          subtitle="From discovery to check-out, every reservation step is transparent and direct."
        />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.step} className="luxury-card p-6">
              <div className="text-xs font-medium uppercase tracking-wider text-[var(--accent)]">{s.step}</div>
              <h3 className="mt-3 font-playfair text-xl font-medium text-[var(--text)]">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
