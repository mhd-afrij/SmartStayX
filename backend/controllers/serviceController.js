// serviceController.js — Room service request handling and status updates
import mongoose from 'mongoose';
import ServiceRequest from "../models/ServiceRequest.js";
import HotelService from "../models/HotelService.js";
import Staff from "../models/Staff.js";
import Booking from "../models/Booking.js";
import Hotel from "../models/Hotel.js";
import { BOOKING_STATUS } from "../constants/bookingStatuses.js";
import { ROLES } from "../constants/roles.js";

// Service request management: guest requests, staff assignment, owner oversight.
// Map service types to required staff roles
const ROLE_MAP = {
  Housekeeping: "Housekeeping",
  Maintenance: "Maintenance",
  "Room Service": "Room Service",
  Other: "Front Desk",
};

// Check if user owns or is assigned to manage the hotel.
const ownsHotel = async (ownerOrUser, hotelId) => {
  if (!ownerOrUser || !hotelId) return false;
  const isUserObj = typeof ownerOrUser === "object" && ownerOrUser._id;
  const userId = isUserObj ? ownerOrUser._id : ownerOrUser;
  if (isUserObj && ownerOrUser.role === ROLES.SUPER_ADMIN) return true;
  if (isUserObj && Array.isArray(ownerOrUser.assignedHotels) && ownerOrUser.assignedHotels.map(String).includes(String(hotelId))) {
    return true;
  }
  return Boolean(await Hotel.exists({ _id: hotelId, owner: userId }));
};

const SERVICE_TYPE_NORMALIZE = {
  housekeeping: "Housekeeping",
  maintenance: "Maintenance",
  room_service: "Room Service",
  "room service": "Room Service",
  airport_transfer: "Other",
  concierge: "Other",
  other: "Other",
};

