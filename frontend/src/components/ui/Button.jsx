import React from 'react';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  icon: Icon,
  type = 'button',
  onClick,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-offset-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variantClasses = {
    primary:
      'bg-gold hover:bg-[var(--accent-hover)] text-on-accent shadow-md hover:shadow-lg focus-visible:ring-gold rounded-full active:scale-[0.98]',
    accent:
      'bg-gold hover:bg-[var(--accent-hover)] text-on-accent font-semibold shadow-md hover:shadow-lg focus-visible:ring-gold rounded-full active:scale-[0.98]',
    secondary:
      'bg-ivory hover:bg-ivory text-gold dark:bg-espresso dark:text-ivory rounded-full',
    ghost:
      'bg-transparent hover:bg-black/5 dark:hover:bg-white/10 text-current border border-black/10 dark:border-white/10 rounded-full',
    danger:
      'bg-alert hover:bg-alert text-on-accent shadow-sm focus-visible:ring-alert rounded-full',
    outline:
      'border-2 border-gold text-gold hover:bg-gold hover:text-on-accent dark:border-gold dark:text-gold dark:hover:bg-gold dark:hover:text-on-accent rounded-full',
  };

  const sizeClasses = {
    sm: 'text-xs px-3.5 py-1.5 gap-1.5',
    md: 'text-sm px-5 py-2.5 gap-2',
    lg: 'text-base px-7 py-3.5 gap-2.5 font-semibold',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseClasses} ${variantClasses[variant] || variantClasses.primary} ${sizeClasses[size] || sizeClasses.md} ${className}`}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" />
      ) : null}
      {children}
    </button>
  );
};

export default Button;
