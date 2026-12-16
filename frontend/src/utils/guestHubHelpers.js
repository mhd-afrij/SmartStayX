// Helpers for GuestHub booking classification and invoice pricing breakdown.

export const getPricing = (booking) => {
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

export const classifyBookings = (bookings, now = new Date()) => {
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
