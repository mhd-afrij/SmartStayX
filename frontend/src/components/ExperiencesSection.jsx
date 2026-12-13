import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Waves, UtensilsCrossed, Compass, Users, Sun } from 'lucide-react';
import Title from './Title';

const EXPERIENCES = [
  { title: 'Spa & Wellness', query: 'Spa', icon: Sparkles, desc: 'Thermal suites, holistic treatments, and serene sanctuaries.' },
  { title: 'Beach Resorts', query: 'Beachfront', icon: Sun, desc: 'Private shorelines and oceanfront villas.' },
  { title: 'Fine Dining', query: 'Restaurant', icon: UtensilsCrossed, desc: 'Chef-led tasting menus and cellar pairings.' },
  { title: 'Swimming Pools', query: 'Pool', icon: Waves, desc: 'Infinity pools and heated rooftop lounges.' },
  { title: 'Adventure Activities', query: 'Excursions', icon: Compass, desc: 'Guided trails, diving, and local cultural immersions.' },
  { title: 'Family-Friendly Stays', query: 'Family', icon: Users, desc: 'Connecting suites and curated activities for all ages.' },
];

export default function ExperiencesSection() {
  return (
    <section className="luxury-section bg-[var(--bg)]">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <Title
            align="left"
            title="Experiences & Amenities"
            subtitle="Filter stays by the amenities and experiences that define your trip."
          />
          <Link to="/rooms" className="text-sm font-medium text-[var(--accent)] hover:underline self-start md:self-auto">
            View all amenities
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {EXPERIENCES.map(({ title, query, icon: Icon, desc }) => (
            <Link
              key={title}
              to={`/rooms?amenity=${encodeURIComponent(query)}`}
              className="luxury-card group p-6 transition hover:border-[var(--accent)]"
            >
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                <h3 className="font-playfair text-xl font-medium text-[var(--text)] transition group-hover:text-[var(--accent)]">
                  {title}
                </h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{desc}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
