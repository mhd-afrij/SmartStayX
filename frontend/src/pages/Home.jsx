// Home — Streamlined guest landing page focused on discovery, trust, and booking conversion
import React, { useEffect } from "react";
import Hero from "../components/Hero";
import FeaturedDestination from "../components/FeaturedDestination";
import ExploreWorldSection from "../components/ExploreWorldSection";
import ExclusiveOffer from "../components/ExclusiveOffer";
import HotelIntroduction from "../components/HotelIntroduction";
import Testimonial from "../components/Testimonial";
import PopularDestinations from "../components/PopularDestinations";
import HotelTypesSection from "../components/HotelTypesSection";
import ExperiencesSection from "../components/ExperiencesSection";
import TripPlannerPromo from "../components/TripPlannerPromo";
import HowItWorksSection from "../components/HowItWorksSection";
import WhyChooseSection from "../components/WhyChooseSection";
import FaqSection from "../components/FaqSection";
import FinalBookingCta from "../components/FinalBookingCta";

const Home = () => {
  useEffect(() => {
    document.title = "SmartStayX — Luxury Stays & Seamless Booking";
  }, []);

  return (
    <div className="w-full overflow-x-hidden bg-[var(--bg)] text-[var(--text)]">
      <Hero />
      <FeaturedDestination />
      <PopularDestinations />
      <HotelTypesSection />
      <ExploreWorldSection />
      <ExclusiveOffer />
      <ExperiencesSection />
      <TripPlannerPromo />
      <HowItWorksSection />
      <WhyChooseSection />
      <HotelIntroduction />
      <Testimonial />
      <FaqSection />
      <FinalBookingCta />
    </div>
  );
};

export default Home;
