import React from 'react';
import { Skeleton } from './Skeleton';

export const TextSkeleton = ({ lines = 3, className = '' }) => (
  <div className={`space-y-2 ${className}`} aria-hidden="true">
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton
        key={i}
        className={`h-3.5 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`}
      />
    ))}
  </div>
);

export const AvatarSkeleton = ({ size = 'md', className = '' }) => {
  const sizes = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-14 w-14' };
  return <Skeleton className={`rounded-full ${sizes[size] || sizes.md} ${className}`} />;
};

export const CardSkeleton = ({ className = '' }) => (
  <div
    className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 ${className}`}
    aria-hidden="true"
  >
    <Skeleton className="h-36 w-full rounded-lg" />
    <Skeleton className="h-4 w-2/3" />
    <Skeleton className="h-3 w-full" />
    <Skeleton className="h-3 w-1/2" />
  </div>
);

export const HotelCardSkeleton = ({ className = '' }) => (
  <div
    className={`flex h-full flex-col overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] ${className}`}
    aria-hidden="true"
  >
    <Skeleton className="h-44 w-full rounded-none sm:h-46" />
    <div className="flex flex-1 flex-col gap-2.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-2.5 w-1/3" />
          <Skeleton className="h-5 w-3/4" />
        </div>
        <Skeleton className="h-6 w-16 rounded-lg" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-16" />
      </div>
      <div className="flex gap-1.5 pt-0.5">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-[var(--border)] pt-3">
        <Skeleton className="h-6 w-24" />
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-22 rounded-full" />
        </div>
      </div>
    </div>
  </div>
);

export const RoomCardSkeleton = HotelCardSkeleton;

export const TableRowSkeleton = ({ columns = 5 }) => (
  <tr className="border-b border-[var(--border)]" aria-hidden="true">
    {Array.from({ length: columns }).map((_, idx) => (
      <td key={idx} className="px-4 py-3.5">
        <Skeleton className={`h-4 ${idx === 0 ? 'w-32' : 'w-20'}`} />
      </td>
    ))}
  </tr>
);

export const TableSkeleton = ({ rows = 5, columns = 5, className = '' }) => (
  <div
    role="status"
    aria-label="Loading table data"
    className={`overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] ${className}`}
  >
    <div className="border-b border-[var(--border)] bg-[var(--surface-sunken)]/50 px-4 py-3 flex gap-4">
      {Array.from({ length: columns }).map((_, i) => (
        <Skeleton key={i} className="h-3.5 w-20" />
      ))}
    </div>
    <table className="w-full">
      <tbody>
        {Array.from({ length: rows }).map((_, r) => (
          <TableRowSkeleton key={r} columns={columns} />
        ))}
      </tbody>
    </table>
  </div>
);

export const ProfileSkeleton = ({ className = '' }) => (
  <div className={`flex items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 ${className}`} aria-hidden="true">
    <AvatarSkeleton size="lg" />
    <div className="flex-1 space-y-2">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-3 w-56" />
    </div>
  </div>
);

export const FormSkeleton = ({ fields = 4, className = '' }) => (
  <div className={`space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 ${className}`} aria-hidden="true">
    {Array.from({ length: fields }).map((_, i) => (
      <div key={i} className="space-y-1.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    ))}
    <Skeleton className="h-10 w-36 rounded-lg" />
  </div>
);

export const BookingSkeleton = ({ className = '' }) => (
  <div className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${className}`} aria-hidden="true">
    <div className="flex items-center gap-4">
      <Skeleton className="h-16 w-20 rounded-lg shrink-0" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-3 w-28" />
      </div>
    </div>
    <div className="flex items-center gap-3">
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-9 w-24 rounded-lg" />
    </div>
  </div>
);

export const BookingDetailsSkeleton = ({ className = '' }) => (
  <div className={`space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 ${className}`} aria-hidden="true">
    <div className="flex items-center justify-between">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-6 w-24 rounded-full" />
    </div>
    <TextSkeleton lines={3} />
    <div className="grid grid-cols-2 gap-4 pt-2">
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
    </div>
  </div>
);

export const ChatMessageSkeleton = ({ className = '' }) => (
  <div className={`flex items-end gap-2.5 ${className}`} aria-hidden="true">
    <Skeleton className="h-7 w-7 rounded-full shrink-0" />
    <div className="space-y-2 rounded-2xl rounded-bl-sm border border-[var(--border)] bg-[var(--surface-raised)] p-3.5 w-56">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
    </div>
  </div>
);

export const NotificationSkeleton = ({ count = 3 }) => (
  <div className="space-y-2.5" aria-hidden="true">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    ))}
  </div>
);

export const ReviewSkeleton = ({ className = '' }) => (
  <div className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 ${className}`} aria-hidden="true">
    <div className="flex items-center gap-3">
      <AvatarSkeleton size="sm" />
      <div className="space-y-1.5 flex-1">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
    <TextSkeleton lines={2} />
  </div>
);

export const AnalyticsSkeleton = ({ className = '' }) => (
  <div className={`space-y-4 ${className}`} aria-hidden="true">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-xl" />
      ))}
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  </div>
);

export const DashboardSkeleton = ({ className = '' }) => (
  <div role="status" aria-label="Loading dashboard" className={`space-y-5 ${className}`}>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-[86px] rounded-xl" />
      ))}
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-[118px] rounded-xl" />
      <Skeleton className="h-[118px] rounded-xl" />
    </div>
    <Skeleton className="h-[340px] rounded-xl" />
  </div>
);

export const PageSkeleton = ({ className = '' }) => (
  <div role="status" aria-label="Loading page" className={`space-y-6 p-6 ${className}`}>
    <div className="space-y-2">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-4 w-80" />
    </div>
    <DashboardSkeleton />
  </div>
);

export const ListSkeleton = ({ count = 4, className = '' }) => (
  <div role="status" aria-label="Loading list" className={`space-y-3 ${className}`}>
    {Array.from({ length: count }).map((_, i) => (
      <BookingSkeleton key={i} />
    ))}
  </div>
);
