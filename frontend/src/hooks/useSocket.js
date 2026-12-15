import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '@clerk/clerk-react';
import { useAppStore } from '../store/useAppStore';

export function useSocket(backendUrl) {
  const { getToken, isSignedIn } = useAuth();
  const socketRef = useRef(null);
  const incrementUnread = useAppStore((s) => s.incrementUnread);
  const setUnreadNotifications = useAppStore((s) => s.setUnreadNotifications);

  useEffect(() => {
    if (!isSignedIn || !backendUrl) return;
    let active = true;

    (async () => {
      const token = await getToken();
      if (!active || !token) return;

      const socket = io(backendUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });
      socketRef.current = socket;

      socket.on('notification:new', () => incrementUnread());
      socket.on('notification:unread-count', (payload) => {
        if (typeof payload?.count === 'number') setUnreadNotifications(payload.count);
      });
    })();

    return () => {
      active = false;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [isSignedIn, backendUrl, getToken, incrementUnread, setUnreadNotifications]);

  return socketRef;
}
