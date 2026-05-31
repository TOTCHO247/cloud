'use client';

import React from 'react';
import { useUploadStore } from '@/store/useUploadStore';
import { 
  X, 
  ChevronDown, 
  ChevronUp, 
  UploadCloud, 
  CheckCircle, 
  AlertTriangle, 
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function UploadManager() {
  const { uploads, showDrawer, toggleDrawer, cancelUpload, clearCompleted } = useUploadStore();
  const uploadsList = Object.values(uploads);

  if (uploadsList.length === 0) return null;

  const activeCount = uploadsList.filter(u => u.status === 'uploading').length;
  const completedCount = uploadsList.filter(u => u.status === 'success').length;
  const failedCount = uploadsList.filter(u => u.status === 'error').length;

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Байт';
    const k = 1024;
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatSpeed = (bytesPerSec: number) => {
    if (bytesPerSec <= 0) return '';
    return formatSize(bytesPerSec) + '/с';
  };

  const getUploadingText = (count: number) => {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) {
      return `Загрузка ${count} файла...`;
    }
    return `Загрузка ${count} файлов...`;
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 w-80 md:w-96 text-zinc-300 pointer-events-auto">
      <div className="rounded-2xl border border-white/10 bg-[#0c0d10]/95 backdrop-blur-md shadow-2xl overflow-hidden flex flex-col">
        
        {/* Header panel */}
        <div 
          onClick={() => toggleDrawer()}
          className="p-4 bg-zinc-950/40 border-b border-white/5 flex items-center justify-between cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <UploadCloud className={`w-5 h-5 ${activeCount > 0 ? 'text-violet-400 animate-bounce' : 'text-zinc-500'}`} />
            <div className="text-left">
              <h4 className="text-xs font-bold text-zinc-200">
                {activeCount > 0 ? getUploadingText(activeCount) : 'Очередь загрузок'}
              </h4>
              <p className="text-[10px] text-zinc-500 font-semibold mt-0.5">
                Завершено: {completedCount} • Ошибок: {failedCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {completedCount > 0 || failedCount > 0 ? (
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  clearCompleted();
                }}
                className="p-1 rounded hover:bg-white/5 text-zinc-500 hover:text-zinc-300"
                title="Очистить список"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : null}

            {showDrawer ? <ChevronDown className="w-4 h-4 text-zinc-500" /> : <ChevronUp className="w-4 h-4 text-zinc-500" />}
          </div>
        </div>

        {/* Upload List Drawer */}
        <AnimatePresence>
          {showDrawer && (
            <motion.div 
              initial={{ height: 0 }}
              animate={{ height: 'auto', maxHeight: '300px' }}
              exit={{ height: 0 }}
              className="overflow-y-auto p-2 flex flex-col gap-1.5"
            >
              {uploadsList.map((upload) => (
                <div 
                  key={upload.id}
                  className="p-3 rounded-xl border border-white/5 bg-white/5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5 text-left">
                    <p className="font-semibold text-zinc-200 truncate pr-6" title={upload.name}>
                      {upload.name}
                    </p>
                    
                    <div className="flex items-center gap-3 text-[10px] text-zinc-500 font-medium">
                      <span>{formatSize(upload.size)}</span>
                      {upload.status === 'uploading' && (
                        <>
                          <span>•</span>
                          <span className="text-violet-400 font-bold">{formatSpeed(upload.speed)}</span>
                        </>
                      )}
                      {upload.status === 'success' && <span className="text-emerald-400 font-bold flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Успешно</span>}
                      {upload.status === 'error' && <span className="text-red-400 font-bold flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Ошибка</span>}
                      {upload.status === 'cancelled' && <span className="text-zinc-600 italic">Отменено</span>}
                    </div>

                    {/* Progress Bar */}
                    {upload.status === 'uploading' && (
                      <div className="w-full bg-zinc-800 rounded-full h-1 mt-1 overflow-hidden">
                        <div 
                          className="bg-gradient-to-r from-violet-500 to-fuchsia-500 h-1 rounded-full transition-all duration-300"
                          style={{ width: `${upload.progress}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 flex items-center">
                    {upload.status === 'uploading' && (
                      <button 
                        onClick={() => cancelUpload(upload.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/10 text-zinc-500 hover:text-red-400"
                        title="Отменить загрузку"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
