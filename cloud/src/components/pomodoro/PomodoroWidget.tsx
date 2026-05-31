'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Timer, X, RotateCcw, Play, Pause, Settings, Coffee, Brain, BedDouble } from 'lucide-react';

type Mode = 'work' | 'break' | 'longbreak';

const DEFAULTS = { work: 25, break: 5, longbreak: 15 };

const MODE_CONFIG: Record<Mode, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  work:      { label: 'Фокус',       color: '#7c3aed', bg: 'from-violet-600/20 to-indigo-600/10', icon: <Brain className="w-3.5 h-3.5" /> },
  break:     { label: 'Перерыв',     color: '#10b981', bg: 'from-emerald-600/20 to-teal-600/10',   icon: <Coffee className="w-3.5 h-3.5" /> },
  longbreak: { label: 'Долгий отдых',color: '#3b82f6', bg: 'from-blue-600/20 to-cyan-600/10',     icon: <BedDouble className="w-3.5 h-3.5" /> },
};

function playBeep(ctx: AudioContext, freq: number, dur: number, vol = 0.3) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.frequency.value = freq;
  osc.type = 'sine';
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + dur);
}

function chime(ctx: AudioContext) {
  playBeep(ctx, 880, 0.3);
  setTimeout(() => playBeep(ctx, 1108, 0.3), 250);
  setTimeout(() => playBeep(ctx, 1320, 0.5), 500);
}

