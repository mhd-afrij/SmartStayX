import React from 'react';

// SectionCard — bordered surface with an optional title row. No nested cards.
const SectionCard = ({
  title,
  description,
  action,
  children,
  className = '',
  bodyClassName = 'p-5',
}) => (
  <section className={`rounded-xl border border-line bg-panel ${className}`}>
    {(title || action) && (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          {title && (
            <h2 className="text-[15px] font-semibold leading-6 tracking-tight text-adaptive">
              {title}
            </h2>
          )}
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
        {action}
      </div>
    )}
    <div className={bodyClassName}>{children}</div>
  </section>
);

export default SectionCard;
