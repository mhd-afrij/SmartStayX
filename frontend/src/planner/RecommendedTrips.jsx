import React from 'react';
import { MapPin, Star, Building2, ArrowRight, Compass } from 'lucide-react';

export default function RecommendedTrips({
  destinations = [],
  loading = false,
  onSelectDestination,
}) {
  return (
    <section aria-label="Recommended Trips" className="space-y-4 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[var(--text)] sm:text-3xl">
            Recommended Trips
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            SmartStayX hotel areas ready to customize with live stays and routes.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-[348px] animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div className="h-44 rounded-xl bg-[var(--surface-sunken)]" />
              <div className="mt-4 h-4 w-2/3 rounded bg-[var(--surface-sunken)]" />
              <div className="mt-2 h-3 w-1/2 rounded bg-[var(--surface-sunken)]" />
              <div className="mt-8 h-9 w-full rounded-xl bg-[var(--surface-sunken)]" />
            </div>
          ))}
        </div>
      ) : destinations.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--text-muted)]">
          Search any destination above to start planning your personalized itinerary.
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-3 md:overflow-visible">
          {destinations.slice(0, 6).map((dest) => {
            const categoryLabel =
              dest.category || (dest.featured ? 'Featured Area' : 'Destination');
            return (
              <article
                key={dest._id || dest.name}
                className="flex flex-col min-h-[348px] min-w-[280px] snap-start overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition hover:border-[var(--accent)]/60 md:min-w-0"
              >
                <div className="relative h-44 w-full overflow-hidden bg-[var(--surface-sunken)]">
                  {dest.image ? (
                    <img
                      src={dest.image}
                      alt={dest.name}
                      width={360}
                      height={176}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1F4A3B] to-[#121713] text-[var(--accent)]">
                      <Compass className="h-10 w-10" />
                    </div>
                  )}

                  <span className="absolute left-3 top-3 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] backdrop-blur-sm">
                    {categoryLabel}
                  </span>

                  {Number(dest.rating) > 0 && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] backdrop-blur-sm tabular-nums">
                      <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                      {Number(dest.rating).toFixed(1)}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    <h3 className="font-sans text-base font-semibold text-[var(--text)]">
                      {dest.name}
                    </h3>
                    <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      <span className="truncate">
                        {dest.country || 'SmartStayX Area'}
                        {dest.temperature ? ` · ${dest.temperature}` : ''}
                      </span>
                    </p>
                    {dest.description && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                        {dest.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] tabular-nums">
                      <Building2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                      {dest.hotelCount || 'SmartStayX stays'}
                      {Number(dest.roomCount) > 0 ? ` · ${dest.roomCount} rooms` : ''}
                    </span>

                    <button
                      type="button"
                      onClick={() => onSelectDestination?.(dest)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F4A3B] px-3.5 py-2 text-xs font-semibold text-[#F9F7F0] transition hover:bg-[#173A2E]"
                    >
                      Plan Trip
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
