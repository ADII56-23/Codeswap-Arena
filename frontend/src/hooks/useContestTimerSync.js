import { useEffect, useRef } from 'react';
import { getSocket, joinContestRoom, leaveContestRoom } from '../services/socket';

const FALLBACK_POLL_INTERVAL_MS = 20000;

/**
 * Keeps organizer and participant views synchronized in real time via Socket.IO
 * contest rooms, tab-focus resync, and a low-frequency guarded fallback poll.
 *
 * @param {string|null|undefined} eventId
 * @param {(eventName: string, payload?: any) => void | Promise<any>} onSync
 * @param {boolean} enabled
 */
export function useContestTimerSync(eventId, onSync, enabled = true) {
  const callbackRef = useRef(onSync);
  callbackRef.current = onSync;

  useEffect(() => {
    if (!eventId || !enabled) return;

    const socket = getSocket();
    let pollInFlight = false;

    const runSync = async (evName, payload, { isBackgroundPoll = false } = {}) => {
      if (isBackgroundPoll && pollInFlight) return;
      pollInFlight = true;
      try {
        await Promise.resolve(callbackRef.current?.(evName, payload));
      } finally {
        pollInFlight = false;
      }
    };

    if (socket.connected) {
      joinContestRoom(eventId);
    }

    const handleConnect = () => {
      joinContestRoom(eventId);
      runSync('reconnect');
    };

    const events = [
      'timer_paused',
      'timer_resumed',
      'round_status_change',
      'swaps_published',
      'submissions_locked',
      'assignments_updated',
      'evaluations_updated',
      'contest_updated',
    ];

    const handlers = events.map((evName) => {
      const fn = (payload) => runSync(evName, payload);
      socket.on(evName, fn);
      return [evName, fn];
    });

    socket.on('connect', handleConnect);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runSync('visibility', undefined, { isBackgroundPoll: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        runSync('poll', undefined, { isBackgroundPoll: true });
      }
    }, FALLBACK_POLL_INTERVAL_MS);

    return () => {
      clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      socket.off('connect', handleConnect);
      for (const [evName, fn] of handlers) {
        socket.off(evName, fn);
      }
      leaveContestRoom(eventId);
    };
  }, [eventId, enabled]);
}
