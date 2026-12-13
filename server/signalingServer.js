import { Server } from 'socket.io';

/**
 * Shared Socket.io signaling + room state engine.
 * Supports WebRTC Perfect Negotiation relay, server-enforced host role,
 * Knock-to-Join Waiting Room, live captions, synced whiteboard, scratchpad, timer, and Focus Stage.
 */
export function attachSignalingServer(httpServer) {
  const io = new Server(httpServer, {
    path: '/KOLA-socket',
    pingInterval: 10000,
    pingTimeout: 10000,
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  const rooms = new Map();

  function getOrCreateRoom(roomId) {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        hostId: null,
        isLocked: false,
        participants: new Map(),
        waitingGuests: new Map(),
        notes: '',
        actionItems: [],
        stageIds: [],
        strokes: [],
        timer: {
          isRunning: false,
          durationSeconds: 25 * 60,
          remainingSeconds: 25 * 60,
          label: 'Deep Focus Sprint',
          updatedAt: Date.now(),
        },
      });
    }
    return rooms.get(roomId);
  }

  function admitSocketIntoRoom(socket, roomId, room, participant) {
    socket.join(roomId);

    if (!room.hostId) {
      room.hostId = socket.id;
    }

    const assignedRole = room.hostId === socket.id ? 'host' : 'guest';
    const userRecord = {
      ...participant,
      id: socket.id,
      role: assignedRole,
      isLocal: false,
    };
    room.participants.set(socket.id, userRecord);

    const peers = Array.from(room.participants.values()).filter((p) => p.id !== socket.id);
    socket.emit('room:state', {
      selfId: socket.id,
      selfRole: assignedRole,
      hostId: room.hostId,
      isLocked: room.isLocked,
      peers,
      notes: room.notes,
      actionItems: room.actionItems,
      timer: room.timer,
      stageIds: room.stageIds,
      strokes: room.strokes,
      waitingGuests: assignedRole === 'host' ? Array.from(room.waitingGuests.values()) : [],
    });

    socket.to(roomId).emit('peer:joined', userRecord);
  }

  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('room:join', ({ roomId, participant }) => {
      if (!roomId) return;
      currentRoomId = roomId;
      const room = getOrCreateRoom(roomId);

      // If room is locked and a host already exists, place newcomer in waiting room
      if (room.isLocked && room.hostId && room.hostId !== socket.id) {
        const guestEntry = {
          id: socket.id,
          name: participant?.name || 'Guest',
          initials: participant?.initials || 'GU',
          participant,
          requestedAt: Date.now(),
        };
        room.waitingGuests.set(socket.id, guestEntry);
        socket.emit('waiting-room:queued', { roomId });
        io.to(room.hostId).emit('waiting-room:updated', Array.from(room.waitingGuests.values()));
        return;
      }

      admitSocketIntoRoom(socket, roomId, room, participant);
    });

    // Host Waiting Room Controls
    socket.on('room:toggle-lock', ({ isLocked }) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room || room.hostId !== socket.id) return;
      room.isLocked = Boolean(isLocked);
      io.to(currentRoomId).emit('room:lock-changed', { isLocked: room.isLocked });
    });

    socket.on('waiting-room:decision', ({ guestId, approve }) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room || room.hostId !== socket.id) return;

      const guest = room.waitingGuests.get(guestId);
      if (!guest) return;
      room.waitingGuests.delete(guestId);
      io.to(room.hostId).emit('waiting-room:updated', Array.from(room.waitingGuests.values()));

      const guestSocket = io.sockets.sockets.get(guestId);
      if (!guestSocket) return;

      if (approve) {
        admitSocketIntoRoom(guestSocket, currentRoomId, room, guest.participant);
      } else {
        guestSocket.emit('waiting-room:denied');
      }
    });

    socket.on('participant:update', (patch) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room) return;
      const existing = room.participants.get(socket.id);
      if (!existing) return;
      const updated = {
        ...existing,
        ...patch,
        id: socket.id,
        role: existing.role,
        isLocal: false,
      };
      room.participants.set(socket.id, updated);
      socket.to(currentRoomId).emit('peer:updated', updated);
    });

    // WebRTC SDP / ICE relay
    socket.on('webrtc:offer', ({ targetId, sdp }) => {
      io.to(targetId).emit('webrtc:offer', {
        fromId: socket.id,
        sdp,
      });
    });

    socket.on('webrtc:answer', ({ targetId, sdp }) => {
      io.to(targetId).emit('webrtc:answer', {
        fromId: socket.id,
        sdp,
      });
    });

    socket.on('webrtc:ice-candidate', ({ targetId, candidate }) => {
      io.to(targetId).emit('webrtc:ice-candidate', {
        fromId: socket.id,
        candidate,
      });
    });

    // Dual-mode Chat
    socket.on('chat:message', (message) => {
      if (!currentRoomId) return;
      const outgoing = {
        ...message,
        senderId: socket.id,
        timestamp: Date.now(),
      };
      if (outgoing.isPrivate && outgoing.recipientId) {
        io.to(outgoing.recipientId).emit('chat:message', outgoing);
      } else {
        socket.to(currentRoomId).emit('chat:message', outgoing);
      }
    });

    // Vibe & Pace, Reactions, Live Captions
    socket.on('vibe:pulse', (pulse) => {
      if (!currentRoomId) return;
      socket.to(currentRoomId).emit('vibe:pulse', {
        ...pulse,
        participantId: socket.id,
      });
    });

    socket.on('reaction:send', (reaction) => {
      if (!currentRoomId) return;
      socket.to(currentRoomId).emit('reaction:send', {
        ...reaction,
        participantId: socket.id,
      });
    });

    socket.on('caption:line', (caption) => {
      if (!currentRoomId) return;
      socket.to(currentRoomId).emit('caption:line', {
        ...caption,
        participantId: socket.id,
      });
    });

    // Synced Scratchpad & Action Items
    socket.on('scratchpad:notes', (notes) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) room.notes = notes;
      socket.to(currentRoomId).emit('scratchpad:notes', notes);
    });

    socket.on('scratchpad:actions', (actionItems) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) room.actionItems = actionItems;
      socket.to(currentRoomId).emit('scratchpad:actions', actionItems);
    });

    // Synced Collaborative Whiteboard
    socket.on('whiteboard:stroke', (stroke) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) {
        room.strokes.push(stroke);
        if (room.strokes.length > 500) room.strokes.shift();
      }
      socket.to(currentRoomId).emit('whiteboard:stroke', stroke);
    });

    socket.on('whiteboard:clear', () => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) room.strokes = [];
      socket.to(currentRoomId).emit('whiteboard:clear');
    });

    // Synced Focus Timer
    socket.on('timer:sync', (timerState) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) room.timer = { ...timerState, updatedAt: Date.now() };
      socket.to(currentRoomId).emit('timer:sync', timerState);
    });

    // Host-enforced Focus Stage & Mute Moderation
    socket.on('stage:update', (stageIds) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room || room.hostId !== socket.id) return;
      room.stageIds = stageIds;
      io.to(currentRoomId).emit('stage:update', stageIds);
    });

    socket.on('peer:mute-request', ({ targetId, isMuted }) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room || room.hostId !== socket.id) return;
      io.to(targetId).emit('peer:mute-request', { isMuted });
    });

    socket.on('peer:kick', ({ targetId }) => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (!room || room.hostId !== socket.id || targetId === socket.id) return;
      io.to(targetId).emit('room:kicked');
    });

    const handleLeave = () => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) {
        if (room.waitingGuests.has(socket.id)) {
          room.waitingGuests.delete(socket.id);
          if (room.hostId) {
            io.to(room.hostId).emit(
              'waiting-room:updated',
              Array.from(room.waitingGuests.values())
            );
          }
        }

        const wasParticipant = room.participants.delete(socket.id);
        room.stageIds = room.stageIds.filter((id) => id !== socket.id);

        if (wasParticipant) {
          socket.to(currentRoomId).emit('peer:left', { participantId: socket.id });

          // Transfer host role if host disconnected and others remain
          if (room.hostId === socket.id) {
            const nextHostEntry = room.participants.entries().next().value;
            if (nextHostEntry) {
              const [nextHostId, nextHostData] = nextHostEntry;
              room.hostId = nextHostId;
              room.participants.set(nextHostId, { ...nextHostData, role: 'host' });
              io.to(currentRoomId).emit('room:host-changed', {
                hostId: nextHostId,
                waitingGuests: Array.from(room.waitingGuests.values()),
              });
            } else {
              room.hostId = null;
            }
          }
        }

        if (room.participants.size === 0 && room.waitingGuests.size === 0) {
          rooms.delete(currentRoomId);
        }
      }
      socket.leave(currentRoomId);
      currentRoomId = null;
    };

    socket.on('room:leave', handleLeave);
    socket.on('disconnect', handleLeave);
  });

  return io;
}
