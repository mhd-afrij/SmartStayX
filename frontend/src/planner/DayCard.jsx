import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, ChevronDown, ChevronRight, Plus } from 'lucide-react';
import ActivityItem from './ActivityItem';

export default function DayCard({
  day,
  destination,
  items = [],
  startOrder = 1,
  selectedId,
  readOnly = false,
  loading = false,
  onHover,
  onSelect,
  onMove,
  onEdit,
  onRemove,
  onDropItem,
  onRegenerateDay,
  onAddPlaceClick,
}) {
  const [expanded, setExpanded] = useState(() => day === 1 || items.length > 0);
  const prevLenRef = useRef(items.length);

  // Auto-expand if a stop is newly added to a previously empty collapsed day,
  // while still letting the user collapse/expand any day freely with the arrow.
  useEffect(() => {
    if (prevLenRef.current === 0 && items.length > 0) {
      Promise.resolve().then(() => setExpanded(true));
    }
    prevLenRef.current = items.length;
  }, [items.length]);

  const isOpen = expanded;

  return (
    <div
      onDragOver={(e) => {
        if (!readOnly) e.preventDefault();
      }}
      onDrop={(e) => {
        if (readOnly) return;
        e.preventDefault();
        const draggedId = e.dataTransfer.getData('text/plain');
        if (draggedId) onDropItem?.(draggedId, null, day);
      }}
      className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 text-left"
          aria-expanded={isOpen}
        >
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-[var(--accent)]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          )}
          <h3 className="font-sans text-sm font-semibold text-[var(--text)]">
            Day {day}
            {destination ? ` · ${destination}` : ''}{' '}
            <span className="text-xs font-normal text-[var(--text-muted)] tabular-nums">
              ({items.length} {items.length === 1 ? 'stop' : 'stops'})
            </span>
          </h3>
        </button>

        {!readOnly && onRegenerateDay && items.length > 0 && (
          <button
            type="button"
            disabled={loading}
            aria-label="Regenerate this day"
            onClick={() => onRegenerateDay(day)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)] disabled:opacity-50"
          >
            <RefreshCw className="h-3 w-3" /> Regenerate
          </button>
        )}
      </div>

      {isOpen && (
        items.length === 0 ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-2.5 text-xs text-[var(--text-muted)]">
            <span>No stops planned for Day {day}.</span>
            {!readOnly && onAddPlaceClick && (
              <button
                type="button"
                onClick={() => onAddPlaceClick(day)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:border-[var(--accent)] shrink-0"
              >
                <Plus className="h-3 w-3" /> Add to Day {day}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((item, idx) => {
              const id = item._id || item.placeId;
              return (
                <ActivityItem
                  key={id}
                  item={item}
                  orderNumber={startOrder + idx}
                  isFirstInDay={idx === 0}
                  isLastInDay={idx === items.length - 1}
                  selected={selectedId === id}
                  readOnly={readOnly}
                  onHover={onHover}
                  onSelect={onSelect}
                  onMove={onMove}
                  onEdit={onEdit}
                  onRemove={onRemove}
                  onDropOnItem={onDropItem}
                />
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
