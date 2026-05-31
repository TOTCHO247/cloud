'use client';

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Cloud,
  LayoutDashboard,
  FolderOpen,
  FileText,
  Share2,
  Activity,
  Settings,
  Trash2,
  LogOut,
  ChevronRight,
  ChevronDown,
  FolderPlus,
  Pin,
  Star,
  Plus,
  ChevronsUpDown,
  Menu,
  X,
  PlusCircle,
  Home,
  MessageSquare,
  Kanban,
  Users,
  BookOpen,
  Newspaper,
  PenTool
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';

interface SidebarProps {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export default function Sidebar({ mobileOpen, setMobileOpen }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { profile, signOut } = useAuthStore();
  const { 
    workspaces, 
    activeWorkspace, 
    folders, 
    selectWorkspace, 
    createWorkspace,
    createFolder,
    activeFolderId,
    setActiveFolderId,
    setTrashView,
    setFavoritesOnly,
    setSharedOnly
  } = useWorkspaceStore();

  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [foldersExpanded, setFoldersExpanded] = useState(true);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [createFolderOpen, setCreateFolderOpen] = useState(false);

  const navigation = [
    { name: 'Дашборд', icon: Home, href: '/dashboard', action: () => {
      setActiveFolderId(null);
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Файлы', icon: FolderOpen, href: '/files', action: () => {
      setActiveFolderId(null);
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Заметки и документы', icon: FileText, href: '/docs', action: () => {
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Чат команды', icon: MessageSquare, href: '/chat', action: () => {
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Доска задач', icon: Kanban, href: '/kanban', action: () => {
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Клиенты (CRM)', icon: Users, href: '/crm', action: () => {
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Общие ссылки', icon: Share2, href: '/files', action: () => {
      setSharedOnly(true);
      setTrashView(false);
      setFavoritesOnly(false);
    }},
    { name: 'Новости ИИ', icon: Newspaper, href: '/news', action: () => {
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Obsidian Vault', icon: BookOpen, href: '/obsidian', action: () => {
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
    { name: 'Белый холст', icon: PenTool, href: '/whiteboard', action: () => {
      setTrashView(false);
      setFavoritesOnly(false);
      setSharedOnly(false);
    }},
  ];

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName || !profile) return;
    await createWorkspace(newWsName, profile.id);
    setNewWsName('');
    setCreateWsOpen(false);
    setWorkspaceMenuOpen(false);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName) return;
    await createFolder(newFolderName, activeFolderId);
    setNewFolderName('');
    setCreateFolderOpen(false);
  };

  const activeFolders = folders.filter(f => !f.parent_id);

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between text-zinc-400">
      
      {/* Upper Section */}
      <div className="flex flex-col gap-6">
        
        {/* Workspace Selector */}
        <div className="relative">
          <button 
            onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
            className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white/5 light-theme:bg-black/5 border border-white/5 hover:border-white/10 text-zinc-100 transition-all active:scale-[0.98] outline-none"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center font-extrabold text-white text-sm shrink-0 shadow-lg shadow-violet-500/20">
                {activeWorkspace?.name.charAt(0) || 'Р'}
              </div>
              <div className="text-left">
                <h4 className="text-xs font-bold text-zinc-200 light-theme:text-zinc-800 leading-tight truncate max-w-[110px]">
                  {activeWorkspace?.name || 'Загрузка...'}
                </h4>
                <span className="text-[10px] text-zinc-500 font-medium">Активное пространство</span>
              </div>
            </div>
            <ChevronsUpDown className="w-4 h-4 text-zinc-500 shrink-0" />
          </button>

