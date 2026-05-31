'use client';

import React, { useState, useEffect, useCallback } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase/client';
import { Plus, Search, Trash2, Edit3, X, Download, Users, Phone, Mail, Building2, FileText } from 'lucide-react';

export default function CrmPage() {
  return (
    <WorkspaceShell>
      <CrmContent />
    </WorkspaceShell>
  );
}

interface Client {
  id: string;
  workspace_id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  status: 'lead' | 'client' | 'inactive';
  notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

const STATUS_LABELS: Record<string, string> = { lead: 'Лид', client: 'Клиент', inactive: 'Неактивный' };
const STATUS_COLORS: Record<string, string> = {
  lead: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
  client: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  inactive: 'text-zinc-500 bg-zinc-500/10 border-zinc-500/20',
};

type ClientStatus = 'lead' | 'client' | 'inactive';
interface ClientForm { name: string; email: string; phone: string; company: string; status: ClientStatus; notes: string; }
const EMPTY_CLIENT: ClientForm = { name: '', email: '', phone: '', company: '', status: 'lead', notes: '' };

function CrmContent() {
  const { activeWorkspace } = useWorkspaceStore();
  const { profile } = useAuthStore();

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [form, setForm] = useState<ClientForm>(EMPTY_CLIENT);

  const loadClients = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    const { data } = await supabase.from('clients').select('*').eq('workspace_id', activeWorkspace.id).order('created_at', { ascending: false });
    setClients(data || []);
    setLoading(false);
  }, [activeWorkspace]);

  useEffect(() => { loadClients(); }, [loadClients]);

  const openAdd = () => { setEditingClient(null); setForm(EMPTY_CLIENT); setShowModal(true); };
  const openEdit = (c: Client) => { setEditingClient(c); setForm({ name: c.name, email: c.email, phone: c.phone, company: c.company, status: c.status as ClientStatus, notes: c.notes }); setShowModal(true); };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !profile) return;

    if (editingClient) {
      await supabase.from('clients').update({ ...form }).eq('id', editingClient.id);
      setClients(prev => prev.map(c => c.id === editingClient.id ? { ...c, ...form } : c));
    } else {
      const { data } = await supabase.from('clients').insert({
        ...form,
        workspace_id: activeWorkspace.id,
        created_by: profile.id
      }).select().single();
      if (data) setClients(prev => [data, ...prev]);
    }
    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Удалить клиента?')) return;
    await supabase.from('clients').delete().eq('id', id);
    setClients(prev => prev.filter(c => c.id !== id));
  };

  const handleExportCSV = () => {
    const headers = ['Имя', 'Email', 'Телефон', 'Компания', 'Статус', 'Заметки', 'Дата добавления'];
    const rows = filtered.map(c => [
      c.name, c.email, c.phone, c.company,
      STATUS_LABELS[c.status] || c.status,
      c.notes,
      new Date(c.created_at).toLocaleDateString('ru-RU')
    ]);
    const csvContent = [headers, ...rows].map(r => r.map(v => `"${(v || '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'clients.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = clients.filter(c => {
    const q = search.toLowerCase();
    const matchSearch = !q || [c.name, c.email, c.phone, c.company].some(v => (v || '').toLowerCase().includes(q));
    const matchStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const counts = { lead: clients.filter(c => c.status === 'lead').length, client: clients.filter(c => c.status === 'client').length, inactive: clients.filter(c => c.status === 'inactive').length };

  return (
    <div className="p-3 sm:p-6 flex flex-col gap-4 sm:gap-6 min-h-[calc(100vh-64px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2"><Users className="w-5 h-5 text-violet-400" /> Учёт клиентов</h2>
          <p className="text-xs text-zinc-500 mt-0.5">Управление базой клиентов и лидов</p>
        </div>
        <div className="flex gap-2 sm:gap-3 self-start sm:self-auto">
          <button onClick={handleExportCSV} className="px-3 sm:px-4 py-2 rounded-xl border border-white/10 text-zinc-400 hover:text-zinc-200 text-xs font-bold flex items-center gap-1.5 hover:bg-white/5 transition-all">
            <Download className="w-4 h-4" /><span className="hidden sm:inline">Экспорт Excel</span>
          </button>
          <button onClick={openAdd} className="px-3 sm:px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all">
            <Plus className="w-4 h-4" /><span className="hidden sm:inline">Добавить клиента</span><span className="sm:hidden">Добавить</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { label: 'Лиды', count: counts.lead, color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/20' },
          { label: 'Клиенты', count: counts.client, color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
          { label: 'Неактивные', count: counts.inactive, color: 'text-zinc-400', bg: 'bg-zinc-800 border-white/5' },
        ].map(s => (
          <div key={s.label} className={`p-3 sm:p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 ${s.bg}`}>
            <span className="text-[10px] sm:text-xs font-bold text-zinc-400">{s.label}</span>
            <span className={`text-xl sm:text-2xl font-extrabold ${s.color}`}>{s.count}</span>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Поиск по имени, email, компании..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 outline-none text-sm text-zinc-200 placeholder:text-zinc-600"
          />
        </div>
        <div className="flex gap-2">
          {(['all', 'lead', 'client', 'inactive'] as const).map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${statusFilter === s ? 'bg-violet-600 text-white' : 'bg-white/5 text-zinc-400 hover:bg-white/10'}`}>
              {s === 'all' ? 'Все' : STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center text-zinc-600 text-sm">Загрузка...</div>
      ) : filtered.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20 text-center">
          <div className="p-5 rounded-full bg-zinc-900 border border-white/5">
            <Users className="w-8 h-8 text-zinc-600" />
          </div>
          <div>
            <h4 className="font-bold text-zinc-400">Клиентов нет</h4>
            <p className="text-xs text-zinc-600 mt-1">Нажмите «Добавить клиента» чтобы создать первую запись.</p>
          </div>
        </div>
      ) : (
        <div className="border border-white/5 rounded-2xl overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/5 bg-zinc-950/30 text-[10px] uppercase font-bold text-zinc-500">
                <th className="px-4 py-3">Имя / Компания</th>
                <th className="px-4 py-3">Контакты</th>
                <th className="px-4 py-3">Статус</th>
                <th className="px-4 py-3">Заметки</th>
                <th className="px-4 py-3">Добавлен</th>
                <th className="px-4 py-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map(client => (
                <tr key={client.id} className="hover:bg-white/5 transition-all group">
                  <td className="px-4 py-3">
                    <p className="font-bold text-zinc-200">{client.name}</p>
                    {client.company && (
                      <p className="flex items-center gap-1 text-zinc-500 mt-0.5">
                        <Building2 className="w-3 h-3" /> {client.company}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {client.email && <p className="flex items-center gap-1 text-zinc-400"><Mail className="w-3 h-3 shrink-0" /> {client.email}</p>}
                    {client.phone && <p className="flex items-center gap-1 text-zinc-400 mt-0.5"><Phone className="w-3 h-3 shrink-0" /> {client.phone}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold border ${STATUS_COLORS[client.status]}`}>
                      {STATUS_LABELS[client.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-zinc-500 max-w-[160px] truncate">{client.notes || '—'}</p>
                  </td>
                  <td className="px-4 py-3 text-zinc-500">
                    {new Date(client.created_at).toLocaleDateString('ru-RU')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-all">
                      <button onClick={() => openEdit(client)} className="p-1.5 rounded hover:bg-white/5 text-zinc-500 hover:text-zinc-300">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDelete(client.id)} className="p-1.5 rounded hover:bg-red-500/10 text-zinc-500 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-lg p-6 rounded-2xl bg-[#0e0f12] border border-white/10 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-200">{editingClient ? 'Редактировать клиента' : 'Новый клиент'}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-zinc-500 hover:text-zinc-300"><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-[10px] text-zinc-500 mb-1 block">Имя *</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="Иван Иванов"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-violet-500" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 mb-1 block">Email</label>
                <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="ivan@example.com"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-violet-500" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 mb-1 block">Телефон</label>
                <input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}
                  placeholder="+7 (999) 000-00-00"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-violet-500" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 mb-1 block">Компания</label>
                <input value={form.company} onChange={e => setForm({ ...form, company: e.target.value })}
                  placeholder="ООО «Рога и Копыта»"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-violet-500" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 mb-1 block">Статус</label>
                <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as any })}
                  className="w-full bg-zinc-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-violet-500">
                  <option value="lead">Лид</option>
                  <option value="client">Клиент</option>
                  <option value="inactive">Неактивный</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-[10px] text-zinc-500 mb-1 block">Заметки</label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                  placeholder="Дополнительная информация..."
                  rows={3}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-200 outline-none focus:border-violet-500 resize-none" />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-1">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl text-xs text-zinc-500 hover:text-zinc-300">Отмена</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold">
                {editingClient ? 'Сохранить' : 'Добавить'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
