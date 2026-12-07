import { useEffect, useRef } from 'react';
import { getSocket, joinContestRoom, leaveContestRoom } from '../services/socket';

const FALLBACK_POLL_INTERVAL_MS = 20000;

const SYNC_EVENTS = [
  'timer_paused',
  'timer_resumed',
  'round_status_change',
  'swaps_published',
  'submissions_locked',
  'assignments_updated',
  'evaluations_updated',
  'participants_updated',
  'contest_updated',
];

function useSocketSyncCore({ enabled, onConnect, eventIdToLeave = null }, onSync) {
  const callbackRef = useRef(onSync);
  callbackRef.current = onSync;

  useEffect(() => {
    if (!enabled) return;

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

    const handleConnect = () => {
      onConnect?.(socket);
      runSync('reconnect');
    };

    if (socket.connected) {
      onConnect?.(socket);
    }

    const handlers = SYNC_EVENTS.map((evName) => {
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
      if (eventIdToLeave) {
        leaveContestRoom(eventIdToLeave);
      }
    };
  }, [enabled, eventIdToLeave]);
}

/**
 * Keeps organizer and participant views synchronized in real time via Socket.IO
 * contest rooms, tab-focus resync, and a low-frequency guarded fallback poll.
 */
export function useContestTimerSync(eventId, onSync, enabled = true) {
  useSocketSyncCore(
    {
      enabled: Boolean(eventId && enabled),
      eventIdToLeave: eventId,
      onConnect: () => joinContestRoom(eventId),
    },
    onSync
  );
}

/**
 * Keeps Organizer Dashboard & My Contests synced via the organizer's private
 * Socket.IO room (`user_<id>`), tab-focus resync, and guarded fallback polling.
 */
export function useOrganizerLiveSync(onSync, enabled = true) {
  useSocketSyncCore(
    {
      enabled: Boolean(enabled),
      onConnect: (socket) => socket.emit('join_personal'),
    },
    onSync
  );
}
