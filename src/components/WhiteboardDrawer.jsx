import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Download,
  Eraser,
  FileText,
  MessageSquare,
  PenTool,
  Trash2,
  X,
} from 'lucide-react';

const COLORS = ['#818CF8', '#22D3EE', '#34D399', '#F472B6', '#FBBF24', '#F4F4F5'];

export default function WhiteboardDrawer({
  roomId,
  strokes,
  onSendStroke,
  onClearBoard,
  onSwitchToChat,
  onSwitchToScratchpad,
  onClose,
}) {
  const canvasRef = useRef(null);
  const [color, setColor] = useState('#818CF8');
  const [brushSize, setBrushSize] = useState(3);
  const [tool, setTool] = useState('pen'); // 'pen' | 'eraser'
  const isDrawingRef = useRef(false);
  const currentPointsRef = useRef([]);

  // Redraw all strokes whenever strokes array updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0D0D12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle dot grid
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 20; x < canvas.width; x += 24) {
      for (let y = 20; y < canvas.height; y += 24) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    strokes.forEach((stroke) => {
      if (!stroke.points || stroke.points.length < 2) return;
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = stroke.tool === 'eraser' ? '#0D0D12' : stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(stroke.points[0].x * canvas.width, stroke.points[0].y * canvas.height);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x * canvas.width, stroke.points[i].y * canvas.height);
      }
      ctx.stroke();
      ctx.restore();
    });
  }, [strokes]);

  const getNormalizedPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e) => {
    isDrawingRef.current = true;
    const pt = getNormalizedPoint(e);
    currentPointsRef.current = [pt];
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pt = getNormalizedPoint(e);
    const pts = currentPointsRef.current;
    const prev = pts[pts.length - 1];
    pts.push(pt);

    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = tool === 'eraser' ? '#0D0D12' : color;
    ctx.lineWidth = tool === 'eraser' ? brushSize * 3 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(prev.x * canvas.width, prev.y * canvas.height);
    ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (currentPointsRef.current.length > 1) {
      onSendStroke({
        id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        tool,
        color,
        size: tool === 'eraser' ? brushSize * 3 : brushSize,
        points: currentPointsRef.current,
      });
    }
    currentPointsRef.current = [];
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `KOLA-whiteboard-${roomId}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <motion.aside
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 32 }}
      transition={{ duration: 0.22 }}
      className="spatial-glass-strong flex h-full w-full sm:w-[26rem] shrink-0 flex-col rounded-3xl overflow-hidden shadow-2xl"
    >
      {/* Header Switcher */}
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
        <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1">
          <button
            type="button"
            onClick={onSwitchToChat}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
          <button
            type="button"
            onClick={onSwitchToScratchpad}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Notes
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <PenTool className="h-3.5 w-3.5" />
            Board
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-zinc-900/50 px-3 py-2">
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                setTool('pen');
              }}
              className={`h-5 w-5 rounded-full transition cursor-pointer ${
                color === c && tool === 'pen' ? 'ring-2 ring-white scale-110' : 'opacity-80 hover:opacity-100'
              }`}
              style={{ backgroundColor: c }}
              title="Pick stroke color"
            />
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTool((t) => (t === 'eraser' ? 'pen' : 'eraser'))}
            className={`rounded-lg p-1.5 text-xs transition cursor-pointer ${
              tool === 'eraser'
                ? 'bg-indigo-500/25 text-indigo-200'
                : 'text-zinc-400 hover:bg-white/10 hover:text-white'
            }`}
            title="Eraser"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>
          <select
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="rounded-lg border border-white/10 bg-zinc-900 px-1.5 py-1 text-[11px] text-zinc-200"
            title="Brush thickness"
          >
            <option value={2}>Thin</option>
            <option value={4}>Med</option>
            <option value={7}>Bold</option>
          </select>
          <button
            type="button"
            onClick={handleExportPng}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
            title="Export PNG"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClearBoard}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300 transition cursor-pointer"
            title="Clear shared board"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="relative flex-1 p-3">
        <canvas
          ref={canvasRef}
          width={640}
          height={860}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onMouseLeave={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
          className="h-full w-full rounded-2xl border border-white/10 cursor-crosshair touch-none"
        />
        <span className="pointer-events-none absolute bottom-5 left-6 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] text-zinc-400 backdrop-blur">
          Synced live across all participants
        </span>
      </div>
    </motion.aside>
  );
}
