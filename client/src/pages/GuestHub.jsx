// GuestHub — guest self-service portal: profile, reservations, loyalty and notifications.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import toast from 'react-hot-toast'
import BookingService from '../services/BookingService'
import InvoiceBill from '../components/InvoiceBill'
import Title from '../components/Title'
import { Modal, Skeleton } from '../components/ui'
import { assets, placeholderImage } from '../assets/assets'
import { useAppContext } from '../context/AppContext'

const TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'reservations', label: 'Reservations' },
  { id: 'loyalty', label: 'Loyalty' },
  { id: 'notifications', label: 'Notifications' },
]

const RESERVATION_TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'current', label: 'Current stays' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
]

const toDateInput = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

const getPricing = (booking) => {
  const nights = booking.nights || Math.max(1, Math.ceil((new Date(booking.checkOutDate) - new Date(booking.checkInDate)) / 86400000))
  const basePerNight = booking.basePricePerNight ?? booking.room?.pricePerNight ?? 0
  const total = Number(booking.totalPrice) || 0
  const dynamicPerNight = booking.dynamicPricePerNight ?? total / nights
  const multiplier = booking.priceMultiplier ?? (basePerNight > 0 ? dynamicPerNight / basePerNight : 1)
  const baseTotal = Number((basePerNight * nights).toFixed(2))
  return {
    nights,
    basePerNight,
    dynamicPerNight,
    multiplier,
    baseTotal,
    surgeAmount: Number((total - baseTotal).toFixed(2)),
  }
}

const classifyBookings = (bookings, now = new Date()) => {
  const groups = { upcoming: [], current: [], completed: [], cancelled: [] }
  for (const booking of bookings || []) {
    if (booking.status === 'cancelled' || booking.status === 'expired') {
      groups.cancelled.push(booking)
    } else if (booking.status === 'checked_in' ||
      (new Date(booking.checkInDate) <= now && new Date(booking.checkOutDate) >= now)) {
      groups.current.push(booking)
    } else if (booking.status === 'checked_out' || new Date(booking.checkOutDate) < now) {
      groups.completed.push(booking)
    } else {
      groups.upcoming.push(booking)
    }
  }
  return groups
}

const EmptyState = ({ title, message }) => (
  <div className="luxury-card p-8 text-center">
    <p className="font-playfair text-xl text-white">{title}</p>
    <p className="mt-2 text-sm text-white/60">{message}</p>
  </div>
)

const ErrorState = ({ message, onRetry }) => (
  <div className="luxury-card p-8 text-center" role="alert">
    <p className="text-sm text-red-400">{message || 'Something went wrong. Please try again.'}</p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="ghost-button mt-4 px-5 py-2 text-xs uppercase tracking-widest">
        Try again
      </button>
    )}
  </div>
)

const Field = ({ label, children, hint }) => (
  <label className="block space-y-2">
    <span className="block text-xs uppercase tracking-wider text-white/60">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-white/50">{hint}</span>}
  </label>
)

