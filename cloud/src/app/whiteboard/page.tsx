'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import {
  Pencil, Eraser, Square, Circle, Minus, Download, Trash2,
  Undo2, Redo2, MousePointer2, Type, ChevronDown
} from 'lucide-react';

export default function WhiteboardPage() {
  return (
    <WorkspaceShell>
      <WhiteboardContent />
    </WorkspaceShell>
  );
}

type Tool = 'pen' | 'eraser' | 'line' | 'rect' | 'circle' | 'text' | 'select';

interface Stroke {
  id: string;
  tool: Tool;
  points: { x: number; y: number }[];
  color: string;
  width: number;
  text?: string;
  fill?: boolean;
}

const COLORS = ['#ffffff', '#a78bfa', '#60a5fa', '#34d399', '#fbbf24', '#f87171', '#f472b6', '#000000'];
const WIDTHS = [2, 4, 8, 16];

function WhiteboardContent() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#ffffff');
  const [width, setWidth] = useState(4);
  const [fill, setFill] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [current, setCurrent] = useState<Stroke | null>(null);
  const [textPos, setTextPos] = useState<{ x: number; y: number } | null>(null);
  const [textVal, setTextVal] = useState('');
  const [showWidths, setShowWidths] = useState(false);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const redraw = useCallback((allStrokes: Stroke[], currentStroke?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drawStroke = (s: Stroke) => {
      if (s.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = s.tool === 'eraser' ? '#08090a' : s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (s.tool === 'pen' || s.tool === 'eraser') {
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) {
          const mid = { x: (s.points[i - 1].x + s.points[i].x) / 2, y: (s.points[i - 1].y + s.points[i].y) / 2 };
          ctx.quadraticCurveTo(s.points[i - 1].x, s.points[i - 1].y, mid.x, mid.y);
        }
        ctx.stroke();
      } else if (s.tool === 'line' && s.points.length >= 2) {
        const last = s.points[s.points.length - 1];
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      } else if (s.tool === 'rect' && s.points.length >= 2) {
        const last = s.points[s.points.length - 1];
        const x = Math.min(s.points[0].x, last.x);
        const y = Math.min(s.points[0].y, last.y);
        const w = Math.abs(last.x - s.points[0].x);
        const h = Math.abs(last.y - s.points[0].y);
        if (s.fill) { ctx.globalAlpha = 0.2; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; }
        ctx.strokeRect(x, y, w, h);
      } else if (s.tool === 'circle' && s.points.length >= 2) {
        const last = s.points[s.points.length - 1];
        const cx = s.points[0].x;
        const cy = s.points[0].y;
        const r = Math.hypot(last.x - cx, last.y - cy);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (s.fill) { ctx.globalAlpha = 0.2; ctx.fill(); ctx.globalAlpha = 1; }
        ctx.stroke();
      } else if (s.tool === 'text' && s.text && s.points.length > 0) {
        ctx.font = `${s.width * 4}px Inter, sans-serif`;
        ctx.fillStyle = s.color;
        ctx.fillText(s.text, s.points[0].x, s.points[0].y);
      }
      ctx.restore();
    };

    allStrokes.forEach(drawStroke);
    if (currentStroke) drawStroke(currentStroke);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    redraw(strokes);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const imgData = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height);
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      if (imgData) canvas.getContext('2d')?.putImageData(imgData, 0, 0);
      redraw(strokes);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [strokes, redraw]);

  useEffect(() => {
    redraw(strokes, current);
  }, [strokes, current, redraw]);

  const onDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (tool === 'text') {
      setTextPos(getPos(e));
      setTextVal('');
      return;
    }
    setDrawing(true);
    const pos = getPos(e);
    const stroke: Stroke = { id: Date.now().toString(), tool, points: [pos], color, width, fill };
    setCurrent(stroke);
    setRedoStack([]);
  };

  const onMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing || !current) return;
    const pos = getPos(e);
    const updated = { ...current, points: [...current.points, pos] };
    setCurrent(updated);
  };

  const onUp = () => {
    if (!drawing || !current) return;
    if (current.points.length > 0) {
      setStrokes(prev => [...prev, current]);
    }
    setDrawing(false);
    setCurrent(null);
  };

  const undo = () => {
    if (strokes.length === 0) return;
    const last = strokes[strokes.length - 1];
    setStrokes(prev => prev.slice(0, -1));
    setRedoStack(prev => [...prev, last]);
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack(prev => prev.slice(0, -1));
    setStrokes(prev => [...prev, next]);
  };

  const clear = () => { if (confirm('Очистить весь холст?')) { setStrokes([]); setRedoStack([]); } };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'whiteboard.png';
    link.href = canvas.toDataURL();
    link.click();
  };

  const submitText = () => {
    if (!textPos || !textVal.trim()) { setTextPos(null); return; }
    const stroke: Stroke = { id: Date.now().toString(), tool: 'text', points: [textPos], color, width, text: textVal.trim(), fill: false };
    setStrokes(prev => [...prev, stroke]);
    setTextPos(null);
    setTextVal('');
  };

  const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
    { id: 'pen', icon: <Pencil className="w-4 h-4" />, label: 'Карандаш' },
    { id: 'eraser', icon: <Eraser className="w-4 h-4" />, label: 'Ластик' },
    { id: 'line', icon: <Minus className="w-4 h-4" />, label: 'Линия' },
    { id: 'rect', icon: <Square className="w-4 h-4" />, label: 'Прямоугольник' },
    { id: 'circle', icon: <Circle className="w-4 h-4" />, label: 'Круг' },
    { id: 'text', icon: <Type className="w-4 h-4" />, label: 'Текст' },
  ];

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-[#08090a] overflow-hidden">
      {/* Toolbar */}
      <div className="shrink-0 px-4 py-2 border-b border-white/5 bg-[#0a0b0d]/90 flex items-center gap-3 flex-wrap">
        <span className="text-xs font-bold text-zinc-400 hidden sm:block">Холст</span>
        <div className="w-px h-5 bg-white/10 hidden sm:block" />

        {/* Tools */}
        <div className="flex items-center gap-1">
          {tools.map(t => (
            <button
              key={t.id}
              onClick={() => setTool(t.id)}
              title={t.label}
              className={`p-2 rounded-lg transition-all ${tool === t.id ? 'bg-violet-600 text-white' : 'hover:bg-white/5 text-zinc-500 hover:text-zinc-200'}`}
            >
              {t.icon}
            </button>
          ))}
        </div>

        <div className="w-px h-5 bg-white/10" />

        {/* Colors */}
        <div className="flex items-center gap-1">
          {COLORS.map(c => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-5 h-5 rounded-full border-2 transition-all hover:scale-110 ${color === c ? 'border-white scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <div className="w-px h-5 bg-white/10" />

        {/* Width */}
        <div className="relative">
          <button
            onClick={() => setShowWidths(v => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/5 text-zinc-400 text-xs font-bold"
          >
            <div className="rounded-full bg-current" style={{ width: width, height: width, maxWidth: 16, maxHeight: 16 }} />
            <span className="hidden sm:inline">{width}px</span>
            <ChevronDown className="w-3 h-3" />
          </button>
          {showWidths && (
            <div className="absolute top-full mt-1 left-0 p-2 rounded-xl bg-[#141418] border border-white/10 shadow-xl z-50 flex flex-col gap-1">
              {WIDTHS.map(w => (
                <button
                  key={w}
                  onClick={() => { setWidth(w); setShowWidths(false); }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs hover:bg-white/5 ${width === w ? 'text-violet-400 font-bold' : 'text-zinc-400'}`}
                >
                  <div className="rounded-full bg-white" style={{ width: w, height: w }} />
                  <span>{w}px</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Fill toggle */}
        {(tool === 'rect' || tool === 'circle') && (
          <button
            onClick={() => setFill(v => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${fill ? 'bg-violet-600/20 text-violet-400 border border-violet-500/30' : 'hover:bg-white/5 text-zinc-500 border border-white/5'}`}
          >
            Заливка
          </button>
        )}

        <div className="flex-1" />

        {/* Actions */}
        <div className="flex items-center gap-1">
          <button onClick={undo} disabled={strokes.length === 0} title="Отменить" className="p-2 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-200 disabled:opacity-30 transition-all">
            <Undo2 className="w-4 h-4" />
          </button>
          <button onClick={redo} disabled={redoStack.length === 0} title="Повторить" className="p-2 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-200 disabled:opacity-30 transition-all">
            <Redo2 className="w-4 h-4" />
          </button>
          <button onClick={download} title="Скачать PNG" className="p-2 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-emerald-400 transition-all">
            <Download className="w-4 h-4" />
          </button>
          <button onClick={clear} title="Очистить холст" className="p-2 rounded-lg hover:bg-red-500/10 text-zinc-500 hover:text-red-400 transition-all">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Canvas area */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden"
        style={{ cursor: tool === 'eraser' ? 'cell' : tool === 'text' ? 'text' : 'crosshair' }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full touch-none"
          onMouseDown={onDown}
          onMouseMove={onMove}
          onMouseUp={onUp}
          onMouseLeave={onUp}
          onTouchStart={e => { e.preventDefault(); onDown(e); }}
          onTouchMove={e => { e.preventDefault(); onMove(e); }}
          onTouchEnd={e => { e.preventDefault(); onUp(); }}
        />

        {/* Text input overlay */}
        {textPos && (
          <input
            autoFocus
            value={textVal}
            onChange={e => setTextVal(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') submitText(); if (e.key === 'Escape') setTextPos(null); }}
            onBlur={submitText}
            style={{
              position: 'absolute',
              left: textPos.x,
              top: textPos.y - width * 2,
              color,
              fontSize: width * 4,
              background: 'rgba(0,0,0,0.6)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: 6,
              padding: '2px 6px',
              outline: 'none',
              fontFamily: 'Inter, sans-serif',
              minWidth: 120,
            }}
            placeholder="Введите текст..."
          />
        )}

        {/* Empty state hint */}
        {strokes.length === 0 && !drawing && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <div className="text-4xl mb-3">✏️</div>
              <p className="text-sm font-semibold text-zinc-600">Начните рисовать</p>
              <p className="text-xs text-zinc-700 mt-1">Выберите инструмент и создайте что-нибудь</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
