import React from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import Button from './Button';

// EmptyState — neutral placeholder when a list or result set has no content.
export const EmptyState = ({ title = 'Nothing here yet', description, actionLabel, onAction }) => (
  <div className="luxury-card flex flex-col items-center gap-3 px-6 py-12 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface text-gold">
      <Inbox className="h-5 w-5" aria-hidden="true" />
    </span>
    <h3 className="font-playfair text-xl text-adaptive">{title}</h3>
    {description && <p className="max-w-md text-sm text-adaptive/60">{description}</p>}
    {actionLabel && <Button variant="outline" onClick={onAction}>{actionLabel}</Button>}
  </div>
);

// ErrorState — recoverable failure surface that never exposes raw errors.
export const ErrorState = ({ title = 'Something went wrong', description, onRetry }) => (
  <div role="alert" className="luxury-card flex flex-col items-center gap-3 px-6 py-12 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-alert/30 bg-alert/10 text-alert">
      <AlertTriangle className="h-5 w-5" aria-hidden="true" />
    </span>
    <h3 className="font-playfair text-xl text-adaptive">{title}</h3>
    <p className="max-w-md text-sm text-adaptive/60">
      {description || 'Please try again. If the problem persists, contact support.'}
    </p>
    {onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>}
  </div>
);