          {/* Workspace Dropdown Panel */}
          {workspaceMenuOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 p-2 rounded-xl border border-white/10 bg-[#0e0f12]/95 backdrop-blur-md shadow-2xl z-30 flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-zinc-600 px-2 py-1 text-left">Сменить пространство</span>
              {workspaces.map(ws => (
                <button
                  key={ws.id}
                  onClick={() => {
                    selectWorkspace(ws.id);
                    setWorkspaceMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-lg text-xs transition-all text-left ${activeWorkspace?.id === ws.id ? 'bg-violet-600/10 text-violet-400 font-bold' : 'hover:bg-white/5 text-zinc-400 hover:text-zinc-200'}`}
                >
                  <div className="w-6 h-6 rounded bg-zinc-800 flex items-center justify-center font-bold text-zinc-300 text-[10px]">
                    {ws.name.charAt(0)}
                  </div>
                  <span className="truncate">{ws.name}</span>
                </button>
              ))}

              <div className="border-t border-white/5 my-1.5" />
              
              {createWsOpen ? (
                <form onSubmit={handleCreateWorkspace} className="p-2 flex flex-col gap-2">
                  <input
                    type="text"
                    required
                    value={newWsName}
                    onChange={(e) => setNewWsName(e.target.value)}
                    placeholder="Название пространства"
                    className="w-full px-2 py-1.5 rounded bg-white/5 border border-white/10 text-xs outline-none text-zinc-200 focus:border-violet-500"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setCreateWsOpen(false)} className="px-2 py-1 text-[10px] hover:text-zinc-200">Отмена</button>
                    <button type="submit" className="px-2.5 py-1 text-[10px] rounded bg-violet-600 text-white font-bold">Создать</button>
                  </div>
                </form>
              ) : (
                <button 
                  onClick={() => setCreateWsOpen(true)}
                  className="w-full flex items-center gap-2 p-2 rounded-lg text-xs hover:bg-white/5 text-zinc-400 hover:text-zinc-200 transition-all font-semibold"
                >
                  <PlusCircle className="w-4 h-4 text-violet-400" />
                  <span>Создать пространство</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Navigation Routes */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-zinc-600 px-2.5 mb-1 tracking-wider text-left">Навигация</span>
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => {
                  item.action();
                  setMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${isActive ? 'bg-violet-600/10 text-violet-400' : 'hover:bg-white/5 light-theme:hover:bg-black/5 text-zinc-400 hover:text-zinc-200 light-theme:hover:text-zinc-800'}`}
              >
                <item.icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-violet-400' : 'text-zinc-500'}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        {/* Folders Tree View */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between px-2.5 mb-1">
            <button 
              onClick={() => setFoldersExpanded(!foldersExpanded)}
              className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-zinc-600 hover:text-zinc-400 tracking-wider text-left outline-none"
            >
              {foldersExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              <span>Папки пространства</span>
            </button>
            <button 
              onClick={() => setCreateFolderOpen(true)}
              className="p-1 rounded hover:bg-white/5 text-zinc-600 hover:text-zinc-300"
              title="Создать папку"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {createFolderOpen && (
            <form onSubmit={handleCreateFolder} className="px-2.5 py-1.5 flex gap-2">
              <input
                type="text"
                autoFocus
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Имя папки"
                className="flex-1 px-2 py-1 rounded bg-white/5 border border-white/10 text-xs outline-none text-zinc-200"
              />
              <button type="submit" className="p-1.5 rounded bg-violet-600 text-white"><Plus className="w-3.5 h-3.5" /></button>
            </form>
          )}

          {foldersExpanded && (
            <div className="flex flex-col gap-0.5 pl-2 max-h-[160px] overflow-y-auto">
              {activeFolders.length === 0 ? (
                <span className="text-[10px] text-zinc-600 italic px-3 py-1 block text-left">Папок пока нет</span>
              ) : (
                activeFolders.map(folder => {
                  const isCurrentFolder = activeFolderId === folder.id;
                  return (
                    <button
                      key={folder.id}
                      onClick={() => {
                        setActiveFolderId(folder.id);
                        router.push('/files');
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-all ${isCurrentFolder ? 'bg-white/5 text-violet-400 font-semibold border-l-2 border-violet-500' : 'hover:bg-white/5 text-zinc-400 hover:text-zinc-200'}`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FolderOpen className={`w-3.5 h-3.5 shrink-0 ${isCurrentFolder ? 'text-violet-400' : 'text-zinc-500'}`} />
                        <span className="truncate">{folder.name}</span>
                      </div>
                      {folder.is_pinned && <Pin className="w-2.5 h-2.5 text-zinc-500 rotate-45 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Starred items / Recycle bin */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-zinc-600 px-2.5 mb-1 tracking-wider text-left">Инструменты</span>
          
          <button 
            onClick={() => {
              setFavoritesOnly(true);
              router.push('/files');
              setMobileOpen(false);
            }}
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs hover:bg-white/5 text-zinc-400 hover:text-zinc-200 text-left w-full"
          >
            <Star className="w-4 h-4 text-zinc-500" />
            <span>Избранные файлы</span>
          </button>

          <button 
            onClick={() => {
              setTrashView(true);
              router.push('/files');
              setMobileOpen(false);
            }}
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs hover:bg-white/5 text-zinc-400 hover:text-zinc-200 text-left w-full"
          >
            <Trash2 className="w-4 h-4 text-zinc-500" />
            <span>Корзина</span>
          </button>
        </div>

      </div>

      {/* Profile / Logout Footer */}
      <div className="pt-4 border-t border-white/5 mt-auto flex items-center justify-between">
        <Link href="/settings" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 truncate max-w-[130px] hover:opacity-85 transition-all">
          <div className="w-9 h-9 rounded-full bg-zinc-800 border border-white/10 shrink-0 overflow-hidden">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-xs text-zinc-400">
                {profile?.full_name?.charAt(0).toUpperCase() || 'П'}
              </div>
            )}
          </div>
          <div className="text-left truncate">
            <h5 className="text-xs font-bold text-zinc-200 truncate leading-none">{profile?.full_name || 'Загрузка...'}</h5>
            <span className="text-[9px] text-zinc-500 truncate leading-none mt-1 inline-block">{profile?.email || ''}</span>
          </div>
        </Link>

        <button 
          onClick={signOut}
          className="p-2 rounded-xl hover:bg-red-500/10 hover:text-red-400 text-zinc-500 transition-all"
          title="Выйти из системы"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-64 shrink-0 h-screen border-r border-white/5 light-theme:border-black/5 bg-[#0a0b0d]/90 backdrop-blur-xl p-5 relative z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="md:hidden fixed inset-0 bg-black z-40"
            />
            {/* Drawer */}
            <motion.div 
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="md:hidden fixed top-0 bottom-0 left-0 w-64 bg-[#0a0b0d] border-r border-white/5 p-5 z-50"
            >
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
