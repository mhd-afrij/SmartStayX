// bookingConfig.js — Booking business rules: hold times, last-minute window, surcharges
// Booking configuration — all dynamic pricing rules, hold/window settings,
// seasonal rules, and discount tiers. Values are read from env vars when available.
const bookingConfig = {
  // Duration (minutes) a pending booking hold is reserved
  get holdMinutes() {
    return parseInt(process.env.BOOKING_HOLD_MINUTES) || 15
  },
  // Interval (minutes) between expired-hold cleanup runs
  get holdCleanupIntervalMinutes() {
    return parseInt(process.env.BOOKING_HOLD_CLEANUP_INTERVAL_MINUTES) || 1
  },
  // Surcharge multiplier for Friday/Saturday check-ins
  get weekendSurcharge() {
    return parseFloat(process.env.BOOKING_WEEKEND_SURCHARGE) || 0.15
  },
  // Occupancy ratio above which high-demand surcharge applies
  get highOccupancyThreshold() {
    return parseFloat(process.env.BOOKING_HIGH_OCCUPANCY_THRESHOLD) || 0.8
  },
  // Surcharge multiplier when occupancy exceeds threshold
  get highOccupancySurcharge() {
    return parseFloat(process.env.BOOKING_HIGH_OCCUPANCY_SURCHARGE) || 0.10
  },
  // Hours before check-in that qualifies as "last minute"
  get lastMinuteWindowHours() {
    return parseInt(process.env.BOOKING_LAST_MINUTE_HOURS) || 48
  },
  // Default currency code for pricing display
  get defaultCurrency() {
    return process.env.DEFAULT_CURRENCY || 'USD'
  },
  // Default country for localization
  get defaultCountry() {
    return process.env.DEFAULT_COUNTRY || 'Sri Lanka'
  },
  // Email domain used for placeholder guest emails
  get placeholderEmailDomain() {
    return process.env.PLACEHOLDER_EMAIL_DOMAIN || '@placeholder.local'
  },

  // ── Seasonal Pricing ──────────────────────────────────────────────
  // JSON array of seasonal pricing rules (parsed from env or defaults)
  get seasonalRules() {
    const raw = process.env.BOOKING_SEASONAL_RULES
    if (!raw) return defaultSeasonalRules
    try { return JSON.parse(raw) } catch { return defaultSeasonalRules }
  },
  // JSON array of length-of-stay discount tiers (parsed from env or defaults)
  get lengthOfStayDiscounts() {
    const raw = process.env.BOOKING_LOS_DISCOUNTS
    if (!raw) return defaultLosDiscounts
    try { return JSON.parse(raw) } catch { return defaultLosDiscounts }
  },
  // Discount fraction for last-minute bookings
  get lastMinuteDiscount() {
    return parseFloat(process.env.BOOKING_LAST_MINUTE_DISCOUNT) || 0.15
  },
  // Redis lock TTL in milliseconds
  get lockTimeoutMs() {
    return parseInt(process.env.BOOKING_LOCK_TIMEOUT_MS) || 10000
  },
  // Delay between Redis lock retry attempts (ms)
  get lockRetryDelayMs() {
    return parseInt(process.env.BOOKING_LOCK_RETRY_DELAY_MS) || 200
  },
  // Maximum number of Redis lock retry attempts
  get lockMaxRetries() {
    return parseInt(process.env.BOOKING_LOCK_MAX_RETRIES) || 15
  },

  // ── Smart Guest Discounts ──────────────────────────────────────────
  // Minimum days before check-in to qualify for early-bird discount
  get earlyBirdWindowDays() {
    return parseInt(process.env.BOOKING_EARLY_BIRD_DAYS) || 30
  },
  // Discount fraction for early-bird bookings
  get earlyBirdDiscount() {
    return parseFloat(process.env.BOOKING_EARLY_BIRD_DISCOUNT) || 0.10
  },
  // Discount fraction for returning guests
  get repeatGuestDiscount() {
    return parseFloat(process.env.BOOKING_REPEAT_GUEST_DISCOUNT) || 0.05
  },
}

const defaultSeasonalRules = [
  { name: 'new-year',  start: '12-26', end: '01-05', multiplier: 1.4 },
  { name: 'summer',    start: '06-01', end: '08-31', multiplier: 1.2 },
  { name: 'christmas', start: '12-20', end: '12-27', multiplier: 1.5 },
]

const defaultLosDiscounts = [
  { minNights: 7,  discount: 0.10 },
  { minNights: 14, discount: 0.20 },
  { minNights: 21, discount: 0.30 },
]

export default bookingConfig
