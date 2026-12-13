import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  Hand,
  Mic,
  MicOff,
  Pin,
  PinOff,
  Sparkles,
  UserX,
  Users,
  X,
} from 'lucide-react';

export default function ParticipantsDrawer({
  roomId,
  isHost,
  hasTurnRelay,
  participants,
  pinnedParticipantId,
  stageParticipantIds,
  onTogglePin,
  onToggleMute,
  onKickParticipant,
  onAssignToStage,
  onRemoveFromStage,
  onClose,
}) {
  const [copied, setCopied] = useState(false);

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

  // Sort raised hands first so host sees who wants to speak
  const sortedParticipants = [...participants].sort(
    (a, b) => Number(Boolean(b.handRaised)) - Number(Boolean(a.handRaised))
  );

  return (
    <motion.aside
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 32 }}
      transition={{ duration: 0.22 }}
      className="spatial-glass-strong flex h-full w-full sm:w-96 shrink-0 flex-col rounded-3xl overflow-hidden shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">
            Participants ({participants.length})
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/10 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 text-indigo-400" />
                Invite
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {!hasTurnRelay && participants.some((p) => !p.isLocal && p.connectionQuality !== 'good') && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200 leading-relaxed">
            <strong>NAT / Firewall Notice:</strong> A peer is still connecting without a TURN relay.
            If you are on different Wi-Fi or mobile networks, set{' '}
            <code className="font-mono text-amber-100">TURN_URL</code>,{' '}
            <code className="font-mono text-amber-100">TURN_USERNAME</code>, and{' '}
            <code className="font-mono text-amber-100">TURN_CREDENTIAL</code> on Render.
          </div>
        )}

        {sortedParticipants.map((p) => {
          const isPinned = pinnedParticipantId === p.id;
          const onStage = stageParticipantIds.includes(p.id);
          return (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
                p.handRaised
                  ? 'border-amber-400/40 bg-amber-500/10'
                  : 'border-white/8 bg-zinc-900/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${p.avatarGradient} text-xs font-semibold text-white`}
                >
                  {p.initials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-white">
                      {p.name}
                      {p.isLocal ? ' (You)' : ''}
                    </span>
                    {p.role === 'host' && (
                      <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-medium text-indigo-300">
                        Host
                      </span>
                    )}
                    {p.handRaised && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-medium text-amber-200">
                        <Hand className="h-2.5 w-2.5" />
                        Hand
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-zinc-400">{p.title || p.role}</p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {isHost && (
                  <button
                    type="button"
                    onClick={() =>
                      onStage ? onRemoveFromStage(p.id) : onAssignToStage(p.id)
                    }
                    className={`rounded-lg px-2 py-1 text-[10px] font-medium border transition cursor-pointer ${
                      onStage
                        ? 'border-indigo-400/50 bg-indigo-500/25 text-indigo-200'
                        : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                    }`}
                    title={onStage ? 'Remove from Focus Stage' : 'Put on Focus Stage'}
                  >
                    <Sparkles className="inline h-3 w-3 mr-1" />
                    {onStage ? 'On Stage' : 'Stage'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onTogglePin(p.id)}
                  className={`rounded-lg p-1.5 transition cursor-pointer ${
                    isPinned
                      ? 'bg-indigo-500/30 text-indigo-200'
                      : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                  }`}
                  title={isPinned ? 'Unpin' : 'Spotlight'}
                >
                  {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                </button>

                {(p.isLocal || isHost) && (
                  <button
                    type="button"
                    onClick={() => onToggleMute(p.id)}
                    className={`rounded-lg p-1.5 transition cursor-pointer ${
                      p.isMuted
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'text-zinc-300 hover:bg-white/10'
                    }`}
                    title={p.isMuted ? 'Unmute' : 'Mute'}
                  >
                    {p.isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  </button>
                )}

                {isHost && !p.isLocal && (
                  <button
                    type="button"
                    onClick={() => onKickParticipant(p.id)}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-300 transition cursor-pointer"
                    title="Remove from meeting"
                  >
                    <UserX className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {participants.length === 1 && (
          <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center">
            <p className="text-xs font-medium text-zinc-300">You&apos;re the first one here</p>
            <p className="mt-1 text-[11px] text-zinc-500">
              Share your room link or open another browser tab to join as a second participant.
            </p>
          </div>
        )}
      </div>
    </motion.aside>
  );
}
