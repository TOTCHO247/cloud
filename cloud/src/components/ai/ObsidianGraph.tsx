'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Loader2, RefreshCcw, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface GNode {
  id: string;
  name: string;
  isDir: boolean;
  ext: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  degree: number;
}

interface GLink {
  source: string;
  target: string;
  type: 'folder' | 'wiki';
}

// ── colours ────────────────────────────────────────────────
const COL = {
  bg:          '#0d0e11',
  linkFolder:  'rgba(99,102,241,0.25)',   // indigo, dim
  linkWiki:    'rgba(139,92,246,0.65)',    // violet, visible
  linkHov:     'rgba(167,139,250,0.95)',   // bright violet on hover
  nodeDefault: '#6d6d80',
  nodeDir:     '#f59e0b',                 // amber for folders
  nodeMd:      '#a78bfa',                 // violet for notes
  nodeOther:   '#52525b',
  nodeHov:     '#7c3aed',
  nodeAdj:     '#c4b5fd',
  labelDefault:'rgba(180,180,200,0.7)',
  labelHov:    '#f4f4f8',
  labelAdj:    '#ddd6fe',
};

export default function ObsidianGraph({ onNodeClick }: { onNodeClick?: (id: string) => void }) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const nodesRef   = useRef<GNode[]>([]);
  const linksRef   = useRef<GLink[]>([]);
  const rafRef     = useRef<number>(0);
  const stepsRef   = useRef(0);
  const runningRef = useRef(false);

  const transform = useRef({ x: 0, y: 0, scale: 1 });
  const drag = useRef({ active: false, lastX: 0, lastY: 0, node: null as GNode | null, moved: false });
  const hovered = useRef<GNode | null>(null);

  const [loading, setLoading] = useState(true);
  const [stats, setStats]     = useState({ nodes: 0, links: 0, wiki: 0 });
  const [error, setError]     = useState('');

  const toCanvas = (wx: number, wy: number) => {
    const t = transform.current;
    return { x: wx * t.scale + t.x, y: wy * t.scale + t.y };
  };
  const toWorld = (cx: number, cy: number) => {
    const t = transform.current;
    return { x: (cx - t.x) / t.scale, y: (cy - t.y) / t.scale };
  };

  // ── draw ──────────────────────────────────────────────────
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);

    const nodes   = nodesRef.current;
    const links   = linksRef.current;
    const hov     = hovered.current;
    const sc      = transform.current.scale;

    if (nodes.length === 0) return;

    const nodeMap = new Map<string, GNode>(nodes.map(n => [n.id, n]));

    // adjacency for hover highlight
    const hovSrc = new Set<string>();  // links FROM hov
    const hovTgt = new Set<string>();  // links TO hov
    if (hov) {
      for (const l of links) {
        if (l.source === hov.id) hovSrc.add(l.target);
        if (l.target === hov.id) hovTgt.add(l.source);
      }
    }
    const hovAdj = new Set([...hovSrc, ...hovTgt]);

    // ── edges ──────────────────────────────────────────────
    for (const l of links) {
      const s = nodeMap.get(l.source);
      const t = nodeMap.get(l.target);
      if (!s || !t) continue;
      const sc2 = toCanvas(s.x, s.y);
      const tc2 = toCanvas(t.x, t.y);

      const hovLink = hov && (l.source === hov.id || l.target === hov.id);
      const dimmed  = hov && !hovLink;

      ctx.beginPath();
      ctx.moveTo(sc2.x, sc2.y);
      ctx.lineTo(tc2.x, tc2.y);

      if (hovLink) {
        ctx.strokeStyle = COL.linkHov;
        ctx.lineWidth   = 2;
        ctx.shadowColor = COL.linkHov;
        ctx.shadowBlur  = 6;
      } else if (dimmed) {
        ctx.strokeStyle = l.type === 'wiki' ? 'rgba(139,92,246,0.1)' : 'rgba(99,102,241,0.07)';
        ctx.lineWidth   = 0.6;
        ctx.shadowBlur  = 0;
      } else {
        ctx.strokeStyle = l.type === 'wiki' ? COL.linkWiki : COL.linkFolder;
        ctx.lineWidth   = l.type === 'wiki' ? 1.5 : 0.8;
        ctx.shadowBlur  = 0;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // ── nodes ──────────────────────────────────────────────
    for (const n of nodes) {
      const { x, y } = toCanvas(n.x, n.y);
      const isHov = hov?.id === n.id;
      const isAdj = hovAdj.has(n.id);
      const dimmed = hov && !isHov && !isAdj;

      // radius scales with degree + zoom
      const baseR = n.isDir
        ? 7 + Math.min(n.degree, 8) * 0.6
        : 4 + Math.min(n.degree, 10) * 0.5;
      const r = Math.max(3, baseR * Math.min(1.4, sc * 0.9 + 0.5));

      let fill: string;
      if (isHov)        fill = COL.nodeHov;
      else if (isAdj)   fill = COL.nodeAdj;
      else if (dimmed)  fill = 'rgba(80,80,90,0.3)';
      else if (n.isDir) fill = COL.nodeDir;
      else if (n.ext === '.md') fill = COL.nodeMd;
      else              fill = COL.nodeOther;

      // outer glow for hub / hovered
      if (isHov || (isAdj && !dimmed) || n.degree > 4) {
        ctx.beginPath();
        ctx.arc(x, y, r + 5, 0, Math.PI * 2);
        ctx.fillStyle = isHov ? 'rgba(124,58,237,0.18)' : isAdj ? 'rgba(167,139,250,0.12)' : 'rgba(167,139,250,0.06)';
        ctx.fill();
      }

      // node circle
      ctx.beginPath();
      ctx.arc(x, y, isHov ? r * 1.35 : r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      if (isHov || isAdj) {
        ctx.shadowColor = isHov ? COL.nodeHov : COL.nodeAdj;
        ctx.shadowBlur  = isHov ? 18 : 9;
      }
      ctx.fill();
      ctx.shadowBlur = 0;

      // label — always show for hovered/adjacent; show others when zoomed in
      const showLabel = isHov || isAdj || sc > 0.7;
      if (showLabel && !dimmed) {
        const fontSize = Math.max(9, Math.min(13, sc * 12));
        ctx.font      = `${isHov ? '600 ' : ''}${fontSize}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = isHov ? COL.labelHov : isAdj ? COL.labelAdj : COL.labelDefault;
        ctx.textAlign = 'center';
        const label = n.name.length > 24 ? n.name.slice(0, 22) + '…' : n.name;
        ctx.fillText(label, x, y + r + fontSize * 0.9 + 2);
      }
    }
  }, []);

  // ── force simulation ──────────────────────────────────────
  const tick = useCallback(() => {
    const nodes = nodesRef.current;
    const links = linksRef.current;
    if (nodes.length === 0) { runningRef.current = false; return; }

    const alpha  = Math.max(0.003, 0.25 * Math.pow(0.993, stepsRef.current));
    const isDead = alpha < 0.004;
    stepsRef.current++;

    const nodeMap = new Map<string, GNode>(nodes.map(n => [n.id, n]));

    // repulsion (O(n²) — vault graphs are small)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.1;
        const str  = (2200 / (dist * dist)) * alpha;
        dx /= dist; dy /= dist;
        a.vx -= dx * str; a.vy -= dy * str;
        b.vx += dx * str; b.vy += dy * str;
      }
    }

    // spring attraction along links
    for (const l of links) {
      const s = nodeMap.get(l.source), t = nodeMap.get(l.target);
      if (!s || !t) continue;
      let dx = t.x - s.x, dy = t.y - s.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.1;
      const ideal  = l.type === 'wiki' ? 110 : 80;
      const spring = ((dist - ideal) / ideal) * (l.type === 'wiki' ? 0.5 : 0.35) * alpha;
      dx /= dist; dy /= dist;
      s.vx += dx * spring * dist; s.vy += dy * spring * dist;
      t.vx -= dx * spring * dist; t.vy -= dy * spring * dist;
    }

    // gravity to centre (world coords)
    const canvas = canvasRef.current;
    const W = (canvas?.width ?? 800) / transform.current.scale;
    const H = (canvas?.height ?? 600) / transform.current.scale;
    const cx = W / 2 - transform.current.x / transform.current.scale;
    const cy = H / 2 - transform.current.y / transform.current.scale;
    for (const n of nodes) {
      n.vx += (cx - n.x) * 0.012 * alpha;
      n.vy += (cy - n.y) * 0.012 * alpha;
    }

    // integrate
    for (const n of nodes) {
      if (drag.current.node?.id === n.id) { n.vx = 0; n.vy = 0; continue; }
      n.vx *= 0.8; n.vy *= 0.8;
      n.x  += n.vx;  n.y  += n.vy;
    }

    draw();

    if (!isDead) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      runningRef.current = false;
      draw();
    }
  }, [draw]);

  // ── load data ─────────────────────────────────────────────
  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError('');
    cancelAnimationFrame(rafRef.current);
    try {
      const r  = await fetch('/api/obsidian?action=graph');
      const d  = await r.json();
      const canvas = canvasRef.current;
      const W = canvas?.width ?? 800, H = canvas?.height ?? 600;

      // compute degrees
      const deg = new Map<string, number>();
      for (const l of d.graph.links) {
        deg.set(l.source, (deg.get(l.source) ?? 0) + 1);
        deg.set(l.target, (deg.get(l.target) ?? 0) + 1);
      }

      nodesRef.current = (d.graph.nodes as any[]).map((n: any) => ({
        ...n,
        x: W / 2 + (Math.random() - 0.5) * Math.min(W, H) * 0.6,
        y: H / 2 + (Math.random() - 0.5) * Math.min(W, H) * 0.6,
        vx: 0, vy: 0,
        degree: deg.get(n.id) ?? 0,
      }));
      linksRef.current = d.graph.links;
      stepsRef.current = 0;

      const wikiCount = (d.graph.links as GLink[]).filter(l => l.type === 'wiki').length;
      setStats({ nodes: d.graph.nodes.length, links: d.graph.links.length, wiki: wikiCount });
      setLoading(false);
      runningRef.current = true;
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setError('Ошибка загрузки графа');
      setLoading(false);
    }
  }, [tick]);

  useEffect(() => {
    loadGraph();
    return () => cancelAnimationFrame(rafRef.current);
  }, [loadGraph]);

  // resize canvas to fill container
  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.parentElement!.getBoundingClientRect();
      canvas.width  = rect.width;
      canvas.height = rect.height;
      draw();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [draw]);

  // ── hit-testing ───────────────────────────────────────────
  const getNodeAt = (cx: number, cy: number): GNode | null => {
    const w   = toWorld(cx, cy);
    const sc  = transform.current.scale;
    let best: GNode | null = null, bestD = Infinity;
    for (const n of nodesRef.current) {
      const baseR  = n.isDir ? 7 + n.degree * 0.6 : 4 + n.degree * 0.5;
      const hitR   = Math.max(10, baseR * Math.min(1.4, sc * 0.9 + 0.5)) + 4;
      const dx = n.x - w.x, dy = n.y - w.y;
      const d  = Math.sqrt(dx * dx + dy * dy);
      if (d < hitR && d < bestD) { best = n; bestD = d; }
    }
    return best;
  };

  // ── mouse events ──────────────────────────────────────────
  const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    drag.current = { active: true, lastX: cx, lastY: cy, node: getNodeAt(cx, cy), moved: false };
  };

  const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;

    // hover update
    const node     = getNodeAt(cx, cy);
    const prevHov  = hovered.current;
    hovered.current = node;
    if (prevHov?.id !== node?.id) {
      canvasRef.current!.style.cursor = node ? 'pointer' : 'grab';
      if (!runningRef.current) draw();
    }

    if (!drag.current.active) return;

    const dx = cx - drag.current.lastX, dy = cy - drag.current.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.current.moved = true;

    if (drag.current.node) {
      drag.current.node.x += dx / transform.current.scale;
      drag.current.node.y += dy / transform.current.scale;
      drag.current.node.vx = 0; drag.current.node.vy = 0;
      // re-heat simulation when user moves a node
      if (!runningRef.current) {
        stepsRef.current = Math.min(stepsRef.current, 200);
        runningRef.current = true;
        rafRef.current = requestAnimationFrame(tick);
      }
    } else {
      transform.current.x += dx;
      transform.current.y += dy;
    }
    drag.current.lastX = cx; drag.current.lastY = cy;
    if (!runningRef.current) draw();
  };

  const onMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    const node = getNodeAt(cx, cy);
    if (node && drag.current.node?.id === node.id && !drag.current.moved) {
      onNodeClick?.(node.id);
    }
    drag.current = { active: false, lastX: 0, lastY: 0, node: null, moved: false };
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect   = canvasRef.current!.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.13 : 0.88;
    const t = transform.current;
    t.x = cx - (cx - t.x) * factor;
    t.y = cy - (cy - t.y) * factor;
    t.scale = Math.min(5, Math.max(0.1, t.scale * factor));
    if (!runningRef.current) draw();
  };

  const zoom = (factor: number) => {
    const canvas = canvasRef.current!;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    const t = transform.current;
    t.x = cx - (cx - t.x) * factor;
    t.y = cy - (cy - t.y) * factor;
    t.scale = Math.min(5, Math.max(0.1, t.scale * factor));
    if (!runningRef.current) draw();
  };

  const fitAll = () => {
    const canvas = canvasRef.current;
    if (!canvas || nodesRef.current.length === 0) return;
    const nodes = nodesRef.current;
    const minX = Math.min(...nodes.map(n => n.x));
    const maxX = Math.max(...nodes.map(n => n.x));
    const minY = Math.min(...nodes.map(n => n.y));
    const maxY = Math.max(...nodes.map(n => n.y));
    const pad  = 60;
    const scX  = (canvas.width  - pad * 2) / (maxX - minX || 1);
    const scY  = (canvas.height - pad * 2) / (maxY - minY || 1);
    const sc   = Math.min(scX, scY, 2);
    transform.current = {
      scale: sc,
      x: pad - minX * sc + ((canvas.width  - pad * 2) - (maxX - minX) * sc) / 2,
      y: pad - minY * sc + ((canvas.height - pad * 2) - (maxY - minY) * sc) / 2,
    };
    if (!runningRef.current) draw();
  };

  return (
    <div className="relative w-full h-full flex flex-col" style={{ background: COL.bg }}>

      {/* toolbar */}
      <div className="shrink-0 px-5 py-2.5 border-b border-white/5 flex items-center justify-between" style={{ background: 'rgba(13,14,17,0.9)' }}>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-zinc-300">Граф связей</span>
          {!loading && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-zinc-600 bg-white/5 border border-white/5 px-2 py-0.5 rounded-full">
                {stats.nodes} файлов
              </span>
              <span className="text-[10px] text-violet-500 bg-violet-500/10 border border-violet-500/20 px-2 py-0.5 rounded-full">
                {stats.wiki} wikilinks
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => zoom(1.3)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300 transition-colors" title="Приблизить">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => zoom(0.77)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300 transition-colors" title="Отдалить">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button onClick={fitAll} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300 transition-colors" title="Вписать всё">
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={loadGraph} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300 transition-colors" title="Обновить">
            <RefreshCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* canvas */}
      <div className="flex-1 relative overflow-hidden">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 z-10">
            <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
            <span className="text-sm text-zinc-500">Построение графа...</span>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-red-400 text-sm z-10">{error}</div>
        )}
        {!loading && stats.nodes === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-10">
            <p className="text-sm text-zinc-600">Vault пустой или недоступен</p>
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          style={{ cursor: 'grab' }}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          onWheel={onWheel}
        />
      </div>

      {/* legend */}
      <div className="shrink-0 flex items-center justify-center gap-5 py-1.5 border-t border-white/5" style={{ background: 'rgba(13,14,17,0.9)' }}>
        <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
          <span className="w-3 h-0.5 rounded" style={{ background: COL.linkWiki }} /> Wikilink
        </span>
        <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
          <span className="w-3 h-0.5 rounded" style={{ background: COL.linkFolder }} /> Папка
        </span>
        <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: COL.nodeMd }} /> Заметка
        </span>
        <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: COL.nodeDir }} /> Папка
        </span>
        <span className="text-[9px] text-zinc-700">Колесо — масштаб · Тащить — панорама · Клик — открыть</span>
      </div>
    </div>
  );
}
