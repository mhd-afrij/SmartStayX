// pricingController.js — owner-scoped dynamic pricing configuration.
// The booking engine already reads Hotel.pricingRules; null means "inherit global default".
import Hotel from '../models/Hotel.js'
import bookingConfig from '../configs/bookingConfig.js'
import { getOwnedHotelIds } from '../utils/ownerScope.js'

const RULE_KEYS = [
  'weekendSurcharge', 'highOccupancyThreshold', 'highOccupancySurcharge', 'holdMinutes',
  'seasonalOverrides', 'lengthOfStayDiscounts', 'lastMinuteDiscount',
  'earlyBirdWindowDays', 'earlyBirdDiscount', 'repeatGuestDiscount',
]

const defaults = () => ({
  weekendSurcharge: bookingConfig.weekendSurcharge,
  highOccupancyThreshold: bookingConfig.highOccupancyThreshold,
  highOccupancySurcharge: bookingConfig.highOccupancySurcharge,
  holdMinutes: bookingConfig.holdMinutes,
  seasonalOverrides: bookingConfig.seasonalRules,
  lengthOfStayDiscounts: bookingConfig.lengthOfStayDiscounts,
  lastMinuteDiscount: bookingConfig.lastMinuteDiscount,
  earlyBirdWindowDays: bookingConfig.earlyBirdWindowDays,
  earlyBirdDiscount: bookingConfig.earlyBirdDiscount,
  repeatGuestDiscount: bookingConfig.repeatGuestDiscount,
  lastMinuteWindowHours: bookingConfig.lastMinuteWindowHours,
})

const present = (hotel) => ({
  hotelId: String(hotel._id),
  hotelName: hotel.name,
  rules: RULE_KEYS.reduce((acc, key) => {
    acc[key] = hotel.pricingRules?.[key] ?? null
    return acc
  }, {}),
})

export const getPricingConfig = async (req, res) => {
  try {
    const ownerId = req.user?._id
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const owned = await getOwnedHotelIds(ownerId)
    const requested = req.query.hotelId
    const ids = !requested || requested === 'all' ? owned : (owned.includes(String(requested)) ? [String(requested)] : [])
    const hotels = ids.length ? await Hotel.find({ _id: { $in: ids } }).select('name pricingRules').lean() : []

    return res.json({
      success: true,
      pricing: {
        configs: hotels.map(present),
        defaults: defaults(),
        fields: RULE_KEYS,
      },
    })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

export const updatePricingConfig = async (req, res) => {
  try {
    const ownerId = req.user?._id
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const { hotelId, ...rules } = req.body
    const hotel = await Hotel.findOne({ _id: hotelId, owner: ownerId })
    if (!hotel) return res.json({ success: false, message: 'Hotel not found' })

    const provided = RULE_KEYS.filter((key) => rules[key] !== undefined)
    if (provided.length === 0) return res.json({ success: false, message: 'No pricing rules supplied' })

    for (const key of provided) {
      hotel.pricingRules[key] = rules[key]
    }
    await hotel.save()

    return res.json({ success: true, message: 'Pricing rules saved', pricing: present(hotel) })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}
