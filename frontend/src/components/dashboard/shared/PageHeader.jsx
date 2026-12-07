import React from 'react';

// PageHeader — the single page-title block for the owner console.
const PageHeader = ({ title, description, actions, children, className = '' }) => (
  <header className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${className}`}>
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold leading-tight tracking-tight text-adaptive">{title}</h1>
      {description && (
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">{description}</p>
      )}
      {children}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

export default PageHeader;
