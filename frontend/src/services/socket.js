import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (!socket) {
    const token = localStorage.getItem('codeswap_token');
    socket = io('/', {
      auth: { token },
      autoConnect: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
    });

    socket.on('connect', () => {
      console.log('[Socket.IO] Connected to CodeSwap Arena server');
      socket.emit('join_personal');
    });

    socket.on('disconnect', () => {
      console.log('[Socket.IO] Disconnected from server');
    });

    socket.on('connect_error', () => {
      // Prevent noisy unhandled socket connection errors when server is restarting
    });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function reconnectSocket() {
  disconnectSocket();
  return getSocket();
}

export function joinContestRoom(eventId) {
  const s = getSocket();
  if (s && eventId) {
    s.emit('join_contest', { eventId });
  }
}

export function leaveContestRoom(eventId) {
  const s = getSocket();
  if (s && eventId) {
    s.emit('leave_contest', { eventId });
  }
}
