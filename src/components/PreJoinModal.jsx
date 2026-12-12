import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  CameraOff,
  FlipHorizontal2,
  Mic,
  MicOff,
  SlidersHorizontal,
  Sparkles,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { getInitials } from '../utils/formatters';
import { CAMERA_FILTERS, getCameraFilterLabel } from '../utils/filters';
import { useVideoProcessor } from '../hooks/useVideoProcessor';

export default function PreJoinModal({ roomId, onJoin, onCancel }) {
  const [displayName, setDisplayName] = useState('Alok the great');
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [videoFilter, setVideoFilter] = useState('none');
  const [mirrorLocalVideo, setMirrorLocalVideo] = useState(true);

  const [audioInputs, setAudioInputs] = useState([]);
  const [videoInputs, setVideoInputs] = useState([]);
  const [audioOutputs, setAudioOutputs] = useState([]);
  const [selectedAudioInput, setSelectedAudioInput] = useState('');
  const [selectedVideoInput, setSelectedVideoInput] = useState('');
  const [selectedAudioOutput, setSelectedAudioOutput] = useState('');

  const [previewStream, setPreviewStream] = useState(null);
  const [cameraStatus, setCameraStatus] = useState('checking'); // checking | live | fallback
  const [micLevel, setMicLevel] = useState(0);
  const videoRef = useRef(null);
  const handedOffRef = useRef(false);

  const processedPreviewStream = useVideoProcessor(
    previewStream,
    camEnabled ? videoFilter : 'none'
  );

  // Enumerate hardware devices + request preview stream gracefully
  useEffect(() => {
    let active = true;
    let streamRef = null;

    async function setupPreview() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (active) setCameraStatus('fallback');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef = stream;
        setPreviewStream(stream);
        setCameraStatus('live');

        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          if (!active) return;
          const mics = devices.filter((d) => d.kind === 'audioinput');
          const cams = devices.filter((d) => d.kind === 'videoinput');
          const speakers = devices.filter((d) => d.kind === 'audiooutput');
          setAudioInputs(mics);
          setVideoInputs(cams);
          setAudioOutputs(speakers);
          if (mics[0]) setSelectedAudioInput(mics[0].deviceId);
          if (cams[0]) setSelectedVideoInput(cams[0].deviceId);
          if (speakers[0]) setSelectedAudioOutput(speakers[0].deviceId);
        }
      } catch {
        if (active) {
          setCameraStatus('fallback');
        }
      }
    }

    setupPreview();

    return () => {
      active = false;
      if (streamRef && !handedOffRef.current) {
        streamRef.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && processedPreviewStream) {
      videoRef.current.srcObject = processedPreviewStream;
    }
  }, [processedPreviewStream, camEnabled]);

  // Simulated / live mic meter in Green Room
  useEffect(() => {
    if (!micEnabled) {
      setMicLevel(0);
      return;
    }
    if (!previewStream || previewStream.getAudioTracks().length === 0) {
      const id = window.setInterval(() => {
        setMicLevel(0.18 + Math.random() * 0.45);
      }, 320);
      return () => clearInterval(id);
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(previewStream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    source.connect(analyser);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;

    const tick = () => {
      analyser.getByteFrequencyData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i];
      setMicLevel(Math.min(1, (sum / buf.length / 255) * 2.4));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      source.disconnect();
      ctx.close().catch(() => {});
    };
  }, [previewStream, micEnabled]);

  const handleJoin = (e) => {
    e.preventDefault();
    handedOffRef.current = true;
    onJoin({
      displayName: displayName.trim() || 'Alok the great',
      audioInputId: selectedAudioInput,
      videoInputId: selectedVideoInput,
      audioOutputId: selectedAudioOutput,
      videoFilter,
      backgroundBlur: videoFilter !== 'none',
      mirrorLocalVideo,
      initialMicMuted: !micEnabled,
      initialCamOff: !camEnabled,
      previewStream,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22 }}
        className="spatial-glass-strong relative w-full max-w-4xl overflow-hidden rounded-3xl shadow-2xl shadow-black/80"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Green Room Check</h2>
              <p className="text-xs text-zinc-400">
                Room <span className="font-mono text-indigo-300">{roomId}</span> · Configure devices
                before joining
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Back to lobby"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleJoin} className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
          {/* Left Camera Preview */}
          <div className="md:col-span-7 space-y-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-[#09090B]">
              {camEnabled && cameraStatus === 'live' && previewStream ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover transition-all duration-300 ${
                    mirrorLocalVideo ? '-scale-x-100' : ''
                  }`}
                />
              ) : (
                <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-zinc-900 via-[#12121A] to-indigo-950/40">
                  {camEnabled ? (
                    <>
                      <div
                        className={`absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(99,102,241,0.22),transparent_55%)] ${
                          videoFilter !== 'none' ? 'backdrop-blur-md' : ''
                        }`}
                      />
                      <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-2xl font-bold text-white shadow-xl shadow-indigo-500/30 ring-4 ring-white/10">
                        {getInitials(displayName)}
                      </div>
                      <p className="relative mt-3 text-xs text-zinc-400">
                        {cameraStatus === 'checking'
                          ? 'Checking camera permissions...'
                          : 'Studio Avatar Preview (Camera unavailable or denied)'}
                      </p>
                    </>
                  ) : (
                    <>
                      <CameraOff className="h-10 w-10 text-zinc-600" />
                      <p className="mt-2 text-xs text-zinc-500">Camera is off</p>
                    </>
                  )}
                </div>
              )}

              {/* Filter badge */}
              {videoFilter !== 'none' && camEnabled && (
                <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-500/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                  <Sparkles className="h-3 w-3" />
                  {getCameraFilterLabel(videoFilter)}
                </div>
              )}

              {/* Live audio level bar */}
              <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 backdrop-blur-md border border-white/10">
                <div className="flex items-end gap-0.5 h-3">
                  {[0.25, 0.5, 0.75, 1].map((threshold, idx) => (
                    <span
                      key={idx}
                      className={`w-1 rounded-full transition-all duration-100 ${
                        micEnabled && micLevel >= threshold * 0.65
                          ? 'bg-emerald-400'
                          : 'bg-zinc-600'
                      }`}
                      style={{ height: `${(idx + 1) * 3}px` }}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-medium text-zinc-200">
                  {displayName || 'Alok the great'}
                </span>
              </div>

              {/* Quick Preview Controls */}
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMicEnabled((v) => !v)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer ${
                    micEnabled
                      ? 'border-white/15 bg-zinc-900/80 text-white hover:bg-zinc-800'
                      : 'border-rose-500/40 bg-rose-500/80 text-white'
                  }`}
                  title={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                >
                  {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setCamEnabled((v) => !v)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer ${
                    camEnabled
                      ? 'border-white/15 bg-zinc-900/80 text-white hover:bg-zinc-800'
                      : 'border-rose-500/40 bg-rose-500/80 text-white'
                  }`}
                  title={camEnabled ? 'Turn camera off' : 'Turn camera on'}
                >
                  {camEnabled ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Visual Effects & Camera Background Filters */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                  Camera Background &amp; Studio Filters
                </span>
                <button
                  type="button"
                  onClick={() => setMirrorLocalVideo((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                    mirrorLocalVideo
                      ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-200'
                      : 'border-white/10 bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <FlipHorizontal2 className="h-3 w-3" />
                  Mirror
                </button>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CAMERA_FILTERS.map((f) => {
                  const active = videoFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVideoFilter(f.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                        active
                          ? 'border-indigo-400/70 bg-indigo-500/25 text-white'
                          : 'border-white/10 bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'
                      }`}
                      title={f.desc}
                    >
                      <span className={`h-3 w-3 rounded-full bg-gradient-to-br ${f.swatch}`} />
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Device & Name Form */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Display Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    required
                    className="w-full rounded-xl border border-white/10 bg-zinc-900/90 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                  <Mic className="h-3.5 w-3.5 text-indigo-400" /> Microphone
                </label>
                <select
                  value={selectedAudioInput}
                  onChange={(e) => setSelectedAudioInput(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                >
                  {audioInputs.length > 0 ? (
                    audioInputs.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Microphone ${i + 1}`}
                      </option>
                    ))
                  ) : (
                    <option value="default">Default Studio Microphone (Simulated)</option>
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                  <Camera className="h-3.5 w-3.5 text-indigo-400" /> Camera
                </label>
                <select
                  value={selectedVideoInput}
                  onChange={(e) => setSelectedVideoInput(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                >
                  {videoInputs.length > 0 ? (
                    videoInputs.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Camera ${i + 1}`}
                      </option>
                    ))
                  ) : (
                    <option value="default">Default HD Webcam (Simulated)</option>
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                  <Volume2 className="h-3.5 w-3.5 text-indigo-400" /> Speaker Output
                </label>
                <select
                  value={selectedAudioOutput}
                  onChange={(e) => setSelectedAudioOutput(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                >
                  {audioOutputs.length > 0 ? (
                    audioOutputs.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Speaker ${i + 1}`}
                      </option>
                    ))
                  ) : (
                    <option value="default">System Default Output</option>
                  )}
                </select>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-500 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400 cursor-pointer"
              >
                Join Meeting Now
              </button>
              <p className="text-center text-[11px] text-zinc-500">
                Share the room link inside to invite others
              </p>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
