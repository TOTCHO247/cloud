'use client';

import React, { useState, useEffect, useRef } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore, DocumentItem } from '@/store/useWorkspaceStore';
import { usePresenceStore } from '@/store/usePresenceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase/client';
import {
  FileText,
  Plus,
  Search,
  Star,
  Trash2,
  Clock,
  MessageSquare,
  Sparkles,
  RefreshCcw,
  CheckCircle,
  AlertCircle,
  Eye,
  Keyboard,
  Send,
  X,
  BookOpen,
  Check,
  Loader2
} from 'lucide-react';

export default function DocsPage() {
  return (
    <WorkspaceShell>
      <DocsContent />
    </WorkspaceShell>
  );
}

function DocsContent() {
  const { profile } = useAuthStore();
  const { 
    documents, 
    createDocument, 
    updateDocument, 
    deleteDocument, 
    toggleFavoriteDocument,
    comments,
    loadComments,
    addComment,
    activeWorkspace,
    loadWorkspaceData
  } = useWorkspaceStore();

  const { updateTypingStatus } = usePresenceStore();

  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [docSearch, setDocSearch] = useState('');
  const [syncStatus, setSyncStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [activeTypers, setActiveTypers] = useState<string[]>([]);
  const [commentPanelOpen, setCommentPanelOpen] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [showMobileDocList, setShowMobileDocList] = useState(false);
  const [obsidianModal, setObsidianModal] = useState(false);
  const [obsidianPath, setObsidianPath] = useState('');
  const [obsidianSaving, setObsidianSaving] = useState(false);
  const [obsidianDone, setObsidianDone] = useState(false);

  // Load workspace member profiles
  useEffect(() => {
    if (!activeWorkspace) return;
    const loadMembers = async () => {
      const { data: relations } = await supabase
        .from('workspace_members')
        .select('user_id');
      if (relations) {
        const { data: profiles } = await supabase.from('profiles').select('*');
        if (profiles) {
          setMembers(profiles);
        }
      }
    };
    loadMembers();
  }, [activeWorkspace]);

  const editorRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const broadcastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Timestamp of the last LOCAL keystroke — used to avoid overwriting active input
  const lastLocalEditRef = useRef<number>(0);

  // Sync textarea content when switching documents (uncontrolled textarea)
  useEffect(() => {
    if (editorRef.current && activeDoc) {
      editorRef.current.value = activeDoc.content || '';
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDocId]);

  // Pick first document by default
  const nonDeletedDocs = documents.filter(d => !d.is_deleted);
  const filteredDocs = nonDeletedDocs.filter(d => 
    d.title.toLowerCase().includes(docSearch.toLowerCase())
  );

  useEffect(() => {
    if (!selectedDocId) {
      const first = documents.find(d => !d.is_deleted);
      if (first) setSelectedDocId(first.id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents.length, selectedDocId]);

  const activeDoc = documents.find(d => d.id === selectedDocId);

  // Load comments when document changes
  useEffect(() => {
    if (selectedDocId) {
      loadComments(null, selectedDocId);
    }
  }, [selectedDocId, loadComments]);

  // Subscribe to document broadcast changes
  useEffect(() => {
    if (!selectedDocId || !activeWorkspace) return;

    const channel = supabase.channel(`doc-channel-${selectedDocId}`);

    channel
      .on('broadcast', { event: 'content_change' }, (payload: any) => {
        const { docId, content, title, senderId } = payload.payload;
        if (senderId !== profile?.id) {
          // Always keep store in sync (for titles, doc list, etc.)
          useWorkspaceStore.setState(state => ({
            documents: state.documents.map(d => d.id === docId ? { ...d, content, title, updated_at: new Date().toISOString() } : d)
          }));
          // Only update the textarea DOM if this doc is active AND the local
          // user has NOT typed in the last 600ms (to avoid overwriting mid-input)
          if (docId === selectedDocId && editorRef.current) {
            const isLocallyActive = Date.now() - lastLocalEditRef.current < 600;
            if (!isLocallyActive) {
              const el = editorRef.current;
              const start = el.selectionStart;
              const end = el.selectionEnd;
              const wasFocused = document.activeElement === el;
              el.value = content;
              if (wasFocused) {
                el.focus();
                el.setSelectionRange(start, end);
              }
            }
          }
        }
      })
      .on('broadcast', { event: 'typing' }, (payload: any) => {
        const { username, isTyping } = payload.payload;
        setActiveTypers(prev => {
          if (isTyping) {
            if (prev.includes(username)) return prev;
            return [...prev, username];
          } else {
            return prev.filter(name => name !== username);
          }
        });
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [selectedDocId, activeWorkspace, profile]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!activeDoc || !profile || !activeWorkspace) return;

    const content = e.target.value;
    setSyncStatus('saving');

    // Mark this as a local edit to block incoming remote overwrites for 600ms
    lastLocalEditRef.current = Date.now();

    // Update local Zustand state immediately for smooth editing
    useWorkspaceStore.setState(state => ({
      documents: state.documents.map(d => d.id === activeDoc.id ? { ...d, content } : d)
    }));

    // Trigger typing presence updates
    updateTypingStatus(true);

    // Debounce the broadcast — send at most once every 150ms to reduce conflicts
    if (broadcastTimeoutRef.current) clearTimeout(broadcastTimeoutRef.current);
    const docId = activeDoc.id;
    const title = activeDoc.title;
    const senderId = profile.id;
    broadcastTimeoutRef.current = setTimeout(() => {
      supabase.channel(`doc-channel-${docId}`).send({
        type: 'broadcast',
        event: 'content_change',
        payload: { docId, content, title, senderId }
      });
      supabase.channel(`doc-channel-${docId}`).send({
        type: 'broadcast',
        event: 'typing',
        payload: { username: profile.full_name || profile.username, isTyping: true }
      });
    }, 150);

    // Clear previous save debounce
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(async () => {
      try {
        await updateDocument(activeDoc.id, activeDoc.title, content);
        setSyncStatus('saved');
      } catch {
        setSyncStatus('error');
      }

      updateTypingStatus(false);
      supabase.channel(`doc-channel-${activeDoc.id}`).send({
        type: 'broadcast',
        event: 'typing',
        payload: {
          username: profile.full_name || profile.username,
          isTyping: false
        }
      });
    }, 1000);
  };

  const handleTitleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeDoc) return;
    const title = e.target.value;

    useWorkspaceStore.setState(state => ({
      documents: state.documents.map(d => d.id === activeDoc.id ? { ...d, title } : d)
    }));

    // Broadcast header title change
    supabase.channel(`doc-channel-${activeDoc.id}`).send({
      type: 'broadcast',
      event: 'content_change',
      payload: {
        docId: activeDoc.id,
        content: activeDoc.content,
        title,
        senderId: profile?.id
      }
    });

    await updateDocument(activeDoc.id, title, activeDoc.content);
  };

  const handleCreateNewDoc = async () => {
    const title = prompt('Введите название документа:');
    if (!title) return;
    const newDoc = await createDocument(title);
    if (newDoc) {
      setSelectedDocId(newDoc.id);
    }
  };

  const handleAddDocComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedDocId) return;

    await addComment(newComment, null, selectedDocId);
    setNewComment('');
  };

  const saveDocToObsidian = async () => {
    if (!activeDoc) return;
    setObsidianSaving(true);
    const dest = obsidianPath.trim() || activeDoc.title + '.md';
    const finalPath = dest.endsWith('.md') ? dest : dest + '.md';
    const fd = new FormData();
    fd.append('action', 'save');
    fd.append('path', finalPath);
    fd.append('content', editorRef.current?.value ?? activeDoc.content);
    await fetch('/api/obsidian', { method: 'POST', body: fd });
    setObsidianSaving(false);
    setObsidianDone(true);
    setTimeout(() => { setObsidianDone(false); setObsidianModal(false); setObsidianPath(''); }, 1500);
  };

  return (
    <div className="flex h-[calc(100vh-64px)] relative overflow-hidden">

      {/* Mobile backdrop */}
      {showMobileDocList && (
        <div
          className="md:hidden fixed inset-0 bg-black/60 z-30"
          onClick={() => setShowMobileDocList(false)}
        />
      )}

      {/* LEFT: Documents list column */}
      <div className={`
        absolute md:relative top-0 bottom-0 left-0 z-40 md:z-auto
        w-64 md:w-72 shrink-0 border-r border-white/5 bg-[#0a0b0d] md:bg-[#0a0b0d]/70
        flex flex-col justify-between overflow-hidden
        transition-transform duration-200 ease-in-out
        ${showMobileDocList ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        
        {/* Search & Actions */}
        <div className="p-4 flex flex-col gap-3 border-b border-white/5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Заметки пространства</span>
            <button 
              onClick={handleCreateNewDoc}
              className="p-1 rounded hover:bg-white/5 text-zinc-400 hover:text-white"
              title="Создать заметку"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder="Поиск заметок..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/5 hover:border-white/10 outline-none text-xs text-zinc-300 placeholder:text-zinc-600"
            />
          </div>
        </div>

        {/* List items */}
        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-0.5">
          {filteredDocs.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-600 italic">Заметки не найдены</div>
          ) : (
            filteredDocs.map(doc => {
              const isActive = selectedDocId === doc.id;
              return (
                <button
                  key={doc.id}
                  onClick={() => { setSelectedDocId(doc.id); setShowMobileDocList(false); }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs text-left transition-all ${isActive ? 'bg-violet-600/10 text-violet-400 font-bold' : 'hover:bg-white/5 text-zinc-400 hover:text-zinc-200'}`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <FileText className={`w-4 h-4 shrink-0 ${isActive ? 'text-violet-400' : 'text-zinc-500'}`} />
                    <span className="truncate">{doc.title}</span>
                  </div>
                  {doc.is_favorite && <Star className="w-3 h-3 text-yellow-500 fill-yellow-500 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* CENTER: Textarea note workspace editor */}
      <div className="flex-1 bg-[#08090a] flex flex-col overflow-hidden relative">
        {activeDoc ? (
          <>
            {/* Editor Top Bar (details, co-authors typing, sync status) */}
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-zinc-950/20 shrink-0">
              
              <div className="flex items-center gap-2 md:gap-3 min-w-0">
                <button
                  onClick={() => setShowMobileDocList(true)}
                  className="md:hidden p-1.5 rounded-lg hover:bg-white/5 text-zinc-400 shrink-0"
                >
                  <FileText className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={activeDoc.title}
                  onChange={handleTitleChange}
                  className="bg-transparent text-sm font-bold text-zinc-200 focus:text-white outline-none min-w-0 max-w-[120px] sm:max-w-[200px]"
                />
                
                {/* Sync badge */}
                <div className="flex items-center gap-1.5 text-[9px] font-semibold text-zinc-500 bg-white/5 border border-white/5 px-2 py-0.5 rounded-md">
                  {syncStatus === 'saving' && <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse" />}
                  {syncStatus === 'saved' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                  {syncStatus === 'error' && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                  <span>{syncStatus === 'saving' ? 'Сохранение...' : syncStatus === 'saved' ? 'Сохранено' : 'Ошибка синхронизации'}</span>
                </div>
              </div>

              {/* Typing indicators */}
              <div className="flex items-center gap-4">
                {activeTypers.length > 0 && (
                  <span className="text-[10px] font-bold text-violet-400 animate-pulse">
                    {activeTypers.join(', ')} печатает...
                  </span>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => { setObsidianPath(activeDoc.title + '.md'); setObsidianModal(true); }}
                    className="p-1.5 rounded-lg border border-white/5 hover:bg-violet-600/20 hover:border-violet-500/30 text-zinc-500 hover:text-violet-400 transition-all"
                    title="Сохранить в Obsidian"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => toggleFavoriteDocument(activeDoc.id)}
                    className={`p-1.5 rounded-lg border border-white/5 hover:bg-white/5 ${activeDoc.is_favorite ? 'text-yellow-500' : 'text-zinc-500'}`}
                    title="В избранное"
                  >
                    <Star className={`w-4 h-4 ${activeDoc.is_favorite ? 'fill-yellow-500' : ''}`} />
                  </button>
                  <button 
                    onClick={() => setCommentPanelOpen(!commentPanelOpen)}
                    className={`p-1.5 rounded-lg border border-white/5 hover:bg-white/5 ${commentPanelOpen ? 'text-violet-400 bg-violet-600/10' : 'text-zinc-500'}`}
                    title="Обсуждение"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={async () => {
                      if (confirm('Вы уверены, что хотите удалить этот документ?')) {
                        await deleteDocument(activeDoc.id);
                        setSelectedDocId(null);
                        if (activeWorkspace) await loadWorkspaceData(activeWorkspace.id);
                      }
                    }}
                    className="p-1.5 rounded-lg border border-white/5 hover:bg-red-500/10 text-zinc-500 hover:text-red-400"
                    title="Удалить"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

            </div>

            {/* Note Editor Area */}
            <div className="flex-1 p-8 overflow-y-auto flex justify-center bg-[#07080a]">
              <textarea
                key={selectedDocId}
                ref={editorRef}
                defaultValue={activeDoc.content}
                onChange={handleTextChange}
                placeholder="Начните вводить текст (поддерживается markdown)..."
                className="w-full max-w-3xl bg-transparent resize-none outline-none font-mono text-zinc-300 placeholder:text-zinc-700 text-sm leading-relaxed border-none h-full"
              />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-3">
            <FileText className="w-10 h-10 text-zinc-700 animate-pulse" />
            <h4 className="font-bold text-zinc-400">Документ не выбран</h4>
            <p className="text-xs text-zinc-600 max-w-[280px]">Выберите заметку из списка слева или создайте новую, чтобы начать.</p>
            <button
              onClick={() => setShowMobileDocList(true)}
              className="md:hidden mt-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
            >
              Открыть список заметок
            </button>
          </div>
        )}
      </div>

      {/* Obsidian Save Modal */}
      {obsidianModal && activeDoc && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-[#0e0f12] border border-white/10 rounded-2xl p-6 w-[340px] shadow-2xl flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/20 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-violet-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-zinc-200">Сохранить в Obsidian</p>
                <p className="text-[10px] text-zinc-600">Путь относительно корня vault</p>
              </div>
            </div>
            <input
              autoFocus
              value={obsidianPath}
              onChange={e => setObsidianPath(e.target.value)}
              placeholder="Например: Документы/Заметка.md"
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-zinc-200 outline-none focus:border-violet-500/40"
              onKeyDown={e => e.key === 'Enter' && saveDocToObsidian()}
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setObsidianModal(false); setObsidianPath(''); }} className="px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-300 rounded-lg hover:bg-white/5">
                Отмена
              </button>
              <button
                onClick={saveDocToObsidian}
                disabled={obsidianSaving || obsidianDone}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold disabled:opacity-60 transition-all"
              >
                {obsidianSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : obsidianDone ? <Check className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                {obsidianDone ? 'Сохранено!' : 'Сохранить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RIGHT: Collaborative comments sidebar */}
      {activeDoc && commentPanelOpen && (
        <div className="w-72 shrink-0 border-l border-white/5 bg-[#0a0b0d] flex flex-col justify-between overflow-hidden">
          
          <div className="p-4 border-b border-white/5 flex items-center justify-between text-left shrink-0">
            <span className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-violet-400" />
              Обсуждение заметки ({comments.length})
            </span>
            <button onClick={() => setCommentPanelOpen(false)} className="text-zinc-500 hover:text-zinc-300">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* List comments */}
          <div className="flex-grow overflow-y-auto p-4 flex flex-col gap-4 text-left">
            {comments.length === 0 ? (
              <span className="text-[11px] text-zinc-700 italic block py-4 text-center">Для этой заметки пока нет комментариев.</span>
            ) : (
              comments.map(comment => {
                const commentUser = members.find(m => m.id === comment.user_id);
                const displayName = commentUser?.full_name || commentUser?.username || 'Участник';
                const initials = displayName.charAt(0).toUpperCase();
                return (
                <div key={comment.id} className="flex gap-2.5 items-start text-xs">
                  <div className="w-6.5 h-6.5 rounded-full bg-violet-600 flex items-center justify-center text-[9px] font-extrabold text-white shrink-0">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-zinc-300">{displayName}</p>
                    <p className="text-zinc-400 leading-normal mt-1">{comment.content}</p>
                    <span className="text-[8px] text-zinc-600 block mt-1">
                      {new Date(comment.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              );
              })
            )}
          </div>

          {/* Write comment */}
          <form onSubmit={handleAddDocComment} className="p-4 border-t border-white/5 bg-zinc-950/40 flex gap-2">
            <input
              type="text"
              required
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Написать комментарий..."
              className="flex-1 bg-white/5 border border-white/5 rounded-xl px-3 py-1.5 text-xs text-zinc-200 outline-none placeholder:text-zinc-700"
            />
            <button 
              type="submit"
              className="p-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white shrink-0 active:scale-95 transition-all"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

        </div>
      )}

    </div>
  );
}