// Create a service request and auto-assign to the least-loaded staff member
export const requestService = async (req, res) => {
  try {
    const { serviceType, requestDetails = "", roomId, hotelId, bookingId } = req.body;
    const guestId = req.user._id;

    const rawType = String(serviceType || "").trim();
    const normalizedServiceType = SERVICE_TYPE_NORMALIZE[rawType.toLowerCase()] || rawType;
    const detailsPrefix = ["airport_transfer", "concierge"].includes(rawType.toLowerCase())
      ? `[${rawType.replace(/_/g, " ")}] `
      : "";
    const finalDetails = `${detailsPrefix}${String(requestDetails || "").trim()}`.trim();

    let resolvedRoomId = roomId;
    let resolvedHotelId = hotelId;
    let activeBooking = null;

    if (bookingId) {
      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        return res.status(400).json({ success: false, message: "Invalid booking ID" });
      }
      activeBooking = await Booking.findOne({
        _id: bookingId,
        user: guestId,
        status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      });
      if (!activeBooking) {
        return res.json({ success: false, message: "No active booking found for this booking ID." });
      }
      resolvedRoomId = String(activeBooking.room);
      resolvedHotelId = String(activeBooking.hotel);
    } else {
      if (typeof resolvedRoomId !== 'string' || typeof resolvedHotelId !== 'string') {
        return res.json({ success: false, message: 'Invalid room or hotel ID' });
      }
      activeBooking = await Booking.findOne({
        user: guestId,
        room: resolvedRoomId,
        hotel: resolvedHotelId,
        status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      });
      if (!activeBooking) {
        return res.json({ success: false, message: "No active booking found for this room/hotel." });
      }
    }

    const requiredRole = ROLE_MAP[normalizedServiceType] || "Front Desk";

    // Automatically assign to available staff with least workload
    const availableStaff = await Staff.find({
      hotel: resolvedHotelId,
      role: requiredRole,
      isAvailable: true,
    });

    availableStaff.sort((a, b) => a.assignedRequests.length - b.assignedRequests.length);
    const assignedStaff = availableStaff.length > 0 ? availableStaff[0] : null;

    const newRequest = await ServiceRequest.create({
      guest: guestId,
      hotel: resolvedHotelId,
      room: resolvedRoomId,
      serviceType: normalizedServiceType,
      requestDetails: finalDetails,
      status: assignedStaff ? "assigned" : "pending",
      staffAssigned: assignedStaff ? assignedStaff._id : null,
    });

    if (assignedStaff) {
      assignedStaff.assignedRequests.push(newRequest._id);
      await assignedStaff.save();
    }

    res.json({
      success: true,
      message: assignedStaff
        ? `Request assigned to ${assignedStaff.name}`
        : "Request received and pending assignment.",
      requestId: newRequest._id,
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Update service request status (complete/cancel) and track delay if applicable
export const updateServiceStatus = async (req, res) => {
  try {
    const { requestId, status } = req.body;

    if (typeof requestId !== 'string') {
      return res.json({ success: false, message: 'Invalid request ID' });
    }

    const request = await ServiceRequest.findById(requestId);
    if (!request) return res.json({ success: false, message: "Request not found" });

    if (!(await ownsHotel(req.user?._id, request.hotel))) {
      return res.json({ success: false, message: "Not authorized for this hotel" });
    }

    if (status === "completed") {
      // Mark completed, calculate delay, free assigned staff
      request.status = "completed";
      request.completedAt = new Date();

      const durationMs = request.completedAt - request.requestedAt;
      const durationMin = Math.floor(durationMs / 60000);
      if (durationMin > 60) {
        request.delayMinutes = durationMin - 60;
      }

      if (request.staffAssigned) {
        await Staff.findByIdAndUpdate(request.staffAssigned, {
          $pull: { assignedRequests: request._id },
        });
      }
    } else if (status === "cancelled") {
      request.status = "cancelled";
      if (request.staffAssigned) {
        await Staff.findByIdAndUpdate(request.staffAssigned, {
          $pull: { assignedRequests: request._id },
        });
      }
    }

    await request.save();
    res.json({ success: true, message: `Service marked as ${status}` });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Get service request history for a hotel (owner-only, scoped to owned hotels)
export const getHotelServiceHistory = async (req, res) => {
  try {
    const { hotelId } = req.query;
    const ownerId = req.user?._id;

    if (!ownerId) {
      return res.json({ success: false, message: "User not authenticated" });
    }

    const ownedHotels = await Hotel.find({ owner: ownerId }).select("_id");
    if (!ownedHotels.length) {
      return res.json({ success: true, history: [] });
    }

    const ownedHotelIds = ownedHotels.map((h) => h._id);

    let hotelMatch = {};
    if (!hotelId || hotelId === "all") {
      hotelMatch = { hotel: { $in: ownedHotelIds } };
    } else {
      const isOwned = ownedHotelIds.some((id) => String(id) === String(hotelId));
      if (!isOwned) {
        return res.json({ success: false, message: "Not authorized for this hotel" });
      }
      hotelMatch = { hotel: String(hotelId) };
    }

    const history = await ServiceRequest.find(hotelMatch)
      .populate("staffAssigned room guest")
      .sort({ createdAt: -1 });

    res.json({ success: true, history });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Add a new staff member to a hotel
export const addStaff = async (req, res) => {
  try {
    const { name, role, hotelId } = req.body;
    if (!hotelId || hotelId === "all" || typeof hotelId !== 'string') {
      return res.json({ success: false, message: 'Please select a valid hotel before adding staff' });
    }
    const hotel = await Hotel.findById(hotelId);
    if (!hotel) return res.json({ success: false, message: 'Hotel not found' });
    if (String(hotel.owner) !== String(req.user?._id)) {
      return res.json({ success: false, message: 'Not authorized for this hotel' });
    }
    const staff = await Staff.create({ name, role, hotel: hotelId });
    res.json({ success: true, staff });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Get staff list for a hotel with workload count (owner-only)
export const getStaffList = async (req, res) => {
  try {
    const { hotelId } = req.query;
    const ownerId = req.user?._id;

    if (!ownerId) {
      return res.json({ success: false, message: "User not authenticated" });
    }

    const ownedHotels = await Hotel.find({ owner: ownerId }).select("_id");
    if (!ownedHotels.length) {
      return res.json({ success: true, staff: [] });
    }
    const ownedHotelIds = ownedHotels.map((h) => h._id);

    let hotelMatch = {};
    if (!hotelId || hotelId === "all") {
      hotelMatch = { hotel: { $in: ownedHotelIds } };
    } else {
      const isOwned = ownedHotelIds.some((id) => String(id) === String(hotelId));
      if (!isOwned) {
        return res.json({ success: false, message: "Not authorized for this hotel" });
      }
      hotelMatch = { hotel: String(hotelId) };
    }

    const staff = await Staff.find(hotelMatch)
      .populate("assignedRequests")
      .sort({ createdAt: -1 });

    const staffWithWorkload = staff.map((s) => ({
      ...s.toObject(),
      workload: s.assignedRequests?.length || 0,
    }));

    res.json({ success: true, staff: staffWithWorkload });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Update a staff member's name and/or role
export const updateStaff = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, role } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.json({ success: false, message: 'Invalid staff ID' });
    }

    const staff = await Staff.findById(id);
    if (!staff) return res.json({ success: false, message: "Staff not found" });
    if (!(await ownsHotel(req.user?._id, staff.hotel))) {
      return res.json({ success: false, message: "Not authorized for this hotel" });
    }
    if (name !== undefined) staff.name = name;
    if (role !== undefined) staff.role = role;
    await staff.save();
    res.json({ success: true, staff });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Remove a staff member by ID
export const deleteStaff = async (req, res) => {
  try {
    const { id } = req.params;
    if (typeof id !== 'string') return res.json({ success: false, message: "Staff not found" });
    const staff = await Staff.findById(id);
    if (!staff) return res.json({ success: false, message: "Staff not found" });
    if (!(await ownsHotel(req.user?._id, staff.hotel))) {
      return res.json({ success: false, message: "Not authorized for this hotel" });
    }
    await staff.deleteOne();
    res.json({ success: true, message: "Staff removed" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Toggle a staff member's availability on/off
export const toggleStaffAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    if (typeof id !== 'string') return res.json({ success: false, message: "Staff not found" });
    const staff = await Staff.findById(id);
    if (!staff) return res.json({ success: false, message: "Staff not found" });
    if (!(await ownsHotel(req.user?._id, staff.hotel))) {
      return res.json({ success: false, message: "Not authorized for this hotel" });
    }
    staff.isAvailable = !staff.isAvailable;
    await staff.save();
    res.json({ success: true, staff });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Get aggregated service request statistics for a hotel (owner-only)
export const getServiceStats = async (req, res) => {
  try {
    const { hotelId } = req.query;
    const ownerId = req.user?._id;

    if (!ownerId) {
      return res.json({ success: false, message: "User not authenticated" });
    }

    const ownedHotels = await Hotel.find({ owner: ownerId }).select("_id");
    if (!ownedHotels.length) {
      return res.json({ success: true, stats: { pending: 0, assigned: 0, completed: 0, cancelled: 0, total: 0 } });
    }
    const ownedHotelIds = ownedHotels.map((h) => h._id);

    let hotelMatch = {};
    if (!hotelId || hotelId === "all") {
      hotelMatch = { hotel: { $in: ownedHotelIds } };
    } else {
      const isOwned = ownedHotelIds.some((id) => String(id) === String(hotelId));
      if (!isOwned) {
        return res.json({ success: false, message: "Not authorized for this hotel" });
      }
      hotelMatch = { hotel: String(hotelId) };
    }

    const [pending, assigned, completed, cancelled] = await Promise.all([
      ServiceRequest.countDocuments({ ...hotelMatch, status: "pending" }),
      ServiceRequest.countDocuments({ ...hotelMatch, status: "assigned" }),
      ServiceRequest.countDocuments({ ...hotelMatch, status: "completed" }),
      ServiceRequest.countDocuments({ ...hotelMatch, status: "cancelled" }),
    ]);

    res.json({
      success: true,
      stats: { pending, assigned, completed, cancelled, total: pending + assigned + completed + cancelled },
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Public / guest hotel service & room-service menu catalog
export const getServiceCatalog = async (req, res) => {
  try {
    const { hotelId } = req.query;
    const filter = { isAvailable: true };
    if (hotelId) {
      if (!mongoose.Types.ObjectId.isValid(String(hotelId))) {
        return res.status(400).json({ success: false, message: "Invalid hotel ID" });
      }
      filter.hotel = hotelId;
    }
    const items = await HotelService.find(filter).sort({ name: 1 }).lean();
    res.json({ success: true, services: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createServiceCatalogItem = async (req, res) => {
  try {
    const { hotelId, name, description = "", isFree = false, price = 0, operatingHours = "24 Hours", advanceBookingRequired = false } = req.body;
    if (!hotelId || !name) {
      return res.status(400).json({ success: false, message: "hotelId and name are required" });
    }
    if (!(await ownsHotel(req.user, hotelId))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const slug = String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const item = await HotelService.create({
      hotel: hotelId,
      name: String(name).trim(),
      slug,
      description: String(description || "").trim(),
      isFree: Boolean(isFree),
      price: Math.max(0, Number(price) || 0),
      operatingHours: String(operatingHours || "24 Hours"),
      advanceBookingRequired: Boolean(advanceBookingRequired),
      isAvailable: true,
    });
    res.status(201).json({ success: true, service: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateServiceCatalogItem = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await HotelService.findById(id);
    if (!existing) return res.status(404).json({ success: false, message: "Service item not found" });
    if (!(await ownsHotel(req.user, existing.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const allowed = ["name", "description", "isFree", "price", "operatingHours", "advanceBookingRequired", "isAvailable"];
    for (const key of allowed) {
      if (req.body[key] !== undefined) existing[key] = req.body[key];
    }
    await existing.save();
    res.json({ success: true, service: existing });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteServiceCatalogItem = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await HotelService.findById(id);
    if (!existing) return res.status(404).json({ success: false, message: "Service item not found" });
    if (!(await ownsHotel(req.user, existing.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    await existing.deleteOne();
    res.json({ success: true, message: "Service item deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Staff task list & updates (for assigned staff, managers, and owners)
export const getStaffTasks = async (req, res) => {
  try {
    const assignedHotels = Array.isArray(req.user.assignedHotels) ? req.user.assignedHotels : [];
    const ownedHotels = await Hotel.find({ owner: req.user._id }).select("_id").lean();
    const hotelIds = [
      ...new Set([...assignedHotels.map(String), ...ownedHotels.map((h) => String(h._id))]),
    ];
    if (req.user.role !== ROLES.SUPER_ADMIN && hotelIds.length === 0) {
      return res.json({ success: true, tasks: [] });
    }
    const query = req.user.role === ROLES.SUPER_ADMIN ? {} : { hotel: { $in: hotelIds } };
    if (req.query.status) query.status = String(req.query.status);
    const tasks = await ServiceRequest.find(query)
      .populate("room", "roomNumber roomType")
      .populate("staffAssigned", "name role")
      .sort({ requestedAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, tasks });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateStaffTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!["pending", "assigned", "completed", "cancelled"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid task status" });
    }
    const task = await ServiceRequest.findById(id);
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    if (!(await ownsHotel(req.user, task.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    task.status = status;
    if (status === "completed") task.completedAt = new Date();
    await task.save();
    res.json({ success: true, task });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const reassignServiceTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { staffId } = req.body;
    const task = await ServiceRequest.findById(id);
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    if (!(await ownsHotel(req.user, task.hotel))) {
      return res.status(403).json({ success: false, message: "Not authorized for this hotel" });
    }
    const staff = await Staff.findOne({ _id: staffId, hotel: task.hotel });
    if (!staff) return res.status(404).json({ success: false, message: "Staff member not found in this hotel" });
    task.staffAssigned = staff._id;
    if (task.status === "pending") task.status = "assigned";
    await task.save();
    if (!staff.assignedRequests.includes(task._id)) {
      staff.assignedRequests.push(task._id);
      await staff.save();
    }
    res.json({ success: true, task });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
