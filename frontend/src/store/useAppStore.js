import { create } from 'zustand';

export const useAppStore = create((set) => ({
  unreadNotifications: 0,
  setUnreadNotifications: (count) => set({ unreadNotifications: Math.max(0, Number(count || 0)) }),
  incrementUnread: () => set((s) => ({ unreadNotifications: s.unreadNotifications + 1 })),
  activeHotelId: null,
  setActiveHotelId: (hotelId) => set({ activeHotelId: hotelId }),
}));
