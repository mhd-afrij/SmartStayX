import React, { useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { useAppStore } from '../store/useAppStore';

export default function NotificationCenter({ backendUrl }) {
  const [open, setOpen] = useState(false);
  const { getToken, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const unread = useAppStore((s) => s.unreadNotifications);
  const setUnread = useAppStore((s) => s.setUnreadNotifications);

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    enabled: Boolean(isSignedIn && open),
    queryFn: async () => {
      const token = await getToken();
      const res = await axios.get(`${backendUrl}/api/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (typeof res.data?.unreadCount === 'number') setUnread(res.data.unreadCount);
      return res.data?.notifications || [];
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      const token = await getToken();
      await axios.patch(`${backendUrl}/api/notifications/read-all`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
    },
    onSuccess: () => {
      setUnread(0);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  if (!isSignedIn) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative rounded-full p-2 text-slate-200 hover:bg-white/10 transition"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#00D6A0] px-1 text-[10px] font-bold text-[#080C12]">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="glass-panel absolute right-0 mt-2 w-80 rounded-xl p-3 shadow-2xl z-50">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
            <span className="text-sm font-semibold text-white">Notifications</span>
            <button
              type="button"
              onClick={() => markAllMutation.mutate()}
              className="flex items-center gap-1 text-xs text-[#00D6A0] hover:underline"
            >
              <Check className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No notifications yet</p>
            ) : (
              notifications.map((n) => (
                <div key={n._id} className="rounded-lg bg-white/5 p-2.5 text-xs">
                  <div className="font-medium text-white">{n.title}</div>
                  {n.message && <div className="mt-0.5 text-slate-400">{n.message}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
