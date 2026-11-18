import React from 'react';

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
  return (
    <div className={`space-y-1.5 w-full ${containerClassName}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-3.5 pointer-events-none text-black/40 dark:text-white/40">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <input
          id={id}
          className={`luxury-input ${Icon ? 'pl-10' : 'pl-4'} pr-4 ${error ? '!border-[#B3261E] focus:!ring-[#B3261E]/20' : ''} ${className}`}
          {...props}
        />
      </div>
      {error && <p className="text-xs text-[#B3261E] font-medium">{error}</p>}
      {helperText && !error && <p className="text-xs text-black/50 dark:text-white/50">{helperText}</p>}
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
}) => {
  return (
    <div className={`space-y-1.5 w-full ${containerClassName}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold tracking-wider uppercase text-black/70 dark:text-white/70">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <select
          id={id}
          className={`luxury-select pr-10 ${error ? '!border-[#B3261E]' : ''} ${className}`}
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
        <div className="absolute right-3.5 pointer-events-none text-black/40 dark:text-white/40">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>
      {error && <p className="text-xs text-[#B3261E] font-medium">{error}</p>}
    </div>
  );
};

export default Input;
