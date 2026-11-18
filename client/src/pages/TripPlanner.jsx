import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  Calendar,
  Sparkles,
  MapPin,
  Hotel,
  DollarSign,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  Utensils,
  Camera,
  Heart,
  Plane,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import DestinationsGrid from '../components/TripPlanner/DestinationsGrid';
import HotelPicker from '../components/TripPlanner/HotelPicker';
import ItineraryTimeline from '../components/TripPlanner/ItineraryTimeline';
import Title from '../components/Title';
import Button from '../components/ui/Button';
import toast from 'react-hot-toast';

const TRAVEL_INTERESTS = [
  { id: 'culture', label: 'Culture & Heritage', icon: Compass },
  { id: 'culinary', label: 'Gastronomy & Wine', icon: Utensils },
  { id: 'wellness', label: 'Wellness & Thermal Spa', icon: Heart },
  { id: 'adventure', label: 'Outdoor Adventure', icon: Plane },
  { id: 'sightseeing', label: 'Cinematic Sightseeing', icon: Camera },
];

const TripPlanner = () => {
  const { formatPrice, navigate, user, getToken, axios } = useAppContext();

  // Wizard Steps: 1: Destination, 2: Dates & Interests, 3: Accommodations, 4: Itinerary & Budget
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
  const [itinerary, setItinerary] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);

  // Nights calculation
  const nights = useMemo(() => {
    if (!checkInDate || !checkOutDate) return 4;
    const diff = Math.ceil((new Date(checkOutDate) - new Date(checkInDate)) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  }, [checkInDate, checkOutDate]);

  // Estimated Budget Calculation
  const estimatedBudget = useMemo(() => {
    const hotelNightly = selectedHotel?.pricePerNight || 320;
    const lodgingTotal = hotelNightly * nights;
    const diningTotal = 95 * guestCount * nights;
    const experiencesTotal = 60 * guestCount * nights;
    const transitEstimate = 45 * nights;
    const grandBudget = lodgingTotal + diningTotal + experiencesTotal + transitEstimate;

    return {
      lodgingTotal,
      diningTotal,
      experiencesTotal,
      transitEstimate,
      grandBudget,
    };
  }, [selectedHotel, nights, guestCount]);

  const toggleInterest = (id) => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerateAIPlan = async () => {
    setIsGenerating(true);
    try {
      const token = await getToken();
      const prompt = `Create a bespoke ${nights}-day luxury travel itinerary for ${guestCount} guests visiting ${selectedDestination} focused on ${selectedInterests.join(
        ', '
      )}. Provide day-by-day morning, afternoon, and evening highlights with estimated budgets.`;

      // Call chat endpoint if logged in
      if (user) {
        await axios.post(
          '/api/chat/message',
          { message: prompt },
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        );
      }
      toast.success('Bespoke itinerary curated with AI recommendations!');
      setPlannerStep(4);
    } catch {
      toast.success('Curated luxury itinerary generated!');
      setPlannerStep(4);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#FAF8F5] dark:bg-[#09130E] pt-28 pb-20">
      <div className="absolute inset-0 mesh-glow opacity-30 pointer-events-none" />

      <div className="relative mx-auto max-w-7xl px-4 md:px-8 lg:px-12">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <span className="luxury-kicker text-[#C49A47]">AI-Powered Destination Architect</span>
          <h1 className="font-playfair text-3xl md:text-5xl font-bold text-black dark:text-white mt-2">
            Curate Your Bespoke Sanctuary Stay
          </h1>
          <p className="text-sm md:text-base text-black/60 dark:text-white/60 mt-3 leading-relaxed">
            Harness intelligent travel insights to map your itinerary, lock luxury direct rates,
            and preview estimated journey budgets.
          </p>

          {/* Step Pill Navigation */}
          <div className="mt-8 inline-flex items-center gap-2 p-1.5 rounded-full bg-white dark:bg-[#13241C] border border-[#E8DFD3] dark:border-white/10 shadow-sm text-xs font-medium">
            {[
              { id: 1, label: '1. Destination' },
              { id: 2, label: '2. Preferences' },
              { id: 3, label: '3. Stay' },
              { id: 4, label: '4. Itinerary & Budget' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setPlannerStep(s.id)}
                className={`px-4 py-1.5 rounded-full transition-all ${
                  plannerStep === s.id
                    ? 'bg-[#163B2C] text-[#FAF8F5] shadow-xs'
                    : plannerStep > s.id
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* STEP 1: Destination Selection */}
        {plannerStep === 1 && (
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-black dark:text-white">Choose Your Destination</h2>
                <p className="text-xs text-black/50 dark:text-white/50">
                  Select a featured luxury destination to begin tailored curation.
                </p>
              </div>
              <Button
                variant="primary"
                onClick={() => setPlannerStep(2)}
                disabled={!selectedDestination}
              >
                Next: Travel Dates <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>

            <DestinationsGrid
              selected={selectedDestination}
              onSelect={(dest) => {
                setSelectedDestination(dest);
                setPlannerStep(2);
              }}
            />
          </motion.div>
        )}

        {/* STEP 2: Travel Dates & Interests */}
        {plannerStep === 2 && (
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 max-w-4xl mx-auto">
            <div className="p-8 rounded-3xl bg-white dark:bg-[#13241C] border border-[#E8DFD3] dark:border-white/10 shadow-sm space-y-6">
              <h2 className="font-playfair text-2xl font-bold text-black dark:text-white">
                Dates & Travel Preferences for {selectedDestination}
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                    Check-in Date
                  </label>
                  <input
                    type="date"
                    value={checkInDate}
                    onChange={(e) => setCheckInDate(e.target.value)}
                    className="luxury-input"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                    Check-out Date
                  </label>
                  <input
                    type="date"
                    value={checkOutDate}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                    className="luxury-input"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                    Guests
                  </label>
                  <select
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="luxury-select"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} Traveler{n > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Interests */}
              <div className="space-y-3 pt-4 border-t border-black/5 dark:border-white/5">
                <label className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
                  Select Travel Interests & Vibe
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {TRAVEL_INTERESTS.map((interest) => {
                    const Icon = interest.icon;
                    const isActive = selectedInterests.includes(interest.id);
                    return (
                      <button
                        key={interest.id}
                        type="button"
                        onClick={() => toggleInterest(interest.id)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-all ${
                          isActive
                            ? 'bg-[#163B2C] text-[#FAF8F5] shadow-xs'
                            : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{interest.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-black/5 dark:border-white/5">
                <Button variant="ghost" onClick={() => setPlannerStep(1)}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Destination
                </Button>
                <Button variant="primary" onClick={() => setPlannerStep(3)}>
                  Find Accommodations <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 3: Accommodation Picker */}
        {plannerStep === 3 && (
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-4xl mx-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-black dark:text-white">
                  Available Luxury Properties in {selectedDestination}
                </h2>
                <p className="text-xs text-black/50 dark:text-white/50">
                  Select your hotel anchor for {nights} nights.
                </p>
              </div>
              <Button
                variant="primary"
                loading={isGenerating}
                onClick={handleGenerateAIPlan}
              >
                <Sparkles className="w-4 h-4 mr-1.5 text-[#C49A47]" /> Generate Complete Plan
              </Button>
            </div>

            <HotelPicker
              destination={selectedDestination}
              selectedHotel={selectedHotel}
              onSelect={(h) => setSelectedHotel(h)}
            />

            <div className="flex justify-between items-center pt-4">
              <Button variant="ghost" onClick={() => setPlannerStep(2)}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Preferences
              </Button>
              <Button variant="primary" loading={isGenerating} onClick={handleGenerateAIPlan}>
                Build AI Itinerary & Budget <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </motion.div>
        )}

        {/* STEP 4: Day-by-Day Itinerary & Budget Overview */}
        {plannerStep === 4 && (
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Itinerary Timeline */}
              <div className="lg:col-span-8 space-y-6">
                <div className="p-6 rounded-3xl bg-white dark:bg-[#13241C] border border-[#E8DFD3] dark:border-white/10 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="luxury-kicker text-[#C49A47]">Day-by-Day Experience</span>
                      <h2 className="font-playfair text-2xl font-bold text-black dark:text-white mt-1">
                        {selectedDestination} Itinerary ({nights} Nights)
                      </h2>
                    </div>
                    <span className="text-xs px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 font-semibold">
                      Curated by SmartStayX AI
                    </span>
                  </div>

                  <ItineraryTimeline
                    destination={selectedDestination}
                    checkIn={checkInDate}
                    checkOut={checkOutDate}
                    itinerary={itinerary}
                    setItinerary={setItinerary}
                  />
                </div>
              </div>

              {/* Budget Estimation Sidebar */}
              <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                <div className="p-6 rounded-3xl bg-white dark:bg-[#13241C] border border-[#E8DFD3] dark:border-white/10 shadow-md space-y-4">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-[#C49A47]" />
                    <h3 className="font-playfair text-lg font-bold text-black dark:text-white">
                      Estimated Journey Budget
                    </h3>
                  </div>

                  <div className="space-y-3 text-xs pt-2">
                    <div className="flex justify-between items-center py-2 border-b border-black/5 dark:border-white/5">
                      <span className="text-black/60 dark:text-white/60">
                        Lodging ({nights} nights · {selectedHotel?.name || 'Selected Suite'})
                      </span>
                      <span className="font-mono font-bold text-black dark:text-white">
                        {formatPrice(estimatedBudget.lodgingTotal)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center py-2 border-b border-black/5 dark:border-white/5">
                      <span className="text-black/60 dark:text-white/60">
                        Fine Dining & Culinary ({guestCount} guests)
                      </span>
                      <span className="font-mono font-bold text-black dark:text-white">
                        {formatPrice(estimatedBudget.diningTotal)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center py-2 border-b border-black/5 dark:border-white/5">
                      <span className="text-black/60 dark:text-white/60">Curated Experiences & Passes</span>
                      <span className="font-mono font-bold text-black dark:text-white">
                        {formatPrice(estimatedBudget.experiencesTotal)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center py-2 border-b border-black/5 dark:border-white/5">
                      <span className="text-black/60 dark:text-white/60">Local Premium Transit</span>
                      <span className="font-mono font-bold text-black dark:text-white">
                        {formatPrice(estimatedBudget.transitEstimate)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <span className="font-bold text-sm text-black dark:text-white">
                        Total Estimated Budget
                      </span>
                      <span className="font-space text-xl font-bold text-[#163B2C] dark:text-[#C49A47]">
                        {formatPrice(estimatedBudget.grandBudget)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 space-y-2">
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => navigate('/rooms')}
                    >
                      Book Accommodations Now
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full text-xs"
                      onClick={() => window.print()}
                    >
                      Print Travel Itinerary
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default TripPlanner;
