// housekeepingController.js — room-status board with history, priority and staffing.
import Room from '../models/Room.js'
import Staff from '../models/Staff.js'
import { resolveHotelFilter, ownsRoom } from '../utils/ownerScope.js'

// Legacy rooms keep their old enum value until touched; present them on the new board.
const LEGACY_STATUS = { clean: 'ready', in_progress: 'cleaning', inspection: 'inspected' }
const present = (room) => {
  const data = typeof room.toObject === 'function' ? room.toObject() : room
  data.housekeepingStatus = LEGACY_STATUS[data.housekeepingStatus] || data.housekeepingStatus
  data.lastUpdated = data.housekeeping?.lastUpdated || data.updatedAt
  return data
}

export const getHousekeepingBoard = async (req, res) => {
  try {
    const ownerId = req.user?._id
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const hotelIds = await resolveHotelFilter(ownerId, req.query.hotelId)
    const [rooms, staff] = await Promise.all([
      Room.find({ hotel: { $in: hotelIds } })
        .select('roomNumber roomType housekeepingStatus housekeeping maintenanceStatus isAvailable updatedAt')
        .sort({ roomNumber: 1 })
        .lean(),
      Staff.find({ hotel: { $in: hotelIds }, role: 'Housekeeping' }).select('name isAvailable').lean(),
    ])

    return res.json({
      success: true,
      housekeeping: {
        rooms: rooms.map(present),
        staff,
        counts: rooms.reduce((totals, room) => {
          const status = LEGACY_STATUS[room.housekeepingStatus] || room.housekeepingStatus
          totals[status] = (totals[status] || 0) + 1
          return totals
        }, {}),
      },
    })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

export const updateHousekeepingStatus = async (req, res) => {
  try {
    const ownerId = req.user?._id
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const { roomId } = req.params
    const { status, priority, assignedStaff, notes } = req.body
    const scoped = await ownsRoom(ownerId, roomId)
    if (!scoped) return res.json({ success: false, message: 'Room not found' })

    const room = await Room.findById(roomId)
    const changed = room.housekeepingStatus !== status
    room.housekeepingStatus = status
    if (priority !== undefined) room.housekeeping.priority = priority
    if (assignedStaff !== undefined) room.housekeeping.assignedStaff = assignedStaff
    if (notes !== undefined) room.housekeeping.notes = notes
    room.housekeeping.lastUpdated = new Date()
    if (changed || notes !== undefined) {
      room.housekeeping.history.push({
        status,
        changedBy: String(ownerId),
        changedAt: new Date(),
        note: notes || '',
      })
    }
    await room.save()

    return res.json({ success: true, message: 'Room status updated', room: present(room) })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

export const reportMaintenance = async (req, res) => {
  try {
    const ownerId = req.user?._id
    if (!ownerId) return res.json({ success: false, message: 'Not authorized' })

    const { roomId, issue } = req.body || {}
    const cleanIssue = String(issue || '').trim()
    if (!roomId || !cleanIssue) {
      return res.status(400).json({ success: false, message: 'Room and issue description are required' })
    }

    const scoped = await ownsRoom(ownerId, roomId)
    if (!scoped) return res.status(404).json({ success: false, message: 'Room not found' })

    const room = await Room.findById(roomId)
    room.isAvailable = false
    room.housekeepingStatus = 'maintenance'
    room.maintenanceStatus = 'out_of_service'
    room.housekeeping.notes = cleanIssue
    room.housekeeping.lastUpdated = new Date()
    room.housekeeping.history.push({
      status: 'maintenance',
      changedBy: String(ownerId),
      changedAt: new Date(),
      note: cleanIssue,
    })
    await room.save()

    return res.json({ success: true, message: 'Maintenance issue reported', room: present(room) })
  } catch (error) {
    return res.json({ success: false, message: error.message })
  }
}

export const getMaintenanceBoard = async (req, res) => {
  try {
    if (!req.user?._id) return res.status(401).json({ success: false, message: 'Not authorized' })
    const hotelIds = await resolveHotelFilter(req.user, req.query.hotelId)
    const rooms = await Room.find({
      hotel: { $in: hotelIds },
      $or: [
        { maintenanceStatus: 'out_of_service' },
        { operationalStatus: 'maintenance' },
      ],
    })
      .select('roomNumber roomType maintenanceStatus operationalStatus maintenanceReason isAvailable updatedAt')
      .sort({ updatedAt: -1 })
      .lean()

    return res.json({ success: true, maintenanceRooms: rooms })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

export const resolveMaintenance = async (req, res) => {
  try {
    if (!req.user?._id) return res.status(401).json({ success: false, message: 'Not authorized' })
    const { roomId } = req.params
    const room = await ownsRoom(req.user, roomId)
    if (!room) return res.status(404).json({ success: false, message: 'Room not found or unauthorized' })

    const updated = await Room.findByIdAndUpdate(
      roomId,
      {
        $set: {
          maintenanceStatus: 'operational',
          operationalStatus: 'operational',
          maintenanceReason: '',
          isAvailable: true,
        },
      },
      { new: true }
    )
    return res.json({ success: true, room: present(updated) })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}
