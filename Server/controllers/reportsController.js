// reportsController.js — owner-scoped reporting and operational analytics.
// All figures are derived from bookings/rooms belonging to the authenticated owner only.
import Booking from '../models/Booking.js'
import Room from '../models/Room.js'
import { BOOKING_STATUS } from '../constants/bookingStatuses.js'
import { resolveHotelFilter } from '../utils/ownerScope.js'

const DAY_MS = 24 * 3600 * 1000
const REVENUE_STATUSES = [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.CHECKED_OUT]
const CLOSED_STATUSES = [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED]

const rangeOf = (from, to) => {
  const end = to ? new Date(to) : new Date()
  end.setUTCHours(23, 59, 59, 999)
  const start = from ? new Date(from) : new Date(end.getTime() - 29 * DAY_MS)
  start.setUTCHours(0, 0, 0, 0)
  return { start, end, days: Math.max(1, Math.ceil((end - start) / DAY_MS) + 1) }
}

const overlaps = (booking, start, end) =>
  new Date(booking.checkInDate) < end && new Date(booking.checkOutDate) > start

const nightsInRange = (booking, start, end) => {
  const from = Math.max(new Date(booking.checkInDate).getTime(), start.getTime())
  const to = Math.min(new Date(booking.checkOutDate).getTime(), end.getTime())
  return Math.max(0, Math.ceil((to - from) / DAY_MS))
}

const round = (value) => Math.round(value * 100) / 100

// Pure aggregation used by both reports and analytics; exported for tests.
export const summarise = ({ bookings, roomCount, start, end, days, taxRate = 0.1 }) => {
  const inRange = bookings.filter((booking) => overlaps(booking, start, end))
  const earning = inRange.filter((booking) => REVENUE_STATUSES.includes(booking.status) && booking.isPaid)
  const active = inRange.filter((booking) => !CLOSED_STATUSES.includes(booking.status))
  const cancelled = inRange.filter((booking) => booking.status === BOOKING_STATUS.CANCELLED)

  const revenue = round(earning.reduce((sum, booking) => sum + (Number(booking.totalPrice) || 0), 0))
  const occupiedRoomNights = active.reduce((sum, booking) => sum + nightsInRange(booking, start, end), 0)
  const availableRoomNights = roomCount * days
  const tax = round(revenue * taxRate)

  const statusCounts = inRange.reduce((counts, booking) => {
    counts[booking.status] = (counts[booking.status] || 0) + 1
    return counts
  }, {})

  const dailyRevenue = {}
  for (const booking of earning) {
    const key = new Date(booking.checkInDate).toISOString().slice(0, 10)
    dailyRevenue[key] = round((dailyRevenue[key] || 0) + (Number(booking.totalPrice) || 0))
  }

  const paidTotal = inRange.filter((b) => b.isPaid).reduce((s, b) => s + (Number(b.totalPrice) || 0), 0)
  const refundedTotal = inRange.filter((b) => b.refundStatus === 'refunded')
    .reduce((s, b) => s + (Number(b.totalPrice) || 0), 0)

  return {
    totalBookings: inRange.length,
    statusCounts,
    revenue,
    taxRate,
    taxCollected: tax,
    netRevenue: round(revenue - tax),
    paidTotal: round(paidTotal),
    unpaidTotal: round(Math.max(0, inRange.reduce((s, b) => s + (Number(b.totalPrice) || 0), 0) - paidTotal)),
    refundedTotal: round(refundedTotal),
    occupiedRoomNights,
    availableRoomNights,
    occupancyPercent: availableRoomNights ? round((occupiedRoomNights / availableRoomNights) * 100) : 0,
    averageDailyRate: occupiedRoomNights ? round(revenue / occupiedRoomNights) : 0,
    revpar: availableRoomNights ? round(revenue / availableRoomNights) : 0,
    bookingConversionPercent: inRange.length ? round((REVENUE_STATUSES.reduce((s, st) => s + (statusCounts[st] || 0), 0) / inRange.length) * 100) : 0,
    cancellationRatePercent: inRange.length ? round((cancelled.length / inRange.length) * 100) : 0,
    revenueTrends: Object.entries(dailyRevenue).sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, revenue: value })),
    period: { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10), days },
  }
}

const loadScope = async (ownerId, hotelId, start, end) => {
  const hotelIds = await resolveHotelFilter(ownerId, hotelId)
  const filter = { hotel: { $in: hotelIds } }
  if (start && end) {
    filter.checkInDate = { $lt: end }
    filter.checkOutDate = { $gt: start }
  }
  const bookings = await Booking.find(filter)
    .populate('room', 'roomType roomNumber').lean()
  const roomCount = await Room.countDocuments({ hotel: { $in: hotelIds } })
  return { bookings, roomCount }
}

// CSV rows per report type. Built manually — no export dependency needed.
export const csvRows = (type, summary) => {
  switch (type) {
    case 'occupancy':
      return [
        { metric: 'Occupied room nights', value: summary.occupiedRoomNights },
        { metric: 'Available room nights', value: summary.availableRoomNights },
        { metric: 'Occupancy %', value: summary.occupancyPercent },
      ]
    case 'bookings':
      return Object.entries(summary.statusCounts).map(([status, count]) => ({ status, count }))
    case 'payments':
      return [
        { metric: 'Paid', value: summary.paidTotal },
        { metric: 'Unpaid', value: summary.unpaidTotal },
        { metric: 'Refunded', value: summary.refundedTotal },
      ]
    case 'tax':
      return [
        { metric: 'Taxable revenue', value: summary.revenue },
        { metric: 'Tax rate', value: summary.taxRate },
        { metric: 'Tax collected', value: summary.taxCollected },
        { metric: 'Net revenue', value: summary.netRevenue },
      ]
    default:
      return summary.revenueTrends.map((row) => ({ date: row.date, revenue: row.revenue }))
  }
}

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
const toCsv = (rows) => {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  return [headers.map(escapeCsv).join(','), ...rows.map((row) => headers.map((h) => escapeCsv(row[h])).join(','))].join('\r\n')
}

export const getReport = async (req, res) => {
  try {
    const ownerId = req.user?._id
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const { type = 'revenue', format = 'json', from, to, hotelId, taxRate } = req.query
    const { start, end, days } = rangeOf(from, to)
    const { bookings, roomCount } = await loadScope(ownerId, hotelId, start, end)
    const rate = taxRate === undefined ? 0.1 : Number(taxRate)
    const summary = summarise({
      bookings, roomCount, start, end, days,
      taxRate: Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : 0.1,
    })

    if (format === 'csv') {
      const csv = toCsv(csvRows(type, summary))
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="${type}-report.csv"`)
      return res.send(csv)
    }

    return res.json({ success: true, report: { type, ...summary } })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

// Analytics keeps the same scope rules and adds the operational KPI set.
export const getAnalytics = async (req, res) => {
  try {
    const ownerId = req.user?._id
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const { start, end, days } = rangeOf(req.query.from, req.query.to)
    const { bookings, roomCount } = await loadScope(ownerId, req.query.hotelId, start, end)
    const summary = summarise({ bookings, roomCount, start, end, days })

    return res.json({
      success: true,
      analytics: {
        revenueTrends: summary.revenueTrends,
        roomOccupancy: { percent: summary.occupancyPercent, occupiedNights: summary.occupiedRoomNights, availableNights: summary.availableRoomNights },
        averageDailyRate: summary.averageDailyRate,
        revpar: summary.revpar,
        bookingConversion: summary.bookingConversionPercent,
        cancellationRate: summary.cancellationRatePercent,
        period: summary.period,
      },
    })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}
