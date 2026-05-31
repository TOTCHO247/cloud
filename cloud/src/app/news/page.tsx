'use client';

import React, { useState, useEffect, useCallback } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import {
  Newspaper, RefreshCw, ExternalLink, Sparkles, TrendingUp,
  MessageSquare, Clock, Bot, Zap, Globe, Plus, Trash2, Play,
  ChevronDown, ChevronUp, AlertCircle, CheckCircle2
} from 'lucide-react';

export default function NewsPage() {
  return (
    <WorkspaceShell>
      <NewsContent />
    </WorkspaceShell>
  );
}

function NewsContent() {
  const [newsEntries, setNewsEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [filter, setFilter] = useState<'all' | 'ai' | 'tech'>('all');
  const [expandedSummary, setExpandedSummary] = useState(true);

  // Cron state
  const [cronJobs, setCronJobs] = useState<any[]>([]);
  const [cronLoading, setCronLoading] = useState(false);

  const loadNews = useCallback(async () => {
    try {
      const res = await fetch('/api/news');
      const data = await res.json();
      setNewsEntries(data.news || []);
    } catch {}
    setLoading(false);
  }, []);

  const loadCronJobs = useCallback(async () => {
    try {
      const res = await fetch('/api/cron');
      const data = await res.json();
      const newsJobs = (data.jobs || []).filter((j: any) => j.name?.includes('Новости') || j.name?.includes('news'));
      setCronJobs(newsJobs);
    } catch {}
  }, []);

  useEffect(() => {
    loadNews();
    loadCronJobs();
    const id = setInterval(loadNews, 10000);
    return () => clearInterval(id);
  }, [loadNews, loadCronJobs]);

  const handleFetchNow = async () => {
    setFetching(true);
    try {
      await fetch('/api/news', { method: 'POST' });
      await loadNews();
    } catch {}
    setFetching(false);
  };

  const handleCreateNewsCron = async () => {
    setCronLoading(true);
    try {
      await fetch('/api/cron', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: '📰 Новости ИИ (5:00 утра)',
          description: 'Автоматический сбор последних новостей об ИИ через DuckDuckGo и Hacker News каждый день в 5:00',
          prompt: 'Собери и сохрани последние новости об искусственном интеллекте, машинном обучении и технологиях. Используй Hacker News и DuckDuckGo.',
          schedule: 'daily',
          workspaceId: 'default',
          userId: 'system',
        }),
      });
      await loadCronJobs();
    } catch {}
    setCronLoading(false);
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      await fetch('/api/news', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      await loadNews();
    } catch {}
  };

  const latest = newsEntries[0] || null;
  const allItems = (latest?.items || []).filter((item: any) =>
    filter === 'all' || item.category === filter
  );

  return (
    <div className="p-3 sm:p-6 flex flex-col gap-5 sm:gap-6 min-h-[calc(100vh-64px)] text-left">

      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-500/20 flex items-center justify-center">
              <Newspaper className="w-4 h-4 text-blue-400" />
            </div>
            Новости ИИ и технологий
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Автоматический дайджест через DuckDuckGo и Hacker News
            {latest && (
              <span className="ml-2 text-zinc-600">
                · обновлено {new Date(latest.fetched_at).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
              </span>
            )}
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            onClick={handleFetchNow}
            disabled={fetching}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${fetching ? 'animate-spin' : ''}`} />
            {fetching ? 'Загрузка...' : 'Обновить сейчас'}
          </button>
        </div>
      </div>

      {/* AI Summary */}
      {latest?.ai_summary && (
        <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-600/5 to-indigo-600/5 p-4 sm:p-5">
          <div
            className="flex items-center justify-between cursor-pointer select-none"
            onClick={() => setExpandedSummary(!expandedSummary)}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-xs font-bold text-violet-300">Дайджест от DeepSeek AI</span>
            </div>
            {expandedSummary ? <ChevronUp className="w-4 h-4 text-zinc-500" /> : <ChevronDown className="w-4 h-4 text-zinc-500" />}
          </div>
          {expandedSummary && (
            <p className="mt-3 text-sm text-zinc-300 leading-relaxed pl-9">{latest.ai_summary}</p>
          )}
        </div>
      )}

      {/* Cron setup */}
      <div className="rounded-2xl border border-white/5 bg-[#0a0b0d]/50 p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bot className="w-4 h-4 text-violet-400 shrink-0" />
            <div>
              <p className="text-xs font-bold text-zinc-300">Автоматический сбор новостей</p>
              <p className="text-[10px] text-zinc-600">Cron-задача для AI агента — запускается каждый день в 5:00</p>
            </div>
          </div>
          {cronJobs.length === 0 ? (
            <button
              onClick={handleCreateNewsCron}
              disabled={cronLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-violet-500/30 bg-violet-600/10 text-violet-400 text-xs font-semibold hover:bg-violet-600/20 transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {cronLoading ? 'Создание...' : 'Настроить Cron'}
            </button>
          ) : (
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Cron активен ({cronJobs[0].schedule})</span>
            </div>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      {allItems.length > 0 && (
        <div className="flex items-center gap-2">
          {(['all', 'ai', 'tech'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${filter === f ? 'bg-violet-600 text-white' : 'bg-white/5 text-zinc-400 hover:bg-white/10'}`}
            >
              {f === 'all' ? 'Все' : f === 'ai' ? '🤖 ИИ' : '💻 Технологии'}
              <span className="ml-1.5 opacity-60">
                {f === 'all' ? (latest?.items?.length || 0) :
                  (latest?.items || []).filter((i: any) => i.category === f).length}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* News grid */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center gap-3 text-zinc-500 text-sm py-20">
          <RefreshCw className="w-5 h-5 animate-spin text-violet-400" />
          <span>Загрузка новостей...</span>
        </div>
      ) : newsEntries.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-5 py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-white/5 flex items-center justify-center">
            <Newspaper className="w-7 h-7 text-zinc-600" />
          </div>
          <div>
            <p className="font-bold text-zinc-400">Новостей пока нет</p>
            <p className="text-xs text-zinc-600 mt-1">Нажмите «Обновить сейчас» чтобы загрузить первый дайджест</p>
          </div>
          <button
            onClick={handleFetchNow}
            disabled={fetching}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
          >
            {fetching ? 'Загрузка...' : 'Загрузить новости'}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Previous entries selector */}
          {newsEntries.length > 1 && (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Clock className="w-3.5 h-3.5" />
              <span>Архив: {newsEntries.length - 1} предыдущих дайджестов</span>
            </div>
          )}

          {/* Items grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allItems.map((item: any, i: number) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group p-4 rounded-2xl border border-white/5 bg-[#0a0b0d]/50 hover:bg-white/5 hover:border-white/10 transition-all flex flex-col gap-3 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[9px] font-mono text-zinc-700">#{String(i + 1).padStart(2, '0')}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border ${
                      item.category === 'ai'
                        ? 'text-violet-400 bg-violet-500/10 border-violet-500/20'
                        : 'text-blue-400 bg-blue-500/10 border-blue-500/20'
                    }`}>
                      {item.category === 'ai' ? '🤖 ИИ' : '💻 Техно'}
                    </span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-zinc-600 group-hover:text-violet-400 transition-colors shrink-0 mt-0.5" />
                </div>

                <p className="text-sm font-semibold text-zinc-200 leading-snug group-hover:text-white transition-colors line-clamp-2">
                  {item.title}
                </p>

                <div className="flex items-center gap-3 mt-auto">
                  <span className="text-[10px] text-zinc-500 font-medium flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    {item.source}
                  </span>
                  {item.score > 0 && (
                    <span className="text-[10px] text-amber-500 font-bold flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />
                      {item.score}
                    </span>
                  )}
                  {item.comments > 0 && (
                    <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" />
                      {item.comments}
                    </span>
                  )}
                </div>
              </a>
            ))}
          </div>

          {/* Delete old entry */}
          {newsEntries.length > 1 && (
            <button
              onClick={() => handleDeleteEntry(newsEntries[newsEntries.length - 1].id)}
              className="self-start mt-2 flex items-center gap-1.5 text-[10px] text-zinc-600 hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              Удалить старейший дайджест
            </button>
          )}
        </div>
      )}
    </div>
  );
}
