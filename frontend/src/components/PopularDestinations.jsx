import React from 'react';
import Title from './Title';
import { useAppContext } from '../context/AppContext';
import popularDestinations from '../data/popularDestinations';
import FlexCarousel from './ui/FlexCarousel';

const carouselItems = popularDestinations.map(destination => ({
  src: destination.image,
  alt: `${destination.name} destination`,
  title: destination.name,
  subtitle: `${destination.hotels} · ${destination.temp}`
}));

// PopularDestinations — Curated destinations presented in a WebGL flex carousel
const PopularDestinations = () => {
  const { navigate } = useAppContext();

  return (
    <section id="popular-destinations" className="luxury-section">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-8">
          <Title
            align="left"
            kicker="Experience Gallery"
            title="One gallery, every destination"
            subtitle="A single curated view of the places behind our stays — the imagery that once filled separate gallery and social grids."
          />

          <div className="h-[420px] w-full md:h-[560px]">
            <FlexCarousel
              items={carouselItems}
              preset="liquid"
              intro="rise"
              cardHeight={0.5}
              gap={12}
              radius={24}
              squeeze={0.2}
              focusOnClick
              captions
              captureWheel={false}
              onSelect={(index, item) => navigate(`/blog?destination=${encodeURIComponent(item.title)}`)}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default PopularDestinations;
