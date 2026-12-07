import React from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import Button from './Button';

// EmptyState — neutral placeholder when a list or result set has no content.
export const EmptyState = ({ title = 'Nothing here yet', description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-panel px-6 py-12 text-center">
    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-sunken text-muted">
      <Inbox className="h-5 w-5" aria-hidden="true" />
    </span>
    <h3 className="font-body text-base font-semibold text-adaptive">{title}</h3>
    {description && <p className="max-w-md text-sm leading-6 text-muted">{description}</p>}
    {actionLabel && (
      <Button variant="secondary" size="sm" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </div>
);

// ErrorState — recoverable failure surface that never exposes raw errors.
export const ErrorState = ({ title = 'Something went wrong', description, onRetry }) => (
  <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-line bg-panel px-6 py-12 text-center">
    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-alert/30 bg-alert/10 text-alert">
      <AlertTriangle className="h-5 w-5" aria-hidden="true" />
    </span>
    <h3 className="font-body text-base font-semibold text-adaptive">{title}</h3>
    <p className="max-w-md text-sm leading-6 text-muted">
      {description || 'Please try again. If the problem persists, contact support.'}
    </p>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);
