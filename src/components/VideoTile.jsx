import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FlipHorizontal2,
  GripVertical,
  Hand,
  Mic,
  MicOff,
  Palette,
  Pin,
  PinOff,
  Sparkles,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import { getCameraFilterLabel } from '../utils/filters';

const FRAME_STYLES = {
  minimal: {
    label: 'Minimal Glass',
    wrapper: 'border-white/10 bg-[#18181B]/80',
  },
  'indigo-neon': {
    label: 'Indigo Neon',
    wrapper: 'border-indigo-500/50 bg-[#141422]/90 shadow-[0_0_24px_rgba(99,102,241,0.18)]',
  },
  'studio-warm': {
    label: 'Studio Warm',
    wrapper: 'border-amber-400/35 bg-[#1B1715]/85 shadow-[0_0_24px_rgba(245,158,11,0.12)]',
  },
  editorial: {
    label: 'Editorial Frame',
    wrapper: 'border-zinc-300/30 bg-[#121215]/95 ring-1 ring-inset ring-white/10',
  },
};

export default function VideoTile({
  participant,
  audioOutputId,
  isPinned,
  onTogglePin,
  mirrorLocalVideo,
  onToggleMirror,
  onChangeFrameStyle,
  reactions = [],
  compact = false,
  draggable = false,
  onStageAction,
  stageActionType,
}) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const [showFrameMenu, setShowFrameMenu] = useState(false);
  const [hasVideoFrames, setHasVideoFrames] = useState(false);

  const isSpeaking = !participant.isMuted && participant.audioLevel > 0.18;
  const frameConfig = FRAME_STYLES[participant.frameStyle || 'minimal'] || FRAME_STYLES.minimal;
  const tileReactions = reactions.filter((r) => r.participantId === participant.id);
  const hasLiveVideo =
    !participant.isCameraOff &&
    Boolean(
      participant.stream
        ?.getVideoTracks()
        .some((track) => track.readyState === 'live' && track.enabled)
    );

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !participant.stream || !hasLiveVideo) {
      setHasVideoFrames(false);
      return undefined;
    }

    el.srcObject = participant.stream;

    if (!participant.isLocal && audioOutputId && typeof el.setSinkId === 'function') {
      el.setSinkId(audioOutputId).catch(() => {});
    }

    const tryPlay = () => {
      el.play().catch(() => {
        // If unmuted autoplay is blocked on remote video, start muted so video renders
        if (!participant.isLocal) {
          el.muted = true;
          el.play().catch(() => {});
        }
      });
    };

    tryPlay();

    const checkFrames = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setHasVideoFrames(true);
      }
    };
    checkFrames();

    const videoTracks = participant.stream.getVideoTracks();
    const onTrackUnmute = () => {
      tryPlay();
      checkFrames();
    };
    videoTracks.forEach((t) => {
      t.addEventListener('unmute', onTrackUnmute);
    });

    return () => {
      videoTracks.forEach((t) => {
        t.removeEventListener('unmute', onTrackUnmute);
      });
    };
  }, [participant.stream, participant.isLocal, hasLiveVideo, audioOutputId]);

  // Ensure remote audio still plays even when remote camera is off
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || participant.isLocal || hasLiveVideo || !participant.stream) return;
    if (participant.stream.getAudioTracks().length === 0) return;

    audioEl.srcObject = participant.stream;
    if (audioOutputId && typeof audioEl.setSinkId === 'function') {
      audioEl.setSinkId(audioOutputId).catch(() => {});
    }
    audioEl.play().catch(() => {});
  }, [participant.stream, participant.isLocal, hasLiveVideo, audioOutputId]);

  const handleDragStart = (e) => {
    if (!draggable) return;
    e.dataTransfer.setData('text/plain', participant.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const qualityColor =
    participant.connectionQuality === 'poor'
      ? 'text-rose-400'
      : participant.connectionQuality === 'fair' || participant.connectionQuality === 'connecting'
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <motion.div
      layout
      draggable={draggable}
      onDragStart={handleDragStart}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.25 }}
      className={`group relative h-full w-full overflow-hidden rounded-2xl border transition-all duration-300 ${
        frameConfig.wrapper
      } ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{
        boxShadow: isSpeaking
          ? `0 0 0 2px rgba(99, 102, 241, ${0.45 + participant.audioLevel * 0.5}), 0 0 28px rgba(99, 102, 241, ${
              0.22 + participant.audioLevel * 0.25
            })`
          : undefined,
      }}
    >
      {/* Live Audio-Level Ring Overlay */}
      {isSpeaking && (
        <motion.div
          animate={{ opacity: [0.45, 0.9, 0.45] }}
          transition={{ duration: 1.1, repeat: Infinity }}
          className="pointer-events-none absolute inset-0 z-10 rounded-2xl ring-2 ring-inset ring-indigo-400/80"
        />
      )}

      {/* Audio-only playback fallback when remote peer has camera off */}
      {!participant.isLocal && !hasLiveVideo && (
        <audio ref={audioRef} autoPlay playsInline className="hidden" />
      )}

      {/* Video Feed + Stylized Glass Avatar Fallback until frames arrive */}
      {hasLiveVideo && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={participant.isLocal}
          onLoadedData={() => {
            if (videoRef.current && videoRef.current.videoWidth > 0) {
              setHasVideoFrames(true);
            }
          }}
          onPlaying={() => {
            if (videoRef.current && videoRef.current.videoWidth > 0) {
              setHasVideoFrames(true);
            }
          }}
          onResize={() => {
            if (videoRef.current && videoRef.current.videoWidth > 0) {
              setHasVideoFrames(true);
            }
          }}
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            hasVideoFrames ? 'opacity-100' : 'opacity-0'
          } ${participant.isLocal && mirrorLocalVideo ? '-scale-x-100' : ''}`}
        />
      )}

      {(!hasLiveVideo || !hasVideoFrames) && (
        <div className="absolute inset-0 flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#141418] via-[#18181F] to-[#0D0D12]">
          <div
            className={`absolute h-44 w-44 rounded-full bg-gradient-to-br ${participant.avatarGradient} opacity-15 blur-3xl transition-transform duration-300 ${
              isSpeaking ? 'scale-125 opacity-25' : 'scale-100'
            }`}
          />
          <div className="relative flex items-center justify-center">
            {isSpeaking && (
              <motion.span
                animate={{ scale: [1, 1.24, 1], opacity: [0.55, 0.15, 0.55] }}
                transition={{ duration: 1.15, repeat: Infinity }}
                className="absolute inset-0 rounded-full border-2 border-indigo-400"
              />
            )}
            <div
              className={`relative flex items-center justify-center rounded-full bg-gradient-to-br ${
                participant.avatarGradient
              } font-semibold text-white shadow-xl ring-2 ring-white/15 ${
                compact ? 'h-12 w-12 text-sm' : 'h-20 w-20 text-xl'
              }`}
            >
              {participant.initials}
            </div>
          </div>

          {!compact && (
            <p className="relative mt-3 text-[11px] font-medium text-zinc-400">
              {!participant.isLocal && participant.connectionQuality === 'connecting'
                ? 'Connecting video stream...'
                : !participant.isLocal && participant.connectionQuality === 'poor'
                ? 'Waiting for peer network (NAT/TURN)...'
                : participant.isCameraOff
                ? 'Camera off'
                : participant.title || ''}
            </p>
          )}
        </div>
      )}

      {/* Floating Vibe & Pace Pulse Pill */}
      <AnimatePresence>
        {participant.activeVibe && (
          <motion.div
            key={participant.activeVibe.id}
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.9 }}
            className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2"
          >
            <div className="spatial-glass-strong flex items-center gap-1.5 rounded-full border border-indigo-400/40 px-3 py-1.5 text-xs font-medium text-white shadow-lg shadow-indigo-500/20 whitespace-nowrap">
              <span>{participant.activeVibe.emoji}</span>
              <span>{participant.activeVibe.label}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Emoji Reactions */}
      <div className="pointer-events-none absolute bottom-12 right-4 z-30 flex flex-col items-center gap-1">
        <AnimatePresence>
          {tileReactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 18, scale: 0.7 }}
              animate={{ opacity: 1, y: -36, scale: 1.25 }}
              exit={{ opacity: 0, y: -64, scale: 0.9 }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
              className="text-2xl drop-shadow-lg"
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Top Left Badges: Drag, Host, Blur, Hand Raised */}
      <div className="absolute left-2.5 top-2.5 z-20 flex items-center gap-1.5">
        {draggable && (
          <span
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/50 text-zinc-300 backdrop-blur border border-white/10"
            title="Drag onto Focus Stage"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>
        )}
        {participant.role === 'host' && !compact && (
          <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 text-[10px] font-medium text-indigo-200 backdrop-blur border border-indigo-400/30">
            Host
          </span>
        )}
        {(participant.videoFilter && participant.videoFilter !== 'none') || participant.isBlurred ? (
          !compact && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-zinc-200 backdrop-blur border border-white/10">
              <Sparkles className="h-2.5 w-2.5 text-indigo-300" />
              {getCameraFilterLabel(participant.videoFilter || 'blur')}
            </span>
          )
        ) : null}
        {participant.handRaised && (
          <motion.span
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="inline-flex items-center gap-1 rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-semibold text-zinc-950 shadow-lg"
          >
            <Hand className="h-3 w-3" />
            Hand Raised
          </motion.span>
        )}
      </div>

      {/* Top Right Quick Actions */}
      <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        {participant.isLocal && onToggleMirror && (
          <button
            type="button"
            onClick={onToggleMirror}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur transition cursor-pointer ${
              mirrorLocalVideo
                ? 'border-indigo-400/40 bg-indigo-500/30 text-white'
                : 'border-white/10 bg-black/60 text-zinc-300 hover:bg-black/80'
            }`}
            title="Mirror local video"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
        )}

        {onChangeFrameStyle && !compact && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowFrameMenu((s) => !s)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/60 text-zinc-200 backdrop-blur transition hover:bg-black/80 cursor-pointer"
              title="Custom video frame"
            >
              <Palette className="h-3.5 w-3.5" />
            </button>
            {showFrameMenu && (
              <div className="spatial-glass-strong absolute right-0 top-full mt-1.5 w-36 rounded-xl p-1.5 shadow-xl z-40">
                {Object.entries(FRAME_STYLES).map(([key, val]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChangeFrameStyle(participant.id, key);
                      setShowFrameMenu(false);
                    }}
                    className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer ${
                      (participant.frameStyle || 'minimal') === key
                        ? 'bg-indigo-500/25 text-indigo-200'
                        : 'text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {val.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {onTogglePin && (
          <button
            type="button"
            onClick={() => onTogglePin(participant.id)}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur transition cursor-pointer ${
              isPinned
                ? 'border-indigo-400/50 bg-indigo-500/40 text-white'
                : 'border-white/10 bg-black/60 text-zinc-200 hover:bg-black/80'
            }`}
            title={isPinned ? 'Unpin participant' : 'Pin / Spotlight participant'}
          >
            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        )}

        {onStageAction && (
          <button
            type="button"
            onClick={() => onStageAction(participant.id)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/60 text-zinc-200 backdrop-blur transition hover:bg-indigo-500/50 hover:text-white cursor-pointer"
            title={stageActionType === 'remove' ? 'Move to audience dock' : 'Add to Focus Stage'}
          >
            {stageActionType === 'remove' ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Bottom Nameplate, Mic & Network Quality Indicator */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full backdrop-blur ${
              participant.isMuted
                ? 'bg-rose-500/25 text-rose-300 border border-rose-500/30'
                : isSpeaking
                ? 'bg-indigo-500/80 text-white shadow-[0_0_10px_#6366F1]'
                : 'bg-black/50 text-zinc-200 border border-white/10'
            }`}
          >
            {participant.isMuted ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
          </span>
          <span className="truncate text-xs font-medium text-white drop-shadow">
            {participant.name}
            {participant.isLocal ? ' (You)' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!participant.isLocal && (
            <span
              className={`pointer-events-auto inline-flex items-center gap-1 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] ${qualityColor}`}
              title={`Connection: ${participant.connectionQuality || 'good'}${
                participant.rttMs != null ? ` (${participant.rttMs} ms)` : ''
              }`}
            >
              <Wifi className="h-3 w-3" />
              {participant.rttMs != null && !compact && (
                <span className="font-mono text-[9px] text-zinc-300">{participant.rttMs}ms</span>
              )}
            </span>
          )}

          {isSpeaking && !compact && (
            <div className="flex items-end gap-0.5 h-3.5 pr-1">
              {[0.4, 0.85, 0.6].map((mult, idx) => (
                <span
                  key={idx}
                  className="w-1 rounded-full bg-indigo-400 transition-all duration-150"
                  style={{
                    height: `${Math.max(4, Math.min(14, participant.audioLevel * 18 * mult))}px`,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
