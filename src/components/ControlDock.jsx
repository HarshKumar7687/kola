import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Camera,
  CameraOff,
  Captions,
  Disc,
  FileText,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PenTool,
  PhoneOff,
  Smile,
  Sparkles,
  Users,
} from 'lucide-react';
import { VIBE_CONFIG } from '../hooks/useWebRTC';

const QUICK_REACTIONS = ['👏', '🔥', '❤️', '🎉', '🚀', '👍'];

export default function ControlDock({
  isMuted,
  isCameraOff,
  isScreenSharing,
  isBlurred,
  handRaised,
  captionsEnabled,
  captionsSupported,
  isRecording,
  onToggleMute,
  onToggleCamera,
  onToggleScreenShare,
  onToggleBlur,
  onToggleHand,
  onToggleCaptions,
  onToggleRecording,
  onSendReaction,
  onSendVibePulse,
  activeDrawer, // 'chat' | 'scratchpad' | 'whiteboard' | 'participants' | null
  onToggleDrawer,
  unreadChatCount,
  participantCount,
  onLeaveMeeting,
}) {
  const [showReactions, setShowReactions] = useState(false);
  const [showVibeBar, setShowVibeBar] = useState(true);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex flex-col items-center gap-2.5 px-4">
      {/* Interactive "Vibe & Pace" Pulse Bar */}
      <AnimatePresence>
        {showVibeBar && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-auto spatial-glass flex flex-wrap items-center justify-center gap-1.5 rounded-full px-3 py-1.5 shadow-xl shadow-black/50"
          >
            <span className="hidden sm:inline-flex items-center gap-1 pr-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              <Activity className="h-3 w-3 text-indigo-400" />
              Vibe &amp; Pace
            </span>
            {Object.entries(VIBE_CONFIG).map(([type, item]) => (
              <button
                key={type}
                type="button"
                onClick={() => onSendVibePulse(type)}
                className="inline-flex items-center gap-1 rounded-full border border-white/8 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-all hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-white active:scale-95 cursor-pointer"
              >
                <span>{item.emoji}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Floating Control Dock */}
      <div className="pointer-events-auto relative flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl spatial-glass-strong px-3 py-2.5 shadow-2xl shadow-black/70">
        {/* Mic Toggle (Shortcut: M, Hold Space for PTT) */}
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            isMuted
              ? 'border-rose-500/40 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              : 'border-white/10 bg-white/5 text-zinc-100 hover:bg-white/10'
          }`}
          title={isMuted ? 'Unmute (M or hold Space)' : 'Mute (M)'}
        >
          {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        {/* Camera Toggle (Shortcut: V) */}
        <button
          type="button"
          onClick={onToggleCamera}
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            isCameraOff
              ? 'border-rose-500/40 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              : 'border-white/10 bg-white/5 text-zinc-100 hover:bg-white/10'
          }`}
          title={isCameraOff ? 'Turn camera on (V)' : 'Turn camera off (V)'}
        >
          {isCameraOff ? <CameraOff className="h-5 w-5" /> : <Camera className="h-5 w-5" />}
        </button>

        {/* Portrait Background Blur */}
        <button
          type="button"
          onClick={onToggleBlur}
          className={`hidden sm:flex h-11 w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            isBlurred
              ? 'border-indigo-500/50 bg-indigo-500/25 text-indigo-200'
              : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
          }`}
          title={isBlurred ? 'Disable portrait blur' : 'Enable portrait blur'}
        >
          <Sparkles className="h-4.5 w-4.5" />
        </button>

        {/* Screen Share */}
        <button
          type="button"
          onClick={onToggleScreenShare}
          className={`flex h-10 sm:h-11 items-center gap-2 rounded-xl border px-3 transition-all cursor-pointer ${
            isScreenSharing
              ? 'border-indigo-400/60 bg-indigo-500 text-white shadow-lg shadow-indigo-500/30'
              : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10 hover:text-white'
          }`}
          title="Share screen, window, or browser tab"
        >
          <MonitorUp className="h-4.5 w-4.5" />
          <span className="hidden md:inline text-xs font-medium">
            {isScreenSharing ? 'Sharing' : 'Share'}
          </span>
        </button>

        {/* Raise Hand (Shortcut: H) */}
        <button
          type="button"
          onClick={onToggleHand}
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            handRaised
              ? 'border-amber-400/60 bg-amber-500/25 text-amber-200'
              : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
          }`}
          title="Raise / lower hand (H)"
        >
          <Hand className="h-4.5 w-4.5" />
        </button>

        {/* Live Captions (Shortcut: C) */}
        {captionsSupported && (
          <button
            type="button"
            onClick={onToggleCaptions}
            className={`hidden sm:flex h-11 w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
              captionsEnabled
                ? 'border-indigo-500/50 bg-indigo-500/25 text-indigo-200'
                : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
            }`}
            title="Toggle Live Captions (C)"
          >
            <Captions className="h-4.5 w-4.5" />
          </button>
        )}

        {/* Record Session (.webm) */}
        <button
          type="button"
          onClick={onToggleRecording}
          className={`hidden sm:flex h-11 w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            isRecording
              ? 'border-rose-500/60 bg-rose-500/25 text-rose-300 animate-pulse'
              : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
          }`}
          title={isRecording ? 'Stop & download recording' : 'Record session (.webm)'}
        >
          <Disc className="h-4.5 w-4.5" />
        </button>

        {/* Reactions Picker */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowReactions((s) => !s)}
            className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
              showReactions
                ? 'border-indigo-500/50 bg-indigo-500/25 text-indigo-200'
                : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
            }`}
            title="Send reaction"
          >
            <Smile className="h-5 w-5" />
          </button>

          <AnimatePresence>
            {showReactions && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.94 }}
                className="spatial-glass-strong absolute bottom-full left-1/2 mb-3 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl p-2 shadow-2xl"
              >
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onSendReaction(emoji);
                      setShowReactions(false);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-xl transition hover:scale-125 hover:bg-white/10 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Toggle Vibe Bar */}
        <button
          type="button"
          onClick={() => setShowVibeBar((v) => !v)}
          className={`hidden md:flex h-11 w-11 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            showVibeBar
              ? 'border-indigo-500/40 bg-indigo-500/20 text-indigo-200'
              : 'border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
          }`}
          title="Toggle Vibe & Pace Pulse Bar"
        >
          <Activity className="h-4.5 w-4.5" />
        </button>

        <span className="mx-0.5 h-7 w-px bg-white/10" />

        {/* Chat Drawer */}
        <button
          type="button"
          onClick={() => onToggleDrawer('chat')}
          className={`relative flex h-10 sm:h-11 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 transition-all cursor-pointer ${
            activeDrawer === 'chat'
              ? 'border-indigo-400/60 bg-indigo-500/25 text-white'
              : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
          }`}
          title="In-Meeting Chat (Public & Private)"
        >
          <MessageSquare className="h-4.5 w-4.5" />
          <span className="hidden lg:inline text-xs font-medium">Chat</span>
          {unreadChatCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-500 px-1 text-[10px] font-bold text-white shadow-sm">
              {unreadChatCount}
            </span>
          )}
        </button>

        {/* Scratchpad Drawer */}
        <button
          type="button"
          onClick={() => onToggleDrawer('scratchpad')}
          className={`flex h-10 sm:h-11 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 transition-all cursor-pointer ${
            activeDrawer === 'scratchpad'
              ? 'border-indigo-400/60 bg-indigo-500/25 text-white'
              : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
          }`}
          title="Collaborative Live Scratchpad"
        >
          <FileText className="h-4.5 w-4.5" />
          <span className="hidden lg:inline text-xs font-medium">Notes</span>
        </button>

        {/* Whiteboard Drawer */}
        <button
          type="button"
          onClick={() => onToggleDrawer('whiteboard')}
          className={`flex h-10 sm:h-11 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 transition-all cursor-pointer ${
            activeDrawer === 'whiteboard'
              ? 'border-indigo-400/60 bg-indigo-500/25 text-white'
              : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
          }`}
          title="Collaborative Whiteboard"
        >
          <PenTool className="h-4.5 w-4.5" />
          <span className="hidden xl:inline text-xs font-medium">Board</span>
        </button>

        {/* Participants Drawer */}
        <button
          type="button"
          onClick={() => onToggleDrawer('participants')}
          className={`flex h-10 sm:h-11 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 transition-all cursor-pointer ${
            activeDrawer === 'participants'
              ? 'border-indigo-400/60 bg-indigo-500/25 text-white'
              : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
          }`}
          title="Participants & Host Controls"
        >
          <Users className="h-4.5 w-4.5" />
          <span className="text-xs font-medium">{participantCount}</span>
        </button>

        <span className="mx-0.5 h-7 w-px bg-white/10" />

        {/* Leave / End Meeting */}
        <button
          type="button"
          onClick={onLeaveMeeting}
          className="flex h-10 sm:h-11 items-center gap-2 rounded-xl bg-rose-600 px-3.5 sm:px-4 text-xs font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:bg-rose-500 active:scale-95 cursor-pointer"
          title="Leave meeting"
        >
          <PhoneOff className="h-4.5 w-4.5" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </div>
  );
}
