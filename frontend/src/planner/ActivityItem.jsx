import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  GripVertical,
  Clock,
  Pencil,
  Check,
  X,
  MapPin,
} from 'lucide-react';

export default function ActivityItem({
  item,
  orderNumber = 1,
  isFirstInDay = false,
  isLastInDay = false,
  selected = false,
  readOnly = false,
  onHover,
  onSelect,
  onMove,
  onEdit,
  onRemove,
  onDragStartItem,
  onDropOnItem,
}) {
  const ref = useRef(null);
  const id = item._id || item.placeId;
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title || '');
  const [draftTime, setDraftTime] = useState(item.time || '09:00');
  const [draftDuration, setDraftDuration] = useState(item.durationMinutes || 90);

  useEffect(() => {
    if (selected && ref.current?.scrollIntoView) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selected]);

  const handleSaveEdit = (e) => {
    e.stopPropagation();
    onEdit?.(id, {
      title: draftTitle.trim() || item.title,
      time: draftTime || item.time,
      durationMinutes: Math.max(15, Number(draftDuration) || 90),
    });
    setEditing(false);
  };

  return (
    <div
      ref={ref}
      draggable={!readOnly && !editing}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', String(id));
        onDragStartItem?.(id);
      }}
      onDragOver={(e) => {
        if (!readOnly) e.preventDefault();
      }}
      onDrop={(e) => {
        if (readOnly) return;
        e.preventDefault();
        e.stopPropagation();
        const draggedId = e.dataTransfer.getData('text/plain');
        onDropOnItem?.(draggedId, id, item.day);
      }}
      onMouseEnter={() => onHover?.(id)}
      onMouseLeave={() => onHover?.(null)}
      onClick={() => onSelect?.(id)}
      className={`rounded-xl border p-3 cursor-pointer transition ${
        selected
          ? 'border-[var(--accent)] bg-[var(--accent)]/10'
          : 'border-[var(--border)] bg-[var(--surface-sunken)] hover:border-[var(--accent)]/50 hover:bg-[var(--surface-raised)]'
      }`}
    >
      {editing ? (
        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            aria-label="Activity title"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draftTime}
              onChange={(e) => setDraftTime(e.target.value)}
              placeholder="09:00"
              aria-label="Activity time"
              className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text)]"
            />
            <input
              type="number"
              min={15}
              step={15}
              value={draftDuration}
              onChange={(e) => setDraftDuration(e.target.value)}
              aria-label="Duration minutes"
              className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text)]"
            />
            <span className="text-[11px] text-[var(--text-muted)]">min</span>
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={handleSaveEdit}
                aria-label="Save activity edit"
                className="rounded-lg bg-[var(--action)] p-1.5 text-[var(--action-text)] hover:bg-[var(--action-hover)]"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="Cancel activity edit"
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--text-muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-start gap-2.5">
            {!readOnly && (
              <span
                className="mt-2 hidden sm:inline-flex text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0"
                aria-hidden="true"
              >
                <GripVertical className="h-4 w-4" />
              </span>
            )}

            <div className="relative shrink-0">
              {item.photoUrl ? (
                <img
                  src={item.photoUrl}
                  alt={item.title}
                  className="h-11 w-11 rounded-xl object-cover bg-[var(--surface-raised)]"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--action)]/20 text-[var(--accent)]">
                  <MapPin className="h-4 w-4" />
                </div>
              )}
              <span className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[#172033] ring-2 ring-[var(--surface)] tabular-nums">
                {orderNumber}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[var(--text)] leading-snug break-words">
                {item.title}
              </p>
              {item.address && (
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)] line-clamp-1">
                  {item.address}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border)]/60">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)] tabular-nums">
              <span>{item.time || '09:00'}</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span>{item.type === 'restaurant' ? 'Dining' : 'Activity'}</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="inline-flex items-center gap-0.5 text-[var(--text-muted)] font-normal normal-case">
                <Clock className="h-3 w-3" /> {item.durationMinutes || 90} min
              </span>
            </div>

            {!readOnly && (
              <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    setDraftTitle(item.title || '');
                    setDraftTime(item.time || '09:00');
                    setDraftDuration(item.durationMinutes || 90);
                    setEditing(true);
                  }}
                  aria-label={`Edit ${item.title}`}
                  className="inline-flex items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isFirstInDay}
                  onClick={() => onMove?.(id, 'up')}
                  aria-label={`Move ${item.title} up`}
                  className="inline-flex items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isLastInDay}
                  onClick={() => onMove?.(id, 'down')}
                  aria-label={`Move ${item.title} down`}
                  className="inline-flex items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemove?.(id)}
                  aria-label={`Remove ${item.title}`}
                  className="inline-flex items-center justify-center rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
