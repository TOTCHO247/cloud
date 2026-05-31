'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase/client';
import {
  Send,
  Paperclip,
  Download,
  ExternalLink,
  MessageSquare,
  Users,
  Search,
  Loader2,
  Smile,
  Copy,
  Edit3,
  Trash2,
  Check,
  X,
  Sparkles,
  BarChart2
} from 'lucide-react';
import { usePolling } from '@/hooks/usePolling';

export default function ChatPage() {
  return (
    <WorkspaceShell>
      <ChatContent />
    </WorkspaceShell>
  );
}

function ChatContent() {
  const { profile } = useAuthStore();
  const { activeWorkspace } = useWorkspaceStore();

  const [messages, setMessages]       = useState<any[]>([]);
  const [inputText, setInputText]     = useState('');
  const [loading, setLoading]         = useState(true);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [uploading, setUploading]     = useState(false);
  const [members, setMembers]         = useState<any[]>([]);
  const [chatSearch, setChatSearch]   = useState('');
  const [showMobilePanel, setShowMobilePanel] = useState(false);

  // Message action state
  const [hoveredMsgId, setHoveredMsgId]     = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId]     = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [copied, setCopied]                 = useState<string | null>(null);
  const [reactions, setReactions]           = useState<Record<string, Record<string, string[]>>>({});
  const [reactionPickerMsg, setReactionPickerMsg] = useState<string | null>(null);
  const [summarizing, setSummarizing]       = useState(false);
  const [summary, setSummary]               = useState<string | null>(null);
  const [showPollModal, setShowPollModal]   = useState(false);
  const [pollQuestion, setPollQuestion]     = useState('');
  const [pollOptions, setPollOptions]       = useState(['', '']);
  const [polls, setPolls]                   = useState<Record<string, { question: string; options: string[]; votes: Record<string, string> }>>({});

  const QUICK_EMOJIS = ['👍','❤️','😂','🔥','👀','✅'];

  const handleSummarize = async () => {
    if (!activeWorkspace || !profile || messages.length === 0) return;
    setSummarizing(true);
    try {
      const last20 = messages.slice(-20).map(m => `${m.sender_name}: ${m.content || '[файл]'}`).join('\n');
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: profile.id,
          workspaceId: activeWorkspace.id,
          message: `Подведи итог этих сообщений чата в 3-5 пунктах. Выдели ключевые решения и задачи. Сообщения:\n\n${last20}`,
        }),
      });
      const data = await res.json();
      setSummary(data.reply?.replace(/\[ACTION:[^\]]+\]/gi, '').trim() || null);
    } catch {}
    setSummarizing(false);
  };

  const handleCreatePoll = () => {
    if (!pollQuestion.trim() || pollOptions.filter(o => o.trim()).length < 2) return;
    const opts = pollOptions.filter(o => o.trim());
    const pollId = Date.now().toString();
    setPolls(prev => ({ ...prev, [pollId]: { question: pollQuestion.trim(), options: opts, votes: {} } }));
    setPollQuestion('');
    setPollOptions(['', '']);
    setShowPollModal(false);
  };

  const handleVote = (pollId: string, option: string) => {
    if (!profile?.id) return;
    setPolls(prev => ({
      ...prev,
      [pollId]: {
        ...prev[pollId],
        votes: { ...prev[pollId].votes, [profile.id]: option },
      },
    }));
  };

  const handleReact = (msgId: string, emoji: string) => {
    if (!profile?.id) return;
    setReactions(prev => {
      const msgR = { ...(prev[msgId] || {}) };
      const users = msgR[emoji] ? [...msgR[emoji]] : [];
      const idx = users.indexOf(profile.id);
      if (idx >= 0) users.splice(idx, 1); else users.push(profile.id);
      if (users.length === 0) delete msgR[emoji]; else msgR[emoji] = users;
      return { ...prev, [msgId]: msgR };
    });
    setReactionPickerMsg(null);
  };

  const messagesEndRef  = useRef<HTMLDivElement>(null);
  const fileInputRef    = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const draftKey = () => `chat_draft_${activeWorkspace?.id ?? ''}`;

  const scrollToBottom = () => {
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  // Restore draft when workspace changes
  useEffect(() => {
    if (!activeWorkspace) return;
    const saved = localStorage.getItem(draftKey());
    setInputText(saved ?? '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace?.id]);

  // Load messages + members
  useEffect(() => {
    if (!activeWorkspace) return;
    const load = async () => {
      setLoading(true);
      const { data: msgs } = await supabase
        .from('messages')
        .select('*')
        .eq('workspace_id', activeWorkspace.id);

      if (msgs) {
        setMessages(msgs.sort((a: any, b: any) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        ));
      }

      const { data: relations } = await supabase.from('workspace_members').select('user_id');
      if (relations) {
        const uids = relations.map((r: any) => r.user_id);
        const { data: profiles } = await supabase.from('profiles').select('*');
        if (profiles) setMembers(profiles.filter((p: any) => uids.includes(p.id)));
      }
      setLoading(false);
      scrollToBottom();
    };
    load();
  }, [activeWorkspace]);

  // Realtime: new messages + typing
  useEffect(() => {
    if (!activeWorkspace) return;

    const dbChannel = supabase
      .channel(`db-changes-${activeWorkspace.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload: any) => {
        const msg = payload.new;
        if (msg?.workspace_id === activeWorkspace.id) {
          setMessages(prev => prev.find(m => m.id === msg.id) ? prev : [...prev, msg]);
          scrollToBottom();
        }
      })
      .subscribe();

    const typingChannel = supabase
      .channel(`chat-typing-${activeWorkspace.id}`)
      .on('broadcast', { event: 'typing' }, (payload: any) => {
        const { userId, username, isTyping } = payload.payload;
        if (userId !== profile?.id) {
          setTypingUsers(prev =>
            isTyping
              ? prev.includes(username) ? prev : [...prev, username]
              : prev.filter(n => n !== username)
          );
        }
      })
      .subscribe();

    return () => { dbChannel.unsubscribe(); typingChannel.unsubscribe(); };
  }, [activeWorkspace, profile]);

  // Fallback polling: fetch messages newer than last seen
  const pollMessages = useCallback(async () => {
    if (!activeWorkspace || editingMsgId) return;
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('workspace_id', activeWorkspace.id);
    if (data) {
      const sorted = data.sort((a: any, b: any) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      setMessages(prev => {
        if (prev.length === sorted.length &&
            prev.every((m, i) => m.id === sorted[i].id && m.content === sorted[i].content)) {
          return prev;
        }
        return sorted;
      });
    }
  }, [activeWorkspace, editingMsgId]);

  usePolling(pollMessages, 1000, !!activeWorkspace);

  // ── input handlers ──────────────────────────────────────
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputText(val);
    localStorage.setItem(draftKey(), val);

    if (!profile || !activeWorkspace) return;
    supabase.channel(`chat-typing-${activeWorkspace.id}`).send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: profile.id, username: profile.full_name || profile.username, isTyping: true }
    });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      supabase.channel(`chat-typing-${activeWorkspace.id}`).send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId: profile.id, username: profile.full_name || profile.username, isTyping: false }
      });
    }, 1500);
  };

  const handleSendMessage = async (e: React.FormEvent, filePayload?: { url: string; name: string; type: string }) => {
    e.preventDefault();
    if (!profile || !activeWorkspace) return;
    if (!inputText.trim() && !filePayload) return;

    const content = inputText;
    setInputText('');
    localStorage.removeItem(draftKey());

    const { data: newMsg, error } = await supabase
      .from('messages')
      .insert({
        workspace_id: activeWorkspace.id,
        sender_id: profile.id,
        sender_name: profile.full_name || profile.username,
        sender_avatar: profile.avatar_url,
        content,
        file_url: filePayload?.url || null,
        file_name: filePayload?.name || null,
        file_type: filePayload?.type || null
      })
      .select()
      .single();

    if (error) console.error('Failed to send message:', error);
  };

  // ── message CRUD ────────────────────────────────────────
  const handleCopy = (content: string, msgId: string) => {
    const text = content || '';
    if (typeof navigator !== 'undefined' && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
    setCopied(msgId);
    setTimeout(() => setCopied(null), 1500);
  };

  const handleStartEdit = (msg: any) => {
    setEditingMsgId(msg.id);
    setEditingContent(msg.content);
  };

  const handleSaveEdit = async (msgId: string) => {
    const trimmed = editingContent.trim();
    if (!trimmed) return;
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, content: trimmed } : m));
    setEditingMsgId(null);
    await supabase.from('messages').update({ content: trimmed }).eq('id', msgId);
  };

  const handleDelete = async (msgId: string) => {
    setMessages(prev => prev.filter(m => m.id !== msgId));
    await supabase.from('messages').delete().eq('id', msgId);
  };

  // ── file upload ─────────────────────────────────────────
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !activeWorkspace || !profile) return;
    const file = e.target.files[0];
    setUploading(true);
    try {
      const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
      const path = `${activeWorkspace.id}/chat/${safeName}`;
      const { data, error } = await supabase.storage.from('workspace-files').upload(path, file);
      if (error) { alert('Не удалось загрузить файл: ' + error.message); return; }
      await handleSendMessage({ preventDefault: () => {} } as any, {
        url: `/api/storage/file/${data?.path || path}`,
        name: file.name,
        type: file.type || 'application/octet-stream'
      });
    } catch (err: any) {
      alert('Ошибка: ' + err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // ── clipboard helper ────────────────────────────────────
  const fallbackCopy = (text: string) => {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
      document.body.appendChild(el);
      el.focus(); el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    } catch {}
  };

  // ── URL renderer ────────────────────────────────────────
  const renderContent = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.split(urlRegex).map((part, i) =>
      part.match(urlRegex) ? (
        <a key={i} href={part} target="_blank" rel="noopener noreferrer"
          className="text-violet-300 hover:underline inline-flex items-center gap-1 font-semibold">
          {part}<ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      ) : part
    );
  };

  const filteredMessages = messages.filter(m =>
    (m.content ?? '').toLowerCase().includes(chatSearch.toLowerCase()) ||
    (m.sender_name ?? '').toLowerCase().includes(chatSearch.toLowerCase()) ||
    (m.file_name ?? '').toLowerCase().includes(chatSearch.toLowerCase())
  );

  return (
    <div
      className="flex h-[calc(100vh-64px)] overflow-hidden bg-[#08090a] relative"
      onClick={() => setReactionPickerMsg(null)}
    >

      {/* Mobile backdrop */}
      {showMobilePanel && (
        <div
          className="md:hidden fixed inset-0 bg-black/60 z-30"
          onClick={() => setShowMobilePanel(false)}
        />
      )}

      {/* Left panel */}
      <div className={`
        absolute md:relative top-0 bottom-0 left-0 z-40 md:z-auto
        w-64 md:w-72 shrink-0 border-r border-white/5 bg-[#0a0b0d] md:bg-[#0a0b0d]/70
        flex flex-col overflow-hidden
        transition-transform duration-200 ease-in-out
        ${showMobilePanel ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-4 border-b border-white/5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-left">
            <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Каналы и контакты</span>
            <Users className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={chatSearch}
              onChange={e => setChatSearch(e.target.value)}
              placeholder="Поиск в чате..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/5 outline-none text-xs text-zinc-300 placeholder:text-zinc-600"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-3 text-left">
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] uppercase font-bold text-zinc-600 px-2.5 mb-1.5">Общие каналы</span>
            <button className="w-full flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-bold bg-violet-600/10 text-violet-400">
              <MessageSquare className="w-4 h-4" />
              <span>💬 #общий-чат</span>
            </button>
          </div>
          <div className="flex flex-col gap-1.5 mt-2">
            <span className="text-[9px] uppercase font-bold text-zinc-600 px-2.5">Команда в сети ({members.length})</span>
            <div className="flex flex-col gap-0.5 max-h-[220px] overflow-y-auto">
              {members.map(member => (
                <div key={member.id} className="flex items-center justify-between p-2 rounded-xl text-xs hover:bg-white/5 text-zinc-400">
                  <div className="flex items-center gap-2 truncate">
                    <div className="w-6 h-6 rounded-full bg-zinc-800 border border-white/10 overflow-hidden shrink-0">
                      {member.avatar_url
                        ? <img src={member.avatar_url} alt="" className="w-full h-full object-cover" />
                        : <span className="w-full h-full flex items-center justify-center text-[9px] font-bold text-violet-400">{member.full_name?.charAt(0).toUpperCase()}</span>
                      }
                    </div>
                    <span className="truncate">{member.full_name || member.username}</span>
                  </div>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main chat */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-4 md:px-6 py-4 border-b border-white/5 flex items-center justify-between bg-zinc-950/20 shrink-0 text-left">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowMobilePanel(true)}
              className="md:hidden p-1.5 rounded-lg hover:bg-white/5 text-zinc-400"
            >
              <Users className="w-4 h-4" />
            </button>
            <div>
              <h3 className="text-sm font-bold text-zinc-200"># общий-чат</h3>
              <p className="text-[10px] text-zinc-500 mt-0.5 hidden sm:block">Основное пространство для обсуждения рабочих вопросов</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {typingUsers.length > 0 && (
              <span className="text-[10px] text-violet-400 animate-pulse font-medium hidden sm:block">
                {typingUsers.join(', ')} {typingUsers.length === 1 ? 'печатает' : 'печатают'}...
              </span>
            )}
            <button
              onClick={() => setShowPollModal(true)}
              title="Создать опрос"
              className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500 hover:text-violet-400 transition-colors"
            >
              <BarChart2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleSummarize}
              disabled={summarizing || messages.length === 0}
              title="Подвести итоги чата"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 text-[10px] font-bold transition-all disabled:opacity-40"
            >
              {summarizing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              <span className="hidden sm:inline">Итоги</span>
            </button>
          </div>
        </div>

        {/* AI Summary banner */}
        {summary && (
          <div className="mx-4 mt-3 p-3.5 rounded-xl border border-violet-500/20 bg-violet-500/8 flex flex-col gap-2 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">Итоги чата (AI)</span>
              </div>
              <button onClick={() => setSummary(null)} className="p-0.5 rounded text-zinc-600 hover:text-zinc-300">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">{summary}</p>
          </div>
        )}

        {/* Active polls */}
        {Object.keys(polls).length > 0 && (
          <div className="mx-4 mt-2 flex flex-col gap-2 shrink-0">
            {Object.entries(polls).map(([pollId, poll]) => {
              const totalVotes = Object.keys(poll.votes).length;
              const myVote = poll.votes[profile?.id || ''];
              return (
                <div key={pollId} className="p-3.5 rounded-xl border border-blue-500/20 bg-blue-500/5 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BarChart2 className="w-3.5 h-3.5 text-blue-400" />
                      <span className="text-xs font-bold text-zinc-200">{poll.question}</span>
                    </div>
                    <span className="text-[9px] text-zinc-500">{totalVotes} голос(ов)</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {poll.options.map(opt => {
                      const votes = Object.values(poll.votes).filter(v => v === opt).length;
                      const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                      const isMyVote = myVote === opt;
                      return (
                        <button
                          key={opt}
                          onClick={() => handleVote(pollId, opt)}
                          className={`relative w-full text-left px-3 py-2 rounded-lg overflow-hidden border transition-all ${isMyVote ? 'border-blue-500/40 text-blue-300' : 'border-white/10 text-zinc-400 hover:border-white/20'}`}
                        >
                          <div className="absolute inset-0 transition-all duration-500" style={{ width: `${pct}%`, background: isMyVote ? 'rgba(59,130,246,0.2)' : 'rgba(255,255,255,0.04)' }} />
                          <div className="relative flex items-center justify-between text-xs font-semibold">
                            <span>{opt}</span>
                            <span className="text-[10px] opacity-70">{pct}%</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Messages */}
        <div className="flex-grow overflow-y-auto p-3 sm:p-6 flex flex-col gap-3 sm:gap-4">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-zinc-500">
              <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
              <span className="text-xs">Загрузка сообщений...</span>
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-zinc-600 gap-2">
              <MessageSquare className="w-8 h-8 text-zinc-700 animate-bounce" />
              <p className="text-xs italic">Нет сообщений. Напишите что-нибудь первое!</p>
            </div>
          ) : (
            filteredMessages.map((msg, idx) => {
              const isOwn = msg.sender_id === profile?.id;
              const isEditing = editingMsgId === msg.id;
              const isHovered = hoveredMsgId === msg.id;

              // Date separator logic
              const msgDate = new Date(msg.created_at).toDateString();
              const prevDate = idx > 0 ? new Date(filteredMessages[idx - 1].created_at).toDateString() : null;
              const showDateSep = msgDate !== prevDate;
              const today = new Date().toDateString();
              const yesterday = new Date(Date.now() - 86400000).toDateString();
              const dateSepLabel = msgDate === today ? 'Сегодня'
                : msgDate === yesterday ? 'Вчера'
                : new Date(msg.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

              return (
                <React.Fragment key={msg.id}>
                {showDateSep && (
                  <div className="flex items-center gap-3 my-1">
                    <div className="flex-1 h-px bg-white/5" />
                    <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest px-2">{dateSepLabel}</span>
                    <div className="flex-1 h-px bg-white/5" />
                  </div>
                )}
                <div
                  key={msg.id}
                  className={`flex gap-2 sm:gap-3 max-w-[90%] sm:max-w-[75%] group ${isOwn ? 'self-end flex-row-reverse text-right' : 'self-start text-left'}`}
                  onMouseEnter={() => setHoveredMsgId(msg.id)}
                  onMouseLeave={() => setHoveredMsgId(null)}
                >
                  {/* Avatar */}
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-zinc-800 border border-white/10 shrink-0 overflow-hidden mt-0.5">
                    {msg.sender_avatar
                      ? <img src={msg.sender_avatar} alt="" className="w-full h-full object-cover" />
                      : <span className="w-full h-full flex items-center justify-center text-xs font-bold text-violet-400 bg-violet-600/10">
                          {msg.sender_name?.charAt(0).toUpperCase()}
                        </span>
                    }
                  </div>

                  <div className="flex flex-col gap-1 min-w-0">
                    <div className={`flex items-center gap-2 ${isOwn ? 'flex-row-reverse' : ''}`}>
                      <span className="text-[10px] text-zinc-500 font-bold px-1">
                        {isOwn ? 'Вы' : msg.sender_name}
                      </span>

                      {/* Action buttons — always visible */}
                      {!isEditing && (
                        <div className={`flex items-center gap-0.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                          {/* Copy */}
                          <button
                            onClick={() => handleCopy(msg.content || '', msg.id)}
                            className="p-1 rounded-lg hover:bg-white/5 text-zinc-600 hover:text-zinc-300 transition-colors"
                            title="Скопировать"
                          >
                            {copied === msg.id
                              ? <Check className="w-3 h-3 text-emerald-400" />
                              : <Copy className="w-3 h-3" />
                            }
                          </button>
                          {/* Edit (own only) */}
                          {isOwn && msg.content && (
                            <button
                              onClick={() => handleStartEdit(msg)}
                              className="p-1 rounded-lg hover:bg-white/5 text-zinc-600 hover:text-violet-400 transition-colors"
                              title="Редактировать"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          )}
                          {/* Delete (own only) */}
                          {isOwn && (
                            <button
                              onClick={() => handleDelete(msg.id)}
                              className="p-1 rounded-lg hover:bg-white/5 text-zinc-600 hover:text-red-400 transition-colors"
                              title="Удалить"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bubble */}
                    <div className={`px-4 py-3 rounded-2xl text-xs leading-relaxed break-words shadow-md ${
                      isOwn
                        ? 'bg-violet-600 text-white rounded-tr-none'
                        : 'bg-[#0f1115] text-zinc-300 border border-white/5 rounded-tl-none'
                    }`}>

                      {isEditing ? (
                        /* Inline editor */
                        <div className="flex flex-col gap-2">
                          <textarea
                            autoFocus
                            value={editingContent}
                            onChange={e => setEditingContent(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSaveEdit(msg.id); }
                              if (e.key === 'Escape') setEditingMsgId(null);
                            }}
                            className="w-full bg-black/20 border border-white/20 rounded-lg px-2 py-1.5 text-xs text-white resize-none outline-none min-w-[180px]"
                            rows={3}
                          />
                          <div className="flex gap-1.5 justify-end">
                            <button onClick={() => setEditingMsgId(null)} className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] hover:bg-white/10">
                              <X className="w-3 h-3" /> Отмена
                            </button>
                            <button onClick={() => handleSaveEdit(msg.id)} className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold">
                              <Check className="w-3 h-3" /> Сохранить
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {msg.content && <p>{renderContent(msg.content)}</p>}

                          {msg.file_url && (
                            <div className={`mt-2 ${msg.content ? 'pt-2.5 border-t border-white/10' : ''}`}>
                              {msg.file_type?.startsWith('image/') ? (
                                <div className="rounded-lg overflow-hidden border border-white/15 bg-black/20 max-w-[280px]">
                                  <img src={msg.file_url} alt="" className="max-h-[180px] w-full object-contain" />
                                  <div className="p-2 flex items-center justify-between gap-4 bg-zinc-950/80 text-[10px] text-zinc-400">
                                    <span className="truncate font-semibold">{msg.file_name}</span>
                                    <a href={msg.file_url} download={msg.file_name} className="p-1 rounded hover:bg-white/10 text-violet-400">
                                      <Download className="w-3.5 h-3.5" />
                                    </a>
                                  </div>
                                </div>
                              ) : msg.file_type?.startsWith('video/') ? (
                                <div className="rounded-lg overflow-hidden border border-white/15 bg-black/20 max-w-[280px]">
                                  <video src={msg.file_url} controls className="max-h-[180px] w-full" />
                                  <div className="p-2 flex items-center justify-between gap-4 bg-zinc-950/80 text-[10px] text-zinc-400">
                                    <span className="truncate font-semibold">{msg.file_name}</span>
                                    <a href={msg.file_url} download={msg.file_name} className="p-1 rounded hover:bg-white/10 text-violet-400">
                                      <Download className="w-3.5 h-3.5" />
                                    </a>
                                  </div>
                                </div>
                              ) : (
                                <a href={msg.file_url} download={msg.file_name}
                                  className="p-2.5 rounded-xl border border-white/10 bg-black/20 flex items-center gap-3 hover:bg-black/35 transition-all text-left">
                                  <div className="p-2 rounded-lg bg-zinc-900 border border-white/5 text-violet-400 shrink-0">
                                    <Paperclip className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="font-bold text-zinc-200 truncate">{msg.file_name}</p>
                                    <span className="text-[8px] text-zinc-500 uppercase mt-0.5 block">{msg.file_type?.split('/')[1] || 'файл'}</span>
                                  </div>
                                  <Download className="w-4 h-4 text-zinc-500 hover:text-zinc-200 shrink-0 ml-2" />
                                </a>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className={`flex items-center gap-1.5 px-1 mt-0.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                      <span className="text-[8px] text-zinc-600">
                        {new Date(msg.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {msg.updated_at && msg.updated_at !== msg.created_at && (
                        <span className="text-[8px] text-zinc-700 italic">изменено</span>
                      )}
                      {/* Reaction picker trigger */}
                      <button
                        onClick={e => { e.stopPropagation(); setReactionPickerMsg(reactionPickerMsg === msg.id ? null : msg.id); }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-600 hover:text-zinc-300 text-[10px] px-0.5"
                      >
                        <Smile className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Reaction picker */}
                    {reactionPickerMsg === msg.id && (
                      <div className={`flex items-center gap-1 mt-1 px-1 ${isOwn ? 'justify-end' : ''}`} onClick={e => e.stopPropagation()}>
                        {QUICK_EMOJIS.map(emoji => (
                          <button
                            key={emoji}
                            onClick={() => handleReact(msg.id, emoji)}
                            className="text-sm w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition-all active:scale-90"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Reaction bubbles */}
                    {reactions[msg.id] && Object.keys(reactions[msg.id]).length > 0 && (
                      <div className={`flex flex-wrap gap-1 mt-1 px-1 ${isOwn ? 'justify-end' : ''}`}>
                        {Object.entries(reactions[msg.id]).map(([emoji, users]) => (
                          <button
                            key={emoji}
                            onClick={() => handleReact(msg.id, emoji)}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all ${
                              users.includes(profile?.id || '')
                                ? 'bg-violet-600/20 border-violet-500/40 text-violet-300'
                                : 'bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10'
                            }`}
                          >
                            <span>{emoji}</span>
                            <span>{users.length}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                </React.Fragment>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-3 sm:p-4 border-t border-white/5 bg-zinc-950/40 shrink-0">
          {/* Draft indicator */}
          {inputText && (
            <p className="text-[9px] text-zinc-600 mb-1.5 px-1">Черновик сохранён</p>
          )}
          <form onSubmit={handleSendMessage} className="flex items-center gap-3">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="p-3 rounded-xl border border-white/10 hover:bg-white/5 text-zinc-400 hover:text-white transition-all shrink-0 disabled:opacity-50"
              title="Прикрепить файл"
            >
              {uploading
                ? <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                : <Paperclip className="w-4 h-4" />
              }
            </button>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />

            <input
              type="text"
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={e => { if (e.key === 'Enter') handleSendMessage(e as any); }}
              placeholder="Напишите сообщение..."
              className="flex-1 bg-white/5 border border-white/5 hover:border-white/10 focus:border-violet-500 rounded-xl px-4 py-3 text-xs text-zinc-200 outline-none placeholder:text-zinc-600 transition-all"
            />

            <button
              type="submit"
              className="p-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white shrink-0 active:scale-95 transition-all shadow-lg shadow-violet-500/10"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Poll creation modal */}
      {showPollModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={() => setShowPollModal(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#0e0f14] border border-white/10 shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-bold text-zinc-100">Создать опрос</span>
              </div>
              <button onClick={() => setShowPollModal(false)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3">
              <input
                autoFocus
                value={pollQuestion}
                onChange={e => setPollQuestion(e.target.value)}
                placeholder="Вопрос опроса..."
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-violet-500/50 placeholder:text-zinc-600"
              />
              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Варианты ответов</span>
                {pollOptions.map((opt, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={opt}
                      onChange={e => setPollOptions(prev => prev.map((o, j) => j === i ? e.target.value : o))}
                      placeholder={`Вариант ${i + 1}`}
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-blue-500/50 placeholder:text-zinc-600"
                    />
                    {pollOptions.length > 2 && (
                      <button onClick={() => setPollOptions(prev => prev.filter((_, j) => j !== i))} className="p-2 text-zinc-600 hover:text-red-400">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 5 && (
                  <button
                    onClick={() => setPollOptions(prev => [...prev, ''])}
                    className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors text-left px-1"
                  >
                    + Добавить вариант
                  </button>
                )}
              </div>
              <button
                onClick={handleCreatePoll}
                disabled={!pollQuestion.trim() || pollOptions.filter(o => o.trim()).length < 2}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold transition-all disabled:opacity-40"
              >
                Запустить опрос
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
