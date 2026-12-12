import { useEffect, useState } from 'react';

/**
 * Produces a background-blurred MediaStream via offscreen Canvas + radial portrait focus mask
 * when enabled, so the processed track is transmitted over WebRTC to remote peers as well.
 * Passes the raw MediaStream through with zero overhead when backgroundBlur is false.
 */
export function useVideoProcessor(rawStream, enabled) {
  const [processedStream, setProcessedStream] = useState(rawStream);

  useEffect(() => {
    if (!rawStream || !enabled) {
      setProcessedStream(rawStream);
      return undefined;
    }

    const videoTrack = rawStream.getVideoTracks()[0];
    if (!videoTrack || typeof document === 'undefined') {
      setProcessedStream(rawStream);
      return undefined;
    }

    const hiddenVideo = document.createElement('video');
    hiddenVideo.muted = true;
    hiddenVideo.playsInline = true;
    hiddenVideo.srcObject = new MediaStream([videoTrack]);
    hiddenVideo.play().catch(() => {});

    const canvas = document.createElement('canvas');
    const maskCanvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const maskCtx = maskCanvas.getContext('2d');

    if (!ctx || !maskCtx) {
      setProcessedStream(rawStream);
      return undefined;
    }

    let rafId = 0;
    let cancelled = false;

    const renderFrame = () => {
      if (cancelled) return;
      if (hiddenVideo.readyState >= 2 && hiddenVideo.videoWidth > 0) {
        const w = hiddenVideo.videoWidth;
        const h = hiddenVideo.videoHeight;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          maskCanvas.width = w;
          maskCanvas.height = h;
        }

        // 1. Draw blurred background pass
        ctx.save();
        ctx.filter = 'blur(14px) brightness(0.88)';
        ctx.drawImage(hiddenVideo, 0, 0, w, h);
        ctx.restore();

        // 2. Prepare sharp center portrait focus zone on maskCanvas
        maskCtx.clearRect(0, 0, w, h);
        maskCtx.save();
        const grad = maskCtx.createRadialGradient(
          w * 0.5,
          h * 0.46,
          Math.min(w, h) * 0.22,
          w * 0.5,
          h * 0.46,
          Math.min(w, h) * 0.48
        );
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.65, 'rgba(0,0,0,0.85)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        maskCtx.fillStyle = grad;
        maskCtx.fillRect(0, 0, w, h);
        maskCtx.globalCompositeOperation = 'source-in';
        maskCtx.drawImage(hiddenVideo, 0, 0, w, h);
        maskCtx.restore();

        // 3. Composite crisp foreground portrait onto blurred background
        ctx.drawImage(maskCanvas, 0, 0, w, h);
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    const canvasStream = canvas.captureStream ? canvas.captureStream(30) : null;
    if (!canvasStream) {
      setProcessedStream(rawStream);
      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
      };
    }

    const outputStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...rawStream.getAudioTracks(),
    ]);
    setProcessedStream(outputStream);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      canvasStream.getVideoTracks().forEach((t) => t.stop());
      hiddenVideo.srcObject = null;
    };
  }, [rawStream, enabled]);

  return processedStream;
}
