import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Copy,
  Headphones,
  LayoutGrid,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Unlock,
  Users,
  Video,
  Volume2,
} from 'lucide-react';
import { formatTimeClock } from '../utils/formatters';

const TIMER_PRESETS = [
  { label: 'Deep Focus', seconds: 25 * 60 },
  { label: 'Standup Sync', seconds: 15 * 60 },
  { label: 'Quick Break', seconds: 5 * 60 },
];

const AMBIENT_TRACKS = [
  { id: 'none', label: 'Off', desc: 'Silent room' },
  { id: 'lofi', label: 'Lo-Fi Warm Pad', desc: 'Soft synth chords' },
  { id: 'rain', label: 'Soft Rain', desc: 'Filtered rainfall' },
  { id: 'cafe', label: 'Studio Cafe', desc: 'Warm low hum' },
  { id: 'brown-noise', label: 'Deep Brown Noise', desc: 'Focus masking' },
];

export default function TopStatusBar({
  roomId,
  participantCount,
  isSignalingConnected,
  isHost,
  isRoomLocked,
  onToggleRoomLock,
  isRecording,
  recordingSeconds,
  focusTimer,
  onUpdateFocusTimer,
  ambientAudio,
  layoutMode,
  onChangeLayout,
}) {
  const [copied, setCopied] = useState(false);
  const [openMenu, setOpenMenu] = useState(null); // 'timer' | 'ambient' | 'layout' | null

  const handleCopyInvite = async () => {
    const link = `${window.location.origin}/?room=${roomId}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // ignore
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header className="relative z-30 flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
      {/* Left: Brand, Room Code & Real Connection Status */}
      <div className="flex items-center gap-2">
        <div className="spatial-glass flex items-center gap-2.5 rounded-2xl px-3.5 py-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/30">
            <Video className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="hidden sm:inline text-sm font-semibold tracking-tight text-white">
            KOLA
          </span>
          <span className="hidden sm:inline h-4 w-px bg-white/10" />
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 font-mono text-xs text-zinc-200 transition hover:bg-white/10 cursor-pointer"
            title="Copy invite link"
          >
            <span>{roomId}</span>
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 text-zinc-400" />
            )}
          </button>
          <span
            className={`hidden md:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium border ${
              isSignalingConnected
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/20'
            }`}
            title={
              isSignalingConnected
                ? 'Connected to Socket.io WebRTC signaling'
                : 'Connecting to signaling server...'
            }
          >
            <ShieldCheck className="h-3 w-3" />
            {isSignalingConnected ? 'Live' : 'Connecting'}
          </span>
        </div>

        <div className="spatial-glass hidden md:flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs text-zinc-300">
          <Users className="h-3.5 w-3.5 text-indigo-400" />
          <span className="font-medium">{participantCount}</span>
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onToggleRoomLock}
            className={`spatial-glass hidden sm:inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-medium transition cursor-pointer ${
              isRoomLocked
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                : 'text-zinc-300 hover:text-white'
            }`}
            title={
              isRoomLocked
                ? 'Waiting Room Locked — click to unlock'
                : 'Lock room (enable Waiting Room)'
            }
          >
            {isRoomLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span className="hidden xl:inline">{isRoomLocked ? 'Locked' : 'Open'}</span>
          </button>
        )}

        {isRecording && (
          <div className="spatial-glass flex items-center gap-1.5 rounded-2xl border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-mono text-rose-200">
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
            <span>REC {formatTimeClock(recordingSeconds)}</span>
          </div>
        )}
      </div>

      {/* Center: Synced Focus / Pomodoro Countdown Timer */}
      <div className="relative">
        <div className="spatial-glass flex items-center gap-2 rounded-2xl px-3 py-1.5">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'timer' ? null : 'timer'))}
            className="flex items-center gap-2 rounded-xl px-2 py-1 text-xs transition hover:bg-white/5 cursor-pointer"
          >
            <Clock
              className={`h-3.5 w-3.5 ${
                focusTimer.isRunning ? 'text-indigo-400 animate-pulse' : 'text-zinc-400'
              }`}
            />
            <span className="hidden sm:inline text-zinc-400">{focusTimer.label}</span>
            <span className="font-mono text-sm font-semibold text-white tabular-nums">
              {formatTimeClock(focusTimer.remainingSeconds)}
            </span>
          </button>

          <div className="flex items-center gap-1 border-l border-white/10 pl-2">
            <button
              type="button"
              onClick={() => onUpdateFocusTimer({ isRunning: !focusTimer.isRunning })}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition cursor-pointer ${
                focusTimer.isRunning
                  ? 'bg-indigo-500/25 text-indigo-300 hover:bg-indigo-500/35'
                  : 'bg-white/5 text-zinc-200 hover:bg-white/10'
              }`}
              title={focusTimer.isRunning ? 'Pause synced timer' : 'Start synced timer'}
            >
              {focusTimer.isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateFocusTimer({
                  isRunning: false,
                  remainingSeconds: focusTimer.durationSeconds,
                })
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
              title="Reset timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <AnimatePresence>
          {openMenu === 'timer' && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="spatial-glass-strong absolute left-1/2 top-full mt-2 w-64 -translate-x-1/2 rounded-2xl p-3 shadow-2xl"
            >
              <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Room-Synced Presets
              </p>
              <div className="space-y-1">
                {TIMER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      onUpdateFocusTimer({
                        label: preset.label,
                        durationSeconds: preset.seconds,
                        remainingSeconds: preset.seconds,
                        isRunning: true,
                      });
                      setOpenMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs text-zinc-200 transition hover:bg-indigo-500/20 hover:text-white cursor-pointer"
                  >
                    <span>{preset.label}</span>
                    <span className="font-mono text-zinc-400">
                      {formatTimeClock(preset.seconds)}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right: Ambient Soundboard & Layout Switcher */}
      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'ambient' ? null : 'ambient'))}
            className={`spatial-glass flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-medium transition cursor-pointer ${
              ambientAudio.activeTrack !== 'none'
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200'
                : 'text-zinc-300 hover:text-white'
            }`}
            title="Ambient Soundboard"
          >
            <Headphones className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden lg:inline">
              {ambientAudio.activeTrack === 'none'
                ? 'Soundboard'
                : AMBIENT_TRACKS.find((t) => t.id === ambientAudio.activeTrack)?.label}
            </span>
            {ambientAudio.activeTrack !== 'none' && (
              <span className="flex items-end gap-0.5 h-3">
                <span className="w-0.5 h-2 bg-indigo-400 animate-pulse rounded-full" />
                <span className="w-0.5 h-3 bg-indigo-300 animate-pulse rounded-full" />
                <span className="w-0.5 h-1.5 bg-indigo-400 animate-pulse rounded-full" />
              </span>
            )}
          </button>

          <AnimatePresence>
            {openMenu === 'ambient' && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className="spatial-glass-strong absolute right-0 top-full mt-2 w-72 rounded-2xl p-3.5 shadow-2xl"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Local Ambient Audio
                  </span>
                  <span className="text-[10px] text-zinc-500">Only audible to you</span>
                </div>

                <div className="space-y-1">
                  {AMBIENT_TRACKS.map((track) => {
                    const active = ambientAudio.activeTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => ambientAudio.setActiveTrack(track.id)}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition cursor-pointer ${
                          active
                            ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/40'
                            : 'text-zinc-300 hover:bg-white/5'
                        }`}
                      >
                        <div>
                          <div className="font-medium">{track.label}</div>
                          <div className="text-[10px] text-zinc-500">{track.desc}</div>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 text-indigo-400" />}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 border-t border-white/10 pt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="h-3.5 w-3.5" /> Volume
                    </span>
                    <span className="font-mono">{Math.round(ambientAudio.volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.8"
                    step="0.02"
                    value={ambientAudio.volume}
                    onChange={(e) => ambientAudio.setVolume(parseFloat(e.target.value))}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Layout Mode Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'layout' ? null : 'layout'))}
            className="spatial-glass flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10 cursor-pointer"
          >
            {layoutMode === 'focus-stage' ? (
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            ) : (
              <LayoutGrid className="h-3.5 w-3.5 text-indigo-400" />
            )}
            <span className="capitalize">{layoutMode.replace('-', ' ')}</span>
          </button>

          <AnimatePresence>
            {openMenu === 'layout' && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className="spatial-glass-strong absolute right-0 top-full mt-2 w-56 rounded-2xl p-2 shadow-2xl"
              >
                {[
                  { id: 'auto', label: 'Auto Adaptive', desc: 'PiP, 2x2, or Spotlight' },
                  { id: 'grid', label: 'Equal Grid', desc: 'Balanced tiles with pages' },
                  { id: 'spotlight', label: 'Speaker Spotlight', desc: 'Main stage + filmstrip' },
                  {
                    id: 'focus-stage',
                    label: 'Spatial Focus Stage',
                    desc: 'Drag up to 3 panel speakers',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeLayout(opt.id);
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition cursor-pointer ${
                      layoutMode === opt.id
                        ? 'bg-indigo-500/20 text-indigo-200'
                        : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <div className="font-medium">{opt.label}</div>
                      <div className="text-[10px] text-zinc-500">{opt.desc}</div>
                    </div>
                    {layoutMode === opt.id && <Check className="h-3.5 w-3.5 text-indigo-400" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
