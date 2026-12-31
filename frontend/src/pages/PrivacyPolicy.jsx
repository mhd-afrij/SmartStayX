import React from 'react';
import { Link } from 'react-router-dom';

const SECTIONS = [
  {
    title: 'Information We Collect',
    body: 'When you browse properties, create an account, or complete a reservation on SmartStayX, we collect the details needed to fulfill your stay: your name, email address, guest preferences, check-in and check-out dates, and booking metadata. Account authentication is handled through Clerk, and payment details are processed directly by Stripe without storing raw card numbers on our servers.',
  },
  {
    title: 'How We Use Your Data',
    body: 'We use your information to confirm reservations, issue digital check-in QR codes and invoices, coordinate special requests with your chosen hotel, send transactional booking updates, and power optional AI trip planning itineraries when you use the Trip Planner.',
  },
  {
    title: 'Sharing & Property Isolation',
    body: 'Reservation details are shared only with the specific hotel property you book so their front desk and housekeeping teams can prepare your stay. We never sell guest personal data to third-party advertisers.',
  },
  {
    title: 'Cookies & Local Storage',
    body: 'SmartStayX uses essential session storage and cookies for authentication, theme preference (light or dark), currency/language selection, and reliable page loading.',
  },
  {
    title: 'Your Rights & Data Requests',
    body: 'You can review your reservations in My Bookings, manage your profile in My Account, or contact our guest care team to request data export or account deletion.',
  },
];

const PrivacyPolicy = () => {
  return (
    <section className="mx-auto max-w-4xl px-5 py-28 sm:px-8">
      <header className="border-b border-line pb-8">
        <p className="text-xs font-medium text-[var(--accent)]">Legal</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-muted">
          Effective December 2026 · SmartStayX Hospitality Platform
        </p>
      </header>

      <div className="mt-10 space-y-8">
        {SECTIONS.map((section) => (
          <article key={section.title} className="space-y-2.5">
            <h2 className="font-serif text-2xl font-medium">{section.title}</h2>
            <p className="max-w-[72ch] text-sm leading-7 text-muted">
              {section.body}
            </p>
          </article>
        ))}
      </div>

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
        <p className="text-sm text-muted">
          Questions about your privacy? Reach our team anytime.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/contact" className="gold-button px-5 py-2.5 text-sm">
            Contact Support
          </Link>
          <Link to="/terms" className="ghost-button px-5 py-2.5 text-sm">
            Terms of Service
          </Link>
        </div>
      </footer>
    </section>
  );
};

export default PrivacyPolicy;
