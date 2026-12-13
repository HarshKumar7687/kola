import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSocketSignalingAdapter,
  fetchDynamicIceConfig,
  ICE_SERVERS_CONFIG,
} from '../services/signaling';
import { getInitials } from '../utils/formatters';
import { useVideoProcessor } from './useVideoProcessor';

export const VIBE_CONFIG = {
  'speed-up': { label: 'Speed up', emoji: '⚡' },
  'slow-down': { label: 'Slow down', emoji: '🐢' },
  'great-point': { label: 'Great point', emoji: '✨' },
  brb: { label: 'BRB - 2 mins', emoji: '☕' },
  qa: { label: 'Q&A', emoji: '🙋' },
};

const AVATAR_GRADIENTS = [
  'from-indigo-500 via-violet-500 to-purple-600',
  'from-sky-500 via-cyan-500 to-teal-500',
  'from-rose-500 via-pink-500 to-fuchsia-600',
  'from-amber-500 via-orange-500 to-red-500',
  'from-emerald-500 via-teal-500 to-cyan-600',
];

function createAudioLevelMonitor(stream, onLevel) {
  if (!stream || stream.getAudioTracks().length === 0) return () => {};
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return () => {};

  const ctx = new AudioCtx();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);

  const data = new Uint8Array(analyser.frequencyBinCount);
  let rafId = 0;

  const tick = () => {
    analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    const avg = sum / data.length / 255;
    onLevel(Math.min(1, avg * 2.4));
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    source.disconnect();
    ctx.close().catch(() => {});
  };
}

