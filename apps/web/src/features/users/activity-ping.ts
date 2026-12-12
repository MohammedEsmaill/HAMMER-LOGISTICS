import { useEffect } from 'react';
import { api } from '@/lib/api-client';

/** No movement for this long: the page stops counting as work (agreed: 10 minutes). */
const IDLE_LIMIT_MS = 10 * 60_000;

/**
 * الحضور وساعات العمل: while the page shows and the user moved within the last 10
 * minutes, a ping each minute tells the server they are working.
 */
export function useActivityPing() {
  useEffect(() => {
    let lastInput = Date.now();
    const moved = () => {
      lastInput = Date.now();
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, moved, { passive: true }));
    const ping = () => {
      const idle = Date.now() - lastInput;
      if (document.visibilityState !== 'visible' || idle >= IDLE_LIMIT_MS) return;
      void api.post('/me/activity', { idleSec: Math.floor(idle / 1000) }).catch(() => undefined);
    };
    ping();
    const timer = window.setInterval(ping, 60_000);
    return () => {
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, moved));
    };
  }, []);
}
