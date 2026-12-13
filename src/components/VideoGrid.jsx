import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  MonitorUp,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import VideoTile from './VideoTile';

const PAGE_SIZE = 4;

export default function VideoGrid({
  roomId,
  audioOutputId,
  participants,
  layoutMode,
  pinnedParticipantId,
  onTogglePin,
  mirrorLocalVideo,
  onToggleMirror,
  onChangeFrameStyle,
  reactions,
  stageParticipantIds,
  onAssignToStage,
  onRemoveFromStage,
  onStopScreenShare,
}) {
  const [page, setPage] = useState(0);
  const [isDragOverStage, setIsDragOverStage] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const screenVideoRef = useRef(null);

  const screenSharer = participants.find((p) => p.isScreenSharing && p.screenStream);

  useEffect(() => {
    const el = screenVideoRef.current;
    if (!el || !screenSharer?.screenStream) return;
    el.srcObject = screenSharer.screenStream;
    el.play().catch(() => {
      if (!screenSharer.isLocal) {
        el.muted = true;
        el.play().catch(() => {});
      }
    });
  }, [screenSharer]);

  const totalPages = Math.max(1, Math.ceil(participants.length / PAGE_SIZE));
  useEffect(() => {
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [page, totalPages]);

  const handleCopyInvite = async () => {
    const link = `${window.location.origin}/?room=${roomId}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  // 1. PRESENTATION MODE (75% shared screen stage + 25% right participant sidebar)
  if (screenSharer) {
    return (
      <div className="flex h-full w-full flex-col gap-3 px-4 pb-24 pt-1 lg:flex-row">
        <motion.div
          layout
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative flex flex-1 lg:flex-[3] flex-col overflow-hidden rounded-3xl border border-indigo-500/30 bg-[#0E0E13] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/8 bg-zinc-900/80 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs text-zinc-200">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
                <MonitorUp className="h-3.5 w-3.5" />
              </span>
              <span className="font-medium">
                {screenSharer.isLocal ? 'You are' : `${screenSharer.name} is`} presenting
              </span>
              <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                Presentation Mode
              </span>
            </div>
            {screenSharer.isLocal && (
              <button
                type="button"
                onClick={onStopScreenShare}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-1 text-xs font-medium text-rose-300 border border-rose-500/30 transition hover:bg-rose-500/30 cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop Presenting
              </button>
            )}
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden p-3">
            <video
              ref={screenVideoRef}
              autoPlay
              playsInline
              muted={screenSharer.isLocal}
              className="h-full w-full rounded-2xl object-contain bg-black"
            />
          </div>
        </motion.div>

        <div className="flex lg:w-72 xl:w-80 shrink-0 flex-row lg:flex-col gap-3 overflow-x-auto lg:overflow-y-auto pr-0.5">
          {participants.map((p) => (
            <div key={p.id} className="h-36 w-56 lg:h-44 lg:w-full shrink-0">
              <VideoTile
                participant={p}
                audioOutputId={audioOutputId}
                isPinned={pinnedParticipantId === p.id}
                onTogglePin={onTogglePin}
                mirrorLocalVideo={mirrorLocalVideo}
                onToggleMirror={p.isLocal ? onToggleMirror : undefined}
                onChangeFrameStyle={onChangeFrameStyle}
                reactions={reactions}
                compact
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 2. SPATIAL "FOCUS STAGE" MODE (Drag-and-drop up to 3 speakers + Audience Dock)
  if (layoutMode === 'focus-stage') {
    const stageSpeakers = participants.filter((p) => stageParticipantIds.includes(p.id)).slice(0, 3);
    const audienceMembers = participants.filter((p) => !stageParticipantIds.includes(p.id));

    const handleDropOnStage = (e) => {
      e.preventDefault();
      setIsDragOverStage(false);
      const participantId = e.dataTransfer.getData('text/plain');
      if (participantId) {
        onAssignToStage(participantId);
      }
    };

    return (
      <div className="flex h-full w-full flex-col gap-3 px-4 pb-24 pt-1">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-2.5 py-1 text-[11px] font-medium text-indigo-200 border border-indigo-500/30">
              <Sparkles className="h-3 w-3 text-indigo-400" />
              Spatial Focus Stage ({stageSpeakers.length}/3 Panelists)
            </span>
            <span className="hidden sm:inline text-zinc-500">
              Drag any audience tile below onto the stage or click + to spotlight speakers
            </span>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOverStage(true);
          }}
          onDragLeave={() => setIsDragOverStage(false)}
          onDrop={handleDropOnStage}
          className={`relative flex-1 rounded-3xl border p-3 transition-all ${
            isDragOverStage
              ? 'border-indigo-400 bg-indigo-500/10 ring-2 ring-indigo-500/30'
              : 'border-white/10 bg-zinc-950/50'
          }`}
        >
          {stageSpeakers.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-zinc-400">
              <Sparkles className="mb-2 h-8 w-8 text-indigo-400" />
              <p className="text-sm font-medium text-zinc-200">
                Drop up to 3 speakers onto the Panel Stage
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Ideal for debates, interviews, and product demos
              </p>
            </div>
          ) : (
            <div
              className={`grid h-full w-full gap-3 ${
                stageSpeakers.length === 1
                  ? 'grid-cols-1 max-w-4xl mx-auto'
                  : stageSpeakers.length === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 md:grid-cols-3'
              }`}
            >
              <AnimatePresence mode="popLayout">
                {stageSpeakers.map((p) => (
                  <VideoTile
                    key={p.id}
                    participant={p}
                    audioOutputId={audioOutputId}
                    isPinned={pinnedParticipantId === p.id}
                    onTogglePin={onTogglePin}
                    mirrorLocalVideo={mirrorLocalVideo}
                    onToggleMirror={p.isLocal ? onToggleMirror : undefined}
                    onChangeFrameStyle={onChangeFrameStyle}
                    reactions={reactions}
                    onStageAction={onRemoveFromStage}
                    stageActionType="remove"
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        <div className="spatial-glass rounded-2xl px-3 py-2.5">
          <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
              <Users className="h-3.5 w-3.5 text-indigo-400" />
              Audience Dock ({audienceMembers.length})
            </span>
            <span>Drag onto stage or hover tile → +</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {audienceMembers.length === 0 ? (
              <p className="py-3 text-xs text-zinc-500">
                All participants are currently on the Focus Stage.
              </p>
            ) : (
              audienceMembers.map((p) => (
                <div key={p.id} className="h-28 w-44 shrink-0">
                  <VideoTile
                    participant={p}
                    audioOutputId={audioOutputId}
                    isPinned={pinnedParticipantId === p.id}
                    onTogglePin={onTogglePin}
                    mirrorLocalVideo={mirrorLocalVideo}
                    reactions={reactions}
                    compact
                    draggable
                    onStageAction={onAssignToStage}
                    stageActionType="add"
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. SPOTLIGHT VIEW (Pinned participant OR explicitly Spotlight mode)
  const spotlightParticipant =
    participants.find((p) => p.id === pinnedParticipantId) ||
    (layoutMode === 'spotlight'
      ? [...participants].sort((a, b) => b.audioLevel - a.audioLevel)[0]
      : null);

  if (spotlightParticipant && participants.length > 1) {
    const filmstrip = participants.filter((p) => p.id !== spotlightParticipant.id);
    return (
      <div className="flex h-full w-full flex-col gap-3 px-4 pb-24 pt-1">
        <div className="flex-1 min-h-0">
          <VideoTile
            participant={spotlightParticipant}
            audioOutputId={audioOutputId}
            isPinned={pinnedParticipantId === spotlightParticipant.id}
            onTogglePin={onTogglePin}
            mirrorLocalVideo={mirrorLocalVideo}
            onToggleMirror={spotlightParticipant.isLocal ? onToggleMirror : undefined}
            onChangeFrameStyle={onChangeFrameStyle}
            reactions={reactions}
          />
        </div>
        <div className="flex h-32 shrink-0 gap-3 overflow-x-auto pb-1">
          {filmstrip.map((p) => (
            <div key={p.id} className="h-full w-52 shrink-0">
              <VideoTile
                participant={p}
                isPinned={false}
                onTogglePin={onTogglePin}
                mirrorLocalVideo={mirrorLocalVideo}
                onToggleMirror={p.isLocal ? onToggleMirror : undefined}
                onChangeFrameStyle={onChangeFrameStyle}
                reactions={reactions}
                compact
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 4. 1-ON-1 PICTURE-IN-PICTURE (when Auto mode & exactly 2 participants)
  if (layoutMode === 'auto' && participants.length === 2) {
    const remote = participants.find((p) => !p.isLocal) || participants[1];
    const local = participants.find((p) => p.isLocal) || participants[0];
    return (
      <div className="relative h-full w-full px-4 pb-24 pt-1">
        <VideoTile
          participant={remote}
          audioOutputId={audioOutputId}
          isPinned={pinnedParticipantId === remote.id}
          onTogglePin={onTogglePin}
          mirrorLocalVideo={mirrorLocalVideo}
          onChangeFrameStyle={onChangeFrameStyle}
          reactions={reactions}
        />

        <motion.div
          drag
          dragMomentum={false}
          className="absolute bottom-28 right-8 z-20 h-36 w-56 sm:h-44 sm:w-64 shadow-2xl shadow-black/80 cursor-move"
        >
          <VideoTile
            participant={local}
            isPinned={pinnedParticipantId === local.id}
            onTogglePin={onTogglePin}
            mirrorLocalVideo={mirrorLocalVideo}
            onToggleMirror={onToggleMirror}
            onChangeFrameStyle={onChangeFrameStyle}
            reactions={reactions}
            compact
          />
        </motion.div>
      </div>
    );
  }

  // 5. SOLO WAITING ROOM OR RESPONSIVE 2x2 GRID WITH AUTOMATIC PAGINATION
  const startIdx = page * PAGE_SIZE;
  const visibleParticipants = participants.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div className="relative flex h-full w-full flex-col px-4 pb-24 pt-1">
      {participants.length === 1 && (
        <div className="mb-2 flex justify-center">
          <div className="spatial-glass flex items-center gap-3 rounded-full px-4 py-1.5 text-xs text-zinc-300">
            <span>Waiting for others to join</span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/30 transition cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Link Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy Invite Link
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <div
        className={`grid flex-1 gap-3 min-h-0 ${
          visibleParticipants.length === 1
            ? 'grid-cols-1 max-w-5xl mx-auto w-full'
            : visibleParticipants.length === 2
            ? 'grid-cols-1 md:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 grid-rows-2'
        }`}
      >
        <AnimatePresence mode="popLayout">
          {visibleParticipants.map((p) => (
            <VideoTile
              key={p.id}
              participant={p}
              audioOutputId={audioOutputId}
              isPinned={pinnedParticipantId === p.id}
              onTogglePin={onTogglePin}
              mirrorLocalVideo={mirrorLocalVideo}
              onToggleMirror={p.isLocal ? onToggleMirror : undefined}
              onChangeFrameStyle={onChangeFrameStyle}
              reactions={reactions}
            />
          ))}
        </AnimatePresence>
      </div>

      {totalPages > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="spatial-glass flex items-center gap-1 rounded-full px-3 py-1 text-xs text-zinc-200 disabled:opacity-40 hover:bg-white/10 transition cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="text-xs font-medium text-zinc-400">
            Page {page + 1} of {totalPages} ({participants.length} participants)
          </span>
          <button
            type="button"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="spatial-glass flex items-center gap-1 rounded-full px-3 py-1 text-xs text-zinc-200 disabled:opacity-40 hover:bg-white/10 transition cursor-pointer"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
