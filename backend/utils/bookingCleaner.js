// bookingCleaner.js — Periodic cleanup job for expired booking holds
import Booking from '../models/Booking.js'
import logger from './logger.js'
import bookingConfig from '../config/bookingConfig.js'
import { notifyCheckInReminder } from './notificationHelper.js'

// Periodic background job that expires pending bookings past their hold window.

// Holds the setInterval reference for the cleaner job
let intervalId = null

// Starts the periodic booking cleaner interval that expires pending bookings past their hold window
const startBookingCleanerInternal = (options = {}) => {
  const intervalMs = (options.intervalMinutes || bookingConfig.holdCleanupIntervalMinutes) * 60 * 1000
  if (intervalId) return

  intervalId = setInterval(async () => {
    try {
      // Mark all pending bookings whose hold has expired (excluding Pay At Hotel check-in deadlines)
      const now = new Date()
      const res = await Booking.updateMany(
        { status: 'pending', paymentMethod: { $ne: 'Pay At Hotel' }, holdExpiresAt: { $lte: now } },
        { $set: { status: 'expired' } }
      )
      // Log count of expired holds if any were released
      if (res.modifiedCount && res.modifiedCount > 0 && logger?.info) {
        logger.info('Released %d expired booking holds', res.modifiedCount)
      }

      // Auto-cancel unpaid Pay At Hotel bookings once the confirmed check-in date has passed
      const autoCancelRes = await Booking.updateMany(
        {
          paymentMethod: 'Pay At Hotel',
          isPaid: false,
          status: { $in: ['pending', 'confirmed'] },
          holdExpiresAt: { $lte: now },
        },
        {
          $set: {
            status: 'cancelled',
            cancellationReason: 'Auto-cancelled: payment not completed at hotel on confirmed check-in date',
          },
        }
      )
      if (autoCancelRes.modifiedCount && autoCancelRes.modifiedCount > 0 && logger?.info) {
        logger.info('Auto-cancelled %d unpaid Pay At Hotel bookings past check-in date', autoCancelRes.modifiedCount)
      }

      // One-time check-in reminder for confirmed stays starting within 24 hours
      const dueForReminder = await Booking.find({
        status: 'confirmed',
        checkInDate: { $gt: now, $lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
        checkInReminderSent: { $ne: true },
      }).select('user hotel room')
      for (const booking of dueForReminder) {
        await notifyCheckInReminder(booking)
        await Booking.updateOne({ _id: booking._id }, { $set: { checkInReminderSent: true } })
      }
    } catch (err) {
      logger.error('bookingCleaner error: %s', err.message)
    }
  }, intervalMs)

  // Optionally log that the cleaner started
  if (process.env.BOOKING_CLEANER_LOGS === 'true') {
    logger.info('Booking cleaner started (every %d ms)', intervalMs)
  }
}

// Stops the booking cleaner interval
const stopBookingCleaner = () => {
  if (!intervalId) return
  clearInterval(intervalId)
  intervalId = null
  logger.info('Booking cleaner stopped')
}

export { stopBookingCleaner }
export default startBookingCleanerInternal
