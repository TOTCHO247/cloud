'use client';

import React, { useEffect } from 'react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { 
  Share2, 
  Download, 
  FileText, 
  ExternalLink,
  Lock,
  Globe,
  Star
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';

export default function SharedPage() {
  return (
    <WorkspaceShell>
      <SharedContent />
    </WorkspaceShell>
  );
}

function SharedContent() {
  const { files, loadWorkspaceData, activeWorkspace, toggleFilePublicLink } = useWorkspaceStore();

  useEffect(() => {
    if (activeWorkspace) {
      loadWorkspaceData(activeWorkspace.id);
    }
  }, [activeWorkspace, loadWorkspaceData]);

  const publicFiles = files.filter(f => f.is_public && !f.is_deleted);

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Байт';
    const k = 1024;
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getPublicUrl = (storagePath: string) => {
    if (storagePath.startsWith('blob:') || storagePath.startsWith('http')) return storagePath;
    const { data } = supabase.storage.from('workspace-files').getPublicUrl(storagePath);
    return data?.publicUrl || '';
  };

  return (
    <div className="p-6 max-w-4xl mx-auto flex flex-col gap-6 text-left">
      <div>
        <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
          <Share2 className="w-5 h-5 text-blue-400" />
          Общие ссылки команды
        </h2>
        <p className="text-xs text-zinc-500 mt-1">Файлы в этом списке общедоступны, и любой пользователь с ссылкой может их открыть.</p>
      </div>

      <div className="border border-white/5 bg-[#0a0b0d]/50 rounded-xl overflow-hidden">
        {publicFiles.length === 0 ? (
          <div className="py-20 text-center text-xs text-zinc-600 italic">Публичных файлов пока нет</div>
        ) : (
          <div className="divide-y divide-white/5">
            {publicFiles.map(file => {
              const fileUrl = getPublicUrl(file.storage_path);
              return (
                <div key={file.id} className="p-4 flex items-center justify-between gap-4 hover:bg-white/5 transition-all text-xs">
                  <div className="flex items-center gap-3 truncate">
                    <div className="p-2 rounded-lg bg-zinc-900 border border-white/5 shrink-0">
                      <FileText className="w-4 h-4 text-blue-400" />
                    </div>
                    <div className="text-left truncate">
                      <p className="font-semibold text-zinc-200 truncate pr-4">{file.name}</p>
                      <p className="text-[10px] text-zinc-500 mt-0.5">{formatSize(file.size)} • Публичный доступ активен</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await toggleFilePublicLink(file.id);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-white/5 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 font-semibold"
                      title="Сделать приватным"
                    >
                      <Lock className="w-3.5 h-3.5" />
                    </button>
                    <a 
                      href={fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1.5 hover:shadow-lg transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Открыть
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
