import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Breadcrumb = ({ className, children }) => (
  <nav aria-label="Breadcrumb" className={cn('flex items-center text-xs', className)}>
    {children}
  </nav>
);

export const BreadcrumbList = ({ className, children }) => (
  <ol className={cn('flex flex-wrap items-center gap-1.5 text-muted-foreground', className)}>
    {children}
  </ol>
);

export const BreadcrumbItem = ({ className, children }) => (
  <li className={cn('inline-flex items-center gap-1.5', className)}>{children}</li>
);

export const BreadcrumbLink = ({ to, className, children }) => (
  <Link
    to={to}
    className={cn('transition-colors hover:text-foreground focus-visible:outline-none', className)}
  >
    {children}
  </Link>
);

export const BreadcrumbPage = ({ className, children }) => (
  <span aria-current="page" className={cn('font-medium text-foreground', className)}>
    {children}
  </span>
);

export const BreadcrumbSeparator = ({ className }) => (
  <li aria-hidden="true" className={cn('text-muted-foreground/60', className)}>
    <ChevronRight className="h-3.5 w-3.5" />
  </li>
);
