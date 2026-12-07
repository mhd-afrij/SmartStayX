// Blog — Travel insights, articles, and blog post listings
import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { assets } from '../assets/assets';
import { useAppContext } from '../context/AppContext';

import blogData from '../data/blogData';

// Blog — Displays a destination travel article with highlights, tips, and navigation
const Blog = () => {
  const { navigate, translate } = useAppContext();

  // Pick the requested destination article or fall back to Maldives.
  const params = new URLSearchParams(window.location.search);
  const destinationParam = params.get("destination");
  const destination = destinationParam && blogData[destinationParam]
    ? destinationParam
    : "Maldives";
  const data = blogData[destination];

  useEffect(() => {
    document.title = `${destination} — SmartStayX Travel Journal`;
  }, [destination]);

  const fallbackDestinations = Object.keys(blogData);

  return (
    <section className="luxury-shell relative isolate min-h-screen overflow-hidden pt-28 pb-16 md:pt-36 md:pb-20">
      {/* Blog hero image */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-0"
        initial={{ scale: 1 }}
        animate={{ scale: 1.06 }}
        transition={{ duration: 20, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
      >
        <img src={data.image} alt={destination} className="h-full w-full object-cover" />
      </motion.div>

      <div className="absolute inset-0 image-scrim" />
      <div className="absolute inset-0 mesh-glow opacity-60" />

      {/* Article header and content */}
      <div className="relative z-10 mx-auto max-w-4xl px-6 md:px-10 lg:px-12">
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        >
          <h1 className="font-playfair text-[clamp(2.2rem,5vw,4rem)] leading-[1.05] tracking-[-0.03em] text-white max-w-3xl">
            {data.title}
          </h1>
        </motion.div>

        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: "easeOut" }}
          className="mt-8 space-y-8"
        >
          {/* Intro text */}
          <p className="text-lg leading-relaxed text-white/80 md:text-xl">
            {data.intro}
          </p>

          {/* Article highlights */}
          <div className="luxury-card relative overflow-hidden p-6 md:p-8">
            <div className="absolute inset-0 mesh-glow" />
            <div className="relative">
              <h2 className="font-playfair text-xl text-adaptive mb-4">Highlights</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {data.highlights.map((item) => (
                  <div key={item.label} className="luxury-card-soft px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-adaptive/45 mb-1">{item.label}</p>
                    <p className="text-sm text-adaptive/85 leading-relaxed">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Insider tips */}
          <div className="luxury-card relative overflow-hidden p-6 md:p-8">
            <div className="absolute inset-0 mesh-glow" />
            <div className="relative">
              <h2 className="font-playfair text-xl text-adaptive mb-4">Insider Tips</h2>
              <ul className="space-y-3">
                {data.tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-3 text-adaptive/75">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/20 text-[0.6rem] text-adaptive">
                      {i + 1}
                    </span>
                    <span className="text-base leading-relaxed">{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Destination switcher */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-sm text-adaptive/45 uppercase tracking-[0.18em]">Explore more:</span>
            {fallbackDestinations.filter((d) => d !== destination).map((d) => (
              <button
                key={d}
                onClick={() => navigate(`/blog?destination=${encodeURIComponent(d)}`)}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-adaptive/70 transition-all hover:border-gold/40 hover:text-gold backdrop-blur-xl"
              >
                {d}
              </button>
            ))}
          </div>

          {/* Primary actions */}
          <div className="flex flex-wrap gap-4 pt-4">
            <Link to="/rooms" className="gold-button px-6 py-3.5 text-sm">
              <img src={assets.arrowIcon} alt="arrow" className="w-4" />
              Book a Stay
            </Link>
            <Link to="/" className="ghost-button px-6 py-3.5 text-sm font-semibold text-adaptive/90">
              Back to Home
            </Link>
            <Link to="/about" className="ghost-button px-6 py-3.5 text-sm font-semibold text-adaptive/90">
              About SmartStayX
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Blog;
