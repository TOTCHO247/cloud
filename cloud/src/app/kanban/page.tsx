'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase/client';
import {
  Plus, Trash2, Edit3, X, Calendar, AlignLeft,
  MoreHorizontal, GripVertical, CheckCircle2, Circle,
  Clock, ChevronDown, Flame, Zap, ArrowDown,
  LayoutGrid, AlignJustify, Sparkles, Loader2,
} from 'lucide-react';
import { usePolling } from '@/hooks/usePolling';

export default function KanbanPage() {
  return (
    <WorkspaceShell>
      <KanbanContent />
    </WorkspaceShell>
  );
}

interface KanbanColumn {
  id: string;
  name: string;
  workspace_id: string;
  position: number;
  color: string;
  created_at: string;
}

interface KanbanCard {
  id: string;
  title: string;
  description: string;
  column_id: string;
  workspace_id: string;
  position: number;
  assigned_to: string;
  due_date: string;
  priority: 'low' | 'medium' | 'high';
  story_points?: number;
  created_by: string;
  created_at: string;
}

const COL_COLORS = ['#6366f1','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#8b5cf6','#14b8a6'];

const PRI = {
  high:   { label: 'Высокий',  color: '#ef4444', bg: 'bg-red-500/10',    border: 'border-red-500',    text: 'text-red-400'    },
  medium: { label: 'Средний',  color: '#f59e0b', bg: 'bg-amber-500/10',  border: 'border-amber-500',  text: 'text-amber-400'  },
  low:    { label: 'Низкий',   color: '#10b981', bg: 'bg-emerald-500/10',border: 'border-emerald-500',text: 'text-emerald-400' },
};

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}

function formatDue(due: string) {
  if (!due) return null;
  const d = new Date(due);
  const now = new Date();
  const diff = Math.ceil((d.getTime() - now.setHours(0,0,0,0)) / 86400000);
  if (diff < 0) return { label: `${Math.abs(diff)}д просрочено`, overdue: true };
  if (diff === 0) return { label: 'Сегодня', soon: true };
  if (diff === 1) return { label: 'Завтра', soon: true };
  if (diff <= 7) return { label: `Через ${diff}д`, soon: false };
  return { label: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }), soon: false };
}

