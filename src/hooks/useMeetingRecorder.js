import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Local MediaRecorder hook that captures active screen share (or local camera)
 * combined with mixed local + remote audio tracks into a downloadable .webm recording.
 */
export function useMeetingRecorder(roomId) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cleanupRef = useRef(null);

  useEffect(() => {
    if (!isRecording) return undefined;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(
    (participants) => {
      if (isRecording) {
        stopRecording();
        return;
      }
      if (typeof MediaRecorder === 'undefined') return;

      // Prefer active screen share video track, else local camera video track
      const screenOwner = participants.find((p) => p.isScreenSharing && p.screenStream);
      const localUser = participants.find((p) => p.isLocal);
      const primaryVideoStream =
        screenOwner?.screenStream ||
        localUser?.stream ||
        participants.find((p) => p.stream?.getVideoTracks().length)?.stream;

      const tracks = [];
      if (primaryVideoStream) {
        primaryVideoStream.getVideoTracks().forEach((t) => tracks.push(t));
      }

      // Mix all available audio tracks into one destination stream
      let audioCtx = null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        const dest = audioCtx.createMediaStreamDestination();
        let hasAudio = false;

        participants.forEach((p) => {
          if (p.stream && p.stream.getAudioTracks().length > 0) {
            try {
              const src = audioCtx.createMediaStreamSource(p.stream);
              src.connect(dest);
              hasAudio = true;
            } catch {
              // ignore
            }
          }
        });

        if (hasAudio) {
          dest.stream.getAudioTracks().forEach((t) => tracks.push(t));
        }
      }

      if (tracks.length === 0) return;

      const combinedStream = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';

      const recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType })
        : new MediaRecorder(combinedStream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `KOLA-recording-${roomId || 'session'}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        if (cleanupRef.current) {
          cleanupRef.current();
          cleanupRef.current = null;
        }
      };

      cleanupRef.current = () => {
        if (audioCtx) {
          audioCtx.close().catch(() => {});
        }
      };

      recorderRef.current = recorder;
      setElapsedSeconds(0);
      recorder.start(1000);
      setIsRecording(true);
    },
    [isRecording, roomId, stopRecording]
  );

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      if (cleanupRef.current) {
        cleanupRef.current();
      }
    };
  }, []);

  return {
    isRecording,
    elapsedSeconds,
    startRecording,
    stopRecording,
  };
}
