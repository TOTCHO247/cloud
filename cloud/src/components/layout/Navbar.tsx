'use client';

import React, { useState, useEffect } from 'react';
import {
  Menu,
  Bell,
  Search,
  UserPlus,
  ChevronRight,
  Check,
  Copy,
  X,
  FileText,
  MessageSquare,
  UploadCloud,
  CheckSquare,
  MousePointer2,
  MousePointer2Off
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';

interface NavbarProps {
  setMobileOpen: (open: boolean) => void;
  onSearchClick: () => void;
}

export default function Navbar({ setMobileOpen, onSearchClick }: NavbarProps) {
  const pathname = usePathname();
  const { profile } = useAuthStore();
  const { 
    activeWorkspace, 
    folders, 
    activeFolderId, 
    setActiveFolderId,
    notifications,
    loadWorkspaceData
  } = useWorkspaceStore();
  const { activeUsers, showOtherCursors, toggleShowCursors } = usePresenceStore();

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  // Generate invite link
  const getInviteLink = () => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/auth?invite=${activeWorkspace?.id || 'workspace-1'}`;
  };

  const handleCopyInvite = () => {
    const link = getInviteLink();
    if (typeof navigator !== 'undefined' && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(link).catch(() => {});
    } else {
      try {
        const el = document.createElement('textarea');
        el.value = link;
        el.style.cssText = 'position:fixed;left:-9999px;opacity:0';
        document.body.appendChild(el);
        el.focus(); el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      } catch {}
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Build Breadcrumbs
  const getBreadcrumbs = () => {
    const crumbs = [];
    crumbs.push({ id: null, name: activeWorkspace?.name || 'Пространство' });

    if (activeFolderId) {
      const folderChain = [];
      let currentFolder = folders.find(f => f.id === activeFolderId);
      while (currentFolder) {
        folderChain.unshift({ id: currentFolder.id, name: currentFolder.name });
        currentFolder = currentFolder.parent_id ? folders.find(f => f.id === currentFolder!.parent_id) : undefined;
      }
      crumbs.push(...folderChain);
    }
    return crumbs;
  };

  const breadcrumbs = getBreadcrumbs();
  const activeMembersList = Object.values(activeUsers);
  const unreadNotifications = notifications.filter(n => !n.is_read);

  // Clear unread notifications helper
  const handleClearNotifications = async () => {
    if (activeWorkspace) {
      await supabase.from('notifications').update({ is_read: true }).eq('workspace_id', activeWorkspace.id);
      await loadWorkspaceData(activeWorkspace.id);
    }
  };

  const getViewName = (view: string) => {
    if (view.includes('/dashboard')) return 'дашборд';
    if (view.includes('/files')) return 'файлы';
    if (view.includes('/docs')) return 'заметки';
    if (view.includes('/settings')) return 'настройки';
    return 'рабочая область';
  };

  return (
    <header className="h-16 border-b border-white/5 light-theme:border-black/5 bg-[#08090a]/80 backdrop-blur-md px-3 md:px-6 flex items-center justify-between relative z-10">

      {/* Left: Breadcrumbs & Toggle Sidebar */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        <button
          onClick={() => setMobileOpen(true)}
          className="md:hidden p-2 rounded-lg hover:bg-white/5 text-zinc-400 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1 text-xs font-semibold text-zinc-400 min-w-0 overflow-hidden">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.id || 'workspace'}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
              <button
                onClick={() => setActiveFolderId(crumb.id)}
                className={`truncate hover:text-zinc-200 transition-colors max-w-[100px] sm:max-w-[200px] ${idx === breadcrumbs.length - 1 ? 'text-zinc-200 font-bold' : ''}`}
              >
                {crumb.name}
              </button>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Right: Active Users, Search, Invites, Notifications */}
      <div className="flex items-center gap-1.5 sm:gap-2 md:gap-5 shrink-0">

        {/* Real-time users stack */}
        <div className="hidden sm:flex items-center gap-1">
          <div className="flex -space-x-1.5 mr-2">
            {/* Show current user profile */}
            <div
              className="w-7 h-7 rounded-full border border-[#08090a] bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-violet-400 ring-2 ring-violet-500/20 cursor-default"
              title="Вы (В сети)"
            >
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
              ) : (
                profile?.full_name?.charAt(0).toUpperCase() || 'П'
              )}
            </div>

            {/* Show other active members in workspace presence */}
            {activeMembersList.map((user) => (
              <div
                key={user.user_id}
                className="w-7 h-7 rounded-full border border-[#08090a] overflow-hidden relative group cursor-pointer ring-2"
                style={{ borderColor: user.color }}
              >
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-[10px] text-white" style={{ backgroundColor: user.color }}>
                    {user.full_name?.charAt(0) || 'К'}
                  </div>
                )}

                {/* Floating tooltip displaying name, page view location, typing indicator */}
                <div className="absolute top-full right-0 mt-2 p-2.5 rounded-lg bg-zinc-950 border border-white/10 text-[9px] font-bold text-zinc-300 hidden group-hover:block whitespace-nowrap shadow-xl z-20 text-left">
                  <p className="font-extrabold text-white">{user.full_name}</p>
                  <p className="text-zinc-500 mt-0.5 font-medium">Смотрит: {getViewName(user.current_view)}</p>
                  {user.is_typing && <p className="text-violet-400 animate-pulse mt-0.5">Пишет заметку...</p>}
                </div>
              </div>
            ))}
          </div>

          {activeMembersList.length > 0 && (
            <span className="hidden md:inline-flex text-[10px] font-extrabold text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 animate-pulse">
              +{activeMembersList.length} активных
            </span>
          )}

          {/* Cursor visibility toggle — per-user, affects only the local client */}
          <button
            onClick={toggleShowCursors}
            title={showOtherCursors ? 'Скрыть курсоры других' : 'Показать курсоры других'}
            className={`p-1.5 rounded-lg border transition-all ${showOtherCursors ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20' : 'border-white/5 bg-white/5 text-zinc-500 hover:text-zinc-300'}`}
          >
            {showOtherCursors ? <MousePointer2 className="w-3.5 h-3.5" /> : <MousePointer2Off className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Cmd+K Search trigger button */}
        <button 
          onClick={onSearchClick}
          className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 hover:border-white/10 text-zinc-400 hover:text-zinc-200 transition-all text-xs"
        >
          <Search className="w-3.5 h-3.5 text-zinc-500" />
          <span>Поиск...</span>
          <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-[9px] font-mono border border-white/5">Ctrl+K</kbd>
        </button>

        {/* Invite Member Button */}
        <button 
          onClick={() => setInviteModalOpen(true)}
          className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all shadow-lg shadow-violet-600/15"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Пригласить</span>
        </button>

        {/* Notifications Dropdown Trigger */}
        <div className="relative">
          <button 
            onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
            className="p-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-zinc-200 relative"
          >
            <Bell className="w-4.5 h-4.5" />
            {unreadNotifications.length > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-violet-500 border border-[#08090a] animate-pulse" />
            )}
          </button>

          {/* Notifications Panel */}
          {notifDropdownOpen && (
            <div className="absolute right-0 mt-2.5 w-[calc(100vw-32px)] sm:w-80 max-w-sm p-2.5 rounded-xl border border-white/10 bg-[#0e0f12]/95 backdrop-blur-md shadow-2xl z-30 flex flex-col gap-2">
              <div className="flex items-center justify-between px-1.5 pb-1.5 border-b border-white/5">
                <span className="text-[10px] uppercase font-bold text-zinc-500">Уведомления</span>
                {unreadNotifications.length > 0 && (
                  <button 
                    onClick={handleClearNotifications}
                    className="text-[9px] font-extrabold text-violet-400 hover:text-violet-300"
                  >
                    Очистить всё
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-1 max-h-[220px] overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-6 text-center text-xs text-zinc-600 italic">Нет уведомлений</div>
                ) : (
                  notifications.map(notif => (
                    <div 
                      key={notif.id} 
                      className={`p-2.5 rounded-lg flex items-start gap-2.5 text-xs text-left transition-all ${notif.is_read ? 'opacity-60' : 'bg-white/5 border border-white/5'}`}
                    >
                      <div className="mt-0.5">
                        {notif.type === 'comment' && <MessageSquare className="w-3.5 h-3.5 text-pink-400" />}
                        {notif.type === 'file_upload' && <UploadCloud className="w-3.5 h-3.5 text-blue-400" />}
                        {notif.type === 'invite' && <UserPlus className="w-3.5 h-3.5 text-violet-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-zinc-200 truncate leading-none">{notif.title}</p>
                        <p className="text-[10px] text-zinc-500 leading-snug mt-1">{notif.message}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Invite Member Glass Modal */}
      {inviteModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 z-50 p-4">
          <div className="w-full max-w-sm p-6 rounded-2xl glass-panel relative shadow-2xl flex flex-col gap-4">
            <button 
              onClick={() => setInviteModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col gap-1.5 text-left">
              <h3 className="font-bold text-lg text-zinc-100">Пригласить участника</h3>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Скопируйте ссылку-приглашение и отправьте её своим коллегам, чтобы они могли войти в рабочее пространство.
              </p>
            </div>

            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/5 border border-white/5">
              <input 
                type="text" 
                readOnly
                value={getInviteLink()} 
                className="flex-1 bg-transparent text-xs outline-none text-zinc-400 truncate select-all pl-1.5"
              />
              <button 
                onClick={handleCopyInvite}
                className="p-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-all shrink-0 active:scale-90"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button 
              onClick={() => setInviteModalOpen(false)}
              className="w-full py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-xs text-zinc-300 font-semibold transition-all mt-2"
            >
              Закрыть
            </button>
          </div>
        </div>
      )}

    </header>
  );
}
