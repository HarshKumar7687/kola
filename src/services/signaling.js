import { io } from 'socket.io-client';

/**
 * Socket.io signaling adapter for WebRTC peer negotiation, room state,
 * host moderation, waiting room, live captions, whiteboard, scratchpad, and timer sync.
 */
export function createSocketSignalingAdapter() {
  let socket = null;

  return {
    connect(url) {
      if (socket) {
        socket.disconnect();
      }
      const targetUrl = url || window.location.origin;
      socket = io(targetUrl, {
        path: '/KOLA-socket',
        transports: ['websocket', 'polling'],
        autoConnect: true,
        reconnectionAttempts: 5,
      });
      return socket;
    },
    disconnect() {
      if (socket) {
        socket.disconnect();
        socket = null;
      }
    },
    emit(event, payload) {
      if (socket?.connected) {
        socket.emit(event, payload);
      }
    },
    on(event, handler) {
      if (!socket) return () => {};
      socket.on(event, handler);
      return () => {
        socket?.off(event, handler);
      };
    },
    getId() {
      return socket?.id || 'local-user';
    },
    isConnected() {
      return Boolean(socket?.connected);
    },
  };
}

function buildIceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  const turnUrl = import.meta.env.VITE_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USERNAME || undefined,
      credential: import.meta.env.VITE_TURN_CREDENTIAL || undefined,
    });
  }

  return servers;
}

export const ICE_SERVERS_CONFIG = {
  iceServers: buildIceServers(),
  iceCandidatePoolSize: 10,
};

export async function fetchDynamicIceConfig() {
  try {
    const res = await fetch('/api/ice-servers');
    if (!res.ok) return { config: ICE_SERVERS_CONFIG, hasTurn: Boolean(import.meta.env.VITE_TURN_URL) };
    const data = await res.json();
    if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
      return {
        config: {
          iceServers: data.iceServers,
          iceCandidatePoolSize: 10,
        },
        hasTurn: Boolean(data.hasTurn),
      };
    }
  } catch {
    // Fallback to static STUN config in Vite dev mode or offline
  }
  return { config: ICE_SERVERS_CONFIG, hasTurn: Boolean(import.meta.env.VITE_TURN_URL) };
}
