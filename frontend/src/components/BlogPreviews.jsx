import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import Title from './Title';
import { assets } from '../assets/assets';
import blogData from '../data/blogData';

// BlogPreviews — Text-led journal previews using the same article data as the Blog page
const BlogPreviews = () => {
  const previews = ['Maldives', 'Dubai', 'Bali'].map((destination) => ({ destination, ...blogData[destination] }));

  return (
    <section className="luxury-section">
      <div className="mx-auto max-w-7xl space-y-8">
        <Title
          align="left"
          kicker="From the Journal"
          title="Stories Behind the Stays"
          subtitle="Curated narratives from our most beloved destinations, written for the curious traveler."
        />

        <div className="grid gap-6 md:grid-cols-3">
          {previews.map((article, i) => (
            <motion.article
              key={article.destination}
              initial={false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
            >
              <Link
                to={`/blog?destination=${encodeURIComponent(article.destination)}`}
                className="group luxury-card flex h-full flex-col gap-4 p-6"
              >
                <span className="luxury-kicker text-[0.62rem]">{article.destination}</span>
                <h3 className="font-playfair text-xl leading-snug text-adaptive transition-colors group-hover:text-gold">
                  {article.title}
                </h3>
                <p className="line-clamp-4 text-sm text-adaptive/60">{article.intro}</p>
                <div className="mt-auto flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-adaptive">
                  <span>Read article</span>
                  <img src={assets.arrowIcon} alt="arrow" className="w-3.5" />
                </div>
              </Link>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default BlogPreviews;
