import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import {
  Skeleton,
  HotelCardSkeleton,
  TableSkeleton,
  DashboardSkeleton,
  PageSkeleton,
  ReviewSkeleton,
  ChatMessageSkeleton,
  AnalyticsSkeleton,
} from '../../components/ui';

describe('Skeleton loading system', () => {
  afterEach(() => cleanup());

  it('renders official shadcn-style Skeleton with motion-safe pulse and aria-hidden', () => {
    const { container } = render(<Skeleton className="h-6 w-24" />);
    const el = container.querySelector('[data-slot="skeleton"]');
    expect(el).toBeInTheDocument();
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.className).toContain('motion-safe:animate-pulse');
  });

  it('renders accessible composite skeletons for cards, tables, dashboards, and chat', () => {
    render(
      <div>
        <HotelCardSkeleton />
        <TableSkeleton rows={3} columns={4} />
        <DashboardSkeleton />
        <PageSkeleton />
        <ReviewSkeleton />
        <ChatMessageSkeleton />
        <AnalyticsSkeleton />
      </div>
    );

    expect(screen.getByRole('status', { name: 'Loading table data' })).toBeInTheDocument();
    expect(screen.getAllByRole('status', { name: 'Loading dashboard' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('status', { name: 'Loading page' })).toBeInTheDocument();
  });
});