export default function PomodoroWidget() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('work');
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(DEFAULTS.work * 60);
  const [sessions, setSessions] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [durations, setDurations] = useState(DEFAULTS);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const totalSeconds = durations[mode] * 60;
  const progress = 1 - seconds / totalSeconds;

  const getCtx = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioCtxRef.current;
  };

  const switchMode = useCallback((m: Mode, mins?: number) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunning(false);
    setMode(m);
    setSeconds((mins ?? durations[m]) * 60);
  }, [durations]);

  const handleFinish = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunning(false);
    try { chime(getCtx()); } catch {}
    if (mode === 'work') {
      const next = sessions + 1;
      setSessions(next);
      switchMode(next % 4 === 0 ? 'longbreak' : 'break');
    } else {
      switchMode('work');
    }
  }, [mode, sessions, switchMode]);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setSeconds(s => {
        if (s <= 1) { handleFinish(); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, handleFinish]);

  useEffect(() => {
    if (!running) setSeconds(durations[mode] * 60);
  }, [durations, mode]);

  const toggle = () => {
    if (!running) try { getCtx().resume(); } catch {}
    setRunning(r => !r);
  };

  const reset = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunning(false);
    setSeconds(durations[mode] * 60);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  const cfg = MODE_CONFIG[mode];

  const circumference = 2 * Math.PI * 52;

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen(v => !v)}
        title="Pomodoro таймер"
        className={`fixed bottom-20 sm:bottom-6 right-20 sm:right-[88px] z-50 w-12 h-12 rounded-full shadow-2xl flex items-center justify-center transition-all active:scale-90 ${
          open
            ? 'bg-zinc-800 text-zinc-300'
            : running
            ? `text-white shadow-lg`
            : 'bg-zinc-900 border border-white/10 text-zinc-400 hover:text-zinc-200 hover:border-white/20'
        }`}
        style={running && !open ? { background: `linear-gradient(135deg, ${cfg.color}, ${cfg.color}99)`, boxShadow: `0 0 20px ${cfg.color}60` } : {}}
      >
        {running ? (
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-mono font-extrabold">{mm}:{ss}</span>
          </div>
        ) : (
          <Timer className="w-5 h-5" />
        )}
        {sessions > 0 && !open && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-violet-600 border border-zinc-950 text-[8px] font-bold text-white flex items-center justify-center">
            {sessions}
          </span>
        )}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-[148px] sm:bottom-[80px] right-16 sm:right-[88px] z-50 w-72 rounded-2xl border border-white/10 bg-[#0c0d10]/97 backdrop-blur-xl shadow-2xl overflow-hidden">

          {/* Top gradient accent */}
          <div className="h-[3px]" style={{ background: `linear-gradient(90deg, ${cfg.color}, ${cfg.color}40, transparent)` }} />

          {/* Header */}
          <div className={`px-4 py-3 border-b border-white/5 bg-gradient-to-r ${cfg.bg} flex items-center justify-between`}>
            <div className="flex items-center gap-2">
              <span style={{ color: cfg.color }}>{cfg.icon}</span>
              <span className="text-xs font-bold text-zinc-200">{cfg.label}</span>
              {sessions > 0 && (
                <span className="flex items-center gap-0.5 ml-1">
                  {Array.from({ length: Math.min(sessions, 8) }).map((_, i) => (
                    <span key={i} className="text-[10px]">🍅</span>
                  ))}
                </span>
              )}
            </div>
            <div className="flex gap-1">
              <button onClick={() => setShowSettings(s => !s)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300">
                <Settings className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Settings panel */}
          {showSettings && (
            <div className="px-4 py-3 border-b border-white/5 bg-white/2 flex flex-col gap-2">
              {(['work', 'break', 'longbreak'] as Mode[]).map(m => (
                <div key={m} className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-400 font-semibold">
                    {m === 'work' ? 'Фокус' : m === 'break' ? 'Перерыв' : 'Долгий отдых'} (мин)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDurations(d => ({ ...d, [m]: Math.max(1, d[m] - 1) }))}
                      className="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 text-zinc-400 text-xs font-bold"
                    >−</button>
                    <span className="text-xs font-bold text-zinc-200 w-6 text-center">{durations[m]}</span>
                    <button
                      onClick={() => setDurations(d => ({ ...d, [m]: Math.min(60, d[m] + 1) }))}
                      className="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 text-zinc-400 text-xs font-bold"
                    >+</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Timer */}
          <div className="p-5 flex flex-col items-center gap-4">
            {/* Progress ring */}
            <div className="relative w-32 h-32">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                <circle
                  cx="60" cy="60" r="52" fill="none"
                  stroke={cfg.color}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - progress)}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-mono font-extrabold text-zinc-100 tracking-tight">{mm}:{ss}</span>
                <span className="text-[9px] text-zinc-500 font-semibold mt-0.5">{cfg.label.toUpperCase()}</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3">
              <button
                onClick={reset}
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-200 flex items-center justify-center transition-all"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={toggle}
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white transition-all active:scale-95 shadow-lg font-bold text-lg"
                style={{ background: `linear-gradient(135deg, ${cfg.color}, ${cfg.color}bb)`, boxShadow: `0 8px 24px ${cfg.color}40` }}
              >
                {running ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
              </button>
              <button
                onClick={() => {
                  const modes: Mode[] = ['work', 'break', 'longbreak'];
                  const next = modes[(modes.indexOf(mode) + 1) % modes.length];
                  switchMode(next);
                }}
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-200 flex items-center justify-center transition-all text-[10px] font-bold"
                title="Следующий режим"
              >
                →
              </button>
            </div>

            {/* Mode switcher */}
            <div className="flex gap-1.5 w-full">
              {(['work', 'break', 'longbreak'] as Mode[]).map(m => (
                <button
                  key={m}
                  onClick={() => switchMode(m)}
                  className={`flex-1 py-1.5 rounded-xl text-[9px] font-bold transition-all ${
                    mode === m
                      ? 'text-white'
                      : 'bg-white/5 text-zinc-500 hover:text-zinc-300 hover:bg-white/10'
                  }`}
                  style={mode === m ? { background: `${MODE_CONFIG[m].color}30`, color: MODE_CONFIG[m].color, border: `1px solid ${MODE_CONFIG[m].color}40` } : {}}
                >
                  {m === 'work' ? '🍅 Фокус' : m === 'break' ? '☕ Пауза' : '🛋 Отдых'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