function KanbanContent() {
  const { activeWorkspace } = useWorkspaceStore();
  const { profile } = useAuthStore();

  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [cards, setCards] = useState<KanbanCard[]>([]);
  const [loading, setLoading] = useState(true);

  const [addingCol, setAddingCol] = useState(false);
  const [newColName, setNewColName] = useState('');

  const [addingCardCol, setAddingCardCol] = useState<string | null>(null);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardDesc, setNewCardDesc] = useState('');
  const [newCardPriority, setNewCardPriority] = useState<'low'|'medium'|'high'>('medium');
  const [newCardDue, setNewCardDue] = useState('');
  const [newCardAssigned, setNewCardAssigned] = useState('');

  const [editingCard, setEditingCard] = useState<KanbanCard | null>(null);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColName, setEditingColName] = useState('');

  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  const [colMenu, setColMenu] = useState<string | null>(null);
  const [cardMenu, setCardMenu] = useState<string | null>(null);
  const [collapsedCols, setCollapsedCols] = useState<Set<string>>(new Set());
  const [confetti, setConfetti] = useState<{ id: number; x: number; y: number; color: string; angle: number; speed: number }[]>([]);
  const confettiIdRef = useRef(0);
  const [view, setView] = useState<'board' | 'timeline'>('board');
  const [newCardPoints, setNewCardPoints] = useState<number | ''>('');
  const [showAiGen, setShowAiGen] = useState(false);
  const [aiDesc, setAiDesc] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiPreview, setAiPreview] = useState<{ title: string; column: string; priority: string; description: string }[]>([]);

  const spawnConfetti = (x: number, y: number) => {
    const colors = ['#7c3aed','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#a78bfa','#34d399'];
    const pieces = Array.from({ length: 30 }, () => ({
      id: ++confettiIdRef.current,
      x: x + (Math.random() - 0.5) * 200,
      y: y + (Math.random() - 0.5) * 100,
      color: colors[Math.floor(Math.random() * colors.length)],
      angle: Math.random() * 360,
      speed: 0.5 + Math.random() * 1.5,
    }));
    setConfetti(pieces);
    setTimeout(() => setConfetti([]), 1400);
  };

  const toggleColCollapse = (colId: string) => {
    setCollapsedCols(prev => {
      const next = new Set(prev);
      if (next.has(colId)) next.delete(colId); else next.add(colId);
      return next;
    });
  };

  const wsChannelRef = useRef<any>(null);

  const initialLoadDone = useRef(false);

  const loadData = useCallback(async () => {
    if (!activeWorkspace) return;
    if (!initialLoadDone.current) setLoading(true);
    const [colRes, cardRes] = await Promise.all([
      supabase.from('kanban_columns').select('*').eq('workspace_id', activeWorkspace.id).order('position'),
      supabase.from('kanban_cards').select('*').eq('workspace_id', activeWorkspace.id).order('position'),
    ]);
    setColumns(colRes.data || []);
    setCards(cardRes.data || []);
    if (!initialLoadDone.current) { setLoading(false); initialLoadDone.current = true; }
  }, [activeWorkspace]);

  useEffect(() => { loadData(); }, [loadData]);
  usePolling(loadData, 1000, !!activeWorkspace);

  useEffect(() => {
    if (!activeWorkspace) return;
    const ch = supabase.channel(`kanban-${activeWorkspace.id}`)
      .on('broadcast', { event: 'kanban_update' }, () => loadData())
      .subscribe();
    wsChannelRef.current = ch;
    return () => { ch.unsubscribe(); };
  }, [activeWorkspace, loadData]);

  const broadcast = () =>
    wsChannelRef.current?.send({ type: 'broadcast', event: 'kanban_update', payload: {} });

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim() || !activeWorkspace) return;
    const position = columns.length;
    const color = COL_COLORS[position % COL_COLORS.length];
    const { data } = await supabase.from('kanban_columns').insert({
      name: newColName.trim(), workspace_id: activeWorkspace.id, position, color,
    }).select().single();
    if (data) { setColumns(p => [...p, data]); broadcast(); }
    setNewColName('');
    setAddingCol(false);
  };

  const handleDeleteColumn = async (colId: string) => {
    if (!confirm('Удалить колонку и все её задачи?')) return;
    await supabase.from('kanban_cards').delete().eq('column_id', colId);
    await supabase.from('kanban_columns').delete().eq('id', colId);
    setColumns(p => p.filter(c => c.id !== colId));
    setCards(p => p.filter(c => c.column_id !== colId));
    broadcast();
  };

  const handleRenameColumn = async (colId: string) => {
    if (!editingColName.trim()) { setEditingColId(null); return; }
    await supabase.from('kanban_columns').update({ name: editingColName.trim() }).eq('id', colId);
    setColumns(p => p.map(c => c.id === colId ? { ...c, name: editingColName.trim() } : c));
    setEditingColId(null);
    broadcast();
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardTitle.trim() || !addingCardCol || !activeWorkspace || !profile) return;
    const colCards = cards.filter(c => c.column_id === addingCardCol);
    const { data } = await supabase.from('kanban_cards').insert({
      title: newCardTitle.trim(),
      description: newCardDesc.trim(),
      column_id: addingCardCol,
      workspace_id: activeWorkspace.id,
      position: colCards.length,
      priority: newCardPriority,
      assigned_to: newCardAssigned.trim(),
      due_date: newCardDue,
      created_by: profile.id,
      story_points: newCardPoints !== '' ? Number(newCardPoints) : null,
    }).select().single();
    if (data) { setCards(p => [...p, data]); broadcast(); }
    setNewCardTitle(''); setNewCardDesc(''); setNewCardPriority('medium');
    setNewCardDue(''); setNewCardAssigned(''); setNewCardPoints('');
    setAddingCardCol(null);
  };

  const handleAiGenerate = async () => {
    if (!aiDesc.trim() || !activeWorkspace || !profile) return;
    setAiGenerating(true);
    try {
      const res = await fetch('/api/kanban/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: aiDesc, columns }),
      });
      const data = await res.json();
      setAiPreview(data.tasks || []);
    } catch {}
    setAiGenerating(false);
  };

  const handleAiCreateAll = async () => {
    if (!activeWorkspace || !profile || aiPreview.length === 0) return;
    for (const task of aiPreview) {
      const targetCol = columns.find(c => c.name.toLowerCase().includes(task.column.toLowerCase()))
        || columns.find(c => task.column.toLowerCase().includes(c.name.toLowerCase()))
        || columns[0];
      if (!targetCol) continue;
      const colCards = cards.filter(c => c.column_id === targetCol.id);
      const { data } = await supabase.from('kanban_cards').insert({
        title: task.title,
        description: task.description,
        column_id: targetCol.id,
        workspace_id: activeWorkspace.id,
        position: colCards.length,
        priority: task.priority as any,
        assigned_to: '',
        created_by: profile.id,
      }).select().single();
      if (data) setCards(p => [...p, data]);
    }
    broadcast();
    setShowAiGen(false);
    setAiDesc('');
    setAiPreview([]);
  };

  const handleDeleteCard = async (cardId: string) => {
    await supabase.from('kanban_cards').delete().eq('id', cardId);
    setCards(p => p.filter(c => c.id !== cardId));
    setCardMenu(null);
    broadcast();
  };

  const handleSaveCard = async () => {
    if (!editingCard) return;
    await supabase.from('kanban_cards').update({
      title: editingCard.title,
      description: editingCard.description,
      priority: editingCard.priority,
      due_date: editingCard.due_date,
      assigned_to: editingCard.assigned_to,
      story_points: editingCard.story_points || null,
    }).eq('id', editingCard.id);
    setCards(p => p.map(c => c.id === editingCard.id ? editingCard : c));
    setEditingCard(null);
    broadcast();
  };

  const handleDragStart = (e: React.DragEvent, cardId: string) => {
    setDragging(cardId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = async (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    if (!dragging) return;
    const card = cards.find(c => c.id === dragging);
    if (!card || card.column_id === targetColId) { setDragging(null); setDragOverCol(null); return; }
    const targetCol = columns.find(c => c.id === targetColId);
    const isDoneCol = targetCol && /завершен|готово|done|complete|finish/i.test(targetCol.name);
    const colCards = cards.filter(c => c.column_id === targetColId);
    setCards(p => p.map(c => c.id === dragging ? { ...c, column_id: targetColId, position: colCards.length } : c));
    await supabase.from('kanban_cards').update({ column_id: targetColId, position: colCards.length }).eq('id', dragging);
    if (isDoneCol) spawnConfetti(e.clientX, e.clientY);
    broadcast();
    setDragging(null);
    setDragOverCol(null);
  };

  // Stats
  const total = cards.length;
  const highPri = cards.filter(c => c.priority === 'high').length;
  const overdue = cards.filter(c => {
    if (!c.due_date) return false;
    return new Date(c.due_date) < new Date(new Date().setHours(0,0,0,0));
  }).length;

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-[#080809] relative">

      {/* Confetti burst */}
      {confetti.map(p => (
        <div
          key={p.id}
          className="fixed pointer-events-none z-[9999] animate-confetti"
          style={{
            left: p.x,
            top: p.y,
            width: 8,
            height: 8,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
            backgroundColor: p.color,
            transform: `rotate(${p.angle}deg)`,
            animation: `confetti-fall ${p.speed}s ease-out forwards`,
          }}
        />
      ))}

      {/* ── Header ── */}
      <div className="px-4 md:px-6 py-4 border-b border-white/5 shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 md:gap-4 min-w-0">
          <div className="min-w-0">
            <h2 className="text-base md:text-lg font-bold text-white tracking-tight">Доска задач</h2>
            <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
              {activeWorkspace?.name || 'Workspace'}
            </p>
          </div>

          {/* Stats chips — hidden on small screens */}
          {!loading && total > 0 && (
            <div className="hidden sm:flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/5 text-xs text-zinc-400">
                <CheckCircle2 className="w-3 h-3 text-zinc-500" />
                <span>{total} задач</span>
              </div>
              {highPri > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
                  <Flame className="w-3 h-3" />
                  <span>{highPri} срочных</span>
                </div>
              )}
              {overdue > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/20 text-xs text-orange-400">
                  <Clock className="w-3 h-3" />
                  <span>{overdue} просрочено</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* View toggle */}
          <div className="flex items-center bg-zinc-900 border border-white/5 rounded-xl p-0.5">
            <button
              onClick={() => setView('board')}
              className={`p-1.5 rounded-lg transition-all ${view === 'board' ? 'bg-violet-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
              title="Доска"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setView('timeline')}
              className={`p-1.5 rounded-lg transition-all ${view === 'timeline' ? 'bg-violet-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
              title="Таймлайн"
            >
              <AlignJustify className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* AI Generate */}
          <button
            onClick={() => setShowAiGen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-violet-500/30 bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 text-xs font-semibold transition-all"
            title="Сгенерировать задачи с AI"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI задачи</span>
          </button>

          <button
            onClick={() => setAddingCol(true)}
            className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-95 text-white text-xs font-semibold transition-all shadow-lg shadow-violet-900/30"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Колонка</span>
          </button>
        </div>
      </div>

      {/* ── Timeline View ── */}
      {view === 'timeline' && !loading && (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
          {(() => {
            const grouped: Record<string, KanbanCard[]> = {};
            cards.forEach(card => {
              const key = card.due_date
                ? new Date(card.due_date).toISOString().slice(0, 10)
                : '__none__';
              grouped[key] = [...(grouped[key] || []), card];
            });
            const sortedKeys = Object.keys(grouped).sort((a, b) => {
              if (a === '__none__') return 1;
              if (b === '__none__') return -1;
              return a.localeCompare(b);
            });
            return (
              <div className="flex flex-col gap-6">
                {sortedKeys.map(dateKey => {
                  const isNone = dateKey === '__none__';
                  const date = isNone ? null : new Date(dateKey);
                  const isPast = date && date < new Date(new Date().setHours(0,0,0,0));
                  const isToday = date && date.toDateString() === new Date().toDateString();
                  const label = isNone ? 'Без дедлайна'
                    : isToday ? 'Сегодня'
                    : date!.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
                  return (
                    <div key={dateKey}>
                      <div className="flex items-center gap-3 mb-3">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${isPast ? 'bg-red-500/15 text-red-400' : isToday ? 'bg-amber-500/15 text-amber-400' : isNone ? 'bg-zinc-800 text-zinc-500' : 'bg-violet-600/15 text-violet-400'}`}>
                          {isToday && '📅 '}{isPast && '⚠️ '}{label}
                        </span>
                        <div className="flex-1 h-px bg-white/5" />
                        <span className="text-[10px] text-zinc-600">{grouped[dateKey].length} задач</span>
                      </div>
                      <div className="flex flex-col gap-2">
                        {grouped[dateKey].map(card => {
                          const col = columns.find(c => c.id === card.column_id);
                          const pri = PRI[card.priority];
                          return (
                            <div
                              key={card.id}
                              onClick={() => setEditingCard(card)}
                              className="flex items-center gap-3 p-3 rounded-xl border border-white/6 bg-[#0c0d11]/80 hover:bg-white/5 cursor-pointer transition-all group"
                            >
                              <div className="w-1.5 h-8 rounded-full shrink-0" style={{ backgroundColor: pri.color }} />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-zinc-200 truncate group-hover:text-white">{card.title}</p>
                                {card.description && <p className="text-[11px] text-zinc-500 truncate mt-0.5">{card.description}</p>}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {card.story_points && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-violet-600/20 text-violet-400 border border-violet-500/20">
                                    {card.story_points}SP
                                  </span>
                                )}
                                {col && (
                                  <span className="px-2 py-0.5 rounded-lg text-[9px] font-bold border" style={{ background: `${col.color}15`, color: col.color, borderColor: `${col.color}30` }}>
                                    {col.name}
                                  </span>
                                )}
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${pri.bg} ${pri.text}`}>{pri.label}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {sortedKeys.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 text-zinc-600 gap-3">
                    <AlignJustify className="w-8 h-8" />
                    <p className="text-sm">Нет задач для отображения</p>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* ── Board ── */}
      {view === 'board' && (
      <div
        className="flex-1 overflow-x-auto overflow-y-hidden px-3 sm:px-6 py-3 sm:py-5"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y' }}
        onClick={() => { setColMenu(null); setCardMenu(null); }}
      >
        {loading ? (
          <div className="flex-1 h-full flex items-center justify-center text-zinc-600 text-sm">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-zinc-700 border-t-violet-500 rounded-full animate-spin" />
              <span>Загрузка доски...</span>
            </div>
          </div>
        ) : (
          <div className="flex gap-4 h-full items-start pb-4">

            {columns.sort((a, b) => a.position - b.position).map(col => {
              const colCards = cards.filter(c => c.column_id === col.id).sort((a, b) => a.position - b.position);
              const isOver = dragOverCol === col.id;
              const isCollapsed = collapsedCols.has(col.id);
              const highCount = colCards.filter(c => c.priority === 'high').length;

              return (
                <div
                  key={col.id}
                  className={`shrink-0 flex flex-col rounded-2xl overflow-hidden transition-all duration-300 ${isCollapsed ? 'w-[52px]' : 'w-[290px]'}`}
                  style={{
                    background: isOver
                      ? `linear-gradient(180deg, ${col.color}10, rgba(12,13,18,0.95))`
                      : 'rgba(12,13,18,0.95)',
                    border: isOver
                      ? `1.5px solid ${col.color}50`
                      : '1.5px solid rgba(255,255,255,0.06)',
                    boxShadow: isOver ? `0 0 30px ${col.color}20, inset 0 0 20px ${col.color}05` : 'none',
                  }}
                  onDragOver={e => { e.preventDefault(); setDragOverCol(col.id); }}
                  onDragLeave={() => setDragOverCol(null)}
                  onDrop={e => handleDrop(e, col.id)}
                >
                  {/* Top accent gradient bar */}
                  <div
                    className="h-[3px] shrink-0"
                    style={{ background: `linear-gradient(90deg, ${col.color}, ${col.color}40, transparent)` }}
                  />

                  {/* Column header */}
                  <div className={`px-3 pt-3 pb-3 shrink-0 ${isCollapsed ? 'flex flex-col items-center gap-3' : ''}`}>
                    {isCollapsed ? (
                      /* Collapsed state — vertical layout */
                      <>
                        <button
                          onClick={() => toggleColCollapse(col.id)}
                          className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-white/5 transition-colors"
                          style={{ color: col.color }}
                          title={`Развернуть: ${col.name}`}
                        >
                          <ChevronDown className="w-4 h-4 rotate-[-90deg]" />
                        </button>
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                          style={{ background: `${col.color}20`, color: col.color }}
                        >
                          {colCards.length}
                        </span>
                        <div
                          className="writing-mode-vertical text-[10px] font-bold text-zinc-500 truncate"
                          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed', maxHeight: '80px' }}
                        >
                          {col.name}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          {/* Title section */}
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: col.color }} />
                            {editingColId === col.id ? (
                              <input
                                autoFocus
                                value={editingColName}
                                onChange={e => setEditingColName(e.target.value)}
                                onBlur={() => handleRenameColumn(col.id)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') handleRenameColumn(col.id);
                                  if (e.key === 'Escape') setEditingColId(null);
                                }}
                                className="flex-1 min-w-0 bg-white/5 border border-white/15 rounded-lg px-2 py-0.5 text-sm text-white outline-none focus:border-violet-500/50"
                              />
                            ) : (
                              <span className="font-bold text-sm text-zinc-100 truncate">{col.name}</span>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1 shrink-0">
                            {/* Count badge */}
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                              style={{ background: `${col.color}18`, color: col.color, border: `1px solid ${col.color}30` }}
                            >
                              {colCards.length}
                            </span>
                            {/* Collapse */}
                            <button
                              onClick={() => toggleColCollapse(col.id)}
                              className="p-1 rounded-lg hover:bg-white/5 text-zinc-600 hover:text-zinc-300 transition-colors"
                              title="Свернуть"
                            >
                              <ChevronDown className="w-3 h-3 rotate-90" />
                            </button>
                            {/* More */}
                            <div className="relative">
                              <button
                                onClick={e => { e.stopPropagation(); setColMenu(colMenu === col.id ? null : col.id); }}
                                className="p-1 rounded-lg hover:bg-white/5 text-zinc-600 hover:text-zinc-300 transition-colors"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>
                              {colMenu === col.id && (
                                <div className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-white/10 bg-[#141418] shadow-2xl z-50 overflow-hidden backdrop-blur-sm">
                                  <button
                                    onClick={e => { e.stopPropagation(); setAddingCardCol(col.id); setColMenu(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
                                  >
                                    <Plus className="w-3 h-3 text-violet-400" /> Добавить задачу
                                  </button>
                                  <button
                                    onClick={e => { e.stopPropagation(); setEditingColId(col.id); setEditingColName(col.name); setColMenu(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-colors"
                                  >
                                    <Edit3 className="w-3 h-3" /> Переименовать
                                  </button>
                                  <div className="border-t border-white/5 my-0.5" />
                                  <button
                                    onClick={e => { e.stopPropagation(); handleDeleteColumn(col.id); }}
                                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                                  >
                                    <Trash2 className="w-3 h-3" /> Удалить колонку
                                  </button>
                                </div>
                              )}
                            </div>
                            {/* Add card */}
                            <button
                              onClick={() => setAddingCardCol(col.id)}
                              className="p-1 rounded-lg hover:bg-white/5 text-zinc-600 hover:text-violet-400 transition-colors"
                              title="Добавить задачу"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Sub stats row */}
                        {colCards.length > 0 && (
                          <div className="flex items-center gap-2 mt-2.5">
                            {/* Progress bar */}
                            <div className="flex-1 h-[3px] rounded-full bg-white/5 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-700"
                                style={{
                                  width: `${(colCards.filter(c => c.priority !== 'high').length / colCards.length) * 100}%`,
                                  background: `linear-gradient(90deg, ${col.color}, ${col.color}80)`,
                                }}
                              />
                            </div>
                            {highCount > 0 && (
                              <span className="text-[9px] font-bold text-red-400 flex items-center gap-0.5 shrink-0">
                                <Flame className="w-2.5 h-2.5" />{highCount}
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Cards area — hidden when collapsed */}
                  {!isCollapsed && (
                    <div
                      className="flex-1 overflow-y-auto px-2.5 pb-3 flex flex-col gap-2 min-h-[60px]"
                      style={{ maxHeight: 'calc(100vh - 230px)' }}
                    >
                      {colCards.map((card, idx) => {
                        const pri = PRI[card.priority];
                        const due = formatDue(card.due_date);
                        const isDraggingCard = dragging === card.id;

                        return (
                          <div
                            key={card.id}
                            draggable
                            onDragStart={e => handleDragStart(e, card.id)}
                            onDragEnd={() => { setDragging(null); setDragOverCol(null); }}
                            onClick={() => setEditingCard(card)}
                            className="group relative rounded-xl cursor-pointer transition-all duration-150 select-none"
                            style={{
                              background: isDraggingCard
                                ? 'rgba(255,255,255,0.04)'
                                : 'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.02) 100%)',
                              borderStyle: 'solid',
                              borderWidth: '1px',
                              borderColor: isDraggingCard ? `${pri.color}60` : 'rgba(255,255,255,0.07)',
                              opacity: isDraggingCard ? 0.4 : 1,
                              transform: isDraggingCard ? 'scale(0.96) rotate(1.5deg)' : undefined,
                              boxShadow: isDraggingCard
                                ? `0 12px 40px rgba(0,0,0,0.6)`
                                : 'none',
                            }}
                          >
                            {/* Priority indicator — colored left strip */}
                            <div
                              className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full transition-all duration-200"
                              style={{ backgroundColor: pri.color, opacity: isDraggingCard ? 1 : 0.7 }}
                            />

                            <div className="p-3 pl-4">
                              {/* Top row: number + priority badge + menu */}
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[8px] font-mono text-zinc-700">
                                    #{String(idx + 1).padStart(3, '0')}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md border ${pri.bg} ${pri.text} ${pri.border}`}
                                  >
                                    {card.priority === 'high' ? '🔥' : card.priority === 'medium' ? '⚡' : '▸'}
                                    {pri.label}
                                  </span>
                                  {card.story_points ? (
                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-violet-600/15 text-violet-400 border border-violet-500/20">
                                      {card.story_points}SP
                                    </span>
                                  ) : null}
                                </div>

                                <div className="relative" onClick={e => e.stopPropagation()}>
                                  <button
                                    onClick={e => { e.stopPropagation(); setCardMenu(cardMenu === card.id ? null : card.id); }}
                                    className="p-1 rounded-lg hover:bg-white/8 text-zinc-600 hover:text-zinc-300 transition-all opacity-0 group-hover:opacity-100"
                                  >
                                    <MoreHorizontal className="w-3 h-3" />
                                  </button>
                                  {cardMenu === card.id && (
                                    <div className="absolute right-0 top-full mt-1 w-36 rounded-xl border border-white/10 bg-[#141418] shadow-2xl z-50 overflow-hidden">
                                      <button
                                        onClick={e => { e.stopPropagation(); setEditingCard(card); setCardMenu(null); }}
                                        className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                                      >
                                        <Edit3 className="w-3 h-3" /> Изменить
                                      </button>
                                      <button
                                        onClick={e => { e.stopPropagation(); handleDeleteCard(card.id); }}
                                        className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-red-400 hover:bg-red-500/10"
                                      >
                                        <Trash2 className="w-3 h-3" /> Удалить
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Title */}
                              <p className="text-[13px] font-semibold text-zinc-200 leading-snug mb-1.5 group-hover:text-white transition-colors">
                                {card.title}
                              </p>

                              {/* Description */}
                              {card.description && (
                                <p className="text-[11px] text-zinc-500 leading-relaxed line-clamp-2 mb-2">
                                  {card.description}
                                </p>
                              )}

                              {/* Footer */}
                              {(card.due_date || card.assigned_to) && (
                                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/5">
                                  {due && (
                                    <span
                                      className={`flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                                        due.overdue
                                          ? 'bg-red-500/15 text-red-400 border border-red-500/25'
                                          : due.soon
                                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                                          : 'bg-zinc-800/80 text-zinc-500 border border-white/5'
                                      }`}
                                    >
                                      <Calendar className="w-2.5 h-2.5" />
                                      {due.label}
                                    </span>
                                  )}
                                  {card.assigned_to && (
                                    <div
                                      className="ml-auto w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-extrabold text-white ring-2"
                                      style={{ background: `linear-gradient(135deg, ${col.color}, ${col.color}80)` }}
                                      title={card.assigned_to}
                                    >
                                      {initials(card.assigned_to)}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Drop target */}
                      {dragging && dragOverCol === col.id && (
                        <div
                          className="h-16 rounded-xl border-2 border-dashed flex items-center justify-center text-xs transition-all"
                          style={{ borderColor: `${col.color}60`, background: `${col.color}06` }}
                        >
                          <span className="font-semibold" style={{ color: col.color }}>⬇ Перетащить сюда</span>
                        </div>
                      )}

                      {/* Add card form */}
                      {addingCardCol === col.id ? (
                        <form
                          onSubmit={handleAddCard}
                          className="rounded-2xl border border-violet-500/20 bg-[#0f1018] p-3 flex flex-col gap-2.5 shadow-2xl"
                          onClick={e => e.stopPropagation()}
                        >
                          <input
                            autoFocus
                            required
                            value={newCardTitle}
                            onChange={e => setNewCardTitle(e.target.value)}
                            placeholder="Название задачи..."
                            className="w-full bg-white/5 border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-violet-500/60 transition-colors"
                          />
                          <textarea
                            value={newCardDesc}
                            onChange={e => setNewCardDesc(e.target.value)}
                            placeholder="Описание (необязательно)..."
                            rows={2}
                            className="w-full bg-white/5 border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none resize-none placeholder:text-zinc-600 focus:border-violet-500/60 transition-colors"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={newCardPriority}
                              onChange={e => setNewCardPriority(e.target.value as any)}
                              className="bg-zinc-900 border border-white/8 rounded-xl px-2 py-1.5 text-xs text-zinc-300 outline-none focus:border-violet-500/40"
                            >
                              <option value="low">🔵 Низкий</option>
                              <option value="medium">🟡 Средний</option>
                              <option value="high">🔴 Высокий</option>
                            </select>
                            <input
                              type="date"
                              value={newCardDue}
                              onChange={e => setNewCardDue(e.target.value)}
                              className="bg-zinc-900 border border-white/8 rounded-xl px-2 py-1.5 text-xs text-zinc-300 outline-none focus:border-violet-500/40"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={newCardAssigned}
                              onChange={e => setNewCardAssigned(e.target.value)}
                              placeholder="Назначить кому..."
                              className="bg-white/5 border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-300 outline-none placeholder:text-zinc-600 focus:border-violet-500/40 transition-colors"
                            />
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={newCardPoints}
                              onChange={e => setNewCardPoints(e.target.value === '' ? '' : Number(e.target.value))}
                              placeholder="Story points"
                              className="bg-white/5 border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-300 outline-none placeholder:text-zinc-600 focus:border-violet-500/40 transition-colors"
                            />
                          </div>
                          <div className="flex justify-between gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setAddingCardCol(null)}
                              className="px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors rounded-lg hover:bg-white/5"
                            >
                              Отмена
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-all active:scale-95"
                            >
                              + Создать задачу
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          onClick={() => setAddingCardCol(col.id)}
                          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs text-zinc-600 hover:text-zinc-300 border border-dashed border-white/5 hover:border-violet-500/30 hover:bg-violet-600/5 transition-all group/add"
                        >
                          <Plus className="w-3.5 h-3.5 group-hover/add:text-violet-400 transition-colors" />
                          <span>Добавить задачу</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Add column */}
            {addingCol ? (
              <form
                onSubmit={handleAddColumn}
                className="w-[300px] shrink-0 rounded-2xl border border-violet-500/30 bg-[#0e0f14] p-4 flex flex-col gap-3 shadow-xl"
                onClick={e => e.stopPropagation()}
              >
                <p className="text-xs font-semibold text-zinc-300">Новая колонка</p>
                <input
                  autoFocus
                  required
                  value={newColName}
                  onChange={e => setNewColName(e.target.value)}
                  placeholder="Название..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-violet-500/50"
                />
                <div className="flex gap-2 justify-end">
                  <button type="button" onClick={() => setAddingCol(false)} className="px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-300">Отмена</button>
                  <button type="submit" className="px-4 py-1.5 text-xs rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold">Создать</button>
                </div>
              </form>
            ) : columns.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
                <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/5 flex items-center justify-center">
                  <AlignLeft className="w-7 h-7 text-zinc-600" />
                </div>
                <div>
                  <p className="font-semibold text-zinc-400">Доска пустая</p>
                  <p className="text-xs text-zinc-600 mt-1">Создайте первую колонку для начала работы</p>
                </div>
                <button
                  onClick={() => setAddingCol(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> Создать колонку
                </button>
              </div>
            ) : null}

          </div>
        )}
      </div>
      )}

      {/* ── Card detail modal ── */}
      {editingCard && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setEditingCard(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#0e0f13] border border-white/8 shadow-2xl overflow-hidden flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal header */}
            <div
              className="h-[3px] shrink-0"
              style={{ background: `linear-gradient(90deg, ${PRI[editingCard.priority].color}, ${PRI[editingCard.priority].color}40)` }}
            />
            <div className="flex items-start justify-between px-5 pt-5 pb-4 border-b border-white/5">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-mono text-zinc-600">Редактирование задачи</span>
                </div>
                <input
                  value={editingCard.title}
                  onChange={e => setEditingCard({ ...editingCard, title: e.target.value })}
                  className="w-full bg-transparent text-lg font-bold text-zinc-100 outline-none placeholder:text-zinc-600 border-b border-transparent focus:border-white/10 pb-1 transition-colors"
                  placeholder="Название задачи..."
                />
              </div>
              <button
                onClick={() => setEditingCard(null)}
                className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300 transition-colors ml-3 mt-1 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal body */}
            <div className="p-5 flex flex-col gap-4 overflow-y-auto max-h-[65vh]">
              {/* Description */}
              <div>
                <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1.5">Описание</label>
                <textarea
                  value={editingCard.description}
                  onChange={e => setEditingCard({ ...editingCard, description: e.target.value })}
                  placeholder="Добавьте подробное описание..."
                  rows={3}
                  className="w-full bg-white/3 border border-white/8 rounded-xl px-3 py-2.5 text-sm text-zinc-300 outline-none resize-none placeholder:text-zinc-600 focus:border-violet-500/40 transition-colors"
                />
              </div>

              {/* Metadata grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1.5">Приоритет</label>
                  <select
                    value={editingCard.priority}
                    onChange={e => setEditingCard({ ...editingCard, priority: e.target.value as any })}
                    className="w-full bg-zinc-900 border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-300 outline-none focus:border-violet-500/40"
                  >
                    <option value="low">🔵 Низкий</option>
                    <option value="medium">🟡 Средний</option>
                    <option value="high">🔴 Высокий</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1.5">Дедлайн</label>
                  <input
                    type="date"
                    value={editingCard.due_date?.split('T')[0] || ''}
                    onChange={e => setEditingCard({ ...editingCard, due_date: e.target.value })}
                    className="w-full bg-zinc-900 border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-300 outline-none focus:border-violet-500/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1.5">Назначено</label>
                  <input
                    value={editingCard.assigned_to}
                    onChange={e => setEditingCard({ ...editingCard, assigned_to: e.target.value })}
                    placeholder="Имя исполнителя..."
                    className="w-full bg-white/3 border border-white/8 rounded-xl px-3 py-2 text-sm text-zinc-300 outline-none placeholder:text-zinc-600 focus:border-violet-500/40 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1.5">Story Points</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={editingCard.story_points || ''}
                    onChange={e => setEditingCard({ ...editingCard, story_points: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="1-100"
                    className="w-full bg-zinc-900 border border-white/8 rounded-xl px-3 py-2 text-xs text-zinc-300 outline-none focus:border-violet-500/40"
                  />
                </div>
              </div>
            </div>

            {/* Modal footer */}
            <div className="px-5 py-4 border-t border-white/5 flex items-center justify-between">
              <button
                onClick={() => handleDeleteCard(editingCard.id)}
                className="flex items-center gap-1.5 text-xs text-red-400/70 hover:text-red-400 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Удалить задачу
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setEditingCard(null)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={handleSaveCard}
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-all active:scale-95 shadow-lg shadow-violet-900/30"
                >
                  Сохранить
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── AI Generate Tasks Modal ── */}
      {showAiGen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => { setShowAiGen(false); setAiPreview([]); }}>
          <div className="w-full max-w-lg rounded-2xl bg-[#0e0f13] border border-white/8 shadow-2xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="h-[3px] shrink-0 bg-gradient-to-r from-violet-500 to-fuchsia-500" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-violet-400" />
                <span className="text-sm font-bold text-zinc-100">AI — Генерация задач</span>
              </div>
              <button onClick={() => { setShowAiGen(false); setAiPreview([]); }} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {aiPreview.length === 0 ? (
                <>
                  <p className="text-xs text-zinc-400">Опишите проект или задачу, и AI создаст набор карточек для вашей доски.</p>
                  <textarea
                    autoFocus
                    value={aiDesc}
                    onChange={e => setAiDesc(e.target.value)}
                    placeholder="Например: Разработать лендинг для продажи курса по программированию. Нужны дизайн, верстка, копирайт, настройка оплаты..."
                    rows={4}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-zinc-200 outline-none resize-none placeholder:text-zinc-600 focus:border-violet-500/50 transition-colors"
                  />
                  <button
                    onClick={handleAiGenerate}
                    disabled={aiGenerating || !aiDesc.trim()}
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold transition-all disabled:opacity-40"
                  >
                    {aiGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {aiGenerating ? 'Генерирую задачи...' : 'Сгенерировать задачи'}
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs text-zinc-400">AI предлагает {aiPreview.length} задач. Подтвердите создание:</p>
                  <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">
                    {aiPreview.map((task, i) => {
                      const pri = PRI[task.priority as 'low' | 'medium' | 'high'] || PRI.medium;
                      return (
                        <div key={i} className="p-3 rounded-xl bg-white/3 border border-white/8 flex flex-col gap-1.5">
                          <div className="flex items-center gap-2">
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${pri.bg} ${pri.text}`}>{pri.label}</span>
                            <span className="text-[9px] text-zinc-500 bg-zinc-800 px-1.5 py-0.5 rounded">{task.column}</span>
                          </div>
                          <p className="text-xs font-semibold text-zinc-200">{task.title}</p>
                          {task.description && <p className="text-[11px] text-zinc-500">{task.description}</p>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setAiPreview([])} className="flex-1 py-2.5 rounded-xl border border-white/10 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-all">
                      ← Изменить описание
                    </button>
                    <button onClick={handleAiCreateAll} className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-all">
                      ✓ Создать все задачи
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
