'use client';

import React, { useState, useEffect } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase/client';
import { 
  User, 
  Settings as SettingsIcon, 
  Shield, 
  Activity, 
  Check, 
  Copy, 
  UserPlus, 
  Trash2,
  HardDrive,
  Mail,
  Loader2,
  Lock,
  Globe
} from 'lucide-react';

export default function SettingsPage() {
  return (
    <WorkspaceShell>
      <SettingsContent />
    </WorkspaceShell>
  );
}

function SettingsContent() {
  const { profile, updateProfile } = useAuthStore();
  const { 
    activeWorkspace, 
    activityLogs, 
    loadWorkspaceData,
    workspaces,
    selectWorkspace
  } = useWorkspaceStore();

  const [activeTab, setActiveTab] = useState<'profile' | 'workspace' | 'audit'>('profile');
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [copied, setCopied] = useState(false);

  // Workspace admin states
  const [wsName, setWsName] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setAvatarUrl(profile.avatar_url || '');
    }
  }, [profile]);

  useEffect(() => {
    if (activeWorkspace) {
      setWsName(activeWorkspace.name);
      
      const fetchMembers = async () => {
        const { data } = await supabase
          .from('workspace_members')
          .select('id, role, joined_at, user_id');
        
        if (data) {
          const { data: profiles } = await supabase.from('profiles').select('*');
          if (profiles) {
            const mapped = data.map((m: any) => {
              const prof = profiles.find((p: any) => p.id === m.user_id);
              return {
                ...m,
                username: prof?.username || 'Участник',
                full_name: prof?.full_name || 'Имя участника',
                email: prof?.email || '',
                avatar_url: prof?.avatar_url || ''
              };
            });
            setMembers(mapped);
          }
        }
      };

      fetchMembers();
      loadWorkspaceData(activeWorkspace.id);
    }
  }, [activeWorkspace, loadWorkspaceData]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    await updateProfile({ full_name: fullName, avatar_url: avatarUrl });
    setSavingProfile(false);
    alert('Профиль успешно обновлен!');
  };

  const handleUpdateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    setSavingWorkspace(true);
    
    const { error } = await supabase
      .from('workspaces')
      .update({ name: wsName })
      .eq('id', activeWorkspace.id);

    if (!error) {
      useWorkspaceStore.setState(state => ({
        activeWorkspace: state.activeWorkspace ? { ...state.activeWorkspace, name: wsName } : null,
        workspaces: state.workspaces.map(w => w.id === activeWorkspace.id ? { ...w, name: wsName } : w)
      }));
      alert('Рабочее пространство переименовано!');
    }
    setSavingWorkspace(false);
  };

  const getInviteLink = () => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/auth?invite=${activeWorkspace?.id || 'workspace-1'}`;
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(getInviteLink());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRemoveMember = async (memberId: string) => {
    if (confirm('Вы уверены, что хотите удалить этого участника из пространства?')) {
      const { error } = await supabase.from('workspace_members').delete().eq('id', memberId);
      if (!error) {
        setMembers(prev => prev.filter(m => m.id !== memberId));
      }
    }
  };

  return (
    <div className="p-3 sm:p-6 max-w-4xl mx-auto flex flex-col gap-5 sm:gap-8 text-left">
      
      {/* Title Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight">Управление пространством и настройки</h2>
        <p className="text-xs text-zinc-500 mt-1">Настройка профиля, управление ролями в команде и просмотр журналов безопасности.</p>
      </div>

      {/* Tabs navigation */}
      <div className="flex border-b border-white/5 gap-2 shrink-0">
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all outline-none flex items-center gap-2 ${activeTab === 'profile' ? 'border-violet-500 text-violet-400 font-bold' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
        >
          <User className="w-4 h-4" />
          Мой профиль
        </button>
        <button
          onClick={() => setActiveTab('workspace')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all outline-none flex items-center gap-2 ${activeTab === 'workspace' ? 'border-violet-500 text-violet-400 font-bold' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
        >
          <Shield className="w-4 h-4" />
          Администрирование
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all outline-none flex items-center gap-2 ${activeTab === 'audit' ? 'border-violet-500 text-violet-400 font-bold' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
        >
          <Activity className="w-4 h-4" />
          Журнал аудита
        </button>
      </div>

      {/* TAB CONTENT CARDS */}
      <div className="rounded-2xl border border-white/5 bg-[#0a0b0d]/50 p-6">
        {activeTab === 'profile' && (
          <form onSubmit={handleUpdateProfile} className="flex flex-col gap-5 max-w-md">
            <h3 className="font-bold text-sm text-zinc-200">Личная информация</h3>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-zinc-500">Ссылка на изображение аватара</label>
              <input
                type="text"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
                className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 outline-none text-xs text-zinc-200"
              />
              <p className="text-[10px] text-zinc-600 mt-1">Вставьте веб-ссылку, чтобы изменить визуальную иконку вашего профиля.</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-zinc-500">Полное имя</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 outline-none text-xs text-zinc-200"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-zinc-500">Электронная почта (только для чтения)</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                <input
                  type="email"
                  disabled
                  value={profile?.email || ''}
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/5 text-xs text-zinc-500 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all w-32"
            >
              {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Сохранить'}
            </button>
          </form>
        )}

        {activeTab === 'workspace' && (
          <div className="flex flex-col gap-8 max-w-2xl">
            {/* Rename Workspace */}
            <form onSubmit={handleUpdateWorkspace} className="flex flex-col gap-4 text-left border-b border-white/5 pb-6">
              <h3 className="font-bold text-sm text-zinc-200">Переименовать рабочее пространство</h3>
              <div className="flex gap-3 max-w-md">
                <input
                  type="text"
                  required
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  className="flex-1 px-4 py-2 rounded-xl bg-white/5 border border-white/10 outline-none text-xs text-zinc-200"
                />
                <button
                  type="submit"
                  disabled={savingWorkspace}
                  className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs shrink-0 active:scale-95 transition-all"
                >
                  {savingWorkspace ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Сохранить'}
                </button>
              </div>
            </form>

            {/* Invite Links */}
            <div className="flex flex-col gap-3 text-left border-b border-white/5 pb-6">
              <h3 className="font-bold text-sm text-zinc-200">Ссылка для приглашения коллег</h3>
              <p className="text-xs text-zinc-500">Отправьте эту ссылку коллегам для автоматического присоединения к этому пространству.</p>
              
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/5 border border-white/5 max-w-md">
                <input 
                  type="text" 
                  readOnly 
                  value={getInviteLink()} 
                  className="flex-1 bg-transparent text-xs outline-none text-zinc-400 truncate pl-1.5 select-all"
                />
                <button 
                  onClick={handleCopyLink}
                  className="p-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-all shrink-0 active:scale-90"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Workspace Members list */}
            <div className="flex flex-col gap-4 text-left">
              <span className="text-[10px] uppercase font-bold text-zinc-500">Участники пространства ({members.length})</span>
              
              <div className="border border-white/5 rounded-xl divide-y divide-white/5 overflow-hidden">
                {members.map(member => (
                  <div key={member.id} className="p-3.5 flex items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-zinc-800 border border-white/5 overflow-hidden">
                        {member.avatar_url ? (
                          <img src={member.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-zinc-500">{member.full_name.charAt(0)}</div>
                        )}
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-zinc-200">{member.full_name}</p>
                        <p className="text-[10px] text-zinc-500 mt-0.5">{member.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 text-[9px] font-bold uppercase">{member.role === 'owner' ? 'владелец' : member.role === 'admin' ? 'админ' : 'участник'}</span>
                      {member.role !== 'owner' && (
                        <button 
                          onClick={() => handleRemoveMember(member.id)}
                          className="p-1 hover:bg-red-500/10 text-zinc-600 hover:text-red-400 rounded"
                          title="Удалить участника"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="flex flex-col gap-4 text-left">
            <span className="text-[10px] uppercase font-bold text-zinc-500">Журнал операций и аудит безопасности</span>
            
            <div className="border border-white/5 bg-[#0a0b0d]/50 rounded-xl overflow-y-auto max-h-[70vh] divide-y divide-white/5">
              {activityLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-600 italic">Событий не зарегистрировано</div>
              ) : (
                activityLogs.map(log => (
                  <div key={log.id} className="p-3 flex items-center justify-between text-xs hover:bg-white/5 transition-all">
                    <div>
                      <p className="font-semibold text-zinc-300">
                        Выполнено действие <span className="text-violet-400 font-bold uppercase">{log.action === 'upload' ? 'ЗАГРУЗКА' : log.action === 'delete' ? 'УДАЛЕНИЕ' : log.action === 'comment' ? 'КОММЕНТАРИЙ' : log.action}</span> для {log.entity_type === 'file' ? 'файла' : log.entity_type === 'folder' ? 'папки' : log.entity_type}:
                      </p>
                      <p className="text-[10px] text-zinc-500 font-bold mt-1 truncate pr-4">{log.entity_name}</p>
                    </div>
                    <span className="text-[9px] text-zinc-500 font-mono shrink-0">{new Date(log.created_at).toLocaleString('ru-RU')}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
