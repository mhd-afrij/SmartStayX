import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Title from './Title';

const FAQS = [
  { q: 'How do I book a room on SmartStayX?', a: 'Search by destination, dates, and guest count, select an available room, and complete your reservation via Stripe Checkout or Pay at Hotel where supported.' },
  { q: 'What payment methods are accepted?', a: 'Online payments are processed securely through Stripe Checkout with instant PDF invoice generation.' },
  { q: 'How do cancellations and refunds work?', a: 'You can cancel eligible reservations from My Bookings. Refunds are processed back to your original payment method according to the hotel policy.' },
  { q: 'What are standard check-in and check-out times?', a: 'Standard check-in is 14:00 and check-out is 11:00 local hotel time, unless specified otherwise on the room listing.' },
  { q: 'Is room availability updated in real time?', a: 'Yes. Availability is verified against live inventory before confirming any reservation.' },
  { q: 'How can I contact guest support?', a: 'Use the AI Concierge drawer or your Guest Hub support threads for real-time assistance.' },
];

export default function FaqSection() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section className="luxury-section bg-[var(--bg)]">
      <div className="mx-auto max-w-4xl space-y-8">
        <Title
          align="left"
          title="Frequently Asked Questions"
          subtitle="Clear answers on reservations, payments, cancellations, and guest support."
        />
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="luxury-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between px-6 py-4 text-left text-sm font-medium text-[var(--text)]"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--accent)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="border-t border-[var(--border)] px-6 py-4 text-sm leading-relaxed text-[var(--text-muted)]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
