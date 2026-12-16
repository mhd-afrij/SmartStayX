import { useState, useMemo } from 'react'
import { AnimatePresence, motion as Motion } from 'framer-motion'
import { useAppContext } from '../../context/useAppContext'

const SLOT_LABELS = {
  morning: 'Morning',
  'late-morning': 'Late morning',
  lunch: 'Lunch',
  afternoon: 'Afternoon',
  evening: 'Evening',
}

// ItineraryTimeline — renders server-sourced itinerary items grouped by day, with edit/remove controls.
const ItineraryTimeline = ({
  checkIn,
  checkOut,
  items = [],
  onChange,
  onRemove,
  suggestions = {},
  onRefreshPlaces,
  refreshingPlaces = false,
}) => {
  const { translate } = useAppContext()
  const [openDay, setOpenDay] = useState(0)
  const [addingTo, setAddingTo] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState({ title: '', notes: '' })

  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 1
    const ms = new Date(checkOut) - new Date(checkIn)
    return Math.max(1, Math.ceil(ms / (1000 * 3600 * 24)))
  }, [checkIn, checkOut])

  const days = useMemo(() => {
    const arr = []
    for (let i = 0; i < nights; i++) {
      const date = new Date(checkIn)
      date.setDate(date.getDate() + i)
      arr.push(date)
    }
    return arr
  }, [nights, checkIn])

  const byDay = useMemo(() => {
    const grouped = Object.fromEntries(Array.from({ length: nights }, (_, i) => [i + 1, []]))
    items.forEach((item) => {
      const day = Number(item.day) || 1
      if (grouped[day]) grouped[day].push(item)
    })
    Object.values(grouped).forEach((list) => list.sort((a, b) => String(a.time || '').localeCompare(String(b.time || ''))))
    return grouped
  }, [items, nights])

  const startEdit = (item) => {
    setEditingId(item._id)
    setDraft({ title: item.title || '', notes: item.notes || '' })
  }

  const saveEdit = () => {
    if (!draft.title.trim()) return
    onChange(items.map((item) => item._id === editingId
      ? { ...item, title: draft.title.trim(), notes: draft.notes.trim() }
      : item))
    setEditingId(null)
  }

  const addItem = (place, day, type) => {
    onChange([...items, {
      day,
      type,
      title: place.name || place.title,
      address: place.address || '',
      placeId: place.placeId || '',
      rating: place.rating || 0,
      photoUrl: place.photoUrl || '',
      lat: place.lat,
      lng: place.lng,
      time: type === 'restaurant' ? '19:00' : '15:30',
      slot: type === 'restaurant' ? 'evening' : 'afternoon',
      durationMinutes: 90,
      notes: '',
      source: 'google',
    }])
    setAddingTo(null)
  }

  const formatDay = (date) =>
    date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

  const availableSuggestions = (type) => (type === 'restaurant' ? suggestions.restaurants : suggestions.attractions) || []

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-black/60 dark:text-white/60">
          {nights} {nights > 1 ? translate('nights') : translate('night')} · source:{' '}
          <span className="font-medium text-gold">verified places API</span>
        </p>
        <button
          type="button"
          onClick={onRefreshPlaces}
          disabled={refreshingPlaces}
          className="rounded-full border border-gold/30 px-4 py-2 text-xs uppercase tracking-[0.15em] text-gold disabled:opacity-40"
        >
          {refreshingPlaces ? translate('thinking') : 'Refresh live places'}
        </button>
      </div>

      <div className="space-y-3">
        {days.map((date, index) => {
          const day = index + 1
          const dayItems = byDay[day] || []
          const isOpen = openDay === index
          return (
            <div key={day} className="overflow-hidden rounded-2xl border border-gold/15 bg-white/60 dark:bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setOpenDay(isOpen ? null : index)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-gold/5"
              >
                <span className="flex items-center gap-3">
                  <span className={`grid h-8 w-8 place-items-center rounded-full font-space text-xs font-bold ${isOpen ? 'bg-gold text-on-accent' : 'bg-black/5 dark:bg-white/10'}`}>
                    {day}
                  </span>
                  <span>
                    <span className="block font-playfair text-sm font-bold text-black dark:text-white">Day {day}</span>
                    <span className="block text-xs text-black/40 dark:text-white/40">{formatDay(date)}</span>
                  </span>
                </span>
                <span className="text-xs text-black/40 dark:text-white/40">{dayItems.length} stops</span>
              </button>

              <AnimatePresence>
                {isOpen && (
                  <Motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-3 border-t border-gold/15 px-5 py-4">
                      {dayItems.length === 0 && (
                        <p className="text-xs text-black/50 dark:text-white/50">
                          No verified places for this day. Refresh live places or add one below.
                        </p>
                      )}

                      {dayItems.map((item) => (
                        <div key={item._id || `${item.day}-${item.title}`} className="rounded-xl border border-gold/15 bg-ivory/50 p-3 dark:bg-white/[0.03]">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] uppercase tracking-widest text-gold">
                                {item.time || '--:--'} · {SLOT_LABELS[item.slot] || item.type}
                              </p>
                              {editingId === item._id ? (
                                <div className="mt-2 space-y-2">
                                  <label className="block text-[10px] uppercase tracking-wider text-black/50 dark:text-white/50">
                                    Place name
                                    <input
                                      value={draft.title}
                                      onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                                      className="luxury-input mt-1 w-full"
                                    />
                                  </label>
                                  <label className="block text-[10px] uppercase tracking-wider text-black/50 dark:text-white/50">
                                    Notes
                                    <input
                                      value={draft.notes}
                                      onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                                      className="luxury-input mt-1 w-full"
                                    />
                                  </label>
                                  <div className="flex gap-2">
                                    <button type="button" onClick={saveEdit} className="text-xs font-semibold text-gold">Save</button>
                                    <button type="button" onClick={() => setEditingId(null)} className="text-xs text-black/50 dark:text-white/50">Cancel</button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <p className="truncate text-sm font-medium text-black dark:text-white">{item.title}</p>
                                  {item.address && <p className="truncate text-xs text-black/50 dark:text-white/50">{item.address}</p>}
                                  {item.notes && <p className="mt-1 text-xs italic text-black/60 dark:text-white/60">{item.notes}</p>}
                                </>
                              )}
                            </div>
                            <div className="flex shrink-0 gap-1">
                              <button type="button" onClick={() => startEdit(item)} className="text-xs text-gold" aria-label={`Edit ${item.title}`}>Edit</button>
                              <button type="button" onClick={() => onRemove(item)} className="text-xs text-red-500" aria-label={`Remove ${item.title}`}>Remove</button>
                            </div>
                          </div>
                        </div>
                      ))}

                      {['attraction', 'restaurant'].map((type) => {
                        const key = `${day}-${type}`
                        const options = availableSuggestions(type)
                        return (
                          <div key={key}>
                            <button
                              type="button"
                              onClick={() => setAddingTo(addingTo === key ? null : key)}
                              aria-expanded={addingTo === key}
                              className="w-full rounded-xl border border-dashed border-gold/25 px-4 py-2 text-left text-xs text-black/50 transition-colors hover:border-gold dark:text-white/50"
                            >
                              + Add {type === 'restaurant' ? 'restaurant' : 'attraction'} from live places
                            </button>
                            {addingTo === key && (
                              <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-xl bg-white p-2 dark:bg-black/20">
                                {options.length === 0 && (
                                  <p className="px-2 py-3 text-xs text-black/50 dark:text-white/50">
                                    Place data is unavailable right now. Try refreshing later.
                                  </p>
                                )}
                                {options.map((place) => (
                                  <button
                                    key={place.placeId || place.name}
                                    type="button"
                                    onClick={() => addItem(place, day, type)}
                                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-gold/10"
                                  >
                                    <span className="truncate text-sm text-black/80 dark:text-white/80">{place.name}</span>
                                    {place.rating > 0 && <span className="ml-2 shrink-0 text-xs text-gold">★ {place.rating}</span>}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </Motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>

      {items.length === 0 && (
        <div className="mt-8 rounded-2xl border border-gold/15 bg-white/50 p-8 text-center text-sm text-black/50 dark:bg-white/[0.03] dark:text-white/50">
          {translate('itineraryEmpty')}
        </div>
      )}
    </div>
  )
}

export default ItineraryTimeline
