import React from 'react';
import { motion } from 'framer-motion';

export const KpiCard = ({
  title,
  value,
  subtitle,
  change,
  changeType = 'positive',
  icon: Icon,
  className = '',
  loading = false,
}) => {
  if (loading) {
    return (
      <div className={`bento-card p-6 animate-pulse ${className}`}>
        <div className="h-4 w-24 bg-black/10 dark:bg-white/10 rounded mb-4" />
        <div className="h-8 w-32 bg-black/10 dark:bg-white/10 rounded mb-2" />
        <div className="h-3 w-20 bg-black/10 dark:bg-white/10 rounded" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`bento-card p-6 flex flex-col justify-between ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-black/60 dark:text-white/60">
            {title}
          </p>
          <h3 className="text-2xl md:text-3xl font-bold tracking-tight text-black dark:text-white mt-1">
            {value}
          </h3>
        </div>
        {Icon && (
          <div className="p-3 rounded-2xl bg-[#163B2C]/10 text-[#163B2C] dark:bg-[#C49A47]/15 dark:text-[#C49A47] shrink-0">
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {(subtitle || change !== undefined) && (
        <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 flex items-center justify-between text-xs">
          {change !== undefined && (
            <span
              className={`font-semibold inline-flex items-center gap-1 ${
                changeType === 'positive'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : changeType === 'negative'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-black/60 dark:text-white/60'
              }`}
            >
              {changeType === 'positive' && '↑ '}
              {changeType === 'negative' && '↓ '}
              {change}
            </span>
          )}
          {subtitle && (
            <span className="text-black/50 dark:text-white/50">{subtitle}</span>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default KpiCard;
