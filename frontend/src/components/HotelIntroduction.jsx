import React from 'react'
import { Link } from 'react-router-dom'
import Title from './Title'

// HotelIntroduction — Brand introduction using the existing About page story and local hero frame
const HotelIntroduction = () => {
  return (
    <section className="luxury-section pt-0">
      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="aspect-[4/3] overflow-hidden rounded-[26px] border border-white/10">
          <img
            src={`${import.meta.env.BASE_URL}frames/frame-001.webp`}
            alt="Aerial view of a luxury resort"
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="space-y-5">
          <Title
            align="left"
            kicker="Welcome to SmartStayX"
            title="Thoughtful stays, shaped around you"
            subtitle="SmartStayX curates exceptional stays with a focus on design, service, and local discovery. We partner with independent boutique hotels to deliver personalized experiences for every traveler."
          />
          <p className="luxury-copy">
            Our mission is to create memorable journeys by connecting guests with thoughtful properties and genuine hospitality.
          </p>
          <Link to="/about" className="ghost-button inline-flex px-6 py-3 text-sm uppercase tracking-[0.18em]">
            Read our story
          </Link>
        </div>
      </div>
    </section>
  )
}

export default HotelIntroduction
