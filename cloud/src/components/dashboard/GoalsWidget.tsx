'use client';

import React, { useState, useEffect } from 'react';
import { TrendingUp, Plus, Trash2, ChevronUp, ChevronDown } from 'lucide-react';

const COLORS = ['#7c3aed', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#ef4444'];

interface Goal {
  id: string;
  title: string;
  progress: number;
  target: number;
  unit: string;
  color: string;
}

export default function GoalsWidget() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: '', target: '100', unit: '%', color: COLORS[0] });

  useEffect(() => {
    const saved = localStorage.getItem('okr_goals_v2');
    if (saved) setGoals(JSON.parse(saved));
  }, []);

  const save = (updated: Goal[]) => {
    setGoals(updated);
    localStorage.setItem('okr_goals_v2', JSON.stringify(updated));
  };

  const addGoal = () => {
    if (!form.title.trim()) return;
    const g: Goal = {
      id: Date.now().toString(),
      title: form.title.trim(),
      progress: 0,
      target: Number(form.target) || 100,
      unit: form.unit || '%',
      color: form.color,
    };
    save([...goals, g]);
    setForm({ title: '', target: '100', unit: '%', color: COLORS[goals.length % COLORS.length] });
    setAdding(false);
  };

  const step = (id: string, delta: number) => {
    save(goals.map(g => g.id === id ? { ...g, progress: Math.max(0, Math.min(g.target, g.progress + delta)) } : g));
  };

  const deleteGoal = (id: string) => save(goals.filter(g => g.id !== id));

  return (
    <div className="p-4 rounded-2xl border border-white/5 bg-[#0a0b0d]/80 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-3.5 h-3.5 text-violet-400" />
          <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Цели и OKR</span>
        </div>
        <button
          onClick={() => setAdding(v => !v)}
          className="p-1 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-violet-400 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {adding && (
        <div className="flex flex-col gap-2 p-3 rounded-xl bg-white/[0.03] border border-white/8">
          <input
            autoFocus
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            onKeyDown={e => { if (e.key === 'Enter') addGoal(); if (e.key === 'Escape') setAdding(false); }}
            placeholder="Название цели..."
            className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-violet-500/50 placeholder:text-zinc-600"
          />
          <div className="flex gap-2 items-center flex-wrap">
            <input
              type="number"
              value={form.target}
              onChange={e => setForm(f => ({ ...f, target: e.target.value }))}
              placeholder="Макс."
              className="w-16 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-300 outline-none focus:border-violet-500/50"
            />
            <input
              value={form.unit}
              onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
              placeholder="ед."
              className="w-12 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-300 outline-none focus:border-violet-500/50"
            />
            <div className="flex gap-1 items-center flex-wrap">
              {COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setForm(f => ({ ...f, color: c }))}
                  className={`w-4 h-4 rounded-full transition-all ${form.color === c ? 'ring-2 ring-white/40 scale-125' : 'hover:scale-110'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={addGoal} className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold transition-all">
              Добавить цель
            </button>
            <button onClick={() => setAdding(false)} className="px-3 py-1.5 text-xs text-zinc-600 hover:text-zinc-400">
              Отмена
            </button>
          </div>
        </div>
      )}

      {goals.length === 0 && !adding ? (
        <button
          onClick={() => setAdding(true)}
          className="p-3 rounded-xl border border-dashed border-white/8 text-xs text-zinc-600 hover:text-zinc-400 hover:border-violet-500/30 hover:bg-violet-500/5 transition-all text-center"
        >
          + Добавить цель или OKR
        </button>
      ) : (
        <div className="flex flex-col gap-3">
          {goals.map(goal => {
            const pct = goal.target > 0 ? Math.round((goal.progress / goal.target) * 100) : 0;
            const done = pct >= 100;
            return (
              <div key={goal.id} className="flex flex-col gap-1.5 group">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-300 truncate flex-1">{goal.title}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] font-bold" style={{ color: done ? '#10b981' : goal.color }}>
                      {done ? '✓ Готово' : `${pct}%`}
                    </span>
                    <button
                      onClick={() => deleteGoal(goal.id)}
                      className="opacity-0 group-hover:opacity-100 text-zinc-700 hover:text-red-400 transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: done ? '#10b981' : goal.color }}
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => step(goal.id, -Math.max(1, Math.round(goal.target / 20)))}
                      className="w-5 h-5 rounded bg-white/5 hover:bg-white/10 text-zinc-500 flex items-center justify-center transition-all"
                    >
                      <ChevronDown className="w-3 h-3" />
                    </button>
                    <span className="text-[9px] text-zinc-500 w-14 text-center font-mono">
                      {goal.progress}/{goal.target}{goal.unit}
                    </span>
                    <button
                      onClick={() => step(goal.id, Math.max(1, Math.round(goal.target / 20)))}
                      className="w-5 h-5 rounded bg-white/5 hover:bg-white/10 text-zinc-500 flex items-center justify-center transition-all"
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