export function useWebRTC(roomId, preJoinConfig) {
  const [selfSocketId, setSelfSocketId] = useState('local-user');
  const [selfRole, setSelfRole] = useState('host');
  const [isSignalingConnected, setIsSignalingConnected] = useState(false);
  const [hasTurnRelay, setHasTurnRelay] = useState(Boolean(import.meta.env.VITE_TURN_URL));

  const [waitingStatus, setWaitingStatus] = useState('admitted'); // 'admitted' | 'waiting' | 'denied' | 'kicked'
  const [isRoomLocked, setIsRoomLocked] = useState(false);
  const [waitingGuests, setWaitingGuests] = useState([]);

  const [rawLocalStream, setRawLocalStream] = useState(null);
  const [localScreenStream, setLocalScreenStream] = useState(null);

  const [isMuted, setIsMuted] = useState(Boolean(preJoinConfig?.initialMicMuted));
  const [isCameraOff, setIsCameraOff] = useState(Boolean(preJoinConfig?.initialCamOff));
  const [videoFilter, setVideoFilter] = useState(
    preJoinConfig?.videoFilter || (preJoinConfig?.backgroundBlur ? 'blur' : 'none')
  );
  const [mirrorLocalVideo, setMirrorLocalVideo] = useState(preJoinConfig?.mirrorLocalVideo ?? true);
  const [handRaised, setHandRaised] = useState(false);
  const [localAudioLevel, setLocalAudioLevel] = useState(0);
  const [localFrameStyle, setLocalFrameStyle] = useState('minimal');
  const [localVibe, setLocalVibe] = useState(null);

  const localStream = useVideoProcessor(rawLocalStream, isCameraOff ? 'none' : videoFilter);

  const [remoteParticipants, setRemoteParticipants] = useState([]);
  const [pinnedParticipantId, setPinnedParticipantId] = useState(null);
  const [layoutMode, setLayoutMode] = useState('auto');
  const [stageParticipantIds, setStageParticipantIds] = useState([]);

  const [messages, setMessages] = useState([]);
  const [unreadPublicCount, setUnreadPublicCount] = useState(0);
  const [unreadPrivateCount, setUnreadPrivateCount] = useState(0);

  const [reactions, setReactions] = useState([]);
  const [scratchpadNotes, setScratchpadNotes] = useState('');
  const [actionItems, setActionItems] = useState([]);
  const [whiteboardStrokes, setWhiteboardStrokes] = useState([]);

  const [captionsEnabled, setCaptionsEnabled] = useState(false);
  const [captionsSupported] = useState(() =>
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
  const [activeCaptions, setActiveCaptions] = useState([]);

  const [focusTimer, setFocusTimer] = useState({
    isRunning: false,
    durationSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    label: 'Deep Focus Sprint',
  });

  const signalingRef = useRef(createSocketSignalingAdapter());
  const iceConfigRef = useRef(ICE_SERVERS_CONFIG);
  const peerConnectionsRef = useRef(new Map());
  const peerStateRef = useRef(new Map()); // peerId -> { makingOffer, ignoreOffer, negotiationQueued, iceRestartTimer }
  const pendingCandidatesRef = useRef(new Map()); // peerId -> RTCIceCandidateInit[]
  const audioSendersRef = useRef(new Map());
  const videoSendersRef = useRef(new Map());
  const screenSendersRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const localScreenStreamRef = useRef(null);
  const remotePeersRef = useRef([]);
  const remoteStreamsByPeerRef = useRef(new Map());
  const remoteAudioCleanupsRef = useRef(new Map());
  const selfIdRef = useRef('local-user');

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    localScreenStreamRef.current = localScreenStream;
  }, [localScreenStream]);

  useEffect(() => {
    remotePeersRef.current = remoteParticipants;
  }, [remoteParticipants]);

  useEffect(() => {
    selfIdRef.current = selfSocketId;
  }, [selfSocketId]);

  // Sync preJoinConfig on room entry
  useEffect(() => {
    if (!preJoinConfig) return;
    setVideoFilter(
      preJoinConfig.videoFilter || (preJoinConfig.backgroundBlur ? 'blur' : 'none')
    );
    setMirrorLocalVideo(preJoinConfig.mirrorLocalVideo);
    setIsMuted(Boolean(preJoinConfig.initialMicMuted));
    setIsCameraOff(Boolean(preJoinConfig.initialCamOff));
  }, [preJoinConfig]);

  // Seamless stream handoff from PreJoinModal or fallback getUserMedia
  useEffect(() => {
    if (!roomId || !preJoinConfig) {
      if (rawLocalStream) {
        rawLocalStream.getTracks().forEach((t) => t.stop());
        setRawLocalStream(null);
      }
      return undefined;
    }

    let cancelled = false;
    let acquiredHere = null;

    async function setupStream() {
      const handedStream = preJoinConfig.previewStream;
      if (handedStream && handedStream.getTracks().some((t) => t.readyState === 'live')) {
        handedStream.getAudioTracks().forEach((t) => {
          t.enabled = !preJoinConfig.initialMicMuted;
        });
        handedStream.getVideoTracks().forEach((t) => {
          t.enabled = !preJoinConfig.initialCamOff;
        });
        setRawLocalStream(handedStream);
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: preJoinConfig.audioInputId
            ? { deviceId: { ideal: preJoinConfig.audioInputId } }
            : true,
          video: preJoinConfig.videoInputId
            ? {
                deviceId: { ideal: preJoinConfig.videoInputId },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              }
            : { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.getAudioTracks().forEach((t) => {
          t.enabled = !preJoinConfig.initialMicMuted;
        });
        stream.getVideoTracks().forEach((t) => {
          t.enabled = !preJoinConfig.initialCamOff;
        });
        acquiredHere = stream;
        setRawLocalStream(stream);
      } catch {
        // Camera/mic unavailable; join cleanly with avatar
      }
    }

    setupStream();

    return () => {
      cancelled = true;
      if (acquiredHere) {
        acquiredHere.getTracks().forEach((t) => t.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, preJoinConfig]);

  // Sync both audio & video tracks across active RTCPeerConnections when stream initializes or filter changes
  useEffect(() => {
    if (!localStream) return;
    const newVideoTrack = localStream.getVideoTracks()[0];
    const newAudioTrack = localStream.getAudioTracks()[0];

    peerConnectionsRef.current.forEach((pc, peerId) => {
      if (newAudioTrack) {
        const existingAudio = audioSendersRef.current.get(peerId);
        if (existingAudio) {
          existingAudio.replaceTrack(newAudioTrack).catch(() => {});
        } else {
          const sender = pc.addTrack(newAudioTrack, localStream);
          audioSendersRef.current.set(peerId, sender);
        }
      }

      if (newVideoTrack) {
        const existingVideo = videoSendersRef.current.get(peerId);
        if (existingVideo) {
          existingVideo.replaceTrack(newVideoTrack).catch(() => {});
        } else {
          const sender = pc.addTrack(newVideoTrack, localStream);
          videoSendersRef.current.set(peerId, sender);
        }
      }
    });
  }, [localStream]);

  // Real-time Web Audio Analyser for local mic
  useEffect(() => {
    if (!roomId || isMuted || !rawLocalStream) {
      setLocalAudioLevel(0);
      return undefined;
    }
    return createAudioLevelMonitor(rawLocalStream, setLocalAudioLevel);
  }, [roomId, rawLocalStream, isMuted]);

  // Live Closed Captions (Web Speech API)
  useEffect(() => {
    if (!roomId || !captionsEnabled || isMuted) return undefined;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return undefined;

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      const latest = event.results[event.results.length - 1];
      if (!latest) return;
      const text = latest[0]?.transcript?.trim();
      if (!text) return;

      const caption = {
        id: latest.isFinal ? `cap-final-${Date.now()}` : 'cap-interim-local',
        participantId: selfIdRef.current,
        speakerName: preJoinConfig?.displayName?.trim() || 'You',
        text,
        isFinal: latest.isFinal,
        timestamp: Date.now(),
      };

      setActiveCaptions((prev) => {
        const filtered = prev.filter((c) => c.participantId !== selfIdRef.current || c.isFinal);
        return [...filtered.slice(-3), caption];
      });
      signalingRef.current.emit('caption:line', caption);

      if (latest.isFinal) {
        window.setTimeout(() => {
          setActiveCaptions((prev) => prev.filter((c) => c.id !== caption.id));
        }, 6000);
      }
    };

    try {
      recognition.start();
    } catch {
      // ignore
    }

    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    };
  }, [roomId, captionsEnabled, isMuted, preJoinConfig?.displayName]);

  const localParticipant = useMemo(() => {
    const displayName = preJoinConfig?.displayName?.trim() || 'You';
    const hasLiveCam =
      !isCameraOff &&
      Boolean(
        localStream
          ?.getVideoTracks()
          .some((t) => t.readyState === 'live' && t.enabled)
      );
    return {
      id: selfSocketId,
      name: displayName,
      title: selfRole === 'host' ? 'Host' : 'Participant',
      role: selfRole,
      isLocal: true,
      isMuted,
      isCameraOff: !hasLiveCam,
      isScreenSharing: Boolean(localScreenStream),
      screenStreamId: localScreenStream?.id || null,
      videoFilter,
      isBlurred: videoFilter !== 'none',
      handRaised,
      audioLevel: localAudioLevel,
      connectionQuality: 'good',
      rttMs: null,
      avatarGradient: 'from-indigo-500 via-blue-500 to-cyan-500',
      initials: getInitials(displayName),
      stream: localStream,
      screenStream: localScreenStream,
      frameStyle: localFrameStyle,
      activeVibe: localVibe,
    };
  }, [
    selfSocketId,
    selfRole,
    preJoinConfig?.displayName,
    isMuted,
    isCameraOff,
    localScreenStream,
    videoFilter,
    handRaised,
    localAudioLevel,
    localStream,
    localFrameStyle,
    localVibe,
  ]);

  // Perfect Negotiation RTCPeerConnection factory
  const getOrCreatePeerConnection = useCallback((peerId) => {
    const existing = peerConnectionsRef.current.get(peerId);
    if (existing) return existing;

    const adapter = signalingRef.current;
    const pc = new RTCPeerConnection(iceConfigRef.current);
    peerConnectionsRef.current.set(peerId, pc);
    peerStateRef.current.set(peerId, {
      makingOffer: false,
      ignoreOffer: false,
      negotiationQueued: false,
      iceRestartTimer: null,
    });
    if (!pendingCandidatesRef.current.has(peerId)) {
      pendingCandidatesRef.current.set(peerId, []);
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        const sender = pc.addTrack(track, localStreamRef.current);
        if (track.kind === 'audio') {
          audioSendersRef.current.set(peerId, sender);
        } else if (track.kind === 'video') {
          videoSendersRef.current.set(peerId, sender);
        }
      });
    }

    if (localScreenStreamRef.current) {
      const senders = localScreenStreamRef.current
        .getTracks()
        .map((track) => pc.addTrack(track, localScreenStreamRef.current));
      screenSendersRef.current.set(peerId, senders);
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        adapter.emit('webrtc:ice-candidate', {
          targetId: peerId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const iceState = pc.iceConnectionState;
      const state = peerStateRef.current.get(peerId);

      if (iceState === 'connected' || iceState === 'completed') {
        if (state?.iceRestartTimer) {
          clearTimeout(state.iceRestartTimer);
          state.iceRestartTimer = null;
        }
        setRemoteParticipants((prev) =>
          prev.map((p) => (p.id === peerId ? { ...p, connectionQuality: 'good' } : p))
        );
      } else if (iceState === 'checking' || iceState === 'new') {
        setRemoteParticipants((prev) =>
          prev.map((p) => (p.id === peerId ? { ...p, connectionQuality: 'connecting' } : p))
        );
      } else if (iceState === 'failed' || iceState === 'disconnected') {
        setRemoteParticipants((prev) =>
          prev.map((p) => (p.id === peerId ? { ...p, connectionQuality: 'poor' } : p))
        );
        if (state && !state.iceRestartTimer) {
          state.iceRestartTimer = window.setTimeout(() => {
            state.iceRestartTimer = null;
            if (pc.connectionState !== 'closed' && typeof pc.restartIce === 'function') {
              pc.restartIce();
            }
          }, 3500);
        }
      }
    };

    pc.ontrack = (event) => {
      const incomingStream = event.streams?.[0] || new MediaStream([event.track]);
      const peerStreams = remoteStreamsByPeerRef.current.get(peerId) || [];
      if (!peerStreams.some((s) => s.id === incomingStream.id)) {
        peerStreams.push(incomingStream);
        remoteStreamsByPeerRef.current.set(peerId, peerStreams);
      }

      const peerInfo = remotePeersRef.current.find((p) => p.id === peerId);
      const existingCamVideoId = peerInfo?.stream?.getVideoTracks()?.[0]?.id;
      const isSecondVideoWhileSharing =
        event.track.kind === 'video' &&
        Boolean(peerInfo?.isScreenSharing) &&
        Boolean(existingCamVideoId) &&
        existingCamVideoId !== event.track.id;

      const isScreenTrack =
        (peerInfo?.screenStreamId && incomingStream.id === peerInfo.screenStreamId) ||
        isSecondVideoWhileSharing ||
        (event.track.label && /screen|window|monitor|display/i.test(event.track.label));

      // Create a fresh MediaStream clone when tracks arrive incrementally so React triggers video re-binding
      const snapshotStream = new MediaStream(incomingStream.getTracks());

      if (isScreenTrack) {
        setRemoteParticipants((prev) =>
          prev.map((p) =>
            p.id === peerId ? { ...p, screenStream: snapshotStream, isScreenSharing: true } : p
          )
        );
      } else {
        if (snapshotStream.getAudioTracks().length > 0 && !remoteAudioCleanupsRef.current.has(peerId)) {
          const cleanup = createAudioLevelMonitor(snapshotStream, (level) => {
            setRemoteParticipants((prev) =>
              prev.map((p) => (p.id === peerId ? { ...p, audioLevel: p.isMuted ? 0 : level } : p))
            );
          });
          remoteAudioCleanupsRef.current.set(peerId, cleanup);
        }

        setRemoteParticipants((prev) =>
          prev.map((p) => (p.id === peerId ? { ...p, stream: snapshotStream } : p))
        );
      }
    };

    const runNegotiation = async () => {
      const state = peerStateRef.current.get(peerId);
      if (!state || pc.signalingState === 'closed') return;
      if (state.makingOffer || pc.signalingState !== 'stable') {
        state.negotiationQueued = true;
        return;
      }
      state.negotiationQueued = false;
      try {
        state.makingOffer = true;
        await pc.setLocalDescription();
        adapter.emit('webrtc:offer', {
          targetId: peerId,
          sdp: pc.localDescription,
        });
      } catch {
        // ignore transient negotiation errors
      } finally {
        state.makingOffer = false;
      }
    };

    pc.onsignalingstatechange = () => {
      const state = peerStateRef.current.get(peerId);
      if (pc.signalingState === 'stable' && state?.negotiationQueued) {
        queueMicrotask(runNegotiation);
      }
    };

    pc.onnegotiationneeded = () => {
      const state = peerStateRef.current.get(peerId);
      if (!state || state.negotiationQueued) return;
      state.negotiationQueued = true;
      queueMicrotask(runNegotiation);
    };

    return pc;
  }, []);

  // Poll RTCPeerConnection.getStats() every 3s for network quality telemetry
  useEffect(() => {
    if (!roomId) return undefined;
    const id = window.setInterval(async () => {
      for (const [peerId, pc] of peerConnectionsRef.current.entries()) {
        if (pc.connectionState === 'closed') continue;
        try {
          const stats = await pc.getStats();
          let rttMs = null;
          let packetsLost = 0;
          let packetsReceived = 0;

          stats.forEach((report) => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded') {
              if (typeof report.currentRoundTripTime === 'number') {
                rttMs = Math.round(report.currentRoundTripTime * 1000);
              }
            }
            if (report.type === 'inbound-rtp' && report.kind === 'video') {
              packetsLost += report.packetsLost || 0;
              packetsReceived += report.packetsReceived || 0;
            }
          });

          const lossRate =
            packetsReceived + packetsLost > 0
              ? packetsLost / (packetsReceived + packetsLost)
              : 0;

          const iceConnected =
            pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed';

          let quality = 'connecting';
          if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
            quality = 'poor';
          } else if (iceConnected || rttMs !== null) {
            quality = 'good';
            if ((rttMs !== null && rttMs > 280) || lossRate > 0.05) {
              quality = 'poor';
            } else if ((rttMs !== null && rttMs > 140) || lossRate > 0.015) {
              quality = 'fair';
            }
          }

          setRemoteParticipants((prev) =>
            prev.map((p) =>
              p.id === peerId ? { ...p, connectionQuality: quality, rttMs } : p
            )
          );
        } catch {
          // ignore stats errors
        }
      }
    }, 3000);
    return () => clearInterval(id);
  }, [roomId]);

  // Connect Socket.io signaling & listen for room/WebRTC events
  useEffect(() => {
    if (!roomId || !preJoinConfig) return undefined;

    let cancelled = false;
    const adapter = signalingRef.current;
    const signalingUrl = import.meta.env.VITE_SIGNALING_URL;
    const socket = adapter.connect(signalingUrl);

    // Pre-fetch dynamic TURN/STUN config from server before peer connections start
    fetchDynamicIceConfig().then(({ config, hasTurn }) => {
      if (!cancelled) {
        iceConfigRef.current = config;
        setHasTurnRelay(hasTurn);
      }
    });

    const displayName = preJoinConfig.displayName?.trim() || 'Participant';

    const onConnect = async () => {
      const { config, hasTurn } = await fetchDynamicIceConfig();
      if (cancelled) return;
      iceConfigRef.current = config;
      setHasTurnRelay(hasTurn);
      selfIdRef.current = socket.id;
      setIsSignalingConnected(true);
      setSelfSocketId(socket.id);
      setWaitingStatus('admitted');
      adapter.emit('room:join', {
        roomId,
        participant: {
          name: displayName,
          initials: getInitials(displayName),
          isMuted: Boolean(preJoinConfig.initialMicMuted),
          isCameraOff: Boolean(preJoinConfig.initialCamOff),
          isScreenSharing: false,
          screenStreamId: null,
          videoFilter,
          isBlurred: videoFilter !== 'none',
          handRaised: false,
          audioLevel: 0,
          avatarGradient: AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
          frameStyle: localFrameStyle,
        },
      });
    };

    const onDisconnect = () => setIsSignalingConnected(false);

    const onRoomState = ({
      selfId,
      selfRole: assignedRole,
      isLocked,
      peers,
      notes,
      actionItems: items,
      timer,
      stageIds,
      strokes,
      waitingGuests: queued,
    }) => {
      selfIdRef.current = selfId;
      setWaitingStatus('admitted');
      setSelfSocketId(selfId);
      setSelfRole(assignedRole || 'guest');
      setIsRoomLocked(Boolean(isLocked));
      setWaitingGuests(Array.isArray(queued) ? queued : []);
      setRemoteParticipants(
        peers.map((p) => ({ ...p, audioLevel: 0, connectionQuality: 'connecting', rttMs: null }))
      );
      if (typeof notes === 'string') setScratchpadNotes(notes);
      if (Array.isArray(items)) setActionItems(items);
      if (timer) setFocusTimer(timer);
      if (Array.isArray(stageIds)) setStageParticipantIds(stageIds);
      if (Array.isArray(strokes)) setWhiteboardStrokes(strokes);

      peers.forEach((peer) => {
        getOrCreatePeerConnection(peer.id);
      });
    };

    const onWaitingQueued = () => setWaitingStatus('waiting');
    const onWaitingDenied = () => setWaitingStatus('denied');
    const onWaitingUpdated = (guests) => setWaitingGuests(guests || []);
    const onLockChanged = ({ isLocked }) => setIsRoomLocked(Boolean(isLocked));
    const onKicked = () => setWaitingStatus('kicked');

    const onHostChanged = ({ hostId, waitingGuests: guests }) => {
      setSelfRole(hostId === selfIdRef.current ? 'host' : 'guest');
      if (hostId === selfIdRef.current && Array.isArray(guests)) {
        setWaitingGuests(guests);
      }
      setRemoteParticipants((prev) =>
        prev.map((p) => ({ ...p, role: p.id === hostId ? 'host' : 'guest' }))
      );
    };

    const onPeerJoined = (peer) => {
      setRemoteParticipants((prev) => {
        if (prev.some((p) => p.id === peer.id)) return prev;
        return [...prev, { ...peer, audioLevel: 0, connectionQuality: 'connecting', rttMs: null }];
      });
      getOrCreatePeerConnection(peer.id);
    };

    const onPeerUpdated = (updatedPeer) => {
      const peerStreams = remoteStreamsByPeerRef.current.get(updatedPeer.id) || [];
      const matchedScreenStream = updatedPeer.screenStreamId
        ? peerStreams.find((s) => s.id === updatedPeer.screenStreamId)
        : null;

      setRemoteParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== updatedPeer.id) return p;
          const nextScreenStream = updatedPeer.isScreenSharing
            ? matchedScreenStream
              ? new MediaStream(matchedScreenStream.getTracks())
              : p.screenStream
            : null;
          return {
            ...p,
            ...updatedPeer,
            screenStream: nextScreenStream,
          };
        })
      );
    };

    const onPeerLeft = ({ participantId }) => {
      const pc = peerConnectionsRef.current.get(participantId);
      if (pc) {
        pc.close();
        peerConnectionsRef.current.delete(participantId);
      }
      const pState = peerStateRef.current.get(participantId);
      if (pState?.iceRestartTimer) clearTimeout(pState.iceRestartTimer);
      peerStateRef.current.delete(participantId);
      pendingCandidatesRef.current.delete(participantId);
      audioSendersRef.current.delete(participantId);
      videoSendersRef.current.delete(participantId);
      screenSendersRef.current.delete(participantId);
      remoteStreamsByPeerRef.current.delete(participantId);
      const cleanupAudio = remoteAudioCleanupsRef.current.get(participantId);
      if (cleanupAudio) {
        cleanupAudio();
        remoteAudioCleanupsRef.current.delete(participantId);
      }
      setRemoteParticipants((prev) => prev.filter((p) => p.id !== participantId));
      setStageParticipantIds((prev) => prev.filter((id) => id !== participantId));
      setPinnedParticipantId((pin) => (pin === participantId ? null : pin));
    };

    const flushPendingCandidates = async (peerId, pc) => {
      const queued = pendingCandidatesRef.current.get(peerId);
      if (!queued || queued.length === 0) return;
      pendingCandidatesRef.current.set(peerId, []);
      for (const candidate of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore invalid stale candidate
        }
      }
    };

    // Perfect Negotiation Offer/Answer/ICE handlers
    const onOffer = async ({ fromId, sdp }) => {
      const pc = getOrCreatePeerConnection(fromId);
      const state = peerStateRef.current.get(fromId) || { makingOffer: false, ignoreOffer: false };
      const polite = selfIdRef.current < fromId;

      const offerCollision =
        sdp.type === 'offer' && (state.makingOffer || pc.signalingState !== 'stable');
      state.ignoreOffer = !polite && offerCollision;
      if (state.ignoreOffer) return;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingCandidates(fromId, pc);
        await pc.setLocalDescription();
        adapter.emit('webrtc:answer', {
          targetId: fromId,
          sdp: pc.localDescription,
        });
      } catch {
        // ignore transient offer collision
      }
    };

    const onAnswer = async ({ fromId, sdp }) => {
      const pc = peerConnectionsRef.current.get(fromId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingCandidates(fromId, pc);
      } catch {
        // ignore
      }
    };

    const onIceCandidate = async ({ fromId, candidate }) => {
      const pc = peerConnectionsRef.current.get(fromId);
      const state = peerStateRef.current.get(fromId);
      if (!pc || !candidate) return;
      if (!pc.remoteDescription || !pc.remoteDescription.type) {
        const queue = pendingCandidatesRef.current.get(fromId) || [];
        queue.push(candidate);
        pendingCandidatesRef.current.set(fromId, queue);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        if (!state?.ignoreOffer) {
          void err;
        }
      }
    };

    const onChatMessage = (msg) => {
      setMessages((prev) => [...prev, msg]);
      if (msg.isPrivate) setUnreadPrivateCount((c) => c + 1);
      else setUnreadPublicCount((c) => c + 1);
    };

    const onVibePulse = (pulse) => {
      setRemoteParticipants((prev) =>
        prev.map((p) => (p.id === pulse.participantId ? { ...p, activeVibe: pulse } : p))
      );
      window.setTimeout(() => {
        setRemoteParticipants((prev) =>
          prev.map((p) =>
            p.id === pulse.participantId && p.activeVibe?.id === pulse.id
              ? { ...p, activeVibe: null }
              : p
          )
        );
      }, 4500);
    };

    const onReaction = (reaction) => {
      setReactions((prev) => [...prev, reaction]);
      window.setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 2600);
    };

    const onCaptionLine = (caption) => {
      setActiveCaptions((prev) => {
        const filtered = prev.filter((c) => c.participantId !== caption.participantId || c.isFinal);
        return [...filtered.slice(-3), caption];
      });
      if (caption.isFinal) {
        window.setTimeout(() => {
          setActiveCaptions((prev) => prev.filter((c) => c.id !== caption.id));
        }, 6000);
      }
    };

    const onNotes = (notes) => setScratchpadNotes(notes);
    const onActions = (items) => setActionItems(items);
    const onTimerSync = (timerState) => setFocusTimer(timerState);
    const onStageUpdate = (ids) => setStageParticipantIds(ids);
    const onWhiteboardStroke = (stroke) => setWhiteboardStrokes((prev) => [...prev, stroke]);
    const onWhiteboardClear = () => setWhiteboardStrokes([]);

    const onMuteRequest = ({ isMuted: nextMuted }) => {
      setIsMuted(nextMuted);
      rawLocalStream?.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('waiting-room:queued', onWaitingQueued);
    socket.on('waiting-room:denied', onWaitingDenied);
    socket.on('waiting-room:updated', onWaitingUpdated);
    socket.on('room:lock-changed', onLockChanged);
    socket.on('room:kicked', onKicked);
    socket.on('room:host-changed', onHostChanged);
    socket.on('peer:joined', onPeerJoined);
    socket.on('peer:updated', onPeerUpdated);
    socket.on('peer:left', onPeerLeft);
    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onIceCandidate);
    socket.on('chat:message', onChatMessage);
    socket.on('vibe:pulse', onVibePulse);
    socket.on('reaction:send', onReaction);
    socket.on('caption:line', onCaptionLine);
    socket.on('scratchpad:notes', onNotes);
    socket.on('scratchpad:actions', onActions);
    socket.on('timer:sync', onTimerSync);
    socket.on('stage:update', onStageUpdate);
    socket.on('whiteboard:stroke', onWhiteboardStroke);
    socket.on('whiteboard:clear', onWhiteboardClear);
    socket.on('peer:mute-request', onMuteRequest);

    const handleBeforeUnload = () => {
      adapter.emit('room:leave', { roomId });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      cancelled = true;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      adapter.emit('room:leave', { roomId });
      adapter.disconnect();
      peerConnectionsRef.current.forEach((pc) => pc.close());
      peerConnectionsRef.current.clear();
      peerStateRef.current.forEach((st) => {
        if (st.iceRestartTimer) clearTimeout(st.iceRestartTimer);
      });
      peerStateRef.current.clear();
      pendingCandidatesRef.current.clear();
      audioSendersRef.current.clear();
      videoSendersRef.current.clear();
      screenSendersRef.current.clear();
      remoteStreamsByPeerRef.current.clear();
      remoteAudioCleanupsRef.current.forEach((fn) => fn());
      remoteAudioCleanupsRef.current.clear();
      setRemoteParticipants([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, preJoinConfig, getOrCreatePeerConnection]);

  // Broadcast local status changes
  useEffect(() => {
    if (!roomId || !isSignalingConnected || waitingStatus !== 'admitted') return;
    signalingRef.current.emit('participant:update', {
      isMuted,
      isCameraOff: localParticipant.isCameraOff,
      videoFilter,
      isBlurred: videoFilter !== 'none',
      handRaised,
      isScreenSharing: Boolean(localScreenStream),
      screenStreamId: localScreenStream?.id || null,
      frameStyle: localFrameStyle,
    });
  }, [
    roomId,
    isSignalingConnected,
    waitingStatus,
    isMuted,
    localParticipant.isCameraOff,
    videoFilter,
    handRaised,
    localScreenStream,
    localFrameStyle,
  ]);

  // Focus Timer countdown tick
  useEffect(() => {
    if (!focusTimer.isRunning) return undefined;
    const id = window.setInterval(() => {
      setFocusTimer((prev) => {
        if (prev.remainingSeconds <= 1) {
          return { ...prev, remainingSeconds: 0, isRunning: false };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [focusTimer.isRunning]);

  const participants = useMemo(
    () => [localParticipant, ...remoteParticipants],
    [localParticipant, remoteParticipants]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      rawLocalStream?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      return next;
    });
  }, [rawLocalStream]);

  const setMuteDirect = useCallback(
    (muted) => {
      setIsMuted(muted);
      rawLocalStream?.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    },
    [rawLocalStream]
  );

  const toggleCamera = useCallback(() => {
    setIsCameraOff((prev) => {
      const next = !prev;
      rawLocalStream?.getVideoTracks().forEach((t) => {
        t.enabled = !next;
      });
      return next;
    });
  }, [rawLocalStream]);

  const stopScreenShare = useCallback(() => {
    if (localScreenStreamRef.current) {
      localScreenStreamRef.current.getTracks().forEach((t) => t.stop());
      setLocalScreenStream(null);
    }
    signalingRef.current.emit('participant:update', {
      isScreenSharing: false,
      screenStreamId: null,
    });
    for (const [peerId, senders] of screenSendersRef.current.entries()) {
      const pc = peerConnectionsRef.current.get(peerId);
      if (pc && senders) {
        senders.forEach((sender) => {
          try {
            pc.removeTrack(sender);
          } catch {
            // ignore
          }
        });
      }
    }
    screenSendersRef.current.clear();
  }, []);

  const startScreenShare = useCallback(async () => {
    if (localScreenStreamRef.current) {
      stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) return;

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => stopScreenShare();
      }
      setLocalScreenStream(stream);
      signalingRef.current.emit('participant:update', {
        isScreenSharing: true,
        screenStreamId: stream.id,
      });
      peerConnectionsRef.current.forEach((pc, peerId) => {
        const senders = stream.getTracks().map((track) => pc.addTrack(track, stream));
        screenSendersRef.current.set(peerId, senders);
      });
    } catch {
      // User cancelled picker
    }
  }, [stopScreenShare]);

  const sendVibePulse = useCallback(
    (type) => {
      const config = VIBE_CONFIG[type];
      if (!config) return;
      const pulse = {
        id: `vibe-${Date.now()}`,
        participantId: selfSocketId,
        type,
        label: config.label,
        emoji: config.emoji,
        timestamp: Date.now(),
      };
      setLocalVibe(pulse);
      signalingRef.current.emit('vibe:pulse', pulse);

      window.setTimeout(() => {
        setLocalVibe((curr) => (curr?.id === pulse.id ? null : curr));
      }, 4500);
    },
    [selfSocketId]
  );

  const sendReaction = useCallback(
    (emoji) => {
      const reaction = {
        id: `react-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        participantId: selfSocketId,
        participantName: localParticipant.name,
        emoji,
        timestamp: Date.now(),
      };
      setReactions((prev) => [...prev, reaction]);
      signalingRef.current.emit('reaction:send', reaction);
      window.setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 2600);
    },
    [selfSocketId, localParticipant.name]
  );

  const sendChatMessage = useCallback(
    (content, recipientId, attachments) => {
      const trimmed = content.trim();
      if (!trimmed && (!attachments || attachments.length === 0)) return;

      const recipient = recipientId
        ? participants.find((p) => p.id === recipientId)
        : undefined;

      const msg = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: selfSocketId,
        senderName: localParticipant.name,
        recipientId: recipient?.id,
        recipientName: recipient?.name,
        content: trimmed,
        timestamp: Date.now(),
        isPrivate: Boolean(recipient),
        attachments,
      };
      setMessages((prev) => [...prev, msg]);
      signalingRef.current.emit('chat:message', msg);
    },
    [selfSocketId, localParticipant.name, participants]
  );

  const clearUnreadChat = useCallback((tab) => {
    if (tab === 'public') setUnreadPublicCount(0);
    else setUnreadPrivateCount(0);
  }, []);

  const updateScratchpadNotes = useCallback((nextNotes) => {
    setScratchpadNotes(nextNotes);
    signalingRef.current.emit('scratchpad:notes', nextNotes);
  }, []);

  const addActionItem = useCallback(
    (text, assignee) => {
      if (!text.trim()) return;
      setActionItems((prev) => {
        const next = [
          ...prev,
          {
            id: `act-${Date.now()}`,
            text: text.trim(),
            completed: false,
            assignee: assignee?.trim() || undefined,
            createdBy: localParticipant.name,
          },
        ];
        signalingRef.current.emit('scratchpad:actions', next);
        return next;
      });
    },
    [localParticipant.name]
  );

  const toggleActionItem = useCallback((id) => {
    setActionItems((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      );
      signalingRef.current.emit('scratchpad:actions', next);
      return next;
    });
  }, []);

  const deleteActionItem = useCallback((id) => {
    setActionItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      signalingRef.current.emit('scratchpad:actions', next);
      return next;
    });
  }, []);

  const sendWhiteboardStroke = useCallback((stroke) => {
    setWhiteboardStrokes((prev) => [...prev, stroke]);
    signalingRef.current.emit('whiteboard:stroke', stroke);
  }, []);

  const clearWhiteboard = useCallback(() => {
    setWhiteboardStrokes([]);
    signalingRef.current.emit('whiteboard:clear');
  }, []);

  const toggleParticipantMute = useCallback(
    (id) => {
      if (id === selfSocketId) {
        toggleMute();
        return;
      }
      if (selfRole !== 'host') return;
      const target = remotePeersRef.current.find((p) => p.id === id);
      if (target) {
        signalingRef.current.emit('peer:mute-request', {
          targetId: id,
          isMuted: !target.isMuted,
        });
      }
    },
    [selfSocketId, selfRole, toggleMute]
  );

  const kickParticipant = useCallback(
    (id) => {
      if (selfRole !== 'host' || id === selfSocketId) return;
      signalingRef.current.emit('peer:kick', { targetId: id });
    },
    [selfRole, selfSocketId]
  );

  const toggleRoomLock = useCallback(() => {
    if (selfRole !== 'host') return;
    signalingRef.current.emit('room:toggle-lock', { isLocked: !isRoomLocked });
  }, [selfRole, isRoomLocked]);

  const decideWaitingGuest = useCallback(
    (guestId, approve) => {
      if (selfRole !== 'host') return;
      signalingRef.current.emit('waiting-room:decision', { guestId, approve });
    },
    [selfRole]
  );

  const setParticipantFrameStyle = useCallback(
    (id, style) => {
      if (id === selfSocketId) {
        setLocalFrameStyle(style);
        return;
      }
      setRemoteParticipants((prev) =>
        prev.map((p) => (p.id === id ? { ...p, frameStyle: style } : p))
      );
    },
    [selfSocketId]
  );

  const assignToFocusStage = useCallback(
    (participantId) => {
      if (selfRole !== 'host') return;
      setStageParticipantIds((prev) => {
        if (prev.includes(participantId)) return prev;
        const next = prev.length >= 3 ? [...prev.slice(1), participantId] : [...prev, participantId];
        signalingRef.current.emit('stage:update', next);
        return next;
      });
      setLayoutMode('focus-stage');
    },
    [selfRole]
  );

  const removeFromFocusStage = useCallback(
    (participantId) => {
      if (selfRole !== 'host') return;
      setStageParticipantIds((prev) => {
        const next = prev.filter((id) => id !== participantId);
        signalingRef.current.emit('stage:update', next);
        return next;
      });
    },
    [selfRole]
  );

  const updateFocusTimer = useCallback((updater) => {
    setFocusTimer((prev) => {
      const next = { ...prev, ...updater };
      signalingRef.current.emit('timer:sync', next);
      return next;
    });
  }, []);

  return {
    selfSocketId,
    selfRole,
    isSignalingConnected,
    hasTurnRelay,
    waitingStatus,
    isRoomLocked,
    waitingGuests,
    toggleRoomLock,
    decideWaitingGuest,
    kickParticipant,
    participants,
    localParticipant,
    isMuted,
    isCameraOff,
    videoFilter,
    setVideoFilter,
    isBlurred: videoFilter !== 'none',
    mirrorLocalVideo,
    setMirrorLocalVideo,
    handRaised,
    toggleHandRaised: () => setHandRaised((h) => !h),
    toggleMute,
    setMuteDirect,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    pinnedParticipantId,
    setPinnedParticipantId,
    layoutMode,
    setLayoutMode,
    stageParticipantIds,
    assignToFocusStage,
    removeFromFocusStage,
    setParticipantFrameStyle,
    toggleParticipantMute,
    messages,
    sendChatMessage,
    unreadPublicCount,
    unreadPrivateCount,
    clearUnreadChat,
    reactions,
    sendReaction,
    sendVibePulse,
    captionsEnabled,
    captionsSupported,
    toggleCaptions: () => setCaptionsEnabled((c) => !c),
    activeCaptions,
    scratchpadNotes,
    setScratchpadNotes: updateScratchpadNotes,
    actionItems,
    addActionItem,
    toggleActionItem,
    deleteActionItem,
    whiteboardStrokes,
    sendWhiteboardStroke,
    clearWhiteboard,
    focusTimer,
    updateFocusTimer,
  };
}
