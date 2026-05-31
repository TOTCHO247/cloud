'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import ObsidianGraph from '@/components/ai/ObsidianGraph';
import {
  Folder, FileText, Search, Upload, Plus, ChevronRight, ChevronDown,
  ArrowLeft, Trash2, RefreshCcw, Edit3, Check, X, Home, Loader2, File,
  Network, FolderOpen
} from 'lucide-react';

export default function ObsidianPage() {
  return (
    <WorkspaceShell>
      <ObsidianContent />
    </WorkspaceShell>
  );
}

interface FsItem {
  name: string;
  isDir: boolean;
  path: string;
  ext: string;
}

interface SearchResult {
  path: string;
  name: string;
  matchLine: string;
}

// ── simple markdown → HTML renderer ──────────────────────────────────────────
function renderMd(md: string): string {
  let html = md
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    // headings
    .replace(/^#{6}\s(.+)$/gm, '<h6 class="obsidian-h">$1</h6>')
    .replace(/^#{5}\s(.+)$/gm, '<h5 class="obsidian-h">$1</h5>')
    .replace(/^#{4}\s(.+)$/gm, '<h4 class="obsidian-h">$1</h4>')
    .replace(/^#{3}\s(.+)$/gm, '<h3 class="obsidian-h">$1</h3>')
    .replace(/^#{2}\s(.+)$/gm, '<h2 class="obsidian-h">$1</h2>')
    .replace(/^#{1}\s(.+)$/gm, '<h1 class="obsidian-h">$1</h1>')
    // horizontal rule
    .replace(/^---$/gm, '<hr class="border-white/10 my-4" />')
    // bold + italic
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="text-zinc-100">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em class="text-zinc-300">$1</em>')
    // inline code
    .replace(/`([^`]+)`/g, '<code class="bg-white/10 px-1.5 py-0.5 rounded text-violet-300 text-[0.85em]">$1</code>')
    // Obsidian [[links]]
    .replace(/\[\[(.+?)\]\]/g, '<span class="text-violet-400 underline cursor-pointer">$1</span>')
    // checkboxes
    .replace(/^- \[x\]\s(.+)$/gim, '<li class="flex gap-2 items-start"><span class="text-emerald-400 shrink-0">✓</span><span class="line-through text-zinc-500">$1</span></li>')
    .replace(/^- \[ \]\s(.+)$/gim, '<li class="flex gap-2 items-start"><span class="text-zinc-600 shrink-0">○</span><span>$1</span></li>')
    // unordered list
    .replace(/^[-*]\s(.+)$/gm, '<li class="ml-4 list-disc list-inside text-zinc-300">$1</li>')
    // ordered list
    .replace(/^\d+\.\s(.+)$/gm, '<li class="ml-4 list-decimal list-inside text-zinc-300">$1</li>')
    // paragraphs (blank lines → <br>)
    .replace(/\n\n+/g, '<br/><br/>')
    .replace(/\n/g, '<br/>');
  return html;
}

function FileIcon({ ext }: { ext: string }) {
  if (ext === '.md') return <FileText className="w-4 h-4 text-violet-400 shrink-0" />;
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].includes(ext))
    return <File className="w-4 h-4 text-pink-400 shrink-0" />;
  return <File className="w-4 h-4 text-zinc-500 shrink-0" />;
}

function ObsidianContent() {
  const [tab, setTab] = useState<'files' | 'graph'>('files');
  const [currentPath, setCurrentPath] = useState('');
  const [items, setItems] = useState<FsItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDir = useCallback(async (p: string) => {
    setLoadingList(true);
    setSelectedFile(null);
    setSearchResults(null);
    setSearchQ('');
    try {
      const r = await fetch(`/api/obsidian?action=list&path=${encodeURIComponent(p)}`);
      const d = await r.json();
      setItems(d.items ?? []);
      setCurrentPath(p);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => { loadDir(''); }, [loadDir]);

  const openFile = async (p: string) => {
    setLoadingFile(true);
    setSelectedFile(p);
    setEditMode(false);
    try {
      const r = await fetch(`/api/obsidian?action=read&path=${encodeURIComponent(p)}`);
      const d = await r.json();
      setFileContent(d.content ?? '');
      setEditContent(d.content ?? '');
    } finally {
      setLoadingFile(false);
    }
  };

  const saveFile = async () => {
    if (!selectedFile) return;
    setSaving(true);
    const fd = new FormData();
    fd.append('action', 'save');
    fd.append('path', selectedFile);
    fd.append('content', editContent);
    await fetch('/api/obsidian', { method: 'POST', body: fd });
    setFileContent(editContent);
    setEditMode(false);
    setSaving(false);
  };

  const doSearch = async () => {
    if (!searchQ.trim()) return;
    setSearching(true);
    try {
      const r = await fetch(`/api/obsidian?action=search&q=${encodeURIComponent(searchQ)}`);
      const d = await r.json();
      setSearchResults(d.results ?? []);
    } finally {
      setSearching(false);
    }
  };

  const deleteItem = async (p: string) => {
    if (!confirm(`Удалить "${p.split('/').pop()}"?`)) return;
    const fd = new FormData();
    fd.append('action', 'delete');
    fd.append('path', p);
    await fetch('/api/obsidian', { method: 'POST', body: fd });
    if (selectedFile === p) setSelectedFile(null);
    loadDir(currentPath);
  };

  const uploadFiles = async (files: FileList) => {
    setUploadMsg('Загрузка...');
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append('action', 'upload');
      fd.append('file', file);
      fd.append('dir', currentPath);
      await fetch('/api/obsidian', { method: 'POST', body: fd });
    }
    setUploadMsg('Загружено!');
    loadDir(currentPath);
    setTimeout(() => setUploadMsg(''), 2000);
  };

  const createNote = async () => {
    const name = prompt('Название заметки (без .md):');
    if (!name) return;
    const notePath = (currentPath ? currentPath + '/' : '') + name + '.md';
    const fd = new FormData();
    fd.append('action', 'save');
    fd.append('path', notePath);
    fd.append('content', `# ${name}\n\n`);
    await fetch('/api/obsidian', { method: 'POST', body: fd });
    loadDir(currentPath);
    openFile(notePath);
  };

  // breadcrumbs
  const crumbs = currentPath
    ? currentPath.split('/').reduce<{ label: string; path: string }[]>((acc, seg, i, arr) => {
        acc.push({ label: seg, path: arr.slice(0, i + 1).join('/') });
        return acc;
      }, [])
    : [];

  const isImage = (p: string) => /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(p);

  const handleGraphNodeClick = (id: string) => {
    setTab('files');
    openFile(id);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden bg-[#08090a]">

      {/* ── TAB BAR ──────────────────────────────────────────── */}
      <div className="shrink-0 border-b border-white/5 bg-[#0a0b0d]/70 flex items-center gap-1 px-4 pt-2">
        <button
          onClick={() => setTab('files')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-t-lg text-xs font-semibold transition-all border-b-2 ${tab === 'files' ? 'text-violet-400 border-violet-500 bg-violet-600/10' : 'text-zinc-500 border-transparent hover:text-zinc-300'}`}
        >
          <FolderOpen className="w-3.5 h-3.5" /> Файлы
        </button>
        <button
          onClick={() => setTab('graph')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-t-lg text-xs font-semibold transition-all border-b-2 ${tab === 'graph' ? 'text-violet-400 border-violet-500 bg-violet-600/10' : 'text-zinc-500 border-transparent hover:text-zinc-300'}`}
        >
          <Network className="w-3.5 h-3.5" /> Граф
        </button>
      </div>

      {/* ── GRAPH VIEW ────────────────────────────────────────── */}
      {tab === 'graph' ? (
        <div className="flex-1 overflow-hidden">
          <ObsidianGraph onNodeClick={handleGraphNodeClick} />
        </div>
      ) : (

      <div className="flex flex-1 overflow-hidden">

      {/* ── LEFT: file tree ─────────────────────────────────── */}
      <div className="w-64 shrink-0 border-r border-white/5 bg-[#0a0b0d]/70 flex flex-col overflow-hidden">

        {/* search bar */}
        <div className="p-3 border-b border-white/5 flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
              <input
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && doSearch()}
                placeholder="Поиск в vault..."
                className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-white/5 border border-white/5 text-xs text-zinc-300 outline-none placeholder:text-zinc-600 focus:border-violet-500/40"
              />
            </div>
            <button
              onClick={doSearch}
              className="p-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 text-violet-400 border border-violet-500/20"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex gap-1">
            <button
              onClick={createNote}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-bold bg-violet-600/20 hover:bg-violet-600/30 text-violet-400 border border-violet-500/20 transition-all"
            >
              <Plus className="w-3 h-3" /> Заметка
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-bold bg-white/5 hover:bg-white/10 text-zinc-400 border border-white/5 transition-all"
            >
              <Upload className="w-3 h-3" /> Загрузить
            </button>
            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={e => e.target.files && uploadFiles(e.target.files)} />
          </div>
          {uploadMsg && <p className="text-[10px] text-emerald-400 text-center">{uploadMsg}</p>}
        </div>

        {/* breadcrumbs */}
        <div className="px-3 py-1.5 flex items-center gap-1 flex-wrap border-b border-white/5">
          <button onClick={() => loadDir('')} className="text-[10px] text-zinc-500 hover:text-violet-400 transition-colors">
            <Home className="w-3 h-3" />
          </button>
          {crumbs.map((c, i) => (
            <React.Fragment key={c.path}>
              <ChevronRight className="w-2.5 h-2.5 text-zinc-700" />
              <button
                onClick={() => loadDir(c.path)}
                className={`text-[10px] truncate max-w-[80px] hover:text-violet-400 transition-colors ${i === crumbs.length - 1 ? 'text-zinc-300 font-bold' : 'text-zinc-500'}`}
              >
                {c.label}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* file list */}
        <div className="flex-1 overflow-y-auto py-1">
          {loadingList ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
            </div>
          ) : searchResults !== null ? (
            <div className="flex flex-col">
              <div className="px-3 py-1.5 flex items-center justify-between">
                <span className="text-[9px] uppercase font-bold text-zinc-600">Результаты ({searchResults.length})</span>
                <button onClick={() => { setSearchResults(null); setSearchQ(''); }} className="text-zinc-600 hover:text-zinc-400">
                  <X className="w-3 h-3" />
                </button>
              </div>
              {searchResults.length === 0
                ? <p className="text-[10px] text-zinc-600 italic px-3">Ничего не найдено</p>
                : searchResults.map(r => (
                  <button
                    key={r.path}
                    onClick={() => { setSearchResults(null); openFile(r.path); }}
                    className="w-full text-left px-3 py-2 hover:bg-white/5 border-b border-white/5"
                  >
                    <p className="text-[11px] font-semibold text-zinc-300 truncate">{r.name}</p>
                    {r.matchLine && <p className="text-[9px] text-zinc-600 truncate mt-0.5">{r.matchLine}</p>}
                  </button>
                ))
              }
            </div>
          ) : (
            items.map(item => (
              <div
                key={item.path}
                className={`group flex items-center justify-between px-3 py-1.5 cursor-pointer hover:bg-white/5 transition-all ${selectedFile === item.path ? 'bg-violet-600/10' : ''}`}
                onClick={() => item.isDir ? loadDir(item.path) : openFile(item.path)}
              >
                <div className="flex items-center gap-2 truncate">
                  {item.isDir
                    ? <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                    : <FileIcon ext={item.ext} />
                  }
                  <span className={`text-xs truncate ${selectedFile === item.path ? 'text-violet-300 font-semibold' : 'text-zinc-400 group-hover:text-zinc-200'}`}>
                    {item.name}
                  </span>
                </div>
                <button
                  onClick={e => { e.stopPropagation(); deleteItem(item.path); }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 text-zinc-600 hover:text-red-400 transition-all shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── RIGHT: viewer / editor ──────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedFile ? (
          <>
            {/* toolbar */}
            <div className="px-5 py-3 border-b border-white/5 flex items-center justify-between shrink-0 bg-zinc-950/20">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => { setSelectedFile(null); setEditMode(false); }}
                  className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-zinc-300"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <p className="text-sm font-bold text-zinc-200 leading-tight">{selectedFile.split('/').pop()}</p>
                  <p className="text-[9px] text-zinc-600">{selectedFile}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {editMode ? (
                  <>
                    <button onClick={() => setEditMode(false)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-white/10 hover:bg-white/5 text-zinc-400">
                      <X className="w-3.5 h-3.5" /> Отмена
                    </button>
                    <button onClick={saveFile} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-50">
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      Сохранить
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => loadDir(currentPath)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500">
                      <RefreshCcw className="w-3.5 h-3.5" />
                    </button>
                    {selectedFile.endsWith('.md') && (
                      <button onClick={() => { setEditContent(fileContent); setEditMode(true); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-white/10 hover:bg-white/5 text-zinc-300">
                        <Edit3 className="w-3.5 h-3.5" /> Редактировать
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* content area */}
            <div className="flex-1 overflow-y-auto">
              {loadingFile ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
                </div>
              ) : editMode ? (
                <textarea
                  value={editContent}
                  onChange={e => setEditContent(e.target.value)}
                  className="w-full h-full p-8 bg-transparent resize-none outline-none font-mono text-sm text-zinc-300 leading-relaxed"
                  spellCheck={false}
                />
              ) : isImage(selectedFile) ? (
                <div className="flex items-center justify-center p-8">
                  <img src={`/api/obsidian?action=read&path=${encodeURIComponent(selectedFile)}`} alt="" className="max-w-full rounded-xl border border-white/5" />
                </div>
              ) : (
                <div
                  className="obsidian-preview p-8 max-w-3xl mx-auto text-sm text-zinc-300 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: renderMd(fileContent) }}
                />
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center">
              <FileText className="w-8 h-8 text-violet-400" />
            </div>
            <div>
              <h3 className="font-bold text-zinc-300 mb-1">Obsidian Vault</h3>
              <p className="text-xs text-zinc-600 max-w-[280px]">Выберите файл слева для просмотра, или создайте новую заметку.</p>
            </div>
          </div>
        )}
      </div>

      <style jsx global>{`
        .obsidian-h { font-weight: 700; color: #e4e4e7; margin: 1rem 0 0.5rem; }
        h1.obsidian-h { font-size: 1.5rem; border-bottom: 1px solid rgba(255,255,255,0.07); padding-bottom: 0.4rem; }
        h2.obsidian-h { font-size: 1.25rem; }
        h3.obsidian-h { font-size: 1.1rem; color: #a78bfa; }
        .obsidian-preview li { margin: 0.15rem 0; }
      `}</style>
      </div>
      )}
    </div>
  );
}
