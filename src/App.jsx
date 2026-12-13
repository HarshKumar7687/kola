import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import Lobby from './components/Lobby';
import TopStatusBar from './components/TopStatusBar';
import VideoGrid from './components/VideoGrid';
import ControlDock from './components/ControlDock';
import { HostKnockBanner, WaitingRoomScreen } from './components/WaitingRoomOverlay';
import { useWebRTC } from './hooks/useWebRTC';
import { useAmbientAudio } from './hooks/useAmbientAudio';
import { useMeetingRecorder } from './hooks/useMeetingRecorder';
import { ROOM_BACKDROPS } from './utils/filters';

const PreJoinModal = lazy(() => import('./components/PreJoinModal'));
const ChatDrawer = lazy(() => import('./components/ChatDrawer'));
const ScratchpadDrawer = lazy(() => import('./components/ScratchpadDrawer'));
const WhiteboardDrawer = lazy(() => import('./components/WhiteboardDrawer'));
const ParticipantsDrawer = lazy(() => import('./components/ParticipantsDrawer'));

export default function App() {
  const [pendingRoomId, setPendingRoomId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || null;
  });
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [preJoinConfig, setPreJoinConfig] = useState(null);
  const [activeDrawer, setActiveDrawer] = useState(null); // 'chat' | 'scratchpad' | 'whiteboard' | 'participants' | null
  const [roomBackdrop, setRoomBackdrop] = useState('obsidian');

  const ambientAudio = useAmbientAudio();
  const rtc = useWebRTC(activeRoomId, preJoinConfig);
  const recorder = useMeetingRecorder(activeRoomId);
  const pttActiveRef = useRef(false);

  useEffect(() => {
    if (activeRoomId) {
      const url = new URL(window.location.href);
      url.searchParams.set('room', activeRoomId);
      window.history.replaceState({}, '', url.toString());
    } else {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  }, [activeRoomId]);

  // Global Keyboard Shortcuts inside an active meeting (M, V, H, C, Space push-to-talk)
  useEffect(() => {
    if (!activeRoomId || rtc.waitingStatus !== 'admitted') return undefined;

    const isEditableTarget = (target) => {
      const tag = target?.tagName?.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;
    };

    const handleKeyDown = (e) => {
      if (isEditableTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();

      if (key === 'm') {
        e.preventDefault();
        rtc.toggleMute();
      } else if (key === 'v') {
        e.preventDefault();
        rtc.toggleCamera();
      } else if (key === 'h') {
        e.preventDefault();
        rtc.toggleHandRaised();
      } else if (key === 'c' && rtc.captionsSupported) {
        e.preventDefault();
        rtc.toggleCaptions();
      } else if (e.code === 'Space' && !e.repeat && rtc.isMuted) {
        e.preventDefault();
        pttActiveRef.current = true;
        rtc.setMuteDirect(false);
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === 'Space' && pttActiveRef.current) {
        e.preventDefault();
        pttActiveRef.current = false;
        rtc.setMuteDirect(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [activeRoomId, rtc]);

  const handleStartMeeting = (roomId) => {
    setPendingRoomId(roomId);
  };

  const handleJoinRoom = (config) => {
    setPreJoinConfig(config);
    setActiveRoomId(pendingRoomId);
    setPendingRoomId(null);
  };

  const handleLeaveMeeting = () => {
    if (recorder.isRecording) recorder.stopRecording();
    rtc.stopScreenShare();
    ambientAudio.setActiveTrack('none');
    setActiveDrawer(null);
    setActiveRoomId(null);
    setPreJoinConfig(null);
  };

  const handleToggleDrawer = (drawer) => {
    setActiveDrawer((curr) => (curr === drawer ? null : drawer));
  };

  if (!activeRoomId) {
    return (
      <>
        <Lobby onStartMeeting={handleStartMeeting} />
        <Suspense fallback={null}>
          <AnimatePresence>
            {pendingRoomId && (
              <PreJoinModal
                roomId={pendingRoomId}
                onJoin={handleJoinRoom}
                onCancel={() => setPendingRoomId(null)}
              />
            )}
          </AnimatePresence>
        </Suspense>
      </>
    );
  }

  if (rtc.waitingStatus !== 'admitted') {
    return (
      <WaitingRoomScreen
        roomId={activeRoomId}
        status={rtc.waitingStatus}
        onLeave={handleLeaveMeeting}
      />
    );
  }

  const totalUnreadChat = rtc.unreadPublicCount + rtc.unreadPrivateCount;
  const activeBackdropStyle =
    ROOM_BACKDROPS.find((b) => b.id === roomBackdrop)?.bgStyle || ROOM_BACKDROPS[0].bgStyle;

  return (
    <div
      style={activeBackdropStyle}
      className="relative flex h-screen w-screen flex-col overflow-hidden text-zinc-100 transition-colors duration-500"
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/3 h-80 w-80 rounded-full bg-indigo-600/10 blur-[140px]" />
        <div className="absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-violet-600/10 blur-[140px]" />
      </div>

      <TopStatusBar
        roomId={activeRoomId}
        participantCount={rtc.participants.length}
        isSignalingConnected={rtc.isSignalingConnected}
        isHost={rtc.selfRole === 'host'}
        isRoomLocked={rtc.isRoomLocked}
        onToggleRoomLock={rtc.toggleRoomLock}
        isRecording={recorder.isRecording}
        recordingSeconds={recorder.elapsedSeconds}
        focusTimer={rtc.focusTimer}
        onUpdateFocusTimer={rtc.updateFocusTimer}
        ambientAudio={ambientAudio}
        layoutMode={rtc.layoutMode}
        onChangeLayout={rtc.setLayoutMode}
      />

      {rtc.selfRole === 'host' && (
        <HostKnockBanner
          waitingGuests={rtc.waitingGuests}
          onDecision={rtc.decideWaitingGuest}
        />
      )}

      {/* Main Meeting Stage + Collapsible Right Drawer */}
      <main className="relative z-10 flex flex-1 min-h-0 gap-3 overflow-hidden">
        <div className="flex-1 min-w-0 h-full">
          <VideoGrid
            roomId={activeRoomId}
            audioOutputId={preJoinConfig?.audioOutputId}
            participants={rtc.participants}
            layoutMode={rtc.layoutMode}
            pinnedParticipantId={rtc.pinnedParticipantId}
            onTogglePin={(id) =>
              rtc.setPinnedParticipantId((curr) => (curr === id ? null : id))
            }
            mirrorLocalVideo={rtc.mirrorLocalVideo}
            onToggleMirror={() => rtc.setMirrorLocalVideo((v) => !v)}
            onChangeFrameStyle={rtc.setParticipantFrameStyle}
            reactions={rtc.reactions}
            stageParticipantIds={rtc.stageParticipantIds}
            onAssignToStage={rtc.assignToFocusStage}
            onRemoveFromStage={rtc.removeFromFocusStage}
            onStopScreenShare={rtc.stopScreenShare}
          />
        </div>

        <Suspense fallback={null}>
          <AnimatePresence>
            {activeDrawer === 'chat' && (
              <div className="h-full pb-24 pr-4 pt-1">
                <ChatDrawer
                  selfSocketId={rtc.selfSocketId}
                  messages={rtc.messages}
                  participants={rtc.participants}
                  onSendMessage={rtc.sendChatMessage}
                  unreadPublicCount={rtc.unreadPublicCount}
                  unreadPrivateCount={rtc.unreadPrivateCount}
                  onClearUnread={rtc.clearUnreadChat}
                  onSwitchToScratchpad={() => setActiveDrawer('scratchpad')}
                  onSwitchToWhiteboard={() => setActiveDrawer('whiteboard')}
                  onClose={() => setActiveDrawer(null)}
                />
              </div>
            )}

            {activeDrawer === 'scratchpad' && (
              <div className="h-full pb-24 pr-4 pt-1">
                <ScratchpadDrawer
                  roomId={activeRoomId}
                  notes={rtc.scratchpadNotes}
                  onChangeNotes={rtc.setScratchpadNotes}
                  actionItems={rtc.actionItems}
                  onAddActionItem={rtc.addActionItem}
                  onToggleActionItem={rtc.toggleActionItem}
                  onDeleteActionItem={rtc.deleteActionItem}
                  participants={rtc.participants}
                  onSwitchToChat={() => setActiveDrawer('chat')}
                  onSwitchToWhiteboard={() => setActiveDrawer('whiteboard')}
                  onClose={() => setActiveDrawer(null)}
                />
              </div>
            )}

            {activeDrawer === 'whiteboard' && (
              <div className="h-full pb-24 pr-4 pt-1">
                <WhiteboardDrawer
                  roomId={activeRoomId}
                  strokes={rtc.whiteboardStrokes}
                  onSendStroke={rtc.sendWhiteboardStroke}
                  onClearBoard={rtc.clearWhiteboard}
                  onSwitchToChat={() => setActiveDrawer('chat')}
                  onSwitchToScratchpad={() => setActiveDrawer('scratchpad')}
                  onClose={() => setActiveDrawer(null)}
                />
              </div>
            )}

            {activeDrawer === 'participants' && (
              <div className="h-full pb-24 pr-4 pt-1">
                <ParticipantsDrawer
                  roomId={activeRoomId}
                  isHost={rtc.selfRole === 'host'}
                  hasTurnRelay={rtc.hasTurnRelay}
                  participants={rtc.participants}
                  pinnedParticipantId={rtc.pinnedParticipantId}
                  stageParticipantIds={rtc.stageParticipantIds}
                  onTogglePin={(id) =>
                    rtc.setPinnedParticipantId((curr) => (curr === id ? null : id))
                  }
                  onToggleMute={rtc.toggleParticipantMute}
                  onKickParticipant={rtc.kickParticipant}
                  onAssignToStage={rtc.assignToFocusStage}
                  onRemoveFromStage={rtc.removeFromFocusStage}
                  onClose={() => setActiveDrawer(null)}
                />
              </div>
            )}
          </AnimatePresence>
        </Suspense>
      </main>

      {/* Live Closed Captions Bar */}
      {rtc.activeCaptions.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-36 z-30 flex justify-center px-4">
          <div className="spatial-glass-strong max-w-2xl rounded-2xl px-4 py-2.5 text-center shadow-2xl space-y-1">
            {rtc.activeCaptions.slice(-2).map((cap) => (
              <p key={cap.id} className="text-xs leading-snug text-zinc-100">
                <span className="font-semibold text-indigo-300 mr-1.5">{cap.speakerName}:</span>
                <span className={cap.isFinal ? 'text-white' : 'text-zinc-300 italic'}>
                  {cap.text}
                </span>
              </p>
            ))}
          </div>
        </div>
      )}

      <ControlDock
        isMuted={rtc.isMuted}
        isCameraOff={rtc.isCameraOff}
        isScreenSharing={rtc.localParticipant.isScreenSharing}
        videoFilter={rtc.videoFilter}
        roomBackdrop={roomBackdrop}
        handRaised={rtc.handRaised}
        captionsEnabled={rtc.captionsEnabled}
        captionsSupported={rtc.captionsSupported}
        isRecording={recorder.isRecording}
        onToggleMute={rtc.toggleMute}
        onToggleCamera={rtc.toggleCamera}
        onToggleScreenShare={rtc.startScreenShare}
        onSelectVideoFilter={rtc.setVideoFilter}
        onSelectRoomBackdrop={setRoomBackdrop}
        onToggleHand={rtc.toggleHandRaised}
        onToggleCaptions={rtc.toggleCaptions}
        onToggleRecording={() => recorder.startRecording(rtc.participants)}
        onSendReaction={rtc.sendReaction}
        onSendVibePulse={rtc.sendVibePulse}
        activeDrawer={activeDrawer}
        onToggleDrawer={handleToggleDrawer}
        unreadChatCount={totalUnreadChat}
        participantCount={rtc.participants.length}
        onLeaveMeeting={handleLeaveMeeting}
      />
    </div>
  );
}
