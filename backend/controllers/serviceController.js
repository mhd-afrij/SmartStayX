// serviceController.js — Room service request handling and status updates
import mongoose from 'mongoose';
import ServiceRequest from "../models/ServiceRequest.js";
import Staff from "../models/Staff.js";
import Booking from "../models/Booking.js";
import Hotel from "../models/Hotel.js";
import { BOOKING_STATUS } from "../constants/bookingStatuses.js";

// Service request management: guest requests, staff assignment, owner oversight.
// Map service types to required staff roles
const ROLE_MAP = {
  Housekeeping: "Housekeeping",
  Maintenance: "Maintenance",
  "Room Service": "Room Service",
  Other: "Front Desk",
};

// Only the hotel owner may change its staff or service requests.
const ownsHotel = async (ownerId, hotelId) =>
  Boolean(ownerId && hotelId && (await Hotel.exists({ _id: hotelId, owner: ownerId })));

// Create a service request and auto-assign to the least-loaded staff member
export const requestService = async (req, res) => {
  try {
    const { serviceType, requestDetails, roomId, hotelId } = req.body;
    const guestId = req.user._id;

    if (typeof roomId !== 'string' || typeof hotelId !== 'string') {
      return res.json({ success: false, message: 'Invalid room or hotel ID' });
    }

    const activeBooking = await Booking.findOne({
      user: guestId,
      room: roomId,
      hotel: hotelId,
      status: BOOKING_STATUS.CONFIRMED,
    });

    if (!activeBooking) {
      return res.json({ success: false, message: "No active booking found for this room/hotel." });
    }

    const requiredRole = ROLE_MAP[serviceType] || "Front Desk";
    
// Automatically assign to available staff with least workload
    const availableStaff = await Staff.find({
      hotel: hotelId,
      role: requiredRole,
      isAvailable: true,
    });

    availableStaff.sort((a, b) => a.assignedRequests.length - b.assignedRequests.length);
    const assignedStaff = availableStaff.length > 0 ? availableStaff[0] : null;

    const newRequest = await ServiceRequest.create({
      guest: guestId,
      hotel: hotelId,
      room: roomId,
      serviceType,
      requestDetails,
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
