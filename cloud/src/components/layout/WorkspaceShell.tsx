'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import CommandPalette from '../common/CommandPalette';
import RealtimeCursors from '../realtime/RealtimeCursors';
import UploadManager from '../files/UploadManager';
import PreviewModal from '../files/PreviewModal';
import DeepSeekWidget, { AICursorOverlay } from '../ai/DeepSeekWidget';
import PomodoroWidget from '../pomodoro/PomodoroWidget';
import { Loader2, Cloud, X, Keyboard } from 'lucide-react';

interface WorkspaceShellProps {
  children: React.ReactNode;
}

export default function WorkspaceShell({ children }: WorkspaceShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { initialize, user, profile, loading } = useAuthStore();
  const { activeWorkspace, loadWorkspaces, setupRealtimeListeners, previewFile, setPreviewFile } = useWorkspaceStore();
  const { joinWorkspacePresence, leaveWorkspacePresence, updateCursor } = usePresenceStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Initialize Auth session
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Auth Guard redirect
  useEffect(() => {
    if (!loading && !user) {
      router.push('/auth');
    }
  }, [user, loading, router]);

  // Load workspaces for the authenticated profile
  useEffect(() => {
    if (profile) {
      loadWorkspaces(profile.id);
    }
  }, [profile, loadWorkspaces]);

  // Sync Workspace presence and database changes
  useEffect(() => {
    if (activeWorkspace && profile) {
      joinWorkspacePresence(activeWorkspace.id, profile, pathname);
      const dbListener = setupRealtimeListeners(activeWorkspace.id);
      
      return () => {
        leaveWorkspacePresence();
        if (dbListener) dbListener.unsubscribe();
      };
    }
  }, [activeWorkspace, profile, pathname, joinWorkspacePresence, leaveWorkspacePresence, setupRealtimeListeners]);

  // Mouse Move Event Listener for Real-time Cursors
  useEffect(() => {
    let lastTime = 0;
    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      // Throttle cursor broadcast to once every 60ms to conserve bandwidth
      if (now - lastTime < 60) return;
      lastTime = now;

      // Track coordinates relative to window/screen size
      updateCursor(e.clientX, e.clientY);
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [updateCursor]);

  // Global hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
      }
      if (e.key === '?' && !isInput && !e.ctrlKey && !e.metaKey) {
        setShortcutsOpen(prev => !prev);
      }
      if (e.key === 'Escape') {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#08090a] flex flex-col items-center justify-center gap-4 text-zinc-400">
        <div className="p-4 rounded-2xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center animate-pulse">
          <Cloud className="w-8 h-8 text-violet-400" />
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
          <span>Синхронизация сессии рабочей области...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex bg-[#08090a] overflow-hidden text-zinc-200" style={{ height: '100dvh' }}>
      
      {/* Cursors Overlay */}
      <RealtimeCursors />

      {/* Sidebar navigation */}
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main app panel */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar 
          setMobileOpen={setMobileOpen} 
          onSearchClick={() => setCommandPaletteOpen(true)} 
        />
        
        {/* Render child route panel */}
        <main className="flex-1 overflow-y-auto bg-[#08090a] relative z-0">
          {children}
        </main>
      </div>

      {/* Uploads Float Panel Drawer */}
      <UploadManager />

      {/* DeepSeek AI floating widget + virtual cursor overlay */}
      <AICursorOverlay />
      <DeepSeekWidget />

      {/* Pomodoro timer widget */}
      <PomodoroWidget />

      {/* Search Command Palette Overlay */}
      <CommandPalette 
        isOpen={commandPaletteOpen} 
        onClose={() => setCommandPaletteOpen(false)} 
      />

      {/* File Preview Details Modal */}
      {previewFile && (
        <PreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
        />
      )}

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0e0f14] border border-white/10 shadow-2xl overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <div className="flex items-center gap-2.5">
                <Keyboard className="w-4 h-4 text-violet-400" />
                <span className="text-sm font-bold text-zinc-100">Горячие клавиши</span>
              </div>
              <button onClick={() => setShortcutsOpen(false)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-1">
              {[
                { keys: ['Ctrl', 'K'], desc: 'Открыть поиск / командную строку' },
                { keys: ['?'], desc: 'Показать / скрыть это окно' },
                { keys: ['Esc'], desc: 'Закрыть модальное окно' },
                { keys: ['Enter'], desc: 'Отправить сообщение в чате' },
                { keys: ['Shift', 'Enter'], desc: 'Новая строка в чате' },
              ].map(({ keys, desc }) => (
                <div key={desc} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                  <span className="text-xs text-zinc-400">{desc}</span>
                  <div className="flex items-center gap-1">
                    {keys.map((k, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-zinc-800 border border-white/10 text-[10px] font-mono font-bold text-zinc-300">
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-5 pb-4">
              <p className="text-[9px] text-zinc-700 text-center">Нажмите Esc или кликните за пределами для закрытия</p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
