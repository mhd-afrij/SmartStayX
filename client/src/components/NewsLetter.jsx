import React, { useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { assets } from '../assets/assets'
import Title from './Title'

// NewsLetter — Email newsletter subscription section with form input
const NewsLetter = () => {
  const [email, setEmail] = useState('');

  // Validate email and show subscription confirmation
  const handleSubscribe = () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    toast.success('You\'ve been subscribed! Welcome to SmartStayX.');
    setEmail('');
  };

  return (
    <section className="luxury-section">
      <motion.div
        initial={false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="mx-auto max-w-5xl luxury-card relative overflow-hidden px-6 py-16 md:py-20"
      >
        <div className="absolute inset-0 mesh-glow" />
        <div className="relative">
          <Title
            kicker="Stay Connected"
            title="Stay Inspired"
            subtitle="Join our newsletter and be the first to discover new updates, exclusive offers, and inspiration."
          />

          <div className="mt-8 flex justify-center">
            <Link to="/rooms" className="gold-button px-7 py-3 text-sm uppercase tracking-[0.18em]">
              Check availability & book
              <img src={assets.arrowIcon} alt="arrow" className="w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-center gap-4 mt-6">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubscribe()}
              className="luxury-input max-w-72 w-full text-sm"
              placeholder="Enter your email"
            />
            <button onClick={handleSubscribe} className="gold-button px-7 py-3 text-sm uppercase tracking-[0.18em] whitespace-nowrap">
              Subscribe
              <img src={assets.arrowIcon} alt="arrow" className="w-3.5" />
            </button>
          </div>
          <p className="text-white/40 mt-6 text-xs text-center">
            By subscribing, you agree to our Privacy Policy and consent to receive updates.
          </p>
        </div>
      </motion.div>
    </section>
  )
}

export default NewsLetter
