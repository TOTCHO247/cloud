'use client';

import React, { useState, useEffect, useRef } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUploadStore } from '@/store/useUploadStore';
import { supabase } from '@/lib/supabase/client';
import {
  Folder,
  File,
  FileText,
  Plus,
  Search,
  Grid,
  List as ListIcon,
  ChevronRight,
  Star,
  Share2,
  Trash2,
  MoreVertical,
  Download,
  Edit3,
  FolderPlus,
  RefreshCcw,
  Sparkles,
  ArrowUpDown,
  UploadCloud,
  FileCode,
  FileImage,
  FileVideo,
  FileArchive,
  ArrowLeft,
  Eye,
  BookOpen,
  FilePlus
} from 'lucide-react';
import { usePolling } from '@/hooks/usePolling';

export default function FilePage() {
  return (
    <WorkspaceShell>
      <FileManagerContent />
    </WorkspaceShell>
  );
}

// Inner Content
function FileManagerContent() {
  const { profile } = useAuthStore();
  const {
    folders,
    files,
    documents,
    activeFolderId,
    setActiveFolderId,
    createFolder,
    deleteFolder,
    deleteFile,
    restoreFile,
    toggleFavoriteFile,
    toggleFilePublicLink,
    renameFile,
    trashView,
    favoritesOnly,
    sharedOnly,
    searchFilter,
    loadWorkspaceData,
    activeWorkspace,
    setPreviewFile,
    moveFile
  } = useWorkspaceStore();

  const { addUpload, updateUploadProgress, markUploadSuccess, markUploadError } = useUploadStore();

  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [createFileOpen, setCreateFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newFileContent, setNewFileContent] = useState('');

  // Right-click context state
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, item: any, type: 'file' | 'folder' } | null>(null);
  const [renameState, setRenameState] = useState<{ id: string, name: string } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Drag-and-drop between folders
  const [draggedFileId, setDraggedFileId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  // Sorting
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'date'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    if (activeWorkspace) {
      loadWorkspaceData(activeWorkspace.id);
    }
  }, [activeWorkspace]);

  usePolling(() => {
    if (activeWorkspace) loadWorkspaceData(activeWorkspace.id);
  }, 1000, !!activeWorkspace);

  // Click outside to close context menus
  useEffect(() => {
    const closeContext = () => setContextMenu(null);
    window.addEventListener('click', closeContext);
    return () => window.removeEventListener('click', closeContext);
  }, []);

  // Drag and Drop Upload Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      const files: File[] = [];
      const traverseEntry = async (entry: any): Promise<void> => {
        if (entry.isFile) {
          const file = await new Promise<File>((resolve, reject) => {
            entry.file(resolve, reject);
          });
          files.push(file);
        } else if (entry.isDirectory) {
          const dirReader = entry.createReader();
          const readAllEntries = async (): Promise<any[]> => {
            let allEntries: any[] = [];
            const read = async (): Promise<any[]> => {
              const entries = await new Promise<any[]>((resolve) => {
                dirReader.readEntries(resolve);
              });
              if (entries.length > 0) {
                allEntries = allEntries.concat(entries);
                return read();
              }
              return allEntries;
            };
            return read();
          };
          
          try {
            const childEntries = await readAllEntries();
            for (const childEntry of childEntries) {
              await traverseEntry(childEntry);
            }
          } catch (err) {
            console.error('Error reading directory:', err);
          }
        }
      };

      const promises = [];
      for (let i = 0; i < e.dataTransfer.items.length; i++) {
        const item = e.dataTransfer.items[i];
        if (item.kind === 'file') {
          const entry = item.webkitGetAsEntry();
          if (entry) {
            promises.push(traverseEntry(entry));
          }
        }
      }
      
      if (promises.length > 0) {
        await Promise.all(promises);
        if (files.length > 0) {
          await handleUploadFiles(files);
          return;
        }
      }
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files).filter(f => f.size > 0);
      if (droppedFiles.length > 0) {
        await handleUploadFiles(droppedFiles);
      }
    }
  };

  const handleUploadFiles = async (fileList: File[]) => {
    if (!activeWorkspace || !profile) return;

    const uploadOne = (file: File): Promise<void> => {
      return new Promise((resolve) => {
        const uploadId = Math.random().toString(36).substr(2, 9);
        const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const storagePath = `${activeWorkspace!.id}/${safeName}`;
        const mimeType = file.type || 'application/octet-stream';

        const xhr = new XMLHttpRequest();
        let lastLoaded = 0;
        let lastTime = Date.now();

        addUpload(uploadId, file.name, file.size, xhr);

        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          const now = Date.now();
          const dt = (now - lastTime) / 1000 || 0.1;
          const speed = (e.loaded - lastLoaded) / dt;
          lastLoaded = e.loaded;
          lastTime = now;
          updateUploadProgress(uploadId, e.loaded, speed);
        };

        xhr.onload = async () => {
          if (xhr.status !== 200) {
            let msg = `HTTP ${xhr.status}`;
            try { msg = JSON.parse(xhr.responseText)?.error?.message || msg; } catch (_) {}
            markUploadError(uploadId, msg);
            return resolve();
          }

          const mimeForDb = mimeType;
          const { data: fileRec, error: dbError } = await supabase
            .from('files')
            .insert({
              name: file.name,
              workspace_id: activeWorkspace!.id,
              folder_id: activeFolderId,
              size: file.size,
              mime_type: mimeForDb,
              storage_path: storagePath,
              created_by: profile!.id
            })
            .select()
            .single();

          if (dbError) {
            markUploadError(uploadId, dbError.message);
          } else {
            markUploadSuccess(uploadId);
            await supabase.from('activity_logs').insert({
              workspace_id: activeWorkspace!.id,
              user_id: profile!.id,
              action: 'upload',
              entity_type: 'file',
              entity_id: fileRec?.id || uploadId,
              entity_name: file.name
            });
          }
          resolve();
        };

        xhr.onerror = () => { markUploadError(uploadId, 'Сетевая ошибка'); resolve(); };
        xhr.ontimeout = () => { markUploadError(uploadId, 'Превышено время загрузки'); resolve(); };
        xhr.timeout = 0;

        xhr.open('POST', `/api/storage/upload?path=${encodeURIComponent(storagePath)}`);
        xhr.setRequestHeader('Content-Type', mimeType);
        xhr.send(file);
      });
    };

    // Upload sequentially to avoid saturating the connection
    for (const file of fileList) {
      await uploadOne(file);
    }

    // Refresh files
    loadWorkspaceData(activeWorkspace.id);
  };

  // Right click trigger
  const handleContextMenu = (e: React.MouseEvent, item: any, type: 'file' | 'folder') => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      item,
      type
    });
  };

  // Create sub-folder action
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName) return;
    await createFolder(newFolderName, activeFolderId);
    setNewFolderName('');
    setNewFolderOpen(false);
  };

  // Create text file directly inside current folder
  const handleCreateTextFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    const name = newFileName.trim().includes('.') ? newFileName.trim() : newFileName.trim() + '.txt';
    const blob = new Blob([newFileContent], { type: 'text/plain' });
    const textFile = new (globalThis.File || window.File)([blob], name, { type: 'text/plain' }) as globalThis.File;
    setCreateFileOpen(false);
    setNewFileName('');
    setNewFileContent('');
    await handleUploadFiles([textFile]);
  };

  // Star item toggle helper
  const handleStarToggle = async (item: any, type: 'file' | 'folder') => {
    if (type === 'file') {
      await toggleFavoriteFile(item.id);
    }
  };

  // Sorting Comparator
  const compareItems = (a: any, b: any) => {
    let fieldA = a[sortBy];
    let fieldB = b[sortBy];

    if (sortBy === 'name') {
      fieldA = (a.name || a.title || '').toLowerCase();
      fieldB = (b.name || b.title || '').toLowerCase();
    }

    if (fieldA < fieldB) return sortOrder === 'asc' ? -1 : 1;
    if (fieldA > fieldB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  };

  // Filter Items
  const currentFolders = folders.filter(f => {
    if (favoritesOnly || sharedOnly || trashView) return false;
    return f.parent_id === activeFolderId;
  });

  const currentFiles = files.filter(f => {
    if (trashView) return f.is_deleted;
    if (f.is_deleted) return false;

    if (favoritesOnly) return f.is_favorite;
    if (sharedOnly) return f.is_public;

    return f.folder_id === activeFolderId;
  });

  const favoriteDocs = favoritesOnly
    ? documents.filter(d => !d.is_deleted && d.is_favorite && d.title.toLowerCase().includes(searchFilter.toLowerCase()))
    : [];

  // Apply search query
  const filteredFiles = currentFiles.filter(f => 
    f.name.toLowerCase().includes(searchFilter.toLowerCase())
  ).sort(compareItems);

  const filteredFolders = currentFolders.filter(f =>
    f.name.toLowerCase().includes(searchFilter.toLowerCase())
  ).sort(compareItems);

  // File type icons helper
  const getFileIcon = (mime: string) => {
    if (mime.startsWith('image/')) return <FileImage className="w-5 h-5 text-pink-400" />;
    if (mime.startsWith('video/')) return <FileVideo className="w-5 h-5 text-rose-400" />;
    if (mime.includes('zip') || mime.includes('rar')) return <FileArchive className="w-5 h-5 text-yellow-500" />;
    if (mime.includes('code') || mime.includes('javascript') || mime.includes('html')) return <FileCode className="w-5 h-5 text-blue-400" />;
    return <File className="w-5 h-5 text-zinc-400" />;
  };

  return (
    <div
      className="p-3 sm:p-6 relative min-h-[calc(100vh-64px)] flex flex-col gap-4 sm:gap-6"
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
    >
      {/* Drag & Drop Visual Overlay */}
      {dragActive && (
        <div className="absolute inset-0 bg-violet-600/10 border-2 border-dashed border-violet-500/40 rounded-2xl m-4 flex flex-col items-center justify-center gap-3 backdrop-blur-sm z-30 transition-all pointer-events-none">
          <div className="p-4 rounded-full bg-violet-600/20 border border-violet-500/30 animate-bounce">
            <UploadCloud className="w-8 h-8 text-violet-400" />
          </div>
          <span className="font-extrabold text-lg text-violet-200">Перетащите файлы сюда для загрузки</span>
          <span className="text-xs text-zinc-500">Любые файлы — видео, изображения, архивы, документы</span>
        </div>
      )}

      {/* Title / Action bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="text-left">
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            {trashView ? 'Корзина' : favoritesOnly ? 'Избранные файлы' : sharedOnly ? 'Общие ссылки' : 'Проводник файлов'}
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            {trashView ? 'Восстановление или окончательное удаление файлов' : 'Управление файлами и ресурсами рабочей области'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Sorting */}
          <div className="flex items-center gap-1.5 border border-white/5 bg-white/5 rounded-lg p-1 text-xs">
            <button 
              onClick={() => {
                setSortBy('name');
                setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
              }}
              className={`p-1.5 rounded flex items-center gap-1 hover:text-zinc-200 ${sortBy === 'name' ? 'bg-zinc-800 text-zinc-100 font-bold' : ''}`}
            >
              Имя {sortBy === 'name' && <ArrowUpDown className="w-3 h-3" />}
            </button>
            <button 
              onClick={() => {
                setSortBy('size');
                setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
              }}
              className={`p-1.5 rounded flex items-center gap-1 hover:text-zinc-200 ${sortBy === 'size' ? 'bg-zinc-800 text-zinc-100 font-bold' : ''}`}
            >
              Размер {sortBy === 'size' && <ArrowUpDown className="w-3 h-3" />}
            </button>
          </div>

          {/* Layout Switcher */}
          <div className="flex border border-white/5 bg-white/5 rounded-lg p-1 shrink-0">
            <button 
              onClick={() => setLayout('grid')}
              className={`p-1.5 rounded ${layout === 'grid' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500'}`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setLayout('list')}
              className={`p-1.5 rounded ${layout === 'list' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500'}`}
            >
              <ListIcon className="w-4 h-4" />
            </button>
          </div>

          {/* Upload files button */}
          {!trashView && !favoritesOnly && !sharedOnly && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={async (e) => {
                  const picked = Array.from(e.target.files || []).filter(f => f.size > 0);
                  if (picked.length > 0) await handleUploadFiles(picked);
                  e.target.value = '';
                }}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-300 text-xs font-bold flex items-center gap-1.5"
              >
                <UploadCloud className="w-4 h-4" />
                <span className="hidden sm:inline">Загрузить файлы</span>
              </button>
            </>
          )}
          {/* New File (inside folder only) */}
          {!trashView && !favoritesOnly && !sharedOnly && activeFolderId && (
            <button
              onClick={() => setCreateFileOpen(true)}
              className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-300 text-xs font-bold flex items-center gap-1.5"
            >
              <FilePlus className="w-4 h-4" />
              <span className="hidden sm:inline">Создать файл</span>
            </button>
          )}
          {/* New Folder Action */}
          {!trashView && !favoritesOnly && !sharedOnly && (
            <button
              onClick={() => setNewFolderOpen(true)}
              className="px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FolderPlus className="w-4 h-4" />
              <span className="hidden sm:inline">Создать папку</span>
            </button>
          )}
        </div>
      </div>

      {/* Create Folder modal form */}
      {newFolderOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateFolder} className="w-full max-w-sm p-6 rounded-2xl glass-panel relative shadow-2xl flex flex-col gap-4">
            <h3 className="font-bold text-lg text-left">Создать новую папку</h3>
            <input
              type="text"
              required
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Например, Дизайн ресурсы"
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 outline-none text-sm text-zinc-200"
            />
            <div className="flex justify-end gap-3 mt-2">
              <button 
                type="button" 
                onClick={() => setNewFolderOpen(false)}
                className="px-4 py-2 rounded-xl text-xs hover:text-zinc-300"
              >
                Отмена
              </button>
              <button 
                type="submit" 
                className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold"
              >
                Создать
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Text File modal */}
      {createFileOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateTextFile} className="w-full max-w-sm p-6 rounded-2xl glass-panel shadow-2xl flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <FilePlus className="w-5 h-5 text-violet-400" />
              <h3 className="font-bold text-base text-left">Создать новый файл</h3>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={newFileName}
              onChange={e => setNewFileName(e.target.value)}
              placeholder="Имя файла (например, заметка.txt)"
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 outline-none text-sm text-zinc-200 placeholder:text-zinc-600"
            />
            <textarea
              value={newFileContent}
              onChange={e => setNewFileContent(e.target.value)}
              placeholder="Содержимое файла (необязательно)..."
              rows={5}
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 outline-none text-sm text-zinc-200 placeholder:text-zinc-600 resize-none font-mono"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => { setCreateFileOpen(false); setNewFileName(''); setNewFileContent(''); }} className="px-4 py-2 rounded-xl text-xs hover:text-zinc-300">
                Отмена
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold">
                Создать
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Directory Back Arrow if nested */}
      {activeFolderId && !trashView && !favoritesOnly && !sharedOnly && (
        <button 
          onClick={() => {
            const current = folders.find(f => f.id === activeFolderId);
            setActiveFolderId(current?.parent_id || null);
          }}
          className="mr-auto flex items-center gap-2 text-zinc-500 hover:text-zinc-300 text-xs font-semibold py-1 px-3 rounded-lg border border-white/5 hover:bg-white/5 outline-none transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Назад к родителю</span>
        </button>
      )}

      {/* Empty States */}
      {filteredFolders.length === 0 && filteredFiles.length === 0 && favoriteDocs.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-20 gap-4">
          <div className="p-5 rounded-full bg-zinc-900 border border-white/5 flex items-center justify-center">
            <UploadCloud className="w-8 h-8 text-zinc-600" />
          </div>
          <div>
            <h4 className="font-bold text-zinc-400">В этой папке пусто</h4>
            <p className="text-xs text-zinc-600 max-w-[280px] mt-1">
              Перетащите любые файлы сюда или нажмите кнопку ниже.
            </p>
          </div>
          {!trashView && !favoritesOnly && !sharedOnly && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-2 transition-all"
            >
              <UploadCloud className="w-4 h-4" />
              Выбрать файлы
            </button>
          )}
        </div>
      ) : (
        <>
          {/* GRID LAYOUT */}
          {layout === 'grid' ? (
            <div className="flex flex-col gap-6">
              
              {/* Folders block */}
              {filteredFolders.length > 0 && (
                <div className="flex flex-col gap-3">
                  <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider text-left">Папки ({filteredFolders.length})</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {filteredFolders.map(folder => (
                      <div
                        key={folder.id}
                        onDoubleClick={() => setActiveFolderId(folder.id)}
                        onContextMenu={(e) => handleContextMenu(e, folder, 'folder')}
                        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDragOverFolderId(folder.id); }}
                        onDragLeave={(e) => { e.stopPropagation(); setDragOverFolderId(null); }}
                        onDrop={async (e) => {
                          e.preventDefault(); e.stopPropagation();
                          setDragOverFolderId(null);
                          const fileId = draggedFileId || e.dataTransfer.getData('fileId');
                          if (fileId) { await moveFile(fileId, folder.id); setDraggedFileId(null); }
                        }}
                        className={`p-4 rounded-xl border flex items-center justify-between gap-3 group cursor-pointer transition-all active:scale-[0.98] ${dragOverFolderId === folder.id ? 'border-violet-500/60 bg-violet-600/10 scale-[1.02]' : 'border-white/5 bg-[#0a0b0d]/80 hover:bg-white/5'}`}
                      >
                        <div className="flex items-center gap-3 truncate">
                          <Folder className="w-5 h-5 text-violet-400 shrink-0" />
                          <span className="text-xs font-bold truncate text-zinc-300 group-hover:text-white">{folder.name}</span>
                        </div>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleContextMenu(e as any, folder, 'folder');
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/5 text-zinc-500 rounded"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Favorite documents block (favorites view only) */}
              {favoriteDocs.length > 0 && (
                <div className="flex flex-col gap-3">
                  <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider text-left">Заметки ({favoriteDocs.length})</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {favoriteDocs.map(doc => (
                      <a
                        key={doc.id}
                        href="/docs"
                        onClick={() => {}}
                        className="p-4 rounded-xl border border-white/5 bg-[#0a0b0d]/80 hover:bg-[#0c0e12] flex flex-col gap-4 relative group cursor-pointer transition-all"
                      >
                        <div className="flex justify-between items-start">
                          <div className="p-2 rounded-lg bg-zinc-900 border border-white/5 shrink-0">
                            <FileText className="w-5 h-5 text-violet-400" />
                          </div>
                          <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
                        </div>
                        <div className="text-left mt-2">
                          <p className="text-xs font-bold truncate text-zinc-300 group-hover:text-white">{doc.title}</p>
                          <p className="text-[9px] text-zinc-600 mt-1">Заметка • {new Date(doc.updated_at || doc.created_at).toLocaleDateString('ru-RU')}</p>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Files block */}
              {filteredFiles.length > 0 && (
                <div className="flex flex-col gap-3">
                  <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider text-left">Файлы ({filteredFiles.length})</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {filteredFiles.map(file => (
                      <div
                        key={file.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedFileId(file.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('fileId', file.id);
                        }}
                        onDragEnd={() => setDraggedFileId(null)}
                        onDoubleClick={() => setPreviewFile(file)}
                        onContextMenu={(e) => handleContextMenu(e, file, 'file')}
                        className={`p-4 rounded-xl border border-white/5 bg-[#0a0b0d]/80 hover:bg-[#0c0e12] flex flex-col gap-4 relative group cursor-pointer transition-all ${draggedFileId === file.id ? 'opacity-50 scale-95' : ''}`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="p-2 rounded-lg bg-zinc-900 border border-white/5 shrink-0">
                            {getFileIcon(file.mime_type)}
                          </div>
                          
                          {/* Favorite icon */}
                          {file.is_favorite && <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />}
                        </div>

                        <div className="text-left mt-2">
                          {renameState?.id === file.id ? (
                            <input
                              type="text"
                              value={renameState.name}
                              onChange={(e) => setRenameState({ ...renameState, name: e.target.value })}
                              onBlur={async () => {
                                if (renameState.name) await renameFile(file.id, renameState.name);
                                setRenameState(null);
                              }}
                              onKeyDown={async (e) => {
                                if (e.key === 'Enter') {
                                  if (renameState.name) await renameFile(file.id, renameState.name);
                                  setRenameState(null);
                                }
                              }}
                              autoFocus
                              className="w-full bg-white/5 border border-white/10 px-1 py-0.5 rounded text-xs"
                            />
                          ) : (
                            <p className="text-xs font-bold truncate text-zinc-300 group-hover:text-white" title={file.name}>
                              {file.name}
                            </p>
                          )}
                          <p className="text-[9px] text-zinc-600 mt-1">
                            {(file.size / 1024).toFixed(0)} КБ • {new Date(file.created_at).toLocaleDateString('ru-RU')}
                          </p>
                        </div>

                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 flex gap-1">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewFile(file);
                            }}
                            className="p-1 hover:bg-white/5 text-zinc-400 hover:text-white rounded"
                            title="Открыть предпросмотр"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleContextMenu(e as any, file, 'file');
                            }}
                            className="p-1 hover:bg-white/5 text-zinc-400 hover:text-white rounded"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          ) : (
            
            /* LIST LAYOUT */
            <div className="border border-white/5 bg-[#0a0b0d]/60 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-[10px] uppercase font-bold text-zinc-500 bg-zinc-950/20">
                    <th className="p-3">Имя</th>
                    <th className="p-3">Тип</th>
                    <th className="p-3">Размер</th>
                    <th className="p-3">Дата</th>
                    <th className="p-3 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {/* Folders */}
                  {filteredFolders.map(folder => (
                    <tr
                      key={folder.id}
                      onDoubleClick={() => setActiveFolderId(folder.id)}
                      onContextMenu={(e) => handleContextMenu(e, folder, 'folder')}
                      onDragOver={(e) => { e.preventDefault(); setDragOverFolderId(folder.id); }}
                      onDragLeave={() => setDragOverFolderId(null)}
                      onDrop={async (e) => {
                        e.preventDefault(); setDragOverFolderId(null);
                        const fileId = draggedFileId || e.dataTransfer.getData('fileId');
                        if (fileId) { await moveFile(fileId, folder.id); setDraggedFileId(null); }
                      }}
                      className={`cursor-pointer transition-all ${dragOverFolderId === folder.id ? 'bg-violet-600/10' : 'hover:bg-white/5'}`}
                    >
                      <td className="p-3 flex items-center gap-3">
                        <Folder className="w-4 h-4 text-violet-400 shrink-0" />
                        <span className="font-bold text-zinc-300">{folder.name}</span>
                      </td>
                      <td className="p-3 text-zinc-500">Папка</td>
                      <td className="p-3 text-zinc-500">--</td>
                      <td className="p-3 text-zinc-500">{new Date(folder.created_at).toLocaleDateString('ru-RU')}</td>
                      <td className="p-3 text-right">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleContextMenu(e as any, folder, 'folder');
                          }}
                          className="p-1.5 hover:bg-white/5 text-zinc-500 rounded"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {/* Favorite documents (favorites view only) */}
                  {favoriteDocs.map(doc => (
                    <tr
                      key={doc.id}
                      className="hover:bg-white/5 cursor-pointer transition-all"
                      onClick={() => { window.location.href = '/docs'; }}
                    >
                      <td className="p-3 flex items-center gap-3">
                        <FileText className="w-4 h-4 text-violet-400 shrink-0" />
                        <span className="font-semibold text-zinc-300 truncate max-w-[180px]">{doc.title}</span>
                        <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                      </td>
                      <td className="p-3 text-zinc-500">Заметка</td>
                      <td className="p-3 text-zinc-500">--</td>
                      <td className="p-3 text-zinc-500">{new Date(doc.updated_at || doc.created_at).toLocaleDateString('ru-RU')}</td>
                      <td className="p-3 text-right" />
                    </tr>
                  ))}

                  {/* Files */}
                  {filteredFiles.map(file => (
                    <tr
                      key={file.id}
                      draggable
                      onDragStart={(e) => { setDraggedFileId(file.id); e.dataTransfer.setData('fileId', file.id); }}
                      onDragEnd={() => setDraggedFileId(null)}
                      onDoubleClick={() => setPreviewFile(file)}
                      onContextMenu={(e) => handleContextMenu(e, file, 'file')}
                      className={`cursor-pointer transition-all ${draggedFileId === file.id ? 'opacity-50' : 'hover:bg-white/5'}`}
                    >
                      <td className="p-3 flex items-center gap-3">
                        {getFileIcon(file.mime_type)}
                        <span className="font-semibold text-zinc-300 truncate max-w-[180px]">{file.name}</span>
                        {file.is_favorite && <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />}
                      </td>
                      <td className="p-3 text-zinc-500 truncate max-w-[120px]">{file.mime_type.split('/')[1] || 'Файл'}</td>
                      <td className="p-3 text-zinc-500">{(file.size / 1024).toFixed(0)} КБ</td>
                      <td className="p-3 text-zinc-500">{new Date(file.created_at).toLocaleDateString('ru-RU')}</td>
                      <td className="p-3 text-right flex gap-1 justify-end">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewFile(file);
                          }}
                          className="p-1 hover:bg-white/5 text-zinc-500 hover:text-white rounded"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleContextMenu(e as any, file, 'file');
                          }}
                          className="p-1 hover:bg-white/5 text-zinc-500 hover:text-white rounded"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Floating Right-Click Context Menu */}
      {contextMenu && (
        <div 
          className="fixed p-1.5 rounded-xl border border-white/10 bg-[#0c0d10]/95 backdrop-blur-md shadow-2xl z-40 flex flex-col gap-0.5 min-w-[170px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === 'file' ? (
            <>
              {trashView ? (
                <>
                  <button 
                    onClick={async () => {
                      await restoreFile(contextMenu.item.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-bold text-zinc-400 hover:text-zinc-200 hover:bg-white/5 rounded-lg text-left"
                  >
                    <RefreshCcw className="w-3.5 h-3.5 text-violet-400" />
                    Восстановить файл
                  </button>
                  <button 
                    onClick={async () => {
                      await supabase.from('files').delete().eq('id', contextMenu.item.id);
                      if (activeWorkspace) await loadWorkspaceData(activeWorkspace.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-bold text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Удалить окончательно
                  </button>
                </>
              ) : (
                <>
                  <button 
                    onClick={() => {
                      setPreviewFile(contextMenu.item);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-white/5 rounded-lg text-left"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Открыть предпросмотр
                  </button>
                  <button 
                    onClick={async () => {
                      await handleStarToggle(contextMenu.item, 'file');
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-white/5 rounded-lg text-left"
                  >
                    <Star className="w-3.5 h-3.5 text-yellow-500" />
                    {contextMenu.item.is_favorite ? 'Убрать из избранного' : 'Добавить в избранное'}
                  </button>
                  <button 
                    onClick={async () => {
                      await toggleFilePublicLink(contextMenu.item.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-white/5 rounded-lg text-left"
                  >
                    <Share2 className="w-3.5 h-3.5 text-blue-400" />
                    {contextMenu.item.is_public ? 'Сделать приватным' : 'Сделать публичным / Ссылка'}
                  </button>
                  <button 
                    onClick={() => {
                      setRenameState({ id: contextMenu.item.id, name: contextMenu.item.name });
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-white/5 rounded-lg text-left"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Переименовать
                  </button>
                  <button
                    onClick={async () => {
                      const fd = new FormData();
                      fd.append('action', 'sync-upload');
                      fd.append('storagePath', contextMenu.item.storage_path);
                      await fetch('/api/obsidian', { method: 'POST', body: fd });
                      setContextMenu(null);
                      alert(`Файл "${contextMenu.item.name}" скопирован в Obsidian/Attachments`);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-semibold text-violet-400 hover:text-violet-300 hover:bg-violet-500/10 rounded-lg text-left"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Сохранить в Obsidian
                  </button>
                  <div className="border-t border-white/5 my-1" />
                  <button
                    onClick={async () => {
                      await deleteFile(contextMenu.item.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 p-2 text-[11px] font-bold text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Переместить в корзину
                  </button>
                </>
              )}
            </>
          ) : (
            // Folder Context Commands
            <>
              <button 
                onClick={async () => {
                  await deleteFolder(contextMenu.item.id);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 p-2 text-[11px] font-bold text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg text-left"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Удалить папку
              </button>
            </>
          )}
        </div>
      )}

    </div>
  );
}
