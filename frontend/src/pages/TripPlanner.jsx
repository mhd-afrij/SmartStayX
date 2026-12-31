import React, { useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Save,
  RefreshCw,
  AlertCircle,
  SlidersHorizontal,
  ChevronRight,
  Share2,
  Hotel,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppContext } from '../context/useAppContext';
import { usePlanner } from '../planner/usePlanner';
import PlannerService from '../planner/PlannerService';
import TripBrief from '../planner/TripBrief';
import InteractiveTripMap from '../planner/InteractiveTripMap';
import DayCard from '../planner/DayCard';
import RecommendedTrips from '../planner/RecommendedTrips';

export default function TripPlanner() {
  const { tripId } = useParams();
  const [searchParams] = useSearchParams();
  const { axios, getToken, user, navigate } = useAppContext();
  const shareToken = searchParams.get('share') || '';
  const mapWorkspaceRef = useRef(null);

  const isMobileViewport =
    typeof window !== 'undefined' && window.innerWidth < 768;

  const [leftOpen, setLeftOpen] = useState(() => !isMobileViewport);
  const [rightOpen, setRightOpen] = useState(() => !isMobileViewport);
  const [leftTab, setLeftTab] = useState('plan');
  const [targetDay, setTargetDay] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const planner = usePlanner({ axios, getToken, user, tripIdParam: tripId, shareToken });

  const days = useMemo(() => {
    const count = Math.max(1, Number(planner.brief.days) || 3);
    const grouped = Array.from({ length: count }, (_, idx) => ({ day: idx + 1, items: [] }));
    planner.items.forEach((item) => {
      const d = Math.max(1, Math.min(count, Number(item.day) || 1));
      grouped[d - 1].items.push(item);
    });
    let runningOrder = 1;
    return grouped.map((g) => {
      const startOrder = runningOrder;
      runningOrder += g.items.length;
      return { ...g, startOrder };
    });
  }, [planner.items, planner.brief.days]);

  const toggleLeftPanel = () => {
    setLeftOpen((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth < 768) {
        setRightOpen(false);
      }
      return next;
    });
  };

  const toggleRightPanel = () => {
    setRightOpen((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth < 768) {
        setLeftOpen(false);
      }
      return next;
    });
  };

  const handleToggleFullscreen = async () => {
    const el = mapWorkspaceRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen?.();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen?.();
        setIsFullscreen(false);
      }
    } catch {
      /* ignore fullscreen permission errors */
    }
  };

  const handleLoadManualPlaces = async () => {
    try {
      const [sights, food] = await Promise.all([
        PlannerService.searchPlaces(axios, {
          destination: planner.brief.destination,
          category: 'attraction',
        }),
        PlannerService.searchPlaces(axios, {
          destination: planner.brief.destination,
          category: 'food',
        }),
      ]);
      planner.setCandidates([...sights, ...food]);
    } catch {
      toast.error('Could not load places.');
    }
  };

  const handleShare = async () => {
    const res = await planner.shareCurrentTrip();
    if (res?.sharePath) {
      const fullUrl = `${window.location.origin}${res.sharePath}`;
      try {
        await navigator.clipboard.writeText(fullUrl);
      } catch {
        /* ignore */
      }
      toast.success('Share link copied');
    }
  };

  const handleSavePlan = async () => {
    if (!user) {
      toast.error('Sign in to save your itinerary');
      return;
    }
    const ok = await planner.savePlanNow();
    if (ok) toast.success('Itinerary saved');
    else toast.error('Generate an itinerary first to save');
  };

  const handleGenerate = async (promptText) => {
    const created = await planner.generateFromPrompt(promptText);
    if (created?.tripId && created.tripId !== tripId) {
      navigate(`/plan/${encodeURIComponent(created.tripId)}`);
    }
  };

  const handleSelectRecommended = (dest) => {
    planner.setBrief((prev) => ({
      ...prev,
      destination: dest.name,
      center: dest.center || prev.center,
      days: dest.suggestedDays || prev.days || 3,
    }));
    mapWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast.success(`Selected ${dest.name}`);
  };

  const handleBookStay = (hotelOrPlace) => {
    const dest = hotelOrPlace?.city || planner.brief.destination || '';
    const rawPlaceId = String(hotelOrPlace?.placeId || '');
    const hotelId =
      hotelOrPlace?._id ||
      hotelOrPlace?.hotelId ||
      (rawPlaceId.startsWith('hotel:') ? rawPlaceId.slice(6) : '');
    const qp = new URLSearchParams();
    if (dest) qp.set('destination', dest);
    if (hotelId) {
      qp.set('hotelId', hotelId);
      if (hotelOrPlace?.name) qp.set('hotelName', hotelOrPlace.name);
    }
    qp.set('guests', String(planner.brief.travelers || 2));
    navigate(`/rooms?${qp.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] pt-[72px]">
      {/* Full-Screen Interactive Google Map Workspace with Floating Side Overlays */}
      <section
        ref={mapWorkspaceRef}
        aria-label="Full-Screen AI Trip Planner Map"
        className="trip-planner-map-layout"
      >
        {/* Background Full-Screen Google Map + Floating Route Summary & Map Controls */}
        <InteractiveTripMap
          destination={planner.brief.destination}
          center={planner.brief.center}
          items={planner.items}
          candidates={planner.candidates}
          hotels={planner.areaHotels}
          daysCount={planner.brief.days}
          activeDay={planner.activeDay}
          onChangeDay={planner.setActiveDay}
          selectedId={planner.selectedId}
          hoveredId={planner.hoveredId}
          selectedPlace={planner.selectedPlace}
          onSelectItem={planner.setSelectedId}
          onSelectPlace={planner.setSelectedPlace}
          onAddPlace={(place) => planner.addCandidateToDay(place, 1)}
          onBookStay={(place) => handleBookStay(place)}
          onToggleFullscreen={handleToggleFullscreen}
          isFullscreen={isFullscreen}
          readOnly={planner.readOnly}
        />

        {/* Error Alert Floating Banner */}
        {planner.error && (
          <div
            role="alert"
            className="absolute top-24 left-1/2 -translate-x-1/2 z-35 flex items-center gap-2 rounded-xl border border-[color:var(--danger)]/40 bg-[var(--danger-bg)] px-4 py-2.5 text-xs font-medium text-[color:var(--danger)] shadow-lg backdrop-blur-md"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{planner.error}</span>
          </div>
        )}

        {/* LEFT FLOATING PANEL — Trip Configuration */}
        {leftOpen ? (
          <div className="trip-config-panel">
            <TripBrief
              axios={axios}
              brief={planner.brief}
              setBrief={planner.setBrief}
              suggestedCities={planner.hotelAreas}
              areaHotels={planner.areaHotels}
              destinationsLoading={planner.destinationsLoading}
              questions={planner.questions}
              candidates={planner.candidates}
              placesLoading={planner.placesLoading}
              loading={planner.loading}
              readOnly={planner.readOnly}
              onGenerate={handleGenerate}
              onSearchManual={handleLoadManualPlaces}
              onLoadMore={planner.loadMorePlaces}
              onAddPlace={(place) => planner.addCandidateToDay(place, targetDay)}
              onBookStay={handleBookStay}
              onCollapse={() => setLeftOpen(false)}
              panelTab={leftTab}
              onChangePanelTab={setLeftTab}
              targetDay={targetDay}
              onChangeTargetDay={setTargetDay}
            />
          </div>
        ) : (
          <button
            type="button"
            aria-label="Open trip configuration panel"
            onClick={toggleLeftPanel}
            className="trip-floating-glass hidden md:inline-flex items-center gap-2 absolute top-4 left-4 z-20 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
            Plan Trip
          </button>
        )}

        {/* RIGHT FLOATING PANEL — AI Generated Itinerary */}
        {rightOpen ? (
          <aside
            aria-label="AI Generated Itinerary"
            className="trip-itinerary-panel trip-floating-glass rounded-2xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border)]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1F4A3B] text-[var(--accent)]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h1 className="text-sm font-semibold text-[var(--text)] truncate">
                    {planner.trip?.title || `Your ${planner.brief.days || 3}-Day Itinerary`}
                  </h1>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {planner.items.length} planned {planner.items.length === 1 ? 'stop' : 'stops'}
                    {planner.saveState && planner.saveState !== 'idle'
                      ? ` · ${planner.saveState}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleBookStay()}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
                >
                  <Hotel className="h-3.5 w-3.5" /> Book Stay
                </button>
                <button
                  type="button"
                  aria-label="Collapse itinerary panel"
                  onClick={() => setRightOpen(false)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!planner.readOnly && planner.items.length === 0 && planner.candidates.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const count = planner.quickFillItinerary();
                  if (count > 0) toast.success(`Added ${count} stops across ${planner.brief.days || 3} days`);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F4A3B] px-3 py-2 text-xs font-semibold text-[#F9F7F0] hover:bg-[#173A2E] transition"
              >
                Quick Fill {planner.brief.days || 3}-Day Plan ({planner.candidates.length} places)
              </button>
            )}

            {!planner.readOnly && planner.items.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={planner.loading}
                  onClick={() => handleGenerate('')}
                  aria-label="Regenerate complete itinerary"
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text)] hover:border-[var(--accent)]/50 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                </button>
                <button
                  type="button"
                  onClick={handleSavePlan}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#1F4A3B] px-3 py-1.5 text-[11px] font-semibold text-[#F9F7F0] hover:bg-[#173A2E]"
                >
                  <Save className="h-3.5 w-3.5" /> Save Plan
                </button>
                {planner.trip?.tripId && (
                  <button
                    type="button"
                    aria-label="Share itinerary"
                    onClick={handleShare}
                    className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              {days.map(({ day, items, startOrder }) => (
                <DayCard
                  key={day}
                  day={day}
                  destination={planner.brief.destination}
                  items={items}
                  startOrder={startOrder}
                  selectedId={planner.selectedId}
                  readOnly={planner.readOnly}
                  loading={planner.loading}
                  onHover={planner.setHoveredId}
                  onSelect={(id) => {
                    planner.setSelectedId(id);
                    const found = planner.items.find((i) => (i._id || i.placeId) === id);
                    if (found) {
                      planner.setSelectedPlace({
                        placeId: found.placeId,
                        name: found.title,
                        address: found.address,
                        photoUrl: found.photoUrl,
                        rating: found.rating,
                        durationMinutes: found.durationMinutes || 90,
                        time: found.time || '09:00',
                        category: found.type || 'attraction',
                        lat: found.lat,
                        lng: found.lng,
                        inItinerary: true,
                        day: found.day,
                      });
                    }
                  }}
                  onMove={planner.moveItem}
                  onEdit={planner.editItem}
                  onRemove={planner.removeItem}
                  onDropItem={planner.reorderItem}
                  onRegenerateDay={planner.regenerateDay}
                  onAddPlaceClick={(dayNum) => {
                    setTargetDay(dayNum);
                    setLeftTab('places');
                    setLeftOpen(true);
                    if (typeof window !== 'undefined' && window.innerWidth < 768) {
                      setRightOpen(false);
                    }
                  }}
                />
              ))}
            </div>
          </aside>
        ) : (
          <button
            type="button"
            onClick={toggleRightPanel}
            className="trip-floating-glass hidden md:inline-flex items-center gap-2 absolute top-4 right-4 z-20 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]"
          >
            <Calendar className="h-4 w-4 text-[var(--accent)]" />
            Itinerary ({planner.items.length})
          </button>
        )}

        {/* MOBILE BOTTOM DRAWER SWITCHER */}
        <div className="md:hidden absolute bottom-4 left-3 right-20 z-35 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLeftPanel}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              leftOpen
                ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                : 'trip-floating-glass text-[var(--text)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Plan Trip
          </button>
          <button
            type="button"
            onClick={toggleRightPanel}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              rightOpen
                ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                : 'trip-floating-glass text-[var(--text)]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Itinerary ({planner.items.length})
          </button>
        </div>
      </section>

      {/* Recommended SmartStayX Destinations Below Full-Screen Map */}
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8">
        <RecommendedTrips
          destinations={planner.recommendedDestinations}
          loading={planner.destinationsLoading}
          onSelectDestination={handleSelectRecommended}
        />
      </div>
    </div>
  );
}
