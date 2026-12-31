import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Mail, Clock, ShieldCheck } from 'lucide-react';

const Contact = () => {
  const [form, setForm] = useState({ name: '', email: '', topic: 'Reservation Support', message: '' });

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) || !form.message.trim()) {
      toast.error('Please complete your name, a valid email, and your message.');
      return;
    }
    toast.success('Message received. Our guest care team will reply shortly.');
    setForm({ name: '', email: '', topic: 'Reservation Support', message: '' });
  };

  return (
    <section className="mx-auto max-w-5xl px-5 py-28 sm:px-8">
      <header className="border-b border-line pb-8">
        <p className="text-xs font-medium text-[var(--accent)]">Guest Care</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight sm:text-5xl">
          Contact &amp; Support
        </h1>
        <p className="mt-3 max-w-[65ch] text-sm leading-6 text-muted">
          Reach our concierge and operations team for booking changes, payment questions, or property onboarding assistance.
        </p>
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-line bg-panel p-5">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-semibold">Concierge Desk</h2>
                <p className="mt-1 text-sm text-muted">support@smartstayx.com</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-panel p-5">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-semibold">Response Window</h2>
                <p className="mt-1 text-sm text-muted">Daily, 24/7 for active check-ins; under 4 hours for general inquiries.</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-panel p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-semibold">Self-Service</h2>
                <p className="mt-1 text-sm text-muted">
                  View digital QR passes, invoices, or cancellations in{' '}
                  <Link to="/my-bookings" className="text-[var(--accent)] hover:underline">
                    My Bookings
                  </Link>.
                </p>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-line bg-panel p-6 lg:col-span-7"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-muted">
                Full name
              </label>
              <input
                id="contact-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Alex Morgan"
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-[var(--bg)] px-3.5 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-xs font-medium text-muted">
                Email address
              </label>
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="alex@example.com"
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-[var(--bg)] px-3.5 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-topic" className="block text-xs font-medium text-muted">
              Topic
            </label>
            <select
              id="contact-topic"
              value={form.topic}
              onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value }))}
              className="mt-1.5 h-11 w-full rounded-lg border border-line bg-[var(--bg)] px-3.5 text-sm outline-none focus:border-[var(--accent)]"
            >
              <option value="Reservation Support">Reservation Support</option>
              <option value="Payments & Refunds">Payments &amp; Refunds</option>
              <option value="Trip Planner Assistance">Trip Planner Assistance</option>
              <option value="Property Partner Inquiry">Property Partner Inquiry</option>
            </select>
          </div>

          <div>
            <label htmlFor="contact-message" className="block text-xs font-medium text-muted">
              Message
            </label>
            <textarea
              id="contact-message"
              rows={5}
              value={form.message}
              onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
              placeholder="Share your booking reference or question..."
              className="mt-1.5 w-full rounded-lg border border-line bg-[var(--bg)] p-3.5 text-sm outline-none focus:border-[var(--accent)]"
            />
          </div>

          <button type="submit" className="gold-button px-6 py-2.5 text-sm">
            Send Message
          </button>
        </form>
      </div>
    </section>
  );
};

export default Contact;
