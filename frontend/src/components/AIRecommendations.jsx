import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import Title from './Title'
import { assets } from '../assets/assets'
import { useAppContext } from '../context/useAppContext'

// AIRecommendations — personalised rooms from the recommendation API, curated picks for guests.
const AIRecommendations = () => {
  const { rooms: allRooms, user, getToken, axios, formatPrice } = useAppContext()
  const [picks, setPicks] = useState([])
  const [personalised, setPersonalised] = useState(false)

  useEffect(() => {
    let active = true
    const fallback = () => {
      if (!active) return
      setPicks(allRooms.slice(0, 3))
      setPersonalised(false)
    }

    if (!user) {
      fallback()
      return () => { active = false }
    }

    ;(async () => {
      try {
        const token = await getToken()
        const { data } = await axios.get('/api/recommendations/user', {
          params: { limit: 3 },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!active) return
        if (data?.success && data.rooms?.length) {
          setPicks(data.rooms.slice(0, 3))
          setPersonalised(true)
        } else {
          fallback()
        }
      } catch {
        fallback()
      }
    })()

    return () => { active = false }
  }, [user, allRooms, axios, getToken])

  return (
    <section id="recommendations" className="luxury-section">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <Title
            align="left"
            kicker={personalised ? 'Personalised for you' : 'AI-curated picks'}
            title="Recommendations that fit your stay"
            subtitle={
              personalised
                ? 'Ranked from your past stays, preferred cities, amenities, and guest ratings.'
                : 'Sign in to unlock recommendations ranked around your previous stays and searches.'
            }
          />
          <Link to="/rooms" className="ghost-button shrink-0 px-6 py-3 text-sm">
            Browse all stays
          </Link>
        </div>

        {picks.length === 0 ? (
          <p className="luxury-copy">Recommendations appear once rooms are available.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((room, index) => (
              <motion.article
                key={room._id}
                initial={false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.06 }}
                className="luxury-card flex flex-col overflow-hidden"
              >
                <Link
                  to={`/rooms/${room._id}`}
                  onClick={() => window.scrollTo(0, 0)}
                  className="block aspect-[4/3] overflow-hidden"
                >
                  <img
                    src={room.images?.[0] || assets.placeholderImage}
                    alt={room.roomType || 'Room'}
                    width={400}
                    height={300}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </Link>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <span className="rounded-full border border-[var(--color-gold)]/30 bg-[var(--color-gold)]/10 px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.14em] text-[var(--color-gold)]">
                    {room.recommendationReason?.[0] || 'Guest favourite'}
                  </span>
                  <h3 className="font-playfair text-xl text-[var(--color-text)]">{room.roomType || 'Room'}</h3>
                  <p className="text-sm text-[var(--color-text-muted)]">
                    {room.hotel?.name || room.hotelName || 'SmartStayX stay'}
                    {room.hotel?.city || room.hotelCity ? ` · ${room.hotel?.city || room.hotelCity}` : ''}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--color-border)]/40 pt-4">
                    <p className="text-sm font-semibold text-[var(--color-gold)]">
                      {formatPrice(room.pricePerNight)}
                      <span className="ml-1 text-xs font-normal text-[var(--color-text-muted)]">/night</span>
                    </p>
                    <Link to={`/rooms/${room._id}`} className="gold-button px-4 py-2 text-[0.65rem]">
                      View room
                    </Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export default AIRecommendations
