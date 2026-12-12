import React from 'react';
import { motion } from 'framer-motion';
import { Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';

export function WaitingRoomScreen({ roomId, status, onLeave }) {
  const isDenied = status === 'denied' || status === 'kicked';

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#09090B] spatial-grid-bg p-6 text-zinc-100">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="spatial-glass-strong max-w-md w-full rounded-3xl p-8 text-center shadow-2xl space-y-5"
      >
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${
            isDenied
              ? 'border-rose-500/30 bg-rose-500/15 text-rose-400'
              : 'border-indigo-500/30 bg-indigo-500/15 text-indigo-400'
          }`}
        >
          {isDenied ? (
            <ShieldAlert className="h-7 w-7" />
          ) : (
            <Lock className="h-7 w-7 animate-pulse" />
          )}
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            {status === 'kicked'
              ? 'Removed from Meeting'
              : status === 'denied'
              ? 'Entry Declined'
              : 'Waiting Room Locked'}
          </h2>
          <p className="text-xs leading-relaxed text-zinc-400">
            {status === 'kicked'
              ? `The host removed you from room ${roomId}.`
              : status === 'denied'
              ? `The host declined your request to join room ${roomId}.`
              : `Room ${roomId} is currently locked. The host has been notified and will admit you shortly.`}
          </p>
        </div>

        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10 transition cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Return to Lobby
        </button>
      </motion.div>
    </div>
  );
}

export function HostKnockBanner({ waitingGuests, onDecision }) {
  if (!waitingGuests || waitingGuests.length === 0) return null;

  return (
    <div className="fixed right-4 top-16 z-40 flex flex-col gap-2 w-80">
      {waitingGuests.map((guest) => (
        <motion.div
          key={guest.id}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="spatial-glass-strong flex items-center justify-between gap-3 rounded-2xl border border-indigo-500/35 px-3.5 py-2.5 shadow-2xl"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 text-xs font-semibold text-indigo-200">
              {guest.initials || 'GU'}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{guest.name}</p>
              <p className="text-[10px] text-indigo-300 flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" /> Asking to join
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onDecision(guest.id, false)}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 hover:bg-rose-500/20 hover:text-rose-200 transition cursor-pointer"
            >
              Deny
            </button>
            <button
              type="button"
              onClick={() => onDecision(guest.id, true)}
              className="rounded-lg bg-indigo-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-400 transition cursor-pointer"
            >
              Admit
            </button>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