const GuestHub = () => {
  const { axios, getToken, user, formatPrice } = useAppContext()
  const [tab, setTab] = useState('profile')
  const [reservationTab, setReservationTab] = useState('upcoming')
  const [profile, setProfile] = useState(null)
  const [profileForm, setProfileForm] = useState(null)
  const [bookings, setBookings] = useState([])
  const [loyalty, setLoyalty] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState({ profile: true, bookings: true, loyalty: true, notifications: true })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState(null)
  const [modify, setModify] = useState(null)
  const [modifyPreview, setModifyPreview] = useState(null)
  const [modifying, setModifying] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  const authHeaders = useCallback(async () => {
    const token = await getToken()
    return { headers: { Authorization: `Bearer ${token}` } }
  }, [getToken])

  const loadProfile = useCallback(async () => {
    setLoading((s) => ({ ...s, profile: true }))
    try {
      const { data } = await axios.get('/api/user', await authHeaders())
      if (!data.success) throw new Error(data.message)
      const next = {
        name: data.user?.name || '',
        email: data.user?.email || '',
        image: data.user?.image || '',
        phone: data.profile?.phone || '',
        dateOfBirth: data.profile?.dateOfBirth || '',
        country: data.profile?.country || '',
        preferredLanguage: data.profile?.preferredLanguage || 'en',
        preferredCurrency: data.profile?.preferredCurrency || 'USD',
        roomType: data.profile?.preferences?.roomType || '',
        amenities: (data.profile?.preferences?.amenities || []).join(', '),
        destinations: (data.profile?.preferences?.destinations || []).join(', '),
        travelPurpose: data.profile?.preferences?.travelPurpose || '',
        specialRequests: data.profile?.preferences?.specialRequests || '',
      }
      setProfile(next)
      setProfileForm(next)
      setErrors((e) => ({ ...e, profile: null }))
    } catch (error) {
      setErrors((e) => ({ ...e, profile: error.response?.data?.message || error.message }))
    } finally {
      setLoading((s) => ({ ...s, profile: false }))
    }
  }, [axios, authHeaders])

  const loadBookings = useCallback(async () => {
    setLoading((s) => ({ ...s, bookings: true }))
    try {
      const data = await BookingService.fetchUserBookings(await getToken())
      if (!data.success) throw new Error(data.message)
      setBookings(data.bookings || [])
      setErrors((e) => ({ ...e, bookings: null }))
    } catch (error) {
      setErrors((e) => ({ ...e, bookings: error.response?.data?.message || error.message }))
    } finally {
      setLoading((s) => ({ ...s, bookings: false }))
    }
  }, [getToken])

  const loadLoyalty = useCallback(async () => {
    setLoading((s) => ({ ...s, loyalty: true }))
    try {
      const { data } = await axios.get('/api/user/loyalty', await authHeaders())
      if (!data.success) throw new Error(data.message)
      setLoyalty(data.loyalty)
      setErrors((e) => ({ ...e, loyalty: null }))
    } catch (error) {
      setErrors((e) => ({ ...e, loyalty: error.response?.data?.message || error.message }))
    } finally {
      setLoading((s) => ({ ...s, loyalty: false }))
    }
  }, [axios, authHeaders])

  const loadNotifications = useCallback(async () => {
    setLoading((s) => ({ ...s, notifications: true }))
    try {
      const { data } = await axios.get('/api/notifications/guest?limit=20', await authHeaders())
      if (!data.success) throw new Error(data.message)
      setNotifications(data.notifications || [])
      setErrors((e) => ({ ...e, notifications: null }))
    } catch (error) {
      setErrors((e) => ({ ...e, notifications: error.response?.data?.message || error.message }))
    } finally {
      setLoading((s) => ({ ...s, notifications: false }))
    }
  }, [axios, authHeaders])

  useEffect(() => {
    if (!user) return
    loadProfile()
    loadBookings()
    loadLoyalty()
    loadNotifications()
  }, [user, loadProfile, loadBookings, loadLoyalty, loadNotifications])

  const groups = useMemo(() => classifyBookings(bookings), [bookings])
  const displayed = groups[reservationTab]
  const unreadCount = notifications.filter((n) => !n.isRead).length

  const updateProfile = (key, value) => setProfileForm((p) => ({ ...p, [key]: value }))

  const saveProfile = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const { data } = await axios.put('/api/user/profile', {
        phone: profileForm.phone,
        dateOfBirth: profileForm.dateOfBirth,
        country: profileForm.country,
        preferredLanguage: profileForm.preferredLanguage,
        preferredCurrency: profileForm.preferredCurrency,
        image: profileForm.image,
        preferences: {
          roomType: profileForm.roomType,
          amenities: profileForm.amenities.split(',').map((v) => v.trim()).filter(Boolean),
          destinations: profileForm.destinations.split(',').map((v) => v.trim()).filter(Boolean),
          travelPurpose: profileForm.travelPurpose,
          specialRequests: profileForm.specialRequests,
        },
      }, await authHeaders())
      if (!data.success) throw new Error(data.message)
      setProfileForm((p) => ({ ...p, image: data.user?.image || p.image }))
      toast.success(data.message || 'Profile saved')
      await loadProfile()
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not save profile')
    } finally {
      setSaving(false)
    }
  }

  const openModify = (booking) => {
    setModify({
      booking,
      checkInDate: toDateInput(booking.checkInDate),
      checkOutDate: toDateInput(booking.checkOutDate),
      guests: booking.guests,
    })
    setModifyPreview(null)
  }

  const previewModify = async () => {
    if (!modify?.booking?.room?._id) return
    if (!modify.checkInDate || !modify.checkOutDate) {
      toast.error('Choose both dates')
      return
    }
    setPreviewing(true)
    try {
      const available = await BookingService.checkAvailability(
        String(modify.booking.room._id), modify.checkInDate, modify.checkOutDate
      )
      if (!available.isAvailable) {
        setModifyPreview({ error: 'These dates are no longer available.' })
        return
      }
      const quote = await BookingService.calculatePrice(
        String(modify.booking.room._id), modify.checkInDate, modify.checkOutDate, modify.guests
      )
      if (!quote.success) throw new Error(quote.message)
      const difference = Number((quote.pricing.totalPrice - modify.booking.totalPrice).toFixed(2))
      setModifyPreview({
        pricing: quote.pricing,
        difference,
        label: difference > 0 ? 'Additional amount due' : difference < 0 ? 'Credit on your new total' : 'No price change',
      })
    } catch (error) {
      setModifyPreview({ error: error.response?.data?.message || error.message || 'Could not recalculate price' })
    } finally {
      setPreviewing(false)
    }
  }

  const confirmModify = async () => {
    if (!modifyPreview?.pricing) return
    setModifying(true)
    try {
      const data = await BookingService.modify(modify.booking._id, {
        checkInDate: modify.checkInDate,
        checkOutDate: modify.checkOutDate,
        guests: modify.guests,
      }, await getToken())
      if (!data.success) throw new Error(data.message)
      toast.success(data.message || 'Reservation updated')
      setModify(null)
      setDetail(null)
      await loadBookings()
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not update reservation')
    } finally {
      setModifying(false)
    }
  }

  const markRead = async (notificationId) => {
    try {
      const { data } = await axios.put(`/api/notifications/guest/${notificationId}/read`, {}, await authHeaders())
      if (!data.success) throw new Error(data.message)
      setNotifications((list) => list.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n)))
    } catch (error) {
      toast.error(error.response?.data?.message || error.message)
    }
  }

  const markAllRead = async () => {
    try {
      const { data } = await axios.put('/api/notifications/guest/read-all', {}, await authHeaders())
      if (!data.success) throw new Error(data.message)
      setNotifications((list) => list.map((n) => ({ ...n, isRead: true })))
    } catch (error) {
      toast.error(error.response?.data?.message || error.message)
    }
  }

  const invoiceHtml = (booking) => {
    const pricing = getPricing(booking)
    return renderToStaticMarkup(
      <InvoiceBill
        booking={booking}
        pricing={pricing}
        invoiceNumber={`SSX-${booking._id?.toString().slice(-8).toUpperCase() || 'INVOICE'}`}
        logoPng={assets.logo}
        roomCover={booking.room?.images?.[0] || placeholderImage}
        bookingStatus={booking.isPaid ? 'Paid' : booking.status}
        formatPrice={formatPrice}
      />
    )
  }

  const printInvoice = (booking) => {
    const win = window.open('', '_blank')
    if (!win) {
      toast.error('Allow pop-ups to open the invoice')
      return
    }
    win.document.write(`<!doctype html>${invoiceHtml(booking)}`)
    win.document.close()
    win.focus()
  }

  const downloadReceipt = (booking) => {
    const blob = new Blob([`<!doctype html>${invoiceHtml(booking)}`], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `SmartStayX-Receipt-${booking._id}.html`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  if (!user) {
    return (
      <div className="relative min-h-screen bg-ink pt-32 pb-16">
        <div className="mx-auto max-w-4xl px-4">
          <EmptyState title="Sign in to manage your stay" message="Your profile, reservations and rewards live here." />
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink pt-24 pb-16">
      <div className="absolute inset-0 mesh-glow opacity-40" />
      <div className="relative mx-auto max-w-6xl px-4 md:px-8 lg:px-10">
        <Title title="My Account" subtitle="Your profile, reservations, rewards and notifications" />

        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Account sections">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-4 py-2 text-xs uppercase tracking-widest transition ${
                tab === item.id ? 'gold-button' : 'ghost-button'
              }`}
            >
              {item.label}
              {item.id === 'notifications' && unreadCount > 0 && (
                <span className="ml-2 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">{unreadCount}</span>
              )}
            </button>
          ))}
        </div>

        {tab === 'profile' && (
          <section className="mt-8" aria-label="Profile">
            {loading.profile ? (
              <div className="luxury-card space-y-4 p-6"><Skeleton className="h-6 w-48" /><Skeleton className="h-40 w-full" /></div>
            ) : errors.profile ? (
              <ErrorState message={errors.profile} onRetry={loadProfile} />
            ) : profileForm ? (
              <form onSubmit={saveProfile} className="luxury-card grid gap-5 p-5 md:grid-cols-2 md:p-8">
                <div className="flex items-center gap-4 md:col-span-2">
                  <img src={profileForm.image || assets.logo} alt="Profile preview" className="h-16 w-16 rounded-full border border-white/10 object-cover" />
                  <div>
                    <p className="font-playfair text-xl text-white">{profileForm.name || 'Guest'}</p>
                    <p className="text-sm text-white/60">{profileForm.email}</p>
                  </div>
                </div>
                <Field label="Profile image URL">
                  <input className="luxury-input w-full" value={profileForm.image} onChange={(e) => updateProfile('image', e.target.value)} placeholder="https://…" />
                </Field>
                <Field label="Phone"><input className="luxury-input w-full" value={profileForm.phone} onChange={(e) => updateProfile('phone', e.target.value)} /></Field>
                <Field label="Date of birth"><input type="date" className="luxury-input w-full" value={toDateInput(profileForm.dateOfBirth)} onChange={(e) => updateProfile('dateOfBirth', e.target.value)} /></Field>
                <Field label="Country"><input className="luxury-input w-full" value={profileForm.country} onChange={(e) => updateProfile('country', e.target.value)} /></Field>
                <Field label="Preferred language">
                  <select className="luxury-select w-full" value={profileForm.preferredLanguage} onChange={(e) => updateProfile('preferredLanguage', e.target.value)}>
                    <option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
                    <option value="de">Deutsch</option><option value="it">Italiano</option><option value="si">සිංහල</option>
                  </select>
                </Field>
                <Field label="Preferred currency">
                  <select className="luxury-select w-full" value={profileForm.preferredCurrency} onChange={(e) => updateProfile('preferredCurrency', e.target.value)}>
                    <option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option><option value="LKR">LKR</option>
                  </select>
                </Field>
                <Field label="Preferred room type"><input className="luxury-input w-full" value={profileForm.roomType} onChange={(e) => updateProfile('roomType', e.target.value)} placeholder="e.g. Ocean Suite" /></Field>
                <Field label="Preferred amenities" hint="Separate values with commas"><input className="luxury-input w-full" value={profileForm.amenities} onChange={(e) => updateProfile('amenities', e.target.value)} placeholder="Breakfast, Spa, Wi-Fi" /></Field>
                <Field label="Preferred destinations" hint="Separate values with commas"><input className="luxury-input w-full" value={profileForm.destinations} onChange={(e) => updateProfile('destinations', e.target.value)} /></Field>
                <Field label="Travel purpose"><input className="luxury-input w-full" value={profileForm.travelPurpose} onChange={(e) => updateProfile('travelPurpose', e.target.value)} /></Field>
                <div className="md:col-span-2">
                  <Field label="Special requests" hint="Maximum 500 characters">
                    <textarea className="luxury-input w-full resize-none" rows={3} maxLength={500} value={profileForm.specialRequests} onChange={(e) => updateProfile('specialRequests', e.target.value)} />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <button type="submit" disabled={saving} className="gold-button px-8 py-2.5 text-xs uppercase tracking-widest disabled:opacity-60">
                    {saving ? 'Saving…' : 'Save profile'}
                  </button>
                </div>
              </form>
            ) : null}
          </section>
        )}

        {tab === 'reservations' && (
          <section className="mt-8" aria-label="Reservations">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Reservation status">
              {RESERVATION_TABS.map((item) => (
                <button key={item.id} type="button" role="tab" aria-selected={reservationTab === item.id}
                  onClick={() => setReservationTab(item.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs transition ${reservationTab === item.id ? 'bg-gold text-on-accent' : 'text-white/60 hover:bg-white/5'}`}>
                  {item.label} ({groups[item.id].length})
                </button>
              ))}
            </div>
            <div className="mt-6 space-y-4">
              {loading.bookings ? (
                <div className="luxury-card space-y-3 p-6">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
              ) : errors.bookings ? (
                <ErrorState message={errors.bookings} onRetry={loadBookings} />
              ) : displayed.length === 0 ? (
                <EmptyState title="No reservations here" message="Stays in this category will appear once you book." />
              ) : displayed.map((booking) => {
                const pricing = getPricing(booking)
                return (
                  <article key={booking._id} className="luxury-card flex flex-col gap-4 p-5 md:flex-row md:items-center md:p-6">
                    <img src={booking.room?.images?.[0] || placeholderImage} alt="" className="h-28 w-full rounded-xl object-cover md:w-40" />
                    <div className="min-w-0 flex-1">
                      <p className="font-playfair text-lg text-white">{booking.hotel?.name || 'Hotel'}</p>
                      <p className="text-sm text-white/60">{booking.room?.roomType || 'Room'} · {booking.guests} guests · {pricing.nights} nights</p>
                      <p className="mt-1 text-sm text-white/60">{new Date(booking.checkInDate).toDateString()} → {new Date(booking.checkOutDate).toDateString()}</p>
                      <p className="mt-1 text-sm text-ivory">{formatPrice(booking.totalPrice)} · {booking.isPaid ? 'Paid' : 'Awaiting payment'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setDetail(booking)} className="ghost-button px-4 py-2 text-xs">Details</button>
                      <button type="button" onClick={() => printInvoice(booking)} className="ghost-button px-4 py-2 text-xs">Invoice</button>
                      <button type="button" onClick={() => downloadReceipt(booking)} className="ghost-button px-4 py-2 text-xs">Receipt</button>
                      {booking.status === 'pending' && !booking.isPaid && new Date(booking.checkInDate) > new Date() && (
                        <button type="button" onClick={() => openModify(booking)} className="gold-button px-4 py-2 text-xs">Modify</button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {tab === 'loyalty' && (
          <section className="mt-8" aria-label="Loyalty">
            {loading.loyalty ? (
              <div className="luxury-card p-6"><Skeleton className="h-40 w-full" /></div>
            ) : errors.loyalty ? (
              <ErrorState message={errors.loyalty} onRetry={loadLoyalty} />
            ) : loyalty ? (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="luxury-card p-6">
                  <p className="text-xs uppercase tracking-widest text-white/50">Returning guest benefit</p>
                  <p className="mt-2 font-playfair text-3xl text-ivory">{loyalty.repeatGuest.discountPercent}%</p>
                  <p className="mt-1 text-sm text-white/60">
                    {loyalty.repeatGuest.eligible
                      ? `Applied automatically to eligible bookings after ${loyalty.completedStays} prior stay${loyalty.completedStays === 1 ? '' : 's'}.`
                      : `Complete your first stay to qualify. ${loyalty.completedStays} qualifying stay${loyalty.completedStays === 1 ? '' : 's'} so far.`}
                  </p>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gold" style={{ width: loyalty.repeatGuest.eligible ? '100%' : '0%' }} />
                  </div>
                </div>
                <div className="luxury-card p-6">
                  <p className="text-xs uppercase tracking-widest text-white/50">Longer stay savings</p>
                  <p className="mt-2 text-sm text-white/60">Applied by the booking engine when a stay reaches these lengths.</p>
                  <ul className="mt-4 space-y-3">
                    {loyalty.lengthOfStay.map((tier) => (
                      <li key={tier.minNights} className="flex items-center justify-between text-sm">
                        <span className="text-white/70">{tier.minNights}+ nights</span>
                        <span className="text-ivory">{tier.discountPercent}% off</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="luxury-card p-6 md:col-span-2">
                  <p className="text-xs uppercase tracking-widest text-white/50">Booking history</p>
                  <p className="mt-2 font-playfair text-2xl text-white">{loyalty.completedStays}</p>
                  <p className="text-sm text-white/60">Confirmed, in-progress and completed stays with SmartStayX.</p>
                </div>
              </div>
            ) : null}
          </section>
        )}

        {tab === 'notifications' && (
          <section className="mt-8" aria-label="Notifications">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-white/60">{unreadCount} unread</p>
              {unreadCount > 0 && (
                <button type="button" onClick={markAllRead} className="ghost-button px-4 py-2 text-xs">Mark all as read</button>
              )}
            </div>
            {loading.notifications ? (
              <div className="luxury-card p-6"><Skeleton className="h-32 w-full" /></div>
            ) : errors.notifications ? (
              <ErrorState message={errors.notifications} onRetry={loadNotifications} />
            ) : notifications.length === 0 ? (
              <EmptyState title="No notifications yet" message="Booking confirmations, payment updates and check-in reminders will appear here." />
            ) : (
              <div className="space-y-3" role="log" aria-live="polite">
                {notifications.map((notification) => (
                  <article key={notification._id} className={`luxury-card p-5 ${notification.isRead ? 'opacity-70' : 'border-gold/30'}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-playfair text-lg text-white">{notification.title}</p>
                        <p className="mt-1 text-sm text-white/60">{notification.message}</p>
                        <p className="mt-2 text-xs text-white/50">{new Date(notification.createdAt).toLocaleString()}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        {!notification.isRead && (
                          <button type="button" onClick={() => markRead(notification._id)} className="gold-button px-3 py-1.5 text-[11px]">Mark read</button>
                        )}
                        {notification.booking && (
                          <button type="button" onClick={() => setDetail(notification.booking)} className="text-xs text-white/50 underline">View reservation</button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title="Reservation details" subtitle={detail?.hotel?.name}>
        {detail && (
          <div className="space-y-4 text-sm">
            <p className="text-white/60">{detail.room?.roomType || 'Room'} · Reference {detail._id}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <p><span className="text-white/50">Check-in: </span>{new Date(detail.checkInDate).toDateString()}</p>
              <p><span className="text-white/50">Check-out: </span>{new Date(detail.checkOutDate).toDateString()}</p>
              <p><span className="text-white/50">Guests: </span>{detail.guests}</p>
              <p><span className="text-white/50">Status: </span>{detail.status}</p>
              <p><span className="text-white/50">Payment: </span>{detail.isPaid ? 'Paid' : 'Unpaid'}</p>
              <p><span className="text-white/50">Method: </span>{detail.paymentMethod || 'Pay At Hotel'}</p>
            </div>
            <div className="rounded-xl border border-white/10 p-4">
              <p>Base rate: {formatPrice(getPricing(detail).baseTotal)}</p>
              <p>Adjustment: {formatPrice(getPricing(detail).surgeAmount)}</p>
              <p className="mt-2 font-medium text-ivory">Total: {formatPrice(detail.totalPrice)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => printInvoice(detail)} className="ghost-button px-4 py-2 text-xs">Print invoice</button>
              <button type="button" onClick={() => downloadReceipt(detail)} className="ghost-button px-4 py-2 text-xs">Download receipt</button>
              {detail.status === 'pending' && !detail.isPaid && new Date(detail.checkInDate) > new Date() && (
                <button type="button" onClick={() => { setDetail(null); openModify(detail) }} className="gold-button px-4 py-2 text-xs">Modify reservation</button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={Boolean(modify)} onClose={() => setModify(null)} title="Modify reservation" subtitle="Dates and guest count">
        {modify && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Check-in"><input type="date" className="luxury-input w-full" value={modify.checkInDate} onChange={(e) => { setModify((m) => ({ ...m, checkInDate: e.target.value })); setModifyPreview(null) }} /></Field>
              <Field label="Check-out"><input type="date" className="luxury-input w-full" value={modify.checkOutDate} onChange={(e) => { setModify((m) => ({ ...m, checkOutDate: e.target.value })); setModifyPreview(null) }} /></Field>
              <Field label="Guests"><input type="number" min="1" className="luxury-input w-full" value={modify.guests} onChange={(e) => { setModify((m) => ({ ...m, guests: Math.max(1, Number(e.target.value)) })); setModifyPreview(null) }} /></Field>
            </div>
            <button type="button" onClick={previewModify} disabled={previewing} className="ghost-button px-5 py-2 text-xs">
              {previewing ? 'Checking…' : 'Check availability & price'}
            </button>
            {modifyPreview?.error && <p className="text-sm text-red-400" role="alert">{modifyPreview.error}</p>}
            {modifyPreview?.pricing && (
              <div className="rounded-xl border border-gold/20 p-4 text-sm">
                <p>{modifyPreview.pricing.nights} nights · {formatPrice(modifyPreview.pricing.dynamicPerNight)} per night</p>
                <p>New total: <span className="text-ivory">{formatPrice(modifyPreview.pricing.totalPrice)}</span></p>
                <p>{modifyPreview.label}: <span className="text-ivory">{formatPrice(Math.abs(modifyPreview.difference))}</span></p>
                <p className="mt-2 text-xs text-white/50">No extra fee is charged; this is the difference from your current total.</p>
              </div>
            )}
            <div className="flex gap-3">
              <button type="button" onClick={confirmModify} disabled={!modifyPreview?.pricing || modifying} className="gold-button px-6 py-2 text-xs disabled:opacity-50">
                {modifying ? 'Updating…' : 'Confirm changes'}
              </button>
              <button type="button" onClick={() => setModify(null)} className="text-sm text-white/60">Cancel</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export { classifyBookings, getPricing }

export default GuestHub
