// socketService.js — Authenticated Socket.IO server with user & hotel room isolation.
import { Server } from 'socket.io';
import { verifyToken } from '@clerk/express';
import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import { ROLES, normalizeRole } from '../constants/roles.js';

let ioInstance = null;

export const canJoinHotelRoom = async (user, hotelId) => {
  if (!user || !hotelId) return false;
  const role = normalizeRole(user.role);
  if (role === ROLES.SUPER_ADMIN) return true;
  if (user.assignedHotelId && String(user.assignedHotelId) === String(hotelId)) return true;
  if (Array.isArray(user.assignedHotels) && user.assignedHotels.map(String).includes(String(hotelId))) return true;
  if (role === ROLES.HOTEL_OWNER) {
    const owned = await Hotel.findOne({ _id: hotelId, owner: user._id }).select('_id').lean();
    return Boolean(owned);
  }
  return false;
};

export const initSocketServer = (httpServer, allowedOrigins = ['http://localhost:5173']) => {
  ioInstance = new Server(httpServer, {
    cors: { origin: allowedOrigins, methods: ['GET', 'POST'] },
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000 },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) return next(new Error('Authentication token required'));

      const payload = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
      const userId = payload?.sub;
      if (!userId) return next(new Error('Invalid token'));

      const user = await User.findById(userId).lean();
      if (!user || (user.accountStatus && user.accountStatus !== 'ACTIVE')) {
        return next(new Error('Account inactive or not found'));
      }
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized socket connection'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);

    socket.on('hotel:join', async (hotelId, ack) => {
      try {
        const allowed = await canJoinHotelRoom(socket.user, hotelId);
        if (!allowed) {
          if (typeof ack === 'function') ack({ success: false, message: 'Forbidden hotel room' });
          return;
        }
        socket.join(`hotel:${hotelId}`);
        if (typeof ack === 'function') ack({ success: true });
      } catch {
        if (typeof ack === 'function') ack({ success: false, message: 'Failed to join room' });
      }
    });

    socket.on('error', () => {});
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return false;
  ioInstance.to(`user:${userId}`).emit(event, payload);
  return true;
};

export const emitToHotel = (hotelId, event, payload) => {
  if (!ioInstance || !hotelId) return false;
  ioInstance.to(`hotel:${hotelId}`).emit(event, payload);
  return true;
};
