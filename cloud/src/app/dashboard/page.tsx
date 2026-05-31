'use client';

import React, { useState, useEffect } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import HabitTracker from '@/components/dashboard/HabitTracker';
import StickyNotes from '@/components/dashboard/StickyNotes';
import GoalsWidget from '@/components/dashboard/GoalsWidget';
import {
  FileText,
  Folder,
  Clock,
  HardDrive,
  Users,
  TrendingUp,
  Star,
  Activity,
  ArrowRight,
  FileText as NoteIcon,
  Video,
  Image as ImageIcon,
  Flame,
  CheckCircle2,
  Cloud,
  Sun,
  CloudRain,
  CloudSnow,
  Zap
} from 'lucide-react';
import Link from 'next/link';
import { usePolling } from '@/hooks/usePolling';
import { supabase } from '@/lib/supabase/client';

export default function DashboardPage() {
  return (
    <WorkspaceShell>
      <DashboardContent />
    </WorkspaceShell>
  );
}

interface WeatherData {
  temp: number;
  code: number;
}

function getWeatherIcon(code: number) {
  if (code === 0) return <Sun className="w-5 h-5 text-amber-400" />;
  if (code <= 3) return <Cloud className="w-5 h-5 text-zinc-400" />;
  if (code <= 67) return <CloudRain className="w-5 h-5 text-blue-400" />;
  if (code <= 77) return <CloudSnow className="w-5 h-5 text-sky-300" />;
  return <Zap className="w-5 h-5 text-yellow-400" />;
}

function getWeatherLabel(code: number) {
  if (code === 0) return 'Ясно';
  if (code <= 3) return 'Облачно';
  if (code <= 45) return 'Туман';
  if (code <= 67) return 'Дождь';
  if (code <= 77) return 'Снег';
  return 'Гроза';
}

