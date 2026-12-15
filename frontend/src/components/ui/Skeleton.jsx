import React from 'react';

// Official shadcn/ui-aligned Skeleton primitive using SmartStayX design tokens.
// Respects prefers-reduced-motion via motion-safe:animate-pulse.
export const Skeleton = ({ className = '', ...props }) => (
  <div
    data-slot="skeleton"
    aria-hidden="true"
    className={`rounded-md bg-[var(--surface-sunken)] motion-safe:animate-pulse ${className}`}
    {...props}
  />
);

export default Skeleton;
