import React from "react";
import { Link } from "react-router-dom";
import Title from "./Title";
import { testimonials } from "../assets/assets";
import StarRating from "./StarRating";

// Testimonial — Split editorial guest reviews section for social proof and trust
const Testimonial = () => {
  return (
    <section id="testimonials" className="luxury-section bg-[var(--bg-subtle)]">
      <div className="mx-auto grid max-w-7xl items-start gap-10 lg:grid-cols-12">
        {/* Left: Editorial summary */}
        <div className="space-y-6 lg:col-span-4 lg:sticky lg:top-28">
          <Title
            align="left"
            title="What Our Guests Say"
            subtitle="Verified perspectives from travelers who booked boutique resorts and city suites through SmartStayX."
          />
          <Link to="/rooms" className="gold-button inline-flex">
            Explore Available Rooms
          </Link>
        </div>

        {/* Right: Clean review cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-3">
          {testimonials.slice(0, 3).map((testimonial) => (
            <article
              key={testimonial.id}
              className="luxury-card flex flex-col justify-between p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <StarRating rating={testimonial.rating} />
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
                  &ldquo;{testimonial.review}&rdquo;
                </p>
              </div>

              <div className="mt-6 flex items-center gap-3 border-t border-[var(--border)] pt-4">
                <img
                  className="h-10 w-10 rounded-full border border-[var(--border)] object-cover"
                  src={testimonial.image}
                  alt={testimonial.name}
                  width={40}
                  height={40}
                  loading="lazy"
                  decoding="async"
                />
                <div className="min-w-0">
                  <p className="truncate font-playfair text-base font-medium text-[var(--text)]">
                    {testimonial.name}
                  </p>
                  <p className="truncate text-xs text-[var(--text-subtle)]">
                    {testimonial.address}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonial;
