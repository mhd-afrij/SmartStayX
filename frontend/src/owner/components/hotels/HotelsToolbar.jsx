import { LayoutGrid, List, Plus, Search, X } from "lucide-react";

const HotelsToolbar = ({
  viewMode,
  onViewModeChange,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  locationFilter,
  onLocationFilterChange,
  ratingFilter,
  onRatingFilterChange,
  sortBy,
  onSortByChange,
  locations = [],
  hasActiveFilters = false,
  onClearFilters,
  onAddNew,
}) => {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search hotels by name, city, or address..."
            aria-label="Search hotels"
            className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* View switcher & Add New Hotel */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] p-0.5"
            role="group"
            aria-label="Hotels view mode"
          >
            <button
              type="button"
              onClick={() => onViewModeChange("grid")}
              aria-pressed={viewMode === "grid"}
              className={`press-scale inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === "grid"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-sm)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("list")}
              aria-pressed={viewMode === "list"}
              className={`press-scale inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === "list"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-sm)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onAddNew}
            className="press-scale inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--action)] px-4 text-xs font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add New Hotel</span>
          </button>
        </div>
      </div>

      {/* Filters & Sort */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          aria-label="Filter by status"
          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-3 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>

        <select
          value={locationFilter}
          onChange={(e) => onLocationFilterChange(e.target.value)}
          aria-label="Filter by location"
          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-3 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="">All locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select
          value={ratingFilter}
          onChange={(e) => onRatingFilterChange(e.target.value)}
          aria-label="Filter by rating"
          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-3 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="">Any rating</option>
          <option value="4.5">4.5+ stars</option>
          <option value="4">4.0+ stars</option>
          <option value="3">3.0+ stars</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value)}
          aria-label="Sort hotels"
          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface-panel)] px-3 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="recent">Sort: Recently Added</option>
          <option value="name">Sort: Name (A–Z)</option>
          <option value="rating">Sort: Highest Rated</option>
          <option value="rooms">Sort: Most Rooms</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="press-scale inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear Filters</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default HotelsToolbar;
