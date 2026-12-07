import React from 'react';

const labelClass = 'block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted';

export const Input = ({
  label,
  id,
  error,
  helperText,
  icon: Icon,
  className = '',
  containerClassName = '',
  ...props
}) => {
  const describedBy = error ? `${id}-error` : helperText ? `${id}-help` : undefined;

  return (
    <div className={`w-full space-y-1.5 ${containerClassName}`}>
      {label && (
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {Icon && (
          <span className="pointer-events-none absolute left-3.5 text-muted" aria-hidden="true">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <input
          id={id}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={`luxury-input ${Icon ? 'pl-10' : 'pl-3.5'} pr-3.5 ${
            error ? '!border-[var(--danger)]' : ''
          } ${className}`}
          {...props}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-alert">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p id={`${id}-help`} className="text-xs text-muted">
          {helperText}
        </p>
      )}
    </div>
  );
};

export const Select = ({
  label,
  id,
  options = [],
  error,
  className = '',
  containerClassName = '',
  children,
  ...props
}) => (
  <div className={`w-full space-y-1.5 ${containerClassName}`}>
    {label && (
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
    )}
    <div className="relative flex items-center">
      <select
        id={id}
        aria-invalid={error ? 'true' : undefined}
        className={`luxury-select pr-10 ${error ? '!border-[var(--danger)]' : ''} ${className}`}
        {...props}
      >
        {options.length > 0
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      <span className="pointer-events-none absolute right-3.5 text-muted" aria-hidden="true">
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </span>
    </div>
    {error && <p className="text-xs font-medium text-alert">{error}</p>}
  </div>
);


