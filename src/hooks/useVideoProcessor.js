import { useEffect, useState } from 'react';

/**
 * Processes a raw MediaStream onto an offscreen Canvas (`captureStream(30)`)
 * using the selected background/studio filter (`none`, `blur`, `aurora`,
 * `cyber-noir`, `golden-hour`, `spatial-grid`, `monochrome`), so the stylized
 * stream is sent over WebRTC to remote peers as well.
 */
export function useVideoProcessor(rawStream, filterId = 'none') {
  const [processedStream, setProcessedStream] = useState(rawStream);

  useEffect(() => {
    const activeFilter = typeof filterId === 'boolean' ? (filterId ? 'blur' : 'none') : filterId;

    if (!rawStream || !activeFilter || activeFilter === 'none') {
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
    let frameTick = 0;

    const renderFrame = () => {
      if (cancelled) return;
      frameTick += 1;

      if (hiddenVideo.readyState >= 2 && hiddenVideo.videoWidth > 0) {
        const w = hiddenVideo.videoWidth;
        const h = hiddenVideo.videoHeight;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          maskCanvas.width = w;
          maskCanvas.height = h;
        }

        // 1. Background pass based on filter preset
        ctx.save();
        if (activeFilter === 'blur') {
          ctx.filter = 'blur(14px) brightness(0.88)';
        } else if (activeFilter === 'aurora') {
          ctx.filter = 'blur(16px) saturate(1.35) brightness(0.82)';
        } else if (activeFilter === 'cyber-noir') {
          ctx.filter = 'blur(12px) contrast(1.28) saturate(1.45) hue-rotate(-14deg) brightness(0.75)';
        } else if (activeFilter === 'golden-hour') {
          ctx.filter = 'blur(14px) sepia(0.32) saturate(1.4) brightness(0.95)';
        } else if (activeFilter === 'spatial-grid') {
          ctx.filter = 'blur(15px) saturate(0.75) brightness(0.72)';
        } else if (activeFilter === 'monochrome') {
          ctx.filter = 'blur(12px) grayscale(1) contrast(1.25) brightness(0.82)';
        }
        ctx.drawImage(hiddenVideo, 0, 0, w, h);
        ctx.restore();

        // Optional background overlays (aurora glow / cyber tint / golden glow / spatial grid)
        if (activeFilter === 'aurora') {
          const shift = Math.sin(frameTick * 0.02) * w * 0.08;
          const aura = ctx.createRadialGradient(
            w * 0.35 + shift,
            h * 0.25,
            20,
            w * 0.5,
            h * 0.5,
            w * 0.75
          );
          aura.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
          aura.addColorStop(0.5, 'rgba(99, 102, 241, 0.22)');
          aura.addColorStop(1, 'rgba(217, 70, 239, 0.24)');
          ctx.fillStyle = aura;
          ctx.fillRect(0, 0, w, h);
        } else if (activeFilter === 'cyber-noir') {
          const cyber = ctx.createLinearGradient(0, 0, w, h);
          cyber.addColorStop(0, 'rgba(139, 92, 246, 0.28)');
          cyber.addColorStop(1, 'rgba(236, 72, 153, 0.22)');
          ctx.fillStyle = cyber;
          ctx.fillRect(0, 0, w, h);
        } else if (activeFilter === 'golden-hour') {
          const warm = ctx.createRadialGradient(w * 0.2, h * 0.15, 20, w * 0.5, h * 0.5, w * 0.85);
          warm.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
          warm.addColorStop(0.6, 'rgba(249, 115, 22, 0.18)');
          warm.addColorStop(1, 'rgba(244, 63, 94, 0.16)');
          ctx.fillStyle = warm;
          ctx.fillRect(0, 0, w, h);
        } else if (activeFilter === 'spatial-grid') {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.lineWidth = 1;
          const step = Math.max(28, Math.round(w / 18));
          for (let x = 0; x < w; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
          }
          for (let y = 0; y < h; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 2. Sharp center portrait mask with filter-matched foreground grading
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
        grad.addColorStop(0.68, 'rgba(0,0,0,0.88)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        maskCtx.fillStyle = grad;
        maskCtx.fillRect(0, 0, w, h);
        maskCtx.globalCompositeOperation = 'source-in';

        if (activeFilter === 'monochrome') {
          maskCtx.filter = 'grayscale(1) contrast(1.22)';
        } else if (activeFilter === 'cyber-noir') {
          maskCtx.filter = 'contrast(1.12) saturate(1.18)';
        } else if (activeFilter === 'golden-hour') {
          maskCtx.filter = 'sepia(0.14) saturate(1.16) brightness(1.04)';
        } else {
          maskCtx.filter = 'none';
        }
        maskCtx.drawImage(hiddenVideo, 0, 0, w, h);
        maskCtx.restore();

        // 3. Composite crisp foreground portrait onto styled background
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
  }, [rawStream, filterId]);

  return processedStream;
}
