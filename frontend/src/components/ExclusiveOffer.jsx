import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { assets } from '../assets/assets'
import Title from './Title'
import { useAppContext } from '../context/AppContext'

// ExclusiveOffer — Live packages from the offers API, linked to their real room
const ExclusiveOffer = () => {
    const { offers, rooms } = useAppContext();
    const offerList = offers || [];

    const formatExpiry = (value) => {
        if (!value) return 'Limited time';
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime())
            ? value
            : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    };

    const roomFor = (offer) => {
        const roomId = offer.room?._id || offer.room;
        return rooms.find((room) => room._id === roomId) || null;
    };

    return (
        <section id="offers" className="luxury-section">
            <div className="mx-auto max-w-7xl">
                <div className="flex flex-col md:flex-row items-end justify-between gap-4 mb-10">
                    <Title
                        align="left"
                        kicker="Limited Edition"
                        title="Exclusive Offers & Packages"
                        subtitle="Active packages from our hotel partners, applied to the room they belong to."
                    />
                    <Link to="/rooms" className="ghost-button px-6 py-3 text-sm uppercase tracking-[0.18em] flex-shrink-0">
                        Browse all rooms
                        <img src={assets.arrowIcon} alt="arrow" className="w-3.5" />
                    </Link>
                </div>

                {offerList.length === 0 ? (
                    <p className="luxury-copy">No active offers right now — check back soon.</p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {offerList.map((offer, index) => {
                            const room = roomFor(offer);
                            const image = offer.image || room?.images?.[0];
                            const roomId = room?._id || offer.room?._id || offer.room;

                            return (
                                <motion.article
                                    key={offer._id || offer.title}
                                    initial={false}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    transition={{ duration: 0.5, delay: index * 0.08 }}
                                    className="group relative flex min-h-[22rem] flex-col justify-end overflow-hidden rounded-[28px] border border-white/10"
                                >
                                    {image ? (
                                        <img src={image} alt={offer.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                                    ) : (
                                        <div className="absolute inset-0 bg-ink" />
                                    )}
                                    <div className="absolute inset-0 image-scrim" />

                                    <div className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/60 px-3 py-1 text-[0.68rem] uppercase tracking-[0.22em] text-ivory backdrop-blur-xl font-semibold">
                                        {offer.discountPercent}% off
                                    </div>

                                    <div className="relative p-6 md:p-7">
                                        <p className="font-playfair text-2xl text-white md:text-3xl">{offer.title}</p>
                                        <p className="mt-2 text-sm text-white/70">{offer.description}</p>
                                        <p className="mt-2 text-xs text-white/50">Expires {formatExpiry(offer.expiryDate)}</p>

                                        <Link
                                            to={roomId ? `/rooms/${roomId}` : '/rooms'}
                                            onClick={() => window.scrollTo(0, 0)}
                                            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-ivory transition-all hover:gap-3"
                                        >
                                            View room
                                            <img src={assets.arrowIcon} alt="arrow" className="w-3.5" />
                                        </Link>
                                    </div>
                                </motion.article>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    )
}

export default ExclusiveOffer
