import React, { useState, useMemo, useEffect } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Compass, Sparkles, MapPin, Hotel, DollarSign, ChevronRight, ArrowLeft,
  Utensils, Camera, Heart, Plane, Save, Trash2, FolderOpen, AlertCircle,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { Calendar, DateField, DatePicker, Label } from '@heroui/react';
import { getLocalTimeZone, parseDate, today } from '@internationalized/date';
import DestinationsGrid from '../components/tripPlanner/DestinationsGrid';
import HotelPicker from '../components/tripPlanner/HotelPicker';
import ItineraryTimeline from '../components/tripPlanner/ItineraryTimeline';
import Title from '../components/Title';
import Button from '../components/ui/Button';
import API_ENDPOINTS from '../config/endpoints';
import toast from 'react-hot-toast';

const TRAVEL_INTERESTS = [
  { id: 'culture', label: 'Culture & Heritage', icon: Compass },
  { id: 'culinary', label: 'Gastronomy & Wine', icon: Utensils },
  { id: 'wellness', label: 'Wellness & Thermal Spa', icon: Heart },
  { id: 'adventure', label: 'Outdoor Adventure', icon: Plane },
  { id: 'sightseeing', label: 'Cinematic Sightseeing', icon: Camera },
];

const ACTIVE_TRIP_KEY = 'smartstayx-active-trip';

