import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Headphones,
  Keyboard,
  LayoutGrid,
  Lock,
  Plus,
  Radio,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { generateRoomCode } from '../utils/formatters';

export default function Lobby({ onStartMeeting }) {
  const [joinCode, setJoinCode] = useState('');
  const [generatedCode, setGeneratedCode] = useState(() => generateRoomCode());
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const shareableLink = `${window.location.origin}/?room=${generatedCode}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareableLink);
    } catch {
      // Clipboard fallback ignored in restricted contexts
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateNew = () => {
    const fresh = generateRoomCode();
    setGeneratedCode(fresh);
    onStartMeeting(fresh);
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    const cleaned = joinCode
      .trim()
      .replace(/^https?:\/\/[^/]+\/?(\?room=)?/, '')
      .replace(/^\?room=/, '');
    if (!cleaned || cleaned.length < 3) {
      setError('Enter a valid room code or invite link (e.g. cnx-4k9a-m2p).');
      return;
    }
    setError('');
    onStartMeeting(cleaned);
  };

  const featureHighlights = [
    {
      icon: LayoutGrid,
      title: 'Spatial Focus Stage',
      desc: 'Drag up to 3 speakers onto a central panel stage while keeping audience docked.',
    },
    {
      icon: Sparkles,
      title: 'Vibe & Pace Pulse Bar',
      desc: 'Send non-intrusive live pace cues ("Slow down", "Great point", "Q&A") over tiles.',
    },
    {
      icon: FileText,
      title: 'Live Shared Scratchpad',
      desc: 'Co-author Markdown notes & action items and export a clean .md summary.',
    },
    {
      icon: Headphones,
      title: 'Synced Timer & Soundboard',
      desc: 'Shared Pomodoro countdown paired with local Web Audio lo-fi & rain ambience.',
    },
  ];

  return (
    <div className="relative h-screen w-screen overflow-y-auto bg-[#09090B] spatial-grid-bg text-zinc-100 flex flex-col">
      {/* Ambient Indigo Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/15 blur-[140px]" />
        <div className="absolute -bottom-32 right-1/5 h-96 w-96 rounded-full bg-violet-600/12 blur-[140px]" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 md:px-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25 ring-1 ring-white/15">
            <Video className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">KOLA</span>
            <span className="ml-2 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300 ring-1 ring-indigo-500/30">
              Spatial Studio
            </span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3">
          <div className="spatial-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-zinc-300">
            <Lock className="h-3.5 w-3.5 text-emerald-400" />
            <span>WebRTC Mesh · E2EE Ready</span>
          </div>
          <div className="spatial-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-zinc-300">
            <Radio className="h-3.5 w-3.5 text-indigo-400 animate-pulse" />
            <span>Live Socket.io + WebRTC</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-8 md:px-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left Hero & Actions */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/80 px-3.5 py-1.5 text-xs font-medium text-zinc-300">
              <span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_8px_#6366F1]" />
              Zero-clutter spatial video workspaces
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl leading-[1.1]">
                Meetings crafted for{' '}
                <span className="bg-gradient-to-r from-indigo-400 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
                  deep focus
                </span>{' '}
                &amp; live flow.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-zinc-400">
                Launch an instant room with adaptive layouts, drag-and-drop Focus Stage panels,
                non-intrusive Vibe &amp; Pace pulses, dual-mode chat, and a live Markdown scratchpad.
              </p>
            </div>

            {/* Meeting Creation & Join Controls */}
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={handleCreateNew}
                  className="group inline-flex items-center justify-center gap-2.5 rounded-xl bg-indigo-500 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:bg-indigo-400 hover:shadow-indigo-500/40 active:scale-[0.99] cursor-pointer"
                >
                  <Plus className="h-4 w-4 transition-transform group-hover:rotate-90" />
                  New Meeting
                </button>

                <form onSubmit={handleJoinSubmit} className="flex flex-1 items-center gap-2">
                  <div className="relative flex-1">
                    <Keyboard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Enter code or link (e.g. cnx-4k9a-m2p)"
                      className="w-full rounded-xl border border-white/10 bg-[#18181B]/90 py-3.5 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 transition-all"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900/90 px-4 py-3.5 text-sm font-medium text-zinc-200 transition-all hover:border-indigo-400/50 hover:bg-zinc-800 hover:text-white cursor-pointer"
                  >
                    Join
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              {/* Shareable Instant Room Link Pill */}
              <div className="spatial-glass flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    Shareable Instant Room
                  </p>
                  <p className="truncate font-mono text-xs text-zinc-200">{shareableLink}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-zinc-400" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartMeeting(generatedCode)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/20 px-3 py-1.5 text-xs font-medium text-indigo-300 ring-1 ring-indigo-500/30 transition hover:bg-indigo-500/30 cursor-pointer"
                  >
                    Enter Room
                  </button>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Spatial Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="spatial-glass-strong rounded-3xl p-6 shadow-2xl shadow-black/60 space-y-5">
              {/* Mock Mini Stage Preview */}
              <div className="rounded-2xl border border-white/8 bg-[#09090B]/90 p-4 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-mono text-zinc-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {generatedCode}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-indigo-300">
                    <Users className="h-3 w-3" />Multi-User WebRTC
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { name: 'Elena Vance', tag: '✨ Great point', ring: 'ring-indigo-500/70', grad: 'from-indigo-500 to-purple-600' },
                    { name: 'Marcus Chen', tag: 'Speaking', ring: 'ring-white/10', grad: 'from-sky-500 to-teal-500' },
                  ].map((tile) => (
                    <div
                      key={tile.name}
                      className={`relative flex h-28 flex-col justify-between rounded-xl bg-zinc-900/90 p-3 ring-1 ${tile.ring}`}
                    >
                      <div className="flex justify-end">
                        <span className="rounded-full bg-zinc-800/90 px-2 py-0.5 text-[10px] text-indigo-200 border border-white/10">
                          {tile.tag}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${tile.grad} text-[10px] font-semibold text-white`}
                        >
                          {tile.name
                            .split(' ')
                            .map((n) => n[0])
                            .join('')}
                        </div>
                        <span className="text-xs font-medium text-zinc-200">{tile.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 Standout Features */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {featureHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-white/8 bg-zinc-900/50 p-3.5 transition-colors hover:border-indigo-500/30 hover:bg-zinc-900/80"
                    >
                      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-xs font-semibold text-zinc-100">{item.title}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