function DashboardContent() {
  const { profile } = useAuthStore();
  const {
    files,
    folders,
    documents,
    activityLogs,
    activeWorkspace,
    loadWorkspaceData,
    setActiveFolderId,
    setPreviewFile
  } = useWorkspaceStore();
  const { activeUsers } = usePresenceStore();

  const [kanbanCards, setKanbanCards] = useState<any[]>([]);
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
    if (activeWorkspace) loadWorkspaceData(activeWorkspace.id);
  }, [activeWorkspace, loadWorkspaceData]);

  // Weather via open-meteo (free, no API key)
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const { latitude, longitude } = pos.coords;
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`
        );
        const data = await res.json();
        setWeather({
          temp: Math.round(data.current.temperature_2m),
          code: data.current.weather_code,
        });
      } catch {}
    }, () => {});
  }, []);

  const fetchKanban = (wsId: string) =>
    supabase.from('kanban_cards').select('id,priority,due_date,title,column_id')
      .eq('workspace_id', wsId)
      .then(({ data }: { data: any[] | null }) => setKanbanCards(data || []));

  useEffect(() => {
    if (!activeWorkspace) return;
    fetchKanban(activeWorkspace.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace]);

  usePolling(() => {
    if (activeWorkspace) {
      loadWorkspaceData(activeWorkspace.id);
      fetchKanban(activeWorkspace.id);
    }
  }, 5000, !!activeWorkspace);

  const activeMembersList = Object.values(activeUsers);

  const nonDeletedFiles = files.filter(f => !f.is_deleted);
  const totalStorage = nonDeletedFiles.reduce((acc, f) => acc + f.size, 0);
  const storageLimit = 10 * 1024 * 1024 * 1024;
  const storagePercent = Math.min(Math.round((totalStorage / storageLimit) * 100), 100);
  const starredFiles = nonDeletedFiles.filter(f => f.is_favorite);
  const recentFiles = [...nonDeletedFiles]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4);
  const pinnedFolders = folders.filter(f => f.is_pinned).slice(0, 3);

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Байт';
    const k = 1024;
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getFileIcon = (mime: string) => {
    if (mime.startsWith('image/')) return <ImageIcon className="w-4 h-4 text-pink-400" />;
    if (mime.startsWith('video/')) return <Video className="w-4 h-4 text-rose-400" />;
    return <FileText className="w-4 h-4 text-zinc-400" />;
  };

  const getPluralFiles = (count: number) => {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return 'файл';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'файла';
    return 'файлов';
  };

  const urgentCards = kanbanCards.filter(c => c.priority === 'high');

  return (
    <div className="p-3 sm:p-6 flex flex-col gap-5 sm:gap-8 text-left relative">

      {/* Aurora animated background glow */}
      <div className="absolute inset-0 aurora-bg opacity-60 pointer-events-none" />
      <div className="relative z-10 flex flex-col gap-5 sm:gap-8">

        {/* Welcome + Weather */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight bg-gradient-to-r from-zinc-100 to-zinc-400 bg-clip-text text-transparent">
              С возвращением, {profile?.full_name?.split(' ')[0] || 'Пользователь'}!
            </h2>
            <p className="text-xs text-zinc-500 mt-1 hidden sm:block">
              Сводка активности файлов и метрик совместной работы в вашем пространстве.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Weather widget */}
            {weather && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/5 bg-white/5 backdrop-blur-sm">
                {getWeatherIcon(weather.code)}
                <div className="text-left">
                  <span className="text-sm font-bold text-zinc-200">{weather.temp}°C</span>
                  <p className="text-[9px] text-zinc-500 leading-none mt-0.5">{getWeatherLabel(weather.code)}</p>
                </div>
              </div>
            )}
            <span className="text-[10px] font-mono border border-white/5 bg-white/5 rounded-lg px-2.5 py-1.5 text-zinc-500 capitalize">
              <span className="hidden sm:inline">{new Date().toLocaleDateString('ru-RU', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              <span className="sm:hidden">{new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</span>
            </span>
          </div>
        </div>

        {/* QUICK STATS CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          {/* Storage Quota */}
          <div className="p-3 sm:p-5 rounded-2xl border border-white/5 bg-[#0a0b0d]/80 flex flex-col gap-2 sm:gap-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">Занято места</span>
              <HardDrive className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold">{formatSize(totalStorage)}</h3>
              <p className="text-[10px] text-zinc-500 mt-0.5">из лимита {formatSize(storageLimit)}</p>
            </div>
            <div className="w-full bg-zinc-800 rounded-full h-1 mt-1 overflow-hidden">
              <div className="bg-gradient-to-r from-violet-500 to-fuchsia-500 h-1 rounded-full" style={{ width: `${storagePercent}%` }} />
            </div>
          </div>

          {/* Active Collaborators */}
          <div className="p-3 sm:p-5 rounded-2xl border border-white/5 bg-[#0a0b0d]/80 flex flex-col gap-2 sm:gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">Участники онлайн</span>
              <Users className="w-4 h-4 text-fuchsia-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold">{activeMembersList.length + 1} в сети</h3>
              <p className="text-[10px] text-zinc-500 mt-0.5">включая совместные курсоры</p>
            </div>
            <div className="flex -space-x-1.5 mt-1 overflow-hidden">
              <div className="w-5 h-5 rounded-full bg-zinc-800 border border-zinc-950 flex items-center justify-center text-[8px] font-bold text-violet-400">
                {profile?.full_name?.charAt(0).toUpperCase() || 'П'}
              </div>
              {activeMembersList.map(member => (
                <div key={member.user_id} className="w-5 h-5 rounded-full border border-zinc-950 overflow-hidden" style={{ backgroundColor: member.color }}>
                  {member.avatar_url
                    ? <img src={member.avatar_url} alt="" className="w-full h-full object-cover" />
                    : <span className="w-full h-full flex items-center justify-center text-[8px] text-white font-extrabold">{member.full_name?.charAt(0)}</span>
                  }
                </div>
              ))}
            </div>
          </div>

          {/* Active Files */}
          <div className="p-3 sm:p-5 rounded-2xl border border-white/5 bg-[#0a0b0d]/80 flex flex-col gap-2 sm:gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">Всего ресурсов</span>
              <HardDrive className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold">{nonDeletedFiles.length} {getPluralFiles(nonDeletedFiles.length)}</h3>
              <p className="text-[10px] text-zinc-500 mt-0.5">сохранено во всех папках</p>
            </div>
            <span className="text-[9px] text-emerald-400 flex items-center gap-1 mt-1 font-bold">
              <TrendingUp className="w-3 h-3" />
              Автосохранение активно
            </span>
          </div>

          {/* Kanban stats */}
          <div className="p-3 sm:p-5 rounded-2xl border border-white/5 bg-[#0a0b0d]/80 flex flex-col gap-2 sm:gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">Задачи</span>
              <Flame className="w-4 h-4 text-red-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold">{kanbanCards.length} карточек</h3>
              <p className="text-[10px] text-zinc-500 mt-0.5">{urgentCards.length} срочных</p>
            </div>
            <Link href="/kanban" className="text-[9px] text-violet-400 flex items-center gap-1 mt-1 font-bold hover:text-violet-300 transition-colors">
              <CheckCircle2 className="w-3 h-3" />
              Открыть доску
            </Link>
          </div>
        </div>

        {/* Urgent Tasks strip */}
        {urgentCards.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-red-400" />
                Срочные задачи
              </span>
              <Link href="/kanban" className="text-[10px] font-bold text-violet-400 hover:text-violet-300 flex items-center gap-1">
                Доска задач <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 snap-x">
              {urgentCards.slice(0, 6).map(card => {
                const due = card.due_date ? new Date(card.due_date) : null;
                const isOverdue = due && due < new Date(new Date().setHours(0,0,0,0));
                return (
                  <Link
                    key={card.id}
                    href="/kanban"
                    className="shrink-0 w-48 p-3 rounded-xl border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 transition-all flex flex-col gap-2 snap-start"
                  >
                    <div className="flex items-center gap-1.5">
                      <Flame className="w-3 h-3 text-red-400 shrink-0" />
                      <span className="text-[9px] font-bold text-red-400 uppercase">Высокий</span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-200 leading-snug line-clamp-2">{card.title}</p>
                    {due && (
                      <span className={`text-[9px] font-bold flex items-center gap-1 ${isOverdue ? 'text-red-400' : 'text-amber-400'}`}>
                        <Clock className="w-2.5 h-2.5" />
                        {isOverdue ? 'Просрочено' : due.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
                      </span>
                    )}
                  </Link>
                );
              })}
              <Link
                href="/kanban"
                className="shrink-0 w-36 p-3 rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center gap-1.5 text-zinc-600 hover:text-zinc-400 hover:border-white/20 transition-all snap-start"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-[10px] font-semibold">Все задачи</span>
              </Link>
            </div>
          </div>
        )}

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-8">

          {/* Left: Folders + Files + Docs */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            {pinnedFolders.length > 0 && (
              <div className="flex flex-col gap-3">
                <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider">Закреплённые папки</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {pinnedFolders.map(folder => (
                    <Link
                      key={folder.id}
                      href="/files"
                      onClick={() => setActiveFolderId(folder.id)}
                      className="p-4 rounded-xl border border-white/5 bg-[#0a0b0d]/60 hover:bg-white/5 flex items-center gap-3 transition-all"
                    >
                      <Folder className="w-5 h-5 text-violet-400 shrink-0" />
                      <span className="text-xs font-bold text-zinc-300 truncate">{folder.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Uploads */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider">Недавние файлы</span>
                <Link href="/files" className="text-[10px] font-bold text-violet-400 hover:text-violet-300 flex items-center gap-1">
                  Все файлы <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="border border-white/5 bg-[#0a0b0d]/50 rounded-xl overflow-hidden divide-y divide-white/5">
                {recentFiles.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-600 italic">Файлы ещё не загружены</div>
                ) : (
                  recentFiles.map(file => (
                    <div
                      key={file.id}
                      onClick={() => setPreviewFile(file)}
                      className="p-3.5 flex items-center justify-between hover:bg-white/5 cursor-pointer transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-zinc-900 border border-white/5">{getFileIcon(file.mime_type)}</div>
                        <div className="text-left min-w-0">
                          <p className="text-xs font-bold text-zinc-200 truncate pr-4">{file.name}</p>
                          <p className="text-[9px] text-zinc-500 mt-0.5">{(file.size / 1024).toFixed(0)} КБ • {new Date(file.created_at).toLocaleDateString('ru-RU')}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {file.is_favorite && <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />}
                        <span className="text-[9px] bg-white/5 px-2 py-0.5 rounded text-zinc-500 uppercase">{file.mime_type.split('/')[1] || 'ФАЙЛ'}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Docs */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider">Совместные документы</span>
                <Link href="/docs" className="text-[10px] font-bold text-violet-400 hover:text-violet-300 flex items-center gap-1">
                  Редактор заметок <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {documents.filter(d => !d.is_deleted).slice(0, 2).map(doc => (
                  <Link
                    key={doc.id}
                    href="/docs"
                    className="p-4 rounded-xl border border-white/5 bg-[#0a0b0d]/50 hover:bg-white/5 flex flex-col gap-3 text-left transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <NoteIcon className="w-5 h-5 text-violet-400" />
                      {doc.is_favorite && <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />}
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-zinc-200 truncate">{doc.title}</h5>
                      <p className="text-[10px] text-zinc-500 mt-1 leading-normal truncate">{doc.content.replace(/[#*`_-]/g, '')}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Widgets + Activity */}
          <div className="flex flex-col gap-5">
            {/* Habit Tracker */}
            <HabitTracker />

            {/* Goals/OKR */}
            <GoalsWidget />

            {/* Sticky Notes */}
            <StickyNotes />

            {/* Live Activity Feed */}
            <div className="flex flex-col gap-3">
              <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-violet-400" />
                Журнал активности
              </span>
              <div className="p-4 rounded-2xl border border-white/5 bg-[#0a0b0d]/80 max-h-[300px] overflow-y-auto flex flex-col gap-3">
                {activityLogs.length === 0 ? (
                  <div className="flex items-center justify-center text-xs text-zinc-600 italic py-6">Событий пока нет</div>
                ) : (
                  activityLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-3 text-xs text-left">
                      <div className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-[9px] font-extrabold text-zinc-400 shrink-0">
                        {log.action.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-zinc-300">
                          {log.action === 'upload' && 'Загружен файл'}
                          {log.action === 'delete' && 'Удалён файл'}
                          {log.action === 'comment' && 'Комментарий к'}
                          {log.action === 'create' && 'Создана папка'}
                          <span className="text-violet-400 block font-bold truncate mt-0.5">{log.entity_name}</span>
                        </p>
                        <span className="text-[8px] text-zinc-600 flex items-center gap-1 mt-1">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(log.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
