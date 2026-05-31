'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Download, 
  MessageSquare, 
  Clock, 
  File, 
  Trash2, 
  Send, 
  Star,
  Share2,
  Lock,
  User,
  Plus
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase/client';

interface PreviewModalProps {
  file: any;
  onClose: () => void;
}

export default function PreviewModal({ file, onClose }: PreviewModalProps) {
  const { profile } = useAuthStore();
  const { 
    comments, 
    loadComments, 
    addComment, 
    toggleFavoriteFile, 
    toggleFilePublicLink
  } = useWorkspaceStore();

  const [commentText, setCommentText] = useState('');
  const [commentCoords, setCommentCoords] = useState<{ x: number, y: number } | null>(null);
  const [fileUrl, setFileUrl] = useState<string>('');
  const imageRef = useRef<HTMLImageElement>(null);

  // Load comments and get storage public URL initially
  useEffect(() => {
    loadComments(file.id, null);

    const getUrl = async () => {
      const { data } = supabase.storage
        .from('workspace-files')
        .getPublicUrl(file.storage_path);
      if (data?.publicUrl) {
        setFileUrl(data.publicUrl);
      }
    };
    
    if (file.storage_path.startsWith('blob:') || file.storage_path.startsWith('http')) {
      setFileUrl(file.storage_path);
    } else {
      getUrl();
    }
  }, [file, loadComments]);

  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!imageRef.current) return;
    const rect = imageRef.current.getBoundingClientRect();
    
    const x = parseFloat((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const y = parseFloat((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
    
    setCommentCoords({ x, y });
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    await addComment(
      commentText, 
      file.id, 
      null, 
      commentCoords?.x || null, 
      commentCoords?.y || null
    );

    setCommentText('');
    setCommentCoords(null);
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Байт';
    const k = 1024;
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const isImage = file.mime_type.startsWith('image/');
  const isVideo = file.mime_type.startsWith('video/');
  const isText = file.mime_type.startsWith('text/') || file.mime_type.includes('json') || file.mime_type.includes('javascript') || file.name.endsWith('.sql');

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-40 flex items-center justify-center p-4 text-left">
      <div className="w-full max-w-6xl h-[85vh] rounded-2xl border border-white/10 bg-[#0a0b0d] shadow-2xl flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Absolute header buttons */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl bg-black/40 border border-white/5 hover:bg-white/5 text-zinc-400 hover:text-white transition-all z-20"
        >
          <X className="w-5 h-5" />
        </button>

        {/* LEFT VIEWPORT PANEL (PREVIEW) */}
        <div className="flex-1 bg-[#050607] flex flex-col items-center justify-center relative border-b md:border-b-0 md:border-r border-white/5 overflow-hidden">
          
          <div className="absolute top-4 left-4 z-10 flex gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/5 text-[10px] font-bold text-zinc-400 tracking-wider">
              {file.mime_type.toUpperCase()}
            </span>
          </div>

          <div className="w-full h-full flex items-center justify-center p-8 overflow-auto">
            {isImage ? (
              <div className="relative inline-block max-w-full max-h-full">
                <img
                  ref={imageRef}
                  src={fileUrl || '/placeholder.png'}
                  alt={file.name}
                  onClick={handleImageClick}
                  className="max-w-full max-h-[60vh] rounded-lg object-contain cursor-crosshair border border-white/5 shadow-2xl"
                />

                {/* Render Figma style pinned comments */}
                {comments.map((comment) => {
                  if (comment.x_position === null || comment.y_position === null) return null;
                  return (
                    <div
                      key={comment.id}
                      className="absolute w-5 h-5 rounded-full bg-violet-600 border border-white text-[9px] font-bold text-white flex items-center justify-center -translate-x-1/2 -translate-y-1/2 group cursor-pointer shadow-lg"
                      style={{ left: `${comment.x_position}%`, top: `${comment.y_position}%` }}
                    >
                      💬
                      <div className="absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 p-2 rounded-lg bg-zinc-950 border border-white/10 text-[9px] font-medium hidden group-hover:block whitespace-nowrap shadow-xl">
                        {comment.content}
                      </div>
                    </div>
                  );
                })}

                {/* Render temporary comment placement pin */}
                {commentCoords && (
                  <div
                    className="absolute w-6 h-6 rounded-full bg-fuchsia-500 border-2 border-white flex items-center justify-center -translate-x-1/2 -translate-y-1/2 animate-pulse shadow-lg"
                    style={{ left: `${commentCoords.x}%`, top: `${commentCoords.y}%` }}
                  >
                    <Plus className="w-3.5 h-3.5 text-white" />
                  </div>
                )}
              </div>
            ) : isVideo ? (
              <video 
                src={fileUrl} 
                controls 
                className="max-w-full max-h-[60vh] rounded-lg shadow-2xl border border-white/5" 
              />
            ) : isText ? (
              <div className="w-full max-w-2xl max-h-[60vh] p-6 rounded-xl border border-white/5 bg-zinc-950 overflow-auto text-left font-mono text-xs text-zinc-300">
                <pre>
                  <code>{`// Текстовый предпросмотр\nSELECT * FROM files WHERE id = '${file.id}';\n\n-- Информация о файле:\n-- Размер: ${file.size} Байт\n-- Тип: ${file.mime_type}\n-- Владелец: ${file.created_by}\n-- Название: ${file.name}`}</code>
                </pre>
              </div>
            ) : (
              // Fallback
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="p-6 rounded-2xl bg-zinc-900 border border-white/5 flex items-center justify-center">
                  <File className="w-12 h-12 text-zinc-600" />
                </div>
                <div>
                  <h4 className="font-bold text-zinc-300">{file.name}</h4>
                  <p className="text-xs text-zinc-500 mt-1">Предпросмотр недоступен для этого расширения файла</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL (DETAILS & COMMENTS) */}
        <div className="w-full md:w-80 shrink-0 bg-[#0a0b0d] flex flex-col justify-between overflow-hidden">
          
          {/* Header Details */}
          <div className="p-5 border-b border-white/5 flex flex-col gap-3 text-left">
            <h3 className="font-bold text-sm text-zinc-200 truncate pr-6" title={file.name}>
              {file.name}
            </h3>
            
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-[10px] text-zinc-500 font-semibold mt-1">
              <div>Размер:</div>
              <div className="text-zinc-300">{formatSize(file.size)}</div>
              <div>Создан:</div>
              <div className="text-zinc-300">{new Date(file.created_at).toLocaleDateString('ru-RU')}</div>
              <div>Доступ:</div>
              <div className="text-zinc-300 flex items-center gap-1">
                {file.is_public ? <Share2 className="w-3 h-3 text-blue-400" /> : <Lock className="w-3 h-3 text-zinc-500" />}
                {file.is_public ? 'По ссылке' : 'Приватный'}
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex gap-2.5 mt-3">
              <a 
                href={fileUrl} 
                download={file.name}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-xs font-bold text-zinc-300 flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                Скачать
              </a>
              <button 
                onClick={async () => {
                  await toggleFavoriteFile(file.id);
                }}
                className={`p-2 rounded-xl border border-white/5 hover:bg-white/5 ${file.is_favorite ? 'text-yellow-500' : 'text-zinc-500'}`}
                title="Добавить в избранное"
              >
                <Star className={`w-4.5 h-4.5 ${file.is_favorite ? 'fill-yellow-500' : ''}`} />
              </button>
            </div>
          </div>

          {/* Comments Feed */}
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4 text-left">
            <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5" />
              Обсуждение файла ({comments.length})
            </span>

            {comments.length === 0 ? (
              <div className="flex-grow flex flex-col items-center justify-center text-center py-8 gap-2">
                <span className="text-zinc-700 italic text-[11px]">Комментариев пока нет. {isImage && 'Кликните на изображение, чтобы прикрепить комментарий.'}</span>
              </div>
            ) : (
              <div className="flex flex-col gap-3.5">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex gap-2.5 items-start text-xs">
                    <div className="w-6.5 h-6.5 rounded-full bg-violet-600 flex items-center justify-center text-[9px] font-extrabold text-white shrink-0">
                      К
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-zinc-300">Коллега</span>
                        {comment.x_position !== null && (
                          <span className="text-[8px] bg-violet-500/10 text-violet-400 px-1 py-0.5 rounded font-mono">
                            Точка: {comment.x_position}%, {comment.y_position}%
                          </span>
                        )}
                      </div>
                      <p className="text-zinc-400 leading-normal mt-1">{comment.content}</p>
                      <span className="text-[8px] text-zinc-600 flex items-center gap-1 mt-1">
                        <Clock className="w-2.5 h-2.5" />
                        {new Date(comment.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Comments Input Form */}
          <form onSubmit={handleAddComment} className="p-4 bg-zinc-950/40 border-t border-white/5 flex flex-col gap-2.5 text-left">
            {commentCoords && (
              <div className="flex items-center justify-between text-[9px] bg-fuchsia-500/10 border border-fuchsia-500/20 text-fuchsia-400 px-2.5 py-1 rounded-lg font-semibold">
                <span>Комментарий к точке: {commentCoords.x}%, {commentCoords.y}%</span>
                <button 
                  type="button" 
                  onClick={() => setCommentCoords(null)}
                  className="hover:text-fuchsia-300"
                >
                  Сбросить метку
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-white/5 border border-white/5 focus-within:border-violet-500 transition-all">
              <input
                type="text"
                required
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={isImage && !commentCoords ? "Напишите или кликните по картинке..." : "Напишите комментарий..."}
                className="flex-1 bg-transparent text-xs text-zinc-200 placeholder:text-zinc-600 outline-none pl-2"
              />
              <button 
                type="submit"
                className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-all shrink-0 active:scale-90"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

        </div>

      </div>
    </div>
  );
}