const TripPlanner = () => {
  const { formatPrice, navigate, user, getToken, axios, selectedLanguage } = useAppContext();

  const [plannerStep, setPlannerStep] = useState(1);
  const [selectedDestination, setSelectedDestination] = useState('Paris');
  const [checkInDate, setCheckInDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });
  const [checkOutDate, setCheckOutDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 12);
    return d.toISOString().split('T')[0];
  });
  const [guestCount, setGuestCount] = useState(2);
  const [selectedInterests, setSelectedInterests] = useState(['culture', 'culinary']);
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [planItems, setPlanItems] = useState([]);
  const [tripId, setTripId] = useState(null);
  const [savedTrips, setSavedTrips] = useState([]);
  const [suggestions, setSuggestions] = useState({ attractions: [], restaurants: [] });
  const [isGenerating, setIsGenerating] = useState(false);
  const [refreshingPlaces, setRefreshingPlaces] = useState(false);
  const [planError, setPlanError] = useState('');

  const nights = useMemo(() => {
    if (!checkInDate || !checkOutDate) return 4;
    const diff = Math.ceil((new Date(checkOutDate) - new Date(checkInDate)) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  }, [checkInDate, checkOutDate]);

  // Estimate only — the itinerary itself always comes from the server.
  const estimatedBudget = useMemo(() => {
    const hotelNightly = selectedHotel?.pricePerNight || 320;
    const lodgingTotal = hotelNightly * nights;
    const diningTotal = 95 * guestCount * nights;
    const experiencesTotal = 60 * guestCount * nights;
    const transitEstimate = 45 * nights;
    return {
      lodgingTotal, diningTotal, experiencesTotal, transitEstimate,
      grandBudget: lodgingTotal + diningTotal + experiencesTotal + transitEstimate,
    };
  }, [selectedHotel, nights, guestCount]);

  const authHeaders = async () => {
    const token = await getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const applyTrip = (trip) => {
    const items = Array.isArray(trip.items) ? trip.items : [];
    const dates = items.map((item) => item.date).filter(Boolean).sort();
    setPlanItems(items);
    setTripId(trip.tripId || trip._id);
    setSelectedDestination(trip.destination || selectedDestination);
    if (dates.length) {
      setCheckInDate(dates[0]);
      const last = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
      last.setUTCDate(last.getUTCDate() + 1);
      setCheckOutDate(last.toISOString().slice(0, 10));
    }
    if (trip.tripId || trip._id) localStorage.setItem(ACTIVE_TRIP_KEY, trip.tripId || trip._id);
  };

  const loadSavedTrips = async () => {
    if (!user) return;
    try {
      const { data } = await axios.get(`${API_ENDPOINTS.itinerary.base}/list`, { headers: await authHeaders() });
      if (data.success) setSavedTrips(data.itineraries || []);
    } catch {
      // Saved trips are optional context; planning still works without the list.
    }
  };

  const loadPlaces = async (destination) => {
    setRefreshingPlaces(true);
    try {
      const [attractions, restaurants] = await Promise.all([
        axios.get(API_ENDPOINTS.places.attractions, { params: { destination } }),
        axios.get(API_ENDPOINTS.places.restaurants, { params: { destination } }),
      ]);
      setSuggestions({
        attractions: attractions.data?.attractions || [],
        restaurants: restaurants.data?.restaurants || [],
      });
    } catch {
      setSuggestions({ attractions: [], restaurants: [] });
    } finally {
      setRefreshingPlaces(false);
    }
  };

  useEffect(() => {
    loadSavedTrips();
    const activeId = localStorage.getItem(ACTIVE_TRIP_KEY);
    if (!user || !activeId) return;
    (async () => {
      try {
        const { data } = await axios.get(API_ENDPOINTS.itinerary.base, {
          params: { tripId: activeId },
          headers: await authHeaders(),
        });
        if (data.success && data.itinerary) applyTrip(data.itinerary);
      } catch {
        localStorage.removeItem(ACTIVE_TRIP_KEY);
      }
    })();
    // Restore runs once on sign-in; including these helpers would refetch on every state update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const toggleInterest = (id) => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerateAIPlan = async () => {
    setPlanError('');
    setIsGenerating(true);
    try {
      const { data } = await axios.post(
        `${API_ENDPOINTS.itinerary.base}/generate`,
        {
          destination: selectedDestination,
          days: nights,
          startDate: checkInDate,
          interests: selectedInterests,
          locale: selectedLanguage,
          title: `${selectedDestination} getaway`,
        },
        { headers: await authHeaders() }
      );
      if (!data.success || !data.itinerary) {
        const message = data.message || 'Destination data is unavailable right now.';
        setPlanError(message);
        toast.error(message);
        return;
      }
      applyTrip(data.itinerary);
      loadPlaces(selectedDestination);
      loadSavedTrips();
      setPlannerStep(4);
      toast.success('Itinerary curated from verified places and saved.');
    } catch (error) {
      const message = error.response?.status === 401
        ? 'Sign in to save a personalized itinerary.'
        : 'Could not build the itinerary. Please try again.';
      setPlanError(message);
      toast.error(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!tripId) {
      toast.error('Generate a plan before saving changes.');
      return;
    }
    try {
      const { data } = await axios.put(
        `${API_ENDPOINTS.itinerary.base}/${tripId}`,
        { items: planItems },
        { headers: await authHeaders() }
      );
      if (data.success) {
        setPlanItems(data.itinerary?.items || planItems);
        toast.success('Itinerary updated.');
      } else {
        toast.error(data.message || 'Could not update itinerary.');
      }
    } catch {
      toast.error('Could not update itinerary.');
    }
  };

  const handleRemoveItem = async (item) => {
    if (tripId && item._id) {
      try {
        const { data } = await axios.delete(
          `${API_ENDPOINTS.itinerary.base}/${tripId}/items/${item._id}`,
          { headers: await authHeaders() }
        );
        if (data.success) {
          setPlanItems(data.itinerary?.items || []);
          return;
        }
      } catch {
        toast.error('Could not remove that stop.');
        return;
      }
    }
    setPlanItems((prev) => prev.filter((current) => current !== item));
  };

  const handleDeleteTrip = async (id) => {
    try {
      const { data } = await axios.delete(`${API_ENDPOINTS.itinerary.base}/${id}`, { headers: await authHeaders() });
      if (data.success) {
        if (id === tripId) {
          setTripId(null);
          setPlanItems([]);
          localStorage.removeItem(ACTIVE_TRIP_KEY);
        }
        loadSavedTrips();
        toast.success('Saved itinerary deleted.');
      }
    } catch {
      toast.error('Could not delete itinerary.');
    }
  };

  const handleLoadTrip = async (trip) => {
    try {
      const { data } = await axios.get(API_ENDPOINTS.itinerary.base, {
        params: { tripId: trip.tripId },
        headers: await authHeaders(),
      });
      if (data.success && data.itinerary) {
        applyTrip(data.itinerary);
        loadPlaces(data.itinerary.destination);
        setPlannerStep(4);
      } else {
        toast.error(data.message || 'Could not load itinerary.');
      }
    } catch {
      toast.error('Could not load itinerary.');
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-panel dark:bg-ink pt-28 pb-20">
      <div className="absolute inset-0 mesh-glow opacity-30 pointer-events-none" />

      <div className="relative mx-auto max-w-7xl px-4 md:px-8 lg:px-12">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <span className="luxury-kicker text-gold">AI-Powered Destination Architect</span>
          <h1 className="font-playfair text-3xl md:text-5xl font-bold text-black dark:text-white mt-2">
            Curate Your Bespoke Sanctuary Stay
          </h1>
          <p className="text-sm md:text-base text-black/60 dark:text-white/60 mt-3 leading-relaxed">
            Build a day-by-day itinerary from verified places, lock luxury direct rates,
            and preview your estimated journey budget.
          </p>

          <div className="mt-8 inline-flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-white dark:bg-ink border border-ivory dark:border-white/10 shadow-sm text-xs font-medium">
            {[
              { id: 1, label: '1. Destination' },
              { id: 2, label: '2. Preferences' },
              { id: 3, label: '3. Stay' },
              { id: 4, label: '4. Itinerary & Budget' },
            ].map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setPlannerStep(step.id)}
                className={`px-4 py-1.5 rounded-full transition-all ${
                  plannerStep === step.id
                    ? 'bg-gold text-on-accent shadow-xs'
                    : 'text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white'
                }`}
              >
                {step.label}
              </button>
            ))}
          </div>
        </div>

        {planError && (
          <div role="alert" className="mx-auto mb-6 flex max-w-4xl items-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> {planError}
          </div>
        )}

        {plannerStep === 1 && (
          <Motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-black dark:text-white">Choose Your Destination</h2>
                <p className="text-xs text-black/50 dark:text-white/50">
                  Select a featured luxury destination to begin tailored curation.
                </p>
              </div>
              <Button variant="primary" onClick={() => setPlannerStep(2)} disabled={!selectedDestination}>
                Next: Travel Dates <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
            <DestinationsGrid
              selected={selectedDestination}
              onSelect={(dest) => { setSelectedDestination(dest); setPlannerStep(2); }}
            />
          </Motion.div>
        )}

        {plannerStep === 2 && (
          <Motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="space-y-8 max-w-4xl mx-auto">
            <div className="p-8 rounded-3xl bg-white dark:bg-ink border border-ivory dark:border-white/10 shadow-sm space-y-6">
              <h2 className="font-playfair text-2xl font-bold text-black dark:text-white">
                Dates & Travel Preferences for {selectedDestination}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="trip-check-in" className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">Check-in Date</label>
                  <DatePicker
                    name="check-in"
                    value={checkInDate ? parseDate(checkInDate) : null}
                    minValue={today(getLocalTimeZone())}
                    onChange={(value) => {
                      setCheckInDate(value ? value.toString() : '');
                      const nextCheckOut = value ? value.add({ days: 1 }) : null;
                      setCheckOutDate(nextCheckOut ? nextCheckOut.toString() : '');
                    }}
                  >
                    <Label>Check-in Date</Label>
                    <DateField.Group fullWidth>
                      <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
                      <DateField.Suffix>
                        <DatePicker.Trigger>
                          <DatePicker.TriggerIndicator />
                        </DatePicker.Trigger>
                      </DateField.Suffix>
                    </DateField.Group>
                    <DatePicker.Popover>
                      <Calendar aria-label="Check-in date">
                        <Calendar.Header>
                          <Calendar.YearPickerTrigger>
                            <Calendar.YearPickerTriggerHeading />
                            <Calendar.YearPickerTriggerIndicator />
                          </Calendar.YearPickerTrigger>
                          <Calendar.NavButton slot="previous" />
                          <Calendar.NavButton slot="next" />
                        </Calendar.Header>
                        <Calendar.Grid>
                          <Calendar.GridHeader>
                            {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                          </Calendar.GridHeader>
                          <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
                        </Calendar.Grid>
                        <Calendar.YearPickerGrid>
                          <Calendar.YearPickerGridBody>
                            {({ year }) => <Calendar.YearPickerCell year={year} />}
                          </Calendar.YearPickerGridBody>
                        </Calendar.YearPickerGrid>
                      </Calendar>
                    </DatePicker.Popover>
                  </DatePicker>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="trip-check-out" className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">Check-out Date</label>
                  <DatePicker
                    name="check-out"
                    value={checkOutDate ? parseDate(checkOutDate) : null}
                    minValue={checkInDate ? parseDate(checkInDate).add({ days: 1 }) : today(getLocalTimeZone())}
                    onChange={(value) => setCheckOutDate(value ? value.toString() : '')}
                  >
                    <Label>Check-out Date</Label>
                    <DateField.Group fullWidth>
                      <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
                      <DateField.Suffix>
                        <DatePicker.Trigger>
                          <DatePicker.TriggerIndicator />
                        </DatePicker.Trigger>
                      </DateField.Suffix>
                    </DateField.Group>
                    <DatePicker.Popover>
                      <Calendar aria-label="Check-out date">
                        <Calendar.Header>
                          <Calendar.YearPickerTrigger>
                            <Calendar.YearPickerTriggerHeading />
                            <Calendar.YearPickerTriggerIndicator />
                          </Calendar.YearPickerTrigger>
                          <Calendar.NavButton slot="previous" />
                          <Calendar.NavButton slot="next" />
                        </Calendar.Header>
                        <Calendar.Grid>
                          <Calendar.GridHeader>
                            {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                          </Calendar.GridHeader>
                          <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
                        </Calendar.Grid>
                        <Calendar.YearPickerGrid>
                          <Calendar.YearPickerGridBody>
                            {({ year }) => <Calendar.YearPickerCell year={year} />}
                          </Calendar.YearPickerGridBody>
                        </Calendar.YearPickerGrid>
                      </Calendar>
                    </DatePicker.Popover>
                  </DatePicker>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="trip-guests" className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">Guests</label>
                  <select id="trip-guests" value={guestCount} onChange={(e) => setGuestCount(Number(e.target.value))} className="luxury-select">
                    {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} Traveler{n > 1 ? 's' : ''}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-black/5 dark:border-white/5">
                <p className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                  Select Travel Interests & Vibe
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {TRAVEL_INTERESTS.map((interest) => {
                    const Icon = interest.icon;
                    const isActive = selectedInterests.includes(interest.id);
                    return (
                      <button
                        key={interest.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => toggleInterest(interest.id)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-all ${
                          isActive ? 'bg-gold text-on-accent shadow-xs' : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" /><span>{interest.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-black/5 dark:border-white/5">
                <Button variant="ghost" onClick={() => setPlannerStep(1)}><ArrowLeft className="w-4 h-4 mr-1" /> Destination</Button>
                <Button variant="primary" onClick={() => setPlannerStep(3)}>Find Accommodations <ChevronRight className="w-4 h-4 ml-1" /></Button>
              </div>
            </div>
          </Motion.div>
        )}

        {plannerStep === 3 && (
          <Motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-4xl mx-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-black dark:text-white">
                  Available Luxury Properties in {selectedDestination}
                </h2>
                <p className="text-xs text-black/50 dark:text-white/50">Select your hotel anchor for {nights} nights.</p>
              </div>
              <Button variant="primary" loading={isGenerating} onClick={handleGenerateAIPlan}>
                <Sparkles className="w-4 h-4 mr-1.5 text-gold" /> Generate Complete Plan
              </Button>
            </div>
            <HotelPicker
              destination={selectedDestination}
              selectedHotel={selectedHotel}
              onSelect={(h) => setSelectedHotel(h)}
            />
            <div className="flex justify-between items-center pt-4">
              <Button variant="ghost" onClick={() => setPlannerStep(2)}><ArrowLeft className="w-4 h-4 mr-1" /> Preferences</Button>
              <Button variant="primary" loading={isGenerating} onClick={handleGenerateAIPlan}>
                Build AI Itinerary & Budget <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </Motion.div>
        )}

        {plannerStep === 4 && (
          <Motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 space-y-6">
                <div className="p-6 rounded-3xl bg-white dark:bg-ink border border-ivory dark:border-white/10 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <span className="luxury-kicker text-gold">Day-by-Day Experience</span>
                      <h2 className="font-playfair text-2xl font-bold text-black dark:text-white mt-1">
                        {selectedDestination} Itinerary ({nights} Nights)
                      </h2>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-xs px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 font-semibold">
                        Verified places
                      </span>
                      <Button variant="primary" onClick={handleSaveChanges}>
                        <Save className="w-4 h-4 mr-1.5" /> Save changes
                      </Button>
                    </div>
                  </div>

                  <ItineraryTimeline
                    checkIn={checkInDate}
                    checkOut={checkOutDate}
                    items={planItems}
                    onChange={setPlanItems}
                    onRemove={handleRemoveItem}
                    suggestions={suggestions}
                    onRefreshPlaces={() => loadPlaces(selectedDestination)}
                    refreshingPlaces={refreshingPlaces}
                  />
                </div>
              </div>

              <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                <div className="p-6 rounded-3xl bg-white dark:bg-ink border border-ivory dark:border-white/10 shadow-md space-y-4">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-gold" aria-hidden="true" />
                    <h3 className="font-playfair text-lg font-bold text-black dark:text-white">Estimated Journey Budget</h3>
                  </div>
                  <div className="space-y-3 text-xs pt-2">
                    {[
                      { label: `Lodging (${nights} nights · ${selectedHotel?.name || 'Selected Suite'})`, value: estimatedBudget.lodgingTotal },
                      { label: `Fine Dining & Culinary (${guestCount} guests)`, value: estimatedBudget.diningTotal },
                      { label: 'Curated Experiences & Passes', value: estimatedBudget.experiencesTotal },
                      { label: 'Local Premium Transit', value: estimatedBudget.transitEstimate },
                    ].map((row) => (
                      <div key={row.label} className="flex justify-between items-center py-2 border-b border-black/5 dark:border-white/5">
                        <span className="text-black/60 dark:text-white/60">{row.label}</span>
                        <span className="font-mono font-bold text-black dark:text-white">{formatPrice(row.value)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center pt-2">
                      <span className="font-bold text-sm text-black dark:text-white">Total Estimated Budget</span>
                      <span className="font-space text-xl font-bold text-gold">{formatPrice(estimatedBudget.grandBudget)}</span>
                    </div>
                  </div>
                  <div className="pt-3 space-y-2">
                    <Button variant="primary" className="w-full" onClick={() => navigate('/rooms')}>Book Accommodations Now</Button>
                    <Button variant="ghost" className="w-full text-xs" onClick={() => window.print()}>Print Travel Itinerary</Button>
                  </div>
                </div>

                {user && savedTrips.length > 0 && (
                  <div className="p-6 rounded-3xl bg-white dark:bg-ink border border-ivory dark:border-white/10 shadow-sm space-y-3">
                    <h3 className="flex items-center gap-2 font-playfair text-lg font-bold text-black dark:text-white">
                      <FolderOpen className="h-4 w-4 text-gold" aria-hidden="true" /> Saved itineraries
                    </h3>
                    {savedTrips.map((trip) => (
                      <div key={trip.tripId} className="flex items-center justify-between gap-2 rounded-xl bg-ivory/60 p-3 dark:bg-white/5">
                        <button type="button" onClick={() => handleLoadTrip(trip)} className="min-w-0 text-left">
                          <span className="block truncate text-sm font-medium text-black dark:text-white">{trip.title}</span>
                          <span className="block text-[11px] text-black/50 dark:text-white/50">{trip.destination || 'Destination'} · {trip.items?.length || 0} stops</span>
                        </button>
                        <button type="button" onClick={() => handleDeleteTrip(trip.tripId)} aria-label={`Delete ${trip.title}`} className="text-red-500">
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Motion.div>
        )}
      </div>
    </div>
  );
};

export default TripPlanner;
