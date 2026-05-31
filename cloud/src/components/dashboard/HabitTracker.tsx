'use client';

import React, { useState, useEffect } from 'react';
import { CheckCircle2, Circle, Plus, Trash2, Target } from 'lucide-react';

interface Habit {
  id: string;
  name: string;
  done: boolean;
}

const DEFAULT_HABITS: Habit[] = [
  { id: '1', name: '💧 Выпить 2л воды', done: false },
  { id: '2', name: '🏃 Спорт / разминка', done: false },
  { id: '3', name: '📚 Прочитать 20 страниц', done: false },
  { id: '4', name: '✅ Ревью задач дня', done: false },
];

export default function HabitTracker() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [adding, setAdding] = useState(false);
  const [newHabit, setNewHabit] = useState('');
  const TODAY = new Date().toDateString();

  useEffect(() => {
    const savedDay = localStorage.getItem('habits_day');
    const savedHabits = localStorage.getItem('habits_list');
    if (savedDay === TODAY && savedHabits) {
      setHabits(JSON.parse(savedHabits));
    } else {
      const reset = DEFAULT_HABITS.map(h => ({ ...h, done: false }));
      setHabits(reset);
      localStorage.setItem('habits_day', TODAY);
      localStorage.setItem('habits_list', JSON.stringify(reset));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = (updated: Habit[]) => {
    setHabits(updated);
    localStorage.setItem('habits_list', JSON.stringify(updated));
    localStorage.setItem('habits_day', TODAY);
  };

  const toggle = (id: string) => save(habits.map(h => h.id === id ? { ...h, done: !h.done } : h));
  const addHabit = () => {
    if (!newHabit.trim()) return;
    const h = { id: Date.now().toString(), name: newHabit.trim(), done: false };
    save([...habits, h]);
    setNewHabit('');
    setAdding(false);
  };
  const deleteHabit = (id: string) => save(habits.filter(h => h.id !== id));

  const doneCount = habits.filter(h => h.done).length;
  const pct = habits.length > 0 ? (doneCount / habits.length) * 100 : 0;
  const allDone = habits.length > 0 && doneCount === habits.length;

  return (
    <div className="p-4 rounded-2xl border border-white/5 bg-[#0a0b0d]/80 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Привычки на сегодня</span>
        </div>
        <span className={`text-[10px] font-bold ${allDone ? 'text-emerald-400' : 'text-zinc-500'}`}>
          {allDone ? '🎉 Всё!' : `${doneCount}/${habits.length}`}
        </span>
      </div>

      <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: allDone ? '#10b981' : 'linear-gradient(90deg, #10b981, #14b8a6)' }}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        {habits.map(habit => (
          <div key={habit.id} className="group flex items-center gap-2">
            <button onClick={() => toggle(habit.id)} className="shrink-0 transition-transform active:scale-90">
              {habit.done
                ? <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                : <Circle className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition-colors" />}
            </button>
            <span className={`flex-1 text-xs transition-all ${habit.done ? 'line-through text-zinc-600' : 'text-zinc-300'}`}>
              {habit.name}
            </span>
            <button
              onClick={() => deleteHabit(habit.id)}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-zinc-700 hover:text-red-400 transition-all"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      {adding ? (
        <div className="flex gap-2">
          <input
            autoFocus
            value={newHabit}
            onChange={e => setNewHabit(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') addHabit(); if (e.key === 'Escape') setAdding(false); }}
            placeholder="Новая привычка..."
            className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-zinc-200 outline-none focus:border-emerald-500/50 placeholder:text-zinc-600"
          />
          <button onClick={addHabit} className="px-2 py-1 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">+</button>
          <button onClick={() => setAdding(false)} className="px-2 py-1 text-xs text-zinc-600 hover:text-zinc-400">✕</button>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-1 text-[10px] text-zinc-600 hover:text-emerald-400 transition-colors"
        >
          <Plus className="w-3 h-3" /> Добавить привычку
        </button>
      )}
    </div>
  );
}
