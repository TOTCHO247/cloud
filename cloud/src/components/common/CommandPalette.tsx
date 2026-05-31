'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Folder, 
  FileText, 
  Settings, 
  Moon, 
  Sun, 
  Plus, 
  File, 
  Trash2,
  FolderOpen
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useRouter } from 'next/navigation';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { 
    folders, 
    files, 
    documents, 
    createFolder, 
    createDocument,
    setActiveFolderId,
    setTrashView
  } = useWorkspaceStore();

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Click outside to close
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen, onClose]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, filteredItems.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          filteredItems[selectedIndex].action();
        }
      } else if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  });

  // Toggle Theme helper
  const handleToggleTheme = () => {
    const isLight = document.documentElement.classList.contains('light-theme');
    if (isLight) {
      document.documentElement.classList.remove('light-theme');
    } else {
      document.documentElement.classList.add('light-theme');
    }
    onClose();
  };

  // Commands + Search items
  const commands = [
    {
      id: 'cmd-folder',
      title: 'Создать новую папку',
      subtitle: 'Создать папку в текущей директории',
      icon: Plus,
      action: () => {
        const name = prompt('Введите название папки:');
        if (name) createFolder(name);
        onClose();
      }
    },
    {
      id: 'cmd-doc',
      title: 'Создать новый документ',
      subtitle: 'Создать совместную заметку',
      icon: FileText,
      action: async () => {
        const title = prompt('Введите название документа:');
        if (title) {
          const doc = await createDocument(title);
          if (doc) router.push('/docs');
        }
        onClose();
      }
    },
    {
      id: 'cmd-theme',
      title: 'Переключить темную / светлую тему',
      subtitle: 'Изменить оформление приложения',
      icon: Sun,
      action: handleToggleTheme
    },
    {
      id: 'cmd-trash',
      title: 'Перейти в корзину',
      subtitle: 'Просмотр и восстановление удаленных файлов',
      icon: Trash2,
      action: () => {
        setTrashView(true);
        router.push('/files');
        onClose();
      }
    }
  ];

  // Map workspace items
  const searchResults = [
    ...folders.map(f => ({
      id: f.id,
      title: f.name,
      subtitle: 'Папка',
      icon: Folder,
      action: () => {
        setActiveFolderId(f.id);
        router.push('/files');
        onClose();
      }
    })),
    ...files.filter(fi => !fi.is_deleted).map(fi => ({
      id: fi.id,
      title: fi.name,
      subtitle: 'Файл • ' + (fi.mime_type.split('/')[1] || 'Файл'),
      icon: File,
      action: () => {
        router.push('/files');
        onClose();
      }
    })),
    ...documents.filter(d => !d.is_deleted).map(d => ({
      id: d.id,
      title: d.title,
      subtitle: 'Документ',
      icon: FileText,
      action: () => {
        router.push('/docs');
        onClose();
      }
    }))
  ];

  const allItems = [...commands, ...searchResults];

  const filteredItems = allItems.filter(item => 
    item.title.toLowerCase().includes(query.toLowerCase()) ||
    item.subtitle.toLowerCase().includes(query.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-start justify-center pt-24 px-4">
      <div 
        ref={containerRef}
        className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0c0d10]/95 backdrop-blur-md shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Search header */}
        <div className="p-4 border-b border-white/5 flex items-center gap-3">
          <Search className="w-5 h-5 text-zinc-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Введите команду или начните поиск файлов..."
            className="flex-1 bg-transparent text-sm text-zinc-200 placeholder:text-zinc-600 outline-none"
          />
          <button 
            onClick={onClose}
            className="text-[10px] font-mono border border-white/10 px-1.5 py-0.5 rounded bg-white/5 text-zinc-500 hover:text-zinc-300"
          >
            ESC
          </button>
        </div>

        {/* Scrollable Items list */}
        <div className="max-h-[320px] overflow-y-auto p-2 flex flex-col gap-0.5">
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-600">Совпадений не найдено</div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl transition-all text-left outline-none ${isSelected ? 'bg-violet-600/10 border-l-2 border-violet-500' : 'hover:bg-white/5'}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2 rounded-lg ${isSelected ? 'bg-violet-600/20 text-violet-400' : 'bg-zinc-800/40 text-zinc-500'}`}>
                      <item.icon className="w-4 h-4 shrink-0" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-bold truncate ${isSelected ? 'text-violet-400' : 'text-zinc-200'}`}>{item.title}</p>
                      <p className="text-[10px] text-zinc-500 truncate mt-0.5">{item.subtitle}</p>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="text-[9px] font-mono border border-violet-500/20 px-1.5 py-0.5 rounded bg-violet-600/10 text-violet-400">
                      ENTER
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Keyboard commands guide footer */}
        <div className="p-3 border-t border-white/5 bg-zinc-950/40 flex items-center gap-4 justify-end text-[10px] text-zinc-600 font-medium">
          <span className="flex items-center gap-1">↑↓ Перемещение</span>
          <span className="flex items-center gap-1">↵ Выбрать</span>
          <span className="flex items-center gap-1">ESC Закрыть</span>
        </div>

      </div>
    </div>
  );
}
