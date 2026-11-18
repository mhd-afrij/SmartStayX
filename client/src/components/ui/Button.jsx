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
      'bg-[#163B2C] hover:bg-[#0F291E] text-[#FAF8F5] shadow-md hover:shadow-lg focus-visible:ring-[#163B2C] rounded-full active:scale-[0.98]',
    accent:
      'bg-gradient-to-r from-[#C49A47] to-[#D8B369] text-[#0A1C14] font-semibold shadow-md hover:shadow-lg focus-visible:ring-[#C49A47] rounded-full active:scale-[0.98]',
    secondary:
      'bg-[#E2ECE7] hover:bg-[#D1E3DB] text-[#163B2C] dark:bg-[#193025] dark:text-[#E2ECE7] rounded-full',
    ghost:
      'bg-transparent hover:bg-black/5 dark:hover:bg-white/10 text-current border border-black/10 dark:border-white/10 rounded-full',
    danger:
      'bg-[#B3261E] hover:bg-[#8F1D17] text-white shadow-sm focus-visible:ring-[#B3261E] rounded-full',
    outline:
      'border-2 border-[#163B2C] text-[#163B2C] hover:bg-[#163B2C] hover:text-[#FAF8F5] dark:border-[#C49A47] dark:text-[#C49A47] dark:hover:bg-[#C49A47] dark:hover:text-[#0A1C14] rounded-full',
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
