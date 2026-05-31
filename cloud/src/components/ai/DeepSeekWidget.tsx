'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot, X, Send, Loader2, ChevronDown, Trash2, Sparkles,
  Search, FileText, Plus, Zap, Brain, MousePointer2,
  Check, Copy, Globe
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { supabase } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
  actions?: ActionResult[];
}

interface ActionResult {
  type: 'search' | 'create_doc' | 'create_task' | 'agent_spawn';
  label: string;
  result?: string;
}

// Global AI cursor state
let aiCursorListeners: ((state: AICursorState | null) => void)[] = [];
export function setAICursor(state: AICursorState | null) {
  aiCursorListeners.forEach(fn => fn(state));
}

interface AICursorState {
  x: number;
  y: number;
  label?: string;
  typing?: string;
}

export function AICursorOverlay() {
  const [cursor, setCursor] = useState<AICursorState | null>(null);

  useEffect(() => {
    const fn = (state: AICursorState | null) => setCursor(state);
    aiCursorListeners.push(fn);
    return () => { aiCursorListeners = aiCursorListeners.filter(f => f !== fn); };
  }, []);

  if (!cursor) return null;

  return (
    <div
      className="fixed z-[9999] pointer-events-none transition-all duration-500 ease-out"
      style={{ left: cursor.x, top: cursor.y, transform: 'translate(-4px, -4px)' }}
    >
      {/* Cursor triangle */}
      <svg width="20" height="20" viewBox="0 0 20 20" className="drop-shadow-lg">
        <path d="M2 2 L2 16 L6 12 L10 18 L12 17 L8 11 L14 11 Z" fill="#7c3aed" stroke="#a78bfa" strokeWidth="1" />
      </svg>
      {/* Bot badge */}
      <div className="absolute -top-6 left-4 bg-violet-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 whitespace-nowrap shadow-lg shadow-violet-900/40">
        <Bot className="w-2.5 h-2.5" />
        AI агент
      </div>
      {/* Typing indicator */}
      {cursor.typing && (
        <div className="absolute top-5 left-4 bg-[#0e0f14] border border-violet-500/30 text-violet-300 text-[10px] px-2 py-1 rounded-lg max-w-[200px] shadow-xl">
          <span className="animate-pulse">{cursor.typing}</span>
        </div>
      )}
    </div>
  );
}

