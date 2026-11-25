export * from './Button';
export * from './Input';
export * from './StatusBadge';
export * from './KpiCard';
export * from './Modal';
export * from './DateRangePicker';
export * from './GuestCounter';
export * from './AvailabilitySearchBar';
export * from './RoomCard';
export * from './FeedbackStates';

// HotelCard is shared with public pages; re-exported here so the library has one entry point.
export { default as HotelCard } from '../HotelCard';

// Named aliases matching the Dark Luxe component brief. No duplicate implementations.
export { Button as LuxuryButton } from './Button';
export { Input as LuxuryInput, Select as LuxurySelect } from './Input';
export { Modal as ModernModal, Drawer as BookingSummaryDrawer, Skeleton as LoadingSkeleton } from './Modal';
export { KpiCard as KpiMetricCard } from './KpiCard';
