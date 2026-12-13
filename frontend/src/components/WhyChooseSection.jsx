import React from 'react';
import { ShieldCheck, Clock, CreditCard, Sparkles, Headphones, Building2 } from 'lucide-react';
import Title from './Title';

const CAPABILITIES = [
  { title: 'Curated Hotel Discovery', icon: Building2, desc: 'Handpicked boutique and luxury properties across global destinations.' },
  { title: 'Live Availability', icon: Clock, desc: 'Real-time room inventory checks prevent double bookings.' },
  { title: 'Transparent Pricing', icon: CreditCard, desc: 'Clear nightly rates, taxes, and fees with no hidden surprises.' },
  { title: 'Secure Payment', icon: ShieldCheck, desc: 'Stripe-verified checkout, idempotent webhooks, and downloadable PDF invoices.' },
  { title: 'AI Travel Assistance', icon: Sparkles, desc: '24/7 AI concierge and personalized trip itinerary planning.' },
  { title: 'Guest Support', icon: Headphones, desc: 'Direct hotel messaging, real-time notifications, and booking management.' },
];

export default function WhyChooseSection() {
  return (
    <section className="luxury-section bg-[var(--bg-subtle)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <Title
          align="left"
          title="Why Choose SmartStayX"
          subtitle="Built around verified inventory, secure payments, and responsive guest care."
        />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ title, icon: Icon, desc }) => (
            <div key={title} className="luxury-card p-6">
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                <h3 className="font-playfair text-xl font-medium text-[var(--text)]">{title}</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
