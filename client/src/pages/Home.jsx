// Home — Landing page composition, ordered to match the guest journey
import React, { useEffect } from 'react'
import Hero from '../components/Hero'
import HotelIntroduction from '../components/HotelIntroduction'
import StatsSection from '../components/StatsSection'
import FeaturedDestination from '../components/FeaturedDestination'
import ExperienceShowcase from '../components/ExperienceShowcase'
import { DiningSection, FacilitiesSection, LocationSection } from '../components/StayDetails'
import ExclusiveOffer from '../components/ExclusiveOffer'
import PopularDestinations from '../components/PopularDestinations'
import Testimonial from '../components/Testimonial'
import BlogPreviews from '../components/BlogPreviews'
import NewsLetter from '../components/NewsLetter'

// Home — Navbar and Footer live in App.jsx; this page holds the sections between them.
const Home = () => {
  useEffect(() => {
    document.title = 'SmartStayX — Discover Your Perfect Gateway Destination';
  }, []);

  return (
    <>
      <Hero />
      <HotelIntroduction />
      <StatsSection />
      <FeaturedDestination />
      <ExperienceShowcase />
      <DiningSection />
      <FacilitiesSection />
      <ExclusiveOffer />
      <PopularDestinations />
      <Testimonial />
      <BlogPreviews />
      <LocationSection />
      <NewsLetter />
    </>
  )
}

export default Home
