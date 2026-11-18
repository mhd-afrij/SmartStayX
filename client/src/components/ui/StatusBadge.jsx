import React from 'react';

export const StatusBadge = ({ status = 'pending', label, size = 'sm', className = '' }) => {
  const norm = String(status).toLowerCase().replace(/\s+/g, '_');

  const configs = {
    pending: {
      bg: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30',
      dot: 'bg-amber-500',
      text: 'Pending',
    },
    confirmed: {
      bg: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
      dot: 'bg-emerald-500',
      text: 'Confirmed',
    },
    checked_in: {
      bg: 'bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/30',
      dot: 'bg-blue-500',
      text: 'Checked In',
    },
    in_house: {
      bg: 'bg-indigo-500/10 text-indigo-800 dark:text-indigo-300 border-indigo-500/30',
      dot: 'bg-indigo-500',
      text: 'In House',
    },
    checked_out: {
      bg: 'bg-stone-500/10 text-stone-800 dark:text-stone-300 border-stone-500/30',
      dot: 'bg-stone-400',
      text: 'Checked Out',
    },
    completed: {
      bg: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
      dot: 'bg-emerald-500',
      text: 'Completed',
    },
    cancelled: {
      bg: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/30',
      dot: 'bg-rose-500',
      text: 'Cancelled',
    },
    expired: {
      bg: 'bg-gray-500/10 text-gray-700 dark:text-gray-400 border-gray-500/30',
      dot: 'bg-gray-400',
      text: 'Expired',
    },
    paid: {
      bg: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
      dot: 'bg-emerald-500',
      text: 'Paid',
    },
    unpaid: {
      bg: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/30',
      dot: 'bg-rose-500',
      text: 'Unpaid',
    },
    // Housekeeping statuses
    dirty: {
      bg: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/30',
      dot: 'bg-rose-500',
      text: 'Dirty',
    },
    cleaning: {
      bg: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30',
      dot: 'bg-amber-500 animate-pulse',
      text: 'Cleaning',
    },
    inspected: {
      bg: 'bg-cyan-500/10 text-cyan-800 dark:text-cyan-300 border-cyan-500/30',
      dot: 'bg-cyan-500',
      text: 'Inspected',
    },
    ready: {
      bg: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
      dot: 'bg-emerald-500',
      text: 'Ready',
    },
    maintenance: {
      bg: 'bg-purple-500/10 text-purple-800 dark:text-purple-300 border-purple-500/30',
      dot: 'bg-purple-500',
      text: 'Maintenance',
    },
  };

  const current = configs[norm] || {
    bg: 'bg-stone-500/10 text-stone-800 dark:text-stone-300 border-stone-500/30',
    dot: 'bg-stone-400',
    text: status,
  };

  const sizeClasses = {
    xs: 'text-[10px] px-2 py-0.5 gap-1',
    sm: 'text-xs px-2.5 py-1 gap-1.5',
    md: 'text-sm px-3.5 py-1.5 gap-2',
  };

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${current.bg} ${sizeClasses[size] || sizeClasses.sm} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${current.dot}`} />
      <span>{label || current.text}</span>
    </span>
  );
};

export default StatusBadge;
