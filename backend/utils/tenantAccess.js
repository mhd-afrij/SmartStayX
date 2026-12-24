// tenantAccess.js — single source of truth for "which hotels may this staff/owner user touch?".
// Used by payment and invoice controllers so a hotel user can never read or act on another tenant's records.
import Hotel from '../models/Hotel.js'
import { ROLES, normalizeRole } from '../constants/roles.js'

// Returns null for SUPER_ADMIN (unrestricted), otherwise the list of hotel ids the user may access:
// assigned hotels plus hotels the user owns. Guests get an empty list.
export const getAccessibleHotelIds = async (user) => {
  if (!user) return []
  const role = normalizeRole(user.role)
  if (role === ROLES.SUPER_ADMIN) return null
  if (role === ROLES.GUEST) return []

  const ids = new Set()
  if (user.assignedHotelId) ids.add(String(user.assignedHotelId))
  if (Array.isArray(user.assignedHotels)) user.assignedHotels.forEach((id) => ids.add(String(id)))
  if (role === ROLES.HOTEL_OWNER && user._id) {
    const owned = await Hotel.find({ owner: user._id }).select('_id').lean()
    owned.forEach((hotel) => ids.add(String(hotel._id)))
  }
  return [...ids]
}

export const canAccessHotel = async (user, hotelId) => {
  const ids = await getAccessibleHotelIds(user)
  if (ids === null) return true
  return Boolean(hotelId) && ids.includes(String(hotelId))
}

// Mongo filter limiting a record set to what the user may see. `field` is the hotel field name.
export const tenantFilter = async (user, { userField = 'user', hotelField = 'hotel' } = {}) => {
  const role = normalizeRole(user?.role)
  if (role === ROLES.SUPER_ADMIN) return {}
  if (role === ROLES.GUEST) return { [userField]: user._id }
  const ids = await getAccessibleHotelIds(user)
  return { [hotelField]: { $in: ids } }
}
