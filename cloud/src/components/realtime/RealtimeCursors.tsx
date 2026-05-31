'use client';

import React from 'react';
import { usePresenceStore } from '@/store/usePresenceStore';
import { useRouter } from 'next/navigation';

const PAGE_LABELS: Record<string, string> = {
  '/dashboard': 'Дашборд',
  '/files': 'Файлы',
  '/docs': 'Заметки',
  '/chat': 'Чат',
  '/kanban': 'Задачи',
  '/crm': 'Клиенты',
  '/shared': 'Общие',
  '/settings': 'Настройки',
};

export default function RealtimeCursors() {
  const { activeUsers, showOtherCursors } = usePresenceStore();
  const router = useRouter();
  const usersList = Object.values(activeUsers);

  if (!showOtherCursors || usersList.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {usersList.map((user) => {
        const xPos = Math.max(10, Math.min(user.x, typeof window !== 'undefined' ? window.innerWidth - 160 : 800));
        const yPos = Math.max(10, Math.min(user.y, typeof window !== 'undefined' ? window.innerHeight - 60 : 600));
        const pageLabel = PAGE_LABELS[user.current_view] || user.current_view || '';

        return (
          <div
            key={user.user_id}
            className="absolute flex flex-col gap-1 items-start select-none"
            style={{
              left: `${xPos}px`,
              top: `${yPos}px`,
              transform: 'translate3d(0, 0, 0)',
              transition: 'left 80ms ease-out, top 80ms ease-out'
            }}
          >
            {/* Cursor SVG */}
            <svg
              className="w-5 h-5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M4 3.5v15l4.5-4.5h7.5L4 3.5z"
                fill={user.color}
                stroke="white"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>

            {/* User label — clickable to jump to their page */}
            <button
              onClick={() => { if (user.current_view) router.push(user.current_view); }}
              title={`Перейти туда, где ${user.username}`}
              className="pointer-events-auto flex flex-col items-start px-2.5 py-1.5 rounded-xl text-white shadow-xl shadow-black/30 backdrop-blur-sm border border-white/10 cursor-pointer hover:opacity-90 active:scale-95 transition-all"
              style={{ backgroundColor: user.color }}
            >
              <div className="flex items-center gap-1">
                {user.avatar_url && (
                  <img
                    src={user.avatar_url}
                    alt=""
                    className="w-3.5 h-3.5 rounded-full object-cover border border-white/20"
                  />
                )}
                <span className="text-[9px] font-bold">{user.username}</span>
                {user.is_typing && (
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping ml-0.5 shrink-0" />
                )}
              </div>
              {pageLabel && (
                <span className="text-[8px] font-semibold opacity-80 mt-0.5">📍 {pageLabel} — нажми для перехода</span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
