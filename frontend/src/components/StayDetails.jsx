// StayDetails — Dining, amenities and location sections built only from existing datasets/API data
import React from 'react'
import Title from './Title'
import { facilityIcons } from '../assets/assets'
import destinationsData from '../data/tripPlanner/destinationsData'
import { useAppContext } from '../context/AppContext'

// DiningSection — Restaurant notes from the trip-planner destination dataset
export const DiningSection = () => {
  const dining = destinationsData.filter((destination) => destination.restaurants?.length).slice(0, 4)

  return (
    <section id="dining" className="luxury-section">
      <div className="mx-auto max-w-7xl space-y-8">
        <Title
          align="left"
          kicker="Dining"
          title="Restaurants worth travelling for"
          subtitle="A taste of the dining already curated into our destination itineraries."
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {dining.map((destination) => (
            <article key={destination.name} className="luxury-card flex flex-col gap-3 p-6">
              <h3 className="font-playfair text-xl text-adaptive">{destination.name}</h3>
              <ul className="space-y-3 text-sm text-adaptive/70">
                {destination.restaurants.map((restaurant) => (
                  <li key={restaurant.name}>
                    <span className="block font-semibold text-adaptive">{restaurant.name}</span>
                    <span className="block text-xs leading-5">{restaurant.desc}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

// FacilitiesSection — Amenity chips aggregated from real rooms returned by the API
export const FacilitiesSection = () => {
  const { rooms } = useAppContext()
  const amenities = [...new Set((rooms || []).flatMap((room) => room.amenities || []))].slice(0, 10)

  return (
    <section id="facilities" className="luxury-section">
      <div className="mx-auto max-w-7xl space-y-8">
        <Title
          align="left"
          kicker="Facilities & Amenities"
          title="The details that make a stay effortless"
          subtitle="Amenities shown here come from the rooms currently available on SmartStayX."
        />
        {amenities.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            {amenities.map((amenity) => (
              <span key={amenity} className="luxury-card inline-flex items-center gap-2 px-5 py-3 text-sm text-adaptive">
                {facilityIcons[amenity] && (
                  <img src={facilityIcons[amenity]} alt="" className="h-5 w-5 object-contain" loading="lazy" />
                )}
                {amenity}
              </span>
            ))}
          </div>
        ) : (
          <p className="luxury-copy">Room amenities are listed on each room page.</p>
        )}
      </div>
    </section>
  )
}

// LocationSection — Nearby attractions from the same destination dataset used by the trip planner
export const LocationSection = () => {
  const locations = destinationsData.slice(0, 3)

  return (
    <section id="location" className="luxury-section">
      <div className="mx-auto max-w-7xl space-y-8">
        <Title
          align="left"
          kicker="Location"
          title="Step outside into the city"
          subtitle="Nearby attractions curated for the destinations in our trip planner."
        />
        <div className="grid gap-5 md:grid-cols-3">
          {locations.map((destination) => (
            <article key={destination.name} className="luxury-card p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="font-playfair text-xl text-adaptive">{destination.name}</h3>
                <span className="luxury-kicker text-[0.62rem]">{destination.continent}</span>
              </div>
              <ul className="space-y-3 text-sm text-adaptive/70">
                {destination.attractions.map((attraction) => (
                  <li key={attraction.name}>
                    <span className="block font-semibold text-adaptive">{attraction.name}</span>
                    <span className="block text-xs leading-5">{attraction.desc}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
