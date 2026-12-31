import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  AlertCircle,
  Utensils,
  Landmark,
  Trees,
  Waves,
  ScrollText,
  ShoppingBag,
  Compass,
  MapPin,
  Loader2,
  ChevronLeft,
} from 'lucide-react';
import DestinationPicker from './DestinationPicker';

const INTERESTS = [
  { id: 'food', label: 'Food', icon: Utensils },
  { id: 'culture', label: 'Culture', icon: Landmark },
  { id: 'temples', label: 'Temples', icon: Sparkles },
  { id: 'nature', label: 'Nature', icon: Trees },
  { id: 'beaches', label: 'Beaches', icon: Waves },
  { id: 'history', label: 'History', icon: ScrollText },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag },
  { id: 'adventure', label: 'Adventure', icon: Compass },
];

const PACES = [
  { value: 'relaxed', label: 'Relaxed' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'fast-paced', label: 'Fast-paced' },
];

const BUDGETS = [
  { value: 'low', label: 'Low' },
  { value: 'mid', label: 'Mid' },
  { value: 'high', label: 'High' },
  { value: 'luxury', label: 'Luxury' },
];

export default function TripBrief({
  axios,
  brief,
  setBrief,
  suggestedCities = [],
  areaHotels = [],
  destinationsLoading = false,
  questions = [],
  candidates = [],
  placesLoading = false,
  loading = false,
  readOnly = false,
  onGenerate,
  onSearchManual,
  onLoadMore,
  onAddPlace,
  onBookStay,
  onCollapse,
  panelTab = 'plan',
  onChangePanelTab,
  targetDay = 1,
  onChangeTargetDay,
}) {
  const [prompt, setPrompt] = useState('');
  const [placeFilter, setPlaceFilter] = useState('');
  const [internalTab, setInternalTab] = useState(panelTab);
  const activeTab = onChangePanelTab ? panelTab : internalTab;
  const setActiveTab = onChangePanelTab || setInternalTab;
  const showConfig = activeTab === 'plan' || activeTab === 'configure';
  const showPlaces = activeTab === 'places';
  const totalDays = Math.max(1, Math.min(14, Number(brief.days) || 3));
  const filteredCandidates = placeFilter.trim()
    ? candidates.filter((c) =>
        `${c.name || ''} ${c.category || ''} ${c.address || ''}`
          .toLowerCase()
          .includes(placeFilter.trim().toLowerCase())
      )
    : candidates;

  const toggleInterest = (tag) => {
    if (readOnly) return;
    setBrief((prev) => ({
      ...prev,
      interests: prev.interests.includes(tag)
        ? prev.interests.filter((t) => t !== tag)
        : [...prev.interests, tag],
    }));
  };

  return (
    <aside className="trip-floating-glass rounded-2xl p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text)]">Plan Your Trip</h2>
        {onCollapse && (
          <button
            type="button"
            aria-label="Collapse configuration panel"
            onClick={onCollapse}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Panel View Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] p-1">
        {[
          { id: 'plan', label: 'Plan' },
          { id: 'places', label: `Places (${candidates.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
              activeTab === tab.id
                ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {showConfig && (
        <>
      {/* Trip Description + AI Generate */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[var(--text)]">
          Trip description
        </label>
        <textarea
          rows={2}
          disabled={readOnly}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={`e.g. 4 days in ${brief.destination || 'Kandy'} with SmartStayX stays, food and culture...`}
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] p-2.5 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] resize-none focus:border-[var(--accent)] focus:outline-none"
        />
        {!readOnly && (
          <button
            type="button"
            disabled={loading}
            onClick={() => onGenerate(prompt)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F4A3B] hover:bg-[#173A2E] px-4 py-2.5 text-xs font-semibold text-[#F9F7F0] disabled:opacity-60 transition"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Itinerary...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[#D6B36A]" />
                Generate AI Itinerary
              </>
            )}
          </button>
        )}
        {loading && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-sunken)]">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-[var(--accent)]" />
          </div>
        )}
      </div>

      {questions.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3 text-xs text-[var(--text)] space-y-1"
        >
          <p className="font-semibold flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-[var(--accent)]" /> Missing details:
          </p>
          {questions.map((q) => (
            <p key={q} className="text-[var(--text-muted)]">
              • {q}
            </p>
          ))}
        </div>
      )}

      {/* Destination Search */}
      <div className="pt-2.5 border-t border-[var(--border)]">
        <DestinationPicker
          axios={axios}
          value={brief.destination}
          suggestedCities={suggestedCities}
          disabled={readOnly}
          onSelect={(dest) =>
            setBrief((p) => ({
              ...p,
              destination: dest.name,
              center: dest.lat ? { lat: dest.lat, lng: dest.lng } : p.center,
            }))
          }
        />
      </div>

      {/* Trip Configuration */}
      <div className="space-y-2 pt-2.5 border-t border-[var(--border)]">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] font-medium text-[var(--text-muted)] space-y-1">
            <span>Days</span>
            <input
              type="number"
              min={1}
              max={14}
              disabled={readOnly}
              value={brief.days}
              onChange={(e) =>
                setBrief((p) => ({ ...p, days: Math.max(1, Number(e.target.value) || 1) }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
          <label className="text-[11px] font-medium text-[var(--text-muted)] space-y-1">
            <span>Travelers</span>
            <input
              type="number"
              min={1}
              max={20}
              disabled={readOnly}
              value={brief.travelers}
              onChange={(e) =>
                setBrief((p) => ({ ...p, travelers: Math.max(1, Number(e.target.value) || 1) }))
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] font-medium text-[var(--text-muted)] space-y-1">
            <span>Budget</span>
            <select
              disabled={readOnly}
              value={brief.budgetTier}
              onChange={(e) => setBrief((p) => ({ ...p, budgetTier: e.target.value }))}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            >
              {BUDGETS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-[var(--text-muted)] space-y-1">
            <span>Travel pace</span>
            <select
              disabled={readOnly}
              value={brief.pace}
              onChange={(e) => setBrief((p) => ({ ...p, pace: e.target.value }))}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            >
              {PACES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Travel Interests */}
      <div className="space-y-1.5 pt-2.5 border-t border-[var(--border)]">
        <span className="block text-xs font-semibold text-[var(--text)]">Travel interests</span>
        <div className="flex flex-wrap gap-1.5">
          {INTERESTS.map(({ id, label, icon: Icon }) => {
            const active = brief.interests.includes(id);
            return (
              <button
                key={id}
                type="button"
                disabled={readOnly}
                onClick={() => toggleInterest(id)}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium border transition ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold'
                    : 'bg-[var(--surface-sunken)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            );
          })}
        </div>
      </div>
        </>
      )}

      {showPlaces && (
        <>
      {/* SmartStayX Hotels in Selected Area */}
      <div className="pt-3 border-t border-[var(--border)] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text)]">
            SmartStayX Stays in {brief.destination || 'Area'}
          </span>
          <span className="text-[11px] font-medium text-[var(--accent)] tabular-nums">
            {destinationsLoading ? 'Loading…' : `${areaHotels.length} available`}
          </span>
        </div>
        {destinationsLoading ? (
          <div className="h-11 animate-pulse rounded-xl bg-[var(--surface-sunken)]" />
        ) : areaHotels.length > 0 ? (
          <div className="max-h-32 overflow-y-auto space-y-1.5 pr-0.5">
            {areaHotels.slice(0, 5).map((hotel) => (
              <div
                key={hotel._id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] p-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {hotel.image ? (
                    <img
                      src={hotel.image}
                      alt={hotel.name}
                      width={32}
                      height={32}
                      className="h-8 w-8 shrink-0 rounded-lg object-cover bg-[var(--surface-raised)]"
                    />
                  ) : (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--action)]/20 text-[var(--accent)]">
                      <Landmark className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--text)]">{hotel.name}</p>
                    <p className="truncate text-[10px] text-[var(--text-muted)]">
                      {hotel.city}{hotel.country ? `, ${hotel.country}` : ''}
                      {hotel.availableRooms !== undefined
                        ? ` · ${hotel.availableRooms} ${hotel.availableRooms === 1 ? 'room' : 'rooms'}`
                        : ''}
                      {Number(hotel.minPrice) > 0 ? ` · from $${hotel.minPrice}/nt` : ''}
                    </p>
                  </div>
                </div>
                {onBookStay && (
                  <button
                    type="button"
                    onClick={() => onBookStay(hotel)}
                    className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-hover)] shrink-0"
                  >
                    Stay
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-[var(--text-muted)]">
            No SmartStayX properties listed in this area yet.
          </p>
        )}
      </div>

      {/* Popular Places */}
      {!readOnly && (
        <div className="pt-3 border-t border-[var(--border)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text)]">Popular places</span>
            <div className="flex items-center gap-2">
              {onChangeTargetDay && (
                <select
                  aria-label="Target day for adding places"
                  value={targetDay}
                  onChange={(e) => onChangeTargetDay(Number(e.target.value) || 1)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] px-2 py-0.5 text-[11px] font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Add to Day {d}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={onSearchManual}
                className="text-[11px] font-medium text-[var(--accent)] hover:underline"
              >
                Refresh
              </button>
            </div>
          </div>

          {candidates.length > 3 && (
            <input
              type="search"
              value={placeFilter}
              onChange={(e) => setPlaceFilter(e.target.value)}
              placeholder="Filter sights or restaurants..."
              aria-label="Filter popular places"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          )}

          <div>
            {placesLoading ? (
              <div className="space-y-1.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-11 animate-pulse rounded-xl bg-[var(--surface-sunken)]" />
                ))}
              </div>
            ) : filteredCandidates.length > 0 ? (
              <div className="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
                {filteredCandidates.slice(0, 10).map((c) => (
                  <div
                    key={c.placeId}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] p-2 transition hover:border-[var(--accent)]/40"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {c.photoUrl ? (
                        <img
                          src={c.photoUrl}
                          alt={c.name}
                          width={32}
                          height={32}
                          className="h-8 w-8 shrink-0 rounded-lg object-cover bg-[var(--surface-raised)]"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--action)]/20 text-[var(--accent)]">
                          <MapPin className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--text)]">{c.name}</p>
                        <p className="truncate text-[10px] text-[var(--text-muted)] capitalize">
                          {c.category || 'attraction'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddPlace(c)}
                      aria-label={`Add ${c.name}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition shrink-0"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>
                ))}
                {onLoadMore && candidates.length >= 8 && (
                  <button
                    type="button"
                    onClick={onLoadMore}
                    className="w-full rounded-xl border border-[var(--border)] py-2 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text)]"
                  >
                    Load more places
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                No places loaded yet. Click Refresh or choose a destination.
              </p>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </aside>
  );
}