export default function DeepSeekWidget() {
  const { profile } = useAuthStore();
  const { activeWorkspace, createDocument } = useWorkspaceStore();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [subAgents, setSubAgents] = useState<{ id: string; name: string; status: 'running' | 'done' }[]>([]);
  const [copied, setCopied] = useState<number | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);

  // Load persistent memory
  useEffect(() => {
    if (!open || historyLoaded || !profile?.id || !activeWorkspace?.id) return;
    setHistoryLoaded(true);
    fetch(`/api/agent?userId=${profile.id}&workspaceId=${activeWorkspace.id}`)
      .then(r => r.json())
      .then(data => {
        if (data.messages?.length > 0) {
          setMessages(data.messages.slice(-30));
        }
      })
      .catch(() => {});
  }, [open, historyLoaded, profile?.id, activeWorkspace?.id]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 100);
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Animate AI cursor to a position
  const animateCursor = useCallback(async (steps: { x: number; y: number; label?: string; typing?: string; delay?: number }[]) => {
    for (const step of steps) {
      setAICursor({ x: step.x, y: step.y, label: step.label, typing: step.typing });
      await new Promise(r => setTimeout(r, step.delay ?? 600));
    }
    await new Promise(r => setTimeout(r, 400));
    setAICursor(null);
  }, []);

  // Execute AI action
  const executeAction = useCallback(async (action: string, params: Record<string, string>) => {
    if (action === 'CREATE_DOC' && profile && activeWorkspace) {
      const title = params.title || 'Заметка от AI';
      const content = params.content || '';

      // Animate cursor to sidebar Docs link
      const docsLink = document.querySelector('[href="/docs"]');
      const mainArea = document.querySelector('main');
      const docsRect = docsLink?.getBoundingClientRect();
      const mainRect = mainArea?.getBoundingClientRect();

      await animateCursor([
        { x: window.innerWidth - 90, y: window.innerHeight - 80, label: 'Начинаю работу', delay: 400 },
        ...(docsRect ? [{ x: docsRect.left + docsRect.width / 2, y: docsRect.top + docsRect.height / 2, label: 'Открываю Документы', delay: 700 }] : []),
        ...(mainRect ? [{ x: mainRect.left + mainRect.width / 2, y: mainRect.top + 150, typing: `Создаю: "${title}"`, delay: 800 }] : []),
      ]);

      // Actually create the document
      try {
        await createDocument(title, content, activeWorkspace.id, profile.id);
        router.push('/docs');
        return `✅ Создан документ **"${title}"** в разделе Документы`;
      } catch {
        return `❌ Не удалось создать документ`;
      }
    }

    if (action === 'MOVE_CARD' && activeWorkspace) {
      const cardTitle = params.title || '';
      const targetColName = params.column || '';
      if (!cardTitle || !targetColName) return `❌ Укажи название задачи и целевую колонку`;

      try {
        const [colRes, cardRes] = await Promise.all([
          supabase.from('kanban_columns').select('*').eq('workspace_id', activeWorkspace.id),
          supabase.from('kanban_cards').select('*').eq('workspace_id', activeWorkspace.id),
        ]);
        const columns = colRes.data || [];
        const cards = cardRes.data || [];

        const targetCol = columns.find((c: any) =>
          c.name.toLowerCase().includes(targetColName.toLowerCase()) ||
          targetColName.toLowerCase().includes(c.name.toLowerCase())
        );
        if (!targetCol) return `❌ Колонка "${targetColName}" не найдена на доске`;

        const card = cards.find((c: any) =>
          c.title.toLowerCase().includes(cardTitle.toLowerCase()) ||
          cardTitle.toLowerCase().includes(c.title.toLowerCase())
        );
        if (!card) return `❌ Задача "${cardTitle}" не найдена`;

        const colCards = cards.filter((c: any) => c.column_id === targetCol.id);

        const kanbanLink = document.querySelector('[href="/kanban"]');
        const kanbanRect = kanbanLink?.getBoundingClientRect();
        await animateCursor([
          { x: window.innerWidth / 2, y: window.innerHeight / 2, label: `Перемещаю: "${card.title}"`, delay: 500 },
          ...(kanbanRect ? [{ x: kanbanRect.left + kanbanRect.width / 2, y: kanbanRect.top + kanbanRect.height / 2, label: `→ ${targetCol.name}`, delay: 700 }] : []),
        ]);

        await supabase.from('kanban_cards').update({
          column_id: targetCol.id,
          position: colCards.length,
        }).eq('id', card.id);

        return `✅ Задача **"${card.title}"** перемещена в колонку **"${targetCol.name}"**`;
      } catch {
        return `❌ Не удалось переместить задачу`;
      }
    }

    if (action === 'CREATE_CARD' && activeWorkspace) {
      const cardTitle = params.title || 'Новая задача';
      const targetColName = params.column || '';
      const priority = (params.priority || 'medium') as 'low' | 'medium' | 'high';
      const description = params.description || '';
      const assignedTo = params.assigned || '';

      try {
        const colRes = await supabase.from('kanban_columns').select('*').eq('workspace_id', activeWorkspace.id).order('position');
        const columns = colRes.data || [];

        let targetCol = targetColName
          ? columns.find((c: any) =>
              c.name.toLowerCase().includes(targetColName.toLowerCase()) ||
              targetColName.toLowerCase().includes(c.name.toLowerCase())
            )
          : columns[0];

        if (!targetCol && columns.length > 0) targetCol = columns[0];
        if (!targetCol) return `❌ На доске нет колонок. Сначала создай колонку.`;

        const cardRes = await supabase.from('kanban_cards').select('id').eq('column_id', targetCol.id);
        const position = (cardRes.data || []).length;

        const kanbanLink = document.querySelector('[href="/kanban"]');
        const kanbanRect = kanbanLink?.getBoundingClientRect();
        await animateCursor([
          { x: window.innerWidth / 2, y: window.innerHeight / 2, label: `Создаю задачу`, delay: 400 },
          ...(kanbanRect ? [{ x: kanbanRect.left + kanbanRect.width / 2, y: kanbanRect.top + kanbanRect.height / 2, typing: `"${cardTitle}"`, delay: 800 }] : []),
        ]);

        await supabase.from('kanban_cards').insert({
          title: cardTitle,
          description,
          column_id: targetCol.id,
          workspace_id: activeWorkspace.id,
          position,
          priority,
          assigned_to: assignedTo,
          created_by: profile?.id || 'ai',
        });

        return `✅ Задача **"${cardTitle}"** создана в колонке **"${targetCol.name}"** [${priority}]`;
      } catch {
        return `❌ Не удалось создать задачу`;
      }
    }

    if (action === 'SPAWN_AGENT' && activeWorkspace) {
      const agentName = params.name || 'Субагент';
      const agentTask = params.task || '';
      const agentId = Date.now().toString(36);

      setSubAgents(prev => [...prev, { id: agentId, name: agentName, status: 'running' }]);

      // Run the sub-agent as a cron task
      try {
        const createRes = await fetch('/api/cron', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create',
            name: `🤖 ${agentName}`,
            description: agentTask,
            prompt: agentTask,
            schedule: 'once',
            workspaceId: activeWorkspace.id,
            userId: profile?.id || 'system',
          }),
        });
        const createData = await createRes.json();
        if (createData.job?.id) {
          await fetch('/api/cron', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'run', jobId: createData.job.id }),
          });
        }
        setSubAgents(prev => prev.map(a => a.id === agentId ? { ...a, status: 'done' } : a));
        return `✅ Субагент **"${agentName}"** завершил задачу`;
      } catch {
        setSubAgents(prev => prev.map(a => a.id === agentId ? { ...a, status: 'done' } : a));
        return `❌ Субагент не смог выполнить задачу`;
      }
    }

    return null;
  }, [profile, activeWorkspace, createDocument, router, animateCursor]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading || !profile?.id || !activeWorkspace?.id) return;

    const userMsg: Message = { role: 'user', content: text, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: profile.id,
          workspaceId: activeWorkspace.id,
          message: text,
        }),
      });
      const data = await res.json();
      let reply: string = data.reply || `Ошибка: ${data.error ?? 'Нет ответа'}`;

      // Parse action tags
      const actionResults: ActionResult[] = [];
      const actionRegex = /\[ACTION:(\w+)(?:\s+([^\]]*))?\]/gi;
      let match;

      while ((match = actionRegex.exec(reply)) !== null) {
        const actionType = match[1].toUpperCase();
        const paramsStr = match[2] || '';
        const params: Record<string, string> = {};
        paramsStr.replace(/(\w+)="([^"]+)"/g, (_, k, v) => { params[k] = v; return ''; });

        const result = await executeAction(actionType, params);
        if (result) {
          actionResults.push({ type: actionType.toLowerCase() as any, label: params.title || params.name || actionType, result });
        }
      }

      // Clean action tags from reply
      reply = reply.replace(/\[ACTION:[^\]]+\]/gi, '').trim();

      const assistantMsg: Message = {
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
        actions: actionResults.length > 0 ? actionResults : undefined,
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Ошибка соединения с AI агентом.',
        timestamp: new Date().toISOString(),
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (!profile?.id || !activeWorkspace?.id) return;
    setMessages([]);
    setHistoryLoaded(false);
    await fetch('/api/agent', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: profile.id, workspaceId: activeWorkspace.id }),
    }).catch(() => {});
  };

  const handleCopy = (text: string, idx: number) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      try {
        const el = document.createElement('textarea');
        el.value = text;
        el.style.cssText = 'position:fixed;left:-9999px;opacity:0';
        document.body.appendChild(el);
        el.focus(); el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      } catch {}
    }
    setCopied(idx);
    setTimeout(() => setCopied(null), 1500);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const suggestions = [
    { icon: <FileText className="w-3 h-3" />, text: 'Создай заметку с идеями' },
    { icon: <Globe className="w-3 h-3" />, text: 'Найди последние новости об ИИ' },
    { icon: <Brain className="w-3 h-3" />, text: 'Проанализируй тренды 2025' },
  ];

  const userMessages = messages.filter(m => m.role !== 'system');

  return (
    <>
      {/* Floating toggle */}
      <button
        onClick={() => setOpen(v => !v)}
        title="AI Агент (DeepSeek)"
        className={`fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 w-12 h-12 rounded-full shadow-2xl flex items-center justify-center transition-all active:scale-90 ${open ? 'bg-zinc-800 text-zinc-300' : 'bg-gradient-to-br from-violet-600 to-indigo-700 text-white shadow-violet-500/40 hover:shadow-violet-500/60 hover:scale-105'}`}
      >
        {open ? <ChevronDown className="w-5 h-5" /> : (
          <div className="relative">
            <Bot className="w-5 h-5" />
            {/* Memory indicator dot */}
            {userMessages.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 border border-zinc-800 animate-pulse" />
            )}
          </div>
        )}
      </button>

      {open && (
        <div
          ref={widgetRef}
          className="fixed bottom-[148px] sm:bottom-[80px] right-4 sm:right-6 z-50 w-[calc(100vw-32px)] sm:w-[380px] max-h-[60vh] sm:max-h-[580px] flex flex-col rounded-2xl border border-white/10 bg-[#0c0d10]/97 backdrop-blur-xl shadow-2xl shadow-black/60 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-gradient-to-r from-violet-600/10 to-indigo-600/5 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-violet-900/40">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-xs font-bold text-zinc-100">DeepSeek AI Агент</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <p className="text-[9px] text-zinc-400">
                    {userMessages.length > 0 ? `${userMessages.length} сообщений в памяти` : 'Готов к работе'}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex gap-1">
              {userMessages.length > 0 && (
                <button onClick={handleClear} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-red-400 transition-colors" title="Очистить память">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300 transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Sub-agents banner */}
          {subAgents.filter(a => a.status === 'running').length > 0 && (
            <div className="px-3 py-2 bg-violet-600/10 border-b border-violet-500/20 flex items-center gap-2 text-xs text-violet-300">
              <Zap className="w-3 h-3 animate-pulse" />
              <span>{subAgents.filter(a => a.status === 'running').length} субагент{subAgents.filter(a => a.status === 'running').length > 1 ? 'а' : ''} работает...</span>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 min-h-0">
            {userMessages.length === 0 && (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600/20 to-indigo-600/20 border border-violet-500/20 flex items-center justify-center">
                  <Brain className="w-7 h-7 text-violet-400" />
                </div>
                <div>
                  <p className="text-xs font-bold text-zinc-300 mb-1">AI Агент с памятью</p>
                  <p className="text-[10px] text-zinc-600 max-w-[230px] leading-relaxed">
                    Я помню всю историю наших разговоров. Могу искать информацию, создавать заметки и запускать субагентов.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 w-full px-2">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => { setInput(s.text); setTimeout(() => inputRef.current?.focus(), 50); }}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/5 hover:border-violet-500/30 hover:bg-violet-600/5 text-[10px] text-zinc-400 hover:text-zinc-200 transition-all text-left"
                    >
                      <span className="text-violet-400">{s.icon}</span>
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {userMessages.map((m, i) => (
              <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'} group`}>
                {m.role === 'assistant' && (
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-600/30 to-indigo-600/30 border border-violet-500/20 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3 h-3 text-violet-400" />
                  </div>
                )}
                <div className="flex flex-col gap-1 max-w-[84%]">
                  <div
                    className={`px-3 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                      m.role === 'user'
                        ? 'bg-violet-600 text-white rounded-br-sm'
                        : 'bg-white/5 border border-white/8 text-zinc-200 rounded-bl-sm'
                    }`}
                  >
                    {m.content}
                  </div>

                  {/* Action results */}
                  {m.actions && m.actions.length > 0 && (
                    <div className="flex flex-col gap-1 mt-1">
                      {m.actions.map((act, ai) => (
                        <div key={ai} className="flex items-center gap-1.5 text-[9px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2 py-1">
                          <Check className="w-2.5 h-2.5" />
                          <span>{act.result}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Copy button for assistant messages */}
                  {m.role === 'assistant' && m.content && (
                    <button
                      onClick={() => handleCopy(m.content, i)}
                      className="self-start opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[9px] text-zinc-600 hover:text-zinc-300 px-1"
                    >
                      {copied === i ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                      {copied === i ? 'Скопировано' : 'Копировать'}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-2 justify-start">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-600/30 to-indigo-600/30 border border-violet-500/20 flex items-center justify-center shrink-0">
                  <Bot className="w-3 h-3 text-violet-400" />
                </div>
                <div className="bg-white/5 border border-white/8 px-3 py-2 rounded-2xl rounded-bl-sm flex items-center gap-2">
                  <Loader2 className="w-3 h-3 text-violet-400 animate-spin" />
                  <span className="text-[10px] text-zinc-500">Думаю...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-white/5 shrink-0">
            <div className="flex gap-2 items-end bg-white/5 border border-white/8 rounded-xl px-3 py-2 focus-within:border-violet-500/40 transition-colors">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Задай вопрос или дай задание... (Enter)"
                rows={1}
                className="flex-1 bg-transparent resize-none outline-none text-xs text-zinc-200 placeholder:text-zinc-600 max-h-24 leading-relaxed"
                style={{ minHeight: '20px' }}
              />
              <button
                onClick={send}
                disabled={!input.trim() || loading}
                className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all active:scale-90 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[9px] text-zinc-700 mt-1 text-center">
              Shift+Enter — перенос · память сохраняется между сессиями
            </p>
          </div>
        </div>
      )}
    </>
  );
}
