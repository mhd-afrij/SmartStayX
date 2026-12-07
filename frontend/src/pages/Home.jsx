// Home — Streamlined guest landing page focused on discovery, trust, and booking conversion
import React, { useEffect } from "react";
import Hero from "../components/Hero";
import PopularDestinations from "../components/PopularDestinations";
import FeaturedDestination from "../components/FeaturedDestination";
import ExclusiveOffer from "../components/ExclusiveOffer";
import HotelIntroduction from "../components/HotelIntroduction";
import Testimonial from "../components/Testimonial";

const Home = () => {
  useEffect(() => {
    document.title = "SmartStayX — Luxury Stays & Seamless Booking";
  }, []);

  return (
    <>
      <Hero />
      <PopularDestinations />
      <FeaturedDestination />
      <ExclusiveOffer />
      <HotelIntroduction />
      <Testimonial />
    </>
  );
};

export default Home;
