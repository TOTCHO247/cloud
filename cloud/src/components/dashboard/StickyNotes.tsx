'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, StickyNote } from 'lucide-react';

const NOTE_COLORS = [
  { bg: 'rgba(254,243,199,0.12)', border: 'rgba(251,191,36,0.25)', text: '#fde68a' },
  { bg: 'rgba(219,234,254,0.10)', border: 'rgba(96,165,250,0.25)', text: '#93c5fd' },
  { bg: 'rgba(220,252,231,0.10)', border: 'rgba(52,211,153,0.25)', text: '#6ee7b7' },
  { bg: 'rgba(252,231,243,0.10)', border: 'rgba(244,114,182,0.25)', text: '#f9a8d4' },
  { bg: 'rgba(237,233,254,0.10)', border: 'rgba(167,139,250,0.25)', text: '#c4b5fd' },
];

interface Note {
  id: string;
  text: string;
  colorIdx: number;
  createdAt: string;
}

export default function StickyNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [colorCounter, setColorCounter] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem('sticky_notes_v2');
    if (saved) setNotes(JSON.parse(saved));
  }, []);

  const save = (updated: Note[]) => {
    setNotes(updated);
    localStorage.setItem('sticky_notes_v2', JSON.stringify(updated));
  };

  const addNote = () => {
    const idx = colorCounter % NOTE_COLORS.length;
    const note: Note = { id: Date.now().toString(), text: '', colorIdx: idx, createdAt: new Date().toISOString() };
    save([...notes, note]);
    setColorCounter(c => c + 1);
    setEditingId(note.id);
  };

  const updateNote = (id: string, text: string) => {
    save(notes.map(n => n.id === id ? { ...n, text } : n));
  };

  const deleteNote = (id: string) => {
    save(notes.filter(n => n.id !== id));
    if (editingId === id) setEditingId(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StickyNote className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Быстрые заметки</span>
        </div>
        <button
          onClick={addNote}
          className="p-1 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-amber-400 transition-colors"
          title="Добавить стикер"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {notes.length === 0 ? (
        <button
          onClick={addNote}
          className="p-4 rounded-xl border border-dashed border-white/8 text-xs text-zinc-600 hover:text-zinc-400 hover:border-amber-500/30 hover:bg-amber-500/5 transition-all text-center"
        >
          + Добавить стикер
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {notes.map(note => {
            const c = NOTE_COLORS[note.colorIdx % NOTE_COLORS.length];
            return (
              <div
                key={note.id}
                className="group relative rounded-xl p-2.5 min-h-[72px] flex flex-col"
                style={{ backgroundColor: c.bg, border: `1px solid ${c.border}` }}
              >
                {editingId === note.id ? (
                  <textarea
                    autoFocus
                    value={note.text}
                    onChange={e => updateNote(note.id, e.target.value)}
                    onBlur={() => { if (!note.text.trim()) deleteNote(note.id); else setEditingId(null); }}
                    placeholder="Введите заметку..."
                    className="flex-1 bg-transparent text-[11px] outline-none resize-none placeholder:opacity-40 leading-relaxed"
                    style={{ color: c.text }}
                    rows={3}
                  />
                ) : (
                  <p
                    onClick={() => setEditingId(note.id)}
                    className="flex-1 text-[11px] leading-relaxed cursor-text whitespace-pre-wrap break-words"
                    style={{ color: c.text }}
                  >
                    {note.text || <span className="opacity-30">Нажмите для редактирования</span>}
                  </p>
                )}
                <button
                  onClick={() => deleteNote(note.id)}
                  className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 p-0.5 rounded-md hover:bg-white/10 text-zinc-500 hover:text-red-400 transition-all"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
