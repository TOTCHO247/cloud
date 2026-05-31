'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Cloud, 
  Users, 
  FileText, 
  FolderPlus, 
  ArrowRight, 
  Zap, 
  MousePointer, 
  Moon, 
  Sun, 
  Upload, 
  Sparkles,
  Database,
  Lock
} from 'lucide-react';
import { useRouter } from 'next/navigation';

const GithubIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
  </svg>
);

export default function LandingPage() {
  const router = useRouter();
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [demoCursors, setDemoCursors] = useState([
    { id: '1', name: 'алексей_дизайнер', x: 200, y: 150, color: '#8b5cf6', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=40&q=80' },
    { id: '2', name: 'сара_разработчик', x: 450, y: 300, color: '#ec4899', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=40&q=80' }
  ]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Toggle Theme
  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (typeof window !== 'undefined') {
      if (nextTheme === 'light') {
        document.documentElement.classList.add('light-theme');
      } else {
        document.documentElement.classList.remove('light-theme');
      }
    }
  };

  // Simulate other cursors moving inside the hero mockup
  useEffect(() => {
    let angle = 0;
    const interval = setInterval(() => {
      setDemoCursors(prev => {
        angle += 0.05;
        const x1 = 180 + Math.cos(angle) * 80;
        const y1 = 120 + Math.sin(angle * 1.5) * 50;
        const x2 = 420 + Math.sin(angle * 1.2) * 110;
        const y2 = 250 + Math.cos(angle * 0.8) * 60;
        
        return [
          { ...prev[0], x: x1, y: y1 },
          { ...prev[1], x: x2, y: y2 }
        ];
      });
    }, 50);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`glow-grid-container min-h-screen flex flex-col transition-colors duration-500 overflow-hidden ${theme === 'light' ? 'light-theme text-zinc-900' : 'bg-[#08090a] text-zinc-50'}`}>
      
      {/* Background radial glows */}
      <div className="radial-glow top-[-200px] left-[-200px]" />
      <div className="radial-glow bottom-[-200px] right-[-200px] opacity-70" />

      {/* Header */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 py-4 flex items-center justify-between border-b border-white/5 light-theme:border-black/5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center">
            <Cloud className="w-6 h-6 text-violet-400" />
          </div>
          <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-white via-zinc-200 to-zinc-400 light-theme:from-black light-theme:to-zinc-600 bg-clip-text text-transparent">
            Team Cloud Workspace
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400 light-theme:text-zinc-600">
          <a href="#features" className="hover:text-violet-400 transition-colors">Функции</a>
          <a href="#tech" className="hover:text-violet-400 transition-colors">Технологии</a>
          <a href="https://github.com" className="hover:text-violet-400 transition-colors">Исходный код</a>
        </nav>

        <div className="flex items-center gap-4">
          {/* Theme Toggle */}
          <button 
            onClick={toggleTheme} 
            className="p-2 rounded-xl border border-white/10 hover:bg-white/5 active:scale-95 transition-all text-zinc-400 hover:text-white"
            title="Переключить тему"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5 text-zinc-700" />}
          </button>
          
          <Link 
            href="/auth" 
            className="px-5 py-2.5 rounded-xl text-sm font-semibold glass-panel border border-white/10 hover:border-violet-500/40 text-zinc-200 hover:text-white hover:shadow-lg transition-all"
          >
            Войти
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 max-w-7xl mx-auto w-full px-6 pt-16 pb-24 flex flex-col items-center">
        
        {/* Animated Pill Badges */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-violet-500/20 bg-violet-500/10 text-xs font-semibold text-violet-400 mb-8"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Полностью локальная работа и база данных на Диске D
        </motion.div>

        {/* Hero Title */}
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-4xl md:text-7xl font-extrabold text-center tracking-tight leading-[1.1] max-w-4xl"
        >
          Современная рабочая среда для{" "}
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-500 bg-clip-text text-transparent">
            продуктивной работы
          </span>
        </motion.h1>

        {/* Hero Description */}
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-zinc-400 light-theme:text-zinc-600 text-center text-lg md:text-xl mt-6 max-w-2xl leading-relaxed"
        >
          Обмен файлами, структура папок, курсоры в реальном времени, умные уведомления, совместные документы и интерактивные комментарии.
        </motion.p>

        {/* Hero CTA Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-10 flex flex-col sm:flex-row gap-4 items-center"
        >
          <Link 
            href="/auth" 
            className="px-8 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-bold flex items-center gap-2 shadow-xl shadow-violet-500/10 hover:shadow-violet-500/20 hover:scale-[1.02] active:scale-95 transition-all text-base"
          >
            Войти в систему
            <ArrowRight className="w-5 h-5" />
          </Link>
          
          <a 
            href="#features" 
            className="px-6 py-4 rounded-2xl border border-white/10 hover:bg-white/5 text-zinc-400 hover:text-white transition-all text-base font-semibold"
          >
            Изучить возможности
          </a>
        </motion.div>

        {/* Hero Interactive App Mockup with Simulated Cursors */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-16 w-full max-w-5xl rounded-2xl border border-white/10 light-theme:border-black/5 bg-[#0e0f12]/50 light-theme:bg-white/50 backdrop-blur-md p-3 relative shadow-2xl"
          ref={containerRef}
        >
          {/* Mockup Title bar */}
          <div className="flex items-center justify-between px-3 pb-3 border-b border-white/5 light-theme:border-black/5">
            <div className="flex gap-1.5">
              <div className="w-3.5 h-3.5 rounded-full bg-red-500/60" />
              <div className="w-3.5 h-3.5 rounded-full bg-yellow-500/60" />
              <div className="w-3.5 h-3.5 rounded-full bg-green-500/60" />
            </div>
            <div className="px-6 py-1 rounded-lg bg-zinc-800/40 light-theme:bg-zinc-200/50 text-[10px] text-zinc-500 font-mono tracking-widest">
              LOCAL-WORKSPACE.CLOUD
            </div>
            <div className="w-12 h-3" />
          </div>

          {/* Inner Canvas */}
          <div className="bg-[#0b0c0e]/80 light-theme:bg-zinc-50/80 rounded-xl p-6 min-h-[380px] relative overflow-hidden flex flex-col md:flex-row gap-6">
            
            {/* Mock Cursors Overlay */}
            {demoCursors.map((c) => (
              <div 
                key={c.id} 
                className="absolute pointer-events-none transition-all duration-75 flex flex-col items-start gap-1"
                style={{ left: c.x, top: c.y }}
              >
                <div className="flex items-center gap-1.5">
                  <MousePointer className="w-5.5 h-5.5 drop-shadow-md" style={{ color: c.color, fill: c.color }} />
                  <div className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-lg flex items-center gap-1" style={{ backgroundColor: c.color }}>
                    <img src={c.avatar} alt="" className="w-3.5 h-3.5 rounded-full object-cover" />
                    {c.name}
                  </div>
                </div>
              </div>
            ))}

            {/* Sidebar Mockup */}
            <div className="w-full md:w-56 shrink-0 flex flex-col gap-4 border-r border-white/5 light-theme:border-black/5 pr-4">
              <div className="flex items-center gap-2 p-2 rounded-xl bg-white/5 light-theme:bg-black/5">
                <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-xs font-bold text-white">К</div>
                <div className="text-left">
                  <p className="text-xs font-bold leading-none">Командный Хаб</p>
                  <p className="text-[10px] text-zinc-500 leading-none mt-1">2 участника в сети</p>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 text-xs text-zinc-400">
                <div className="p-2 rounded-lg bg-violet-600/10 text-violet-400 font-medium">Дашборд</div>
                <div className="p-2 rounded-lg hover:bg-white/5">Проводник файлов</div>
                <div className="p-2 rounded-lg hover:bg-white/5">Заметки и документы</div>
                <div className="p-2 rounded-lg hover:bg-white/5">Общие ссылки</div>
                <div className="p-2 rounded-lg hover:bg-white/5">Журнал активности</div>
              </div>
            </div>

            {/* Main Content Mockup */}
            <div className="flex-1 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold">Файловый менеджер</h3>
                  <p className="text-xs text-zinc-500 mt-1">Перетащите файлы для мгновенной загрузки на диск D</p>
                </div>
                
                {/* Active Avatars Stack */}
                <div className="flex -space-x-2">
                  <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80" alt="" className="w-8 h-8 rounded-full border-2 border-zinc-950 object-cover" />
                  <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80" alt="" className="w-8 h-8 rounded-full border-2 border-zinc-950 object-cover" />
                  <div className="w-8 h-8 rounded-full border-2 border-zinc-950 bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-zinc-400">+1</div>
                </div>
              </div>

              {/* Grid of Mock Files */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-white/5 light-theme:border-black/5 bg-white/5 light-theme:bg-white flex flex-col gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-xs font-bold truncate">требования_продукта.pdf</p>
                    <p className="text-[10px] text-zinc-500 mt-1">2.4 МБ • 4 ч назад</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-white/5 light-theme:border-black/5 bg-white/5 light-theme:bg-white flex flex-col gap-3">
                  <div className="w-10 h-10 rounded-lg bg-pink-500/10 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-pink-400" />
                  </div>
                  <div>
                    <p className="text-xs font-bold truncate">баннер_превью_v2.png</p>
                    <p className="text-[10px] text-zinc-500 mt-1">542 КБ • 1 день назад</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-white/5 light-theme:border-black/5 bg-white/5 light-theme:bg-white flex flex-col gap-3">
                  <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                    <Database className="w-5 h-5 text-violet-400" />
                  </div>
                  <div>
                    <p className="text-xs font-bold truncate">структура_бд.sql</p>
                    <p className="text-[10px] text-zinc-500 mt-1">12 КБ • 2 дня назад</p>
                  </div>
                </div>
              </div>

              {/* Mock Upload Progress Panel */}
              <div className="p-3.5 rounded-xl border border-violet-500/20 bg-violet-600/10 flex items-center justify-between gap-4 mt-auto">
                <div className="flex items-center gap-3">
                  <Upload className="w-5 h-5 text-violet-400 animate-bounce" />
                  <div className="text-left">
                    <p className="text-xs font-bold text-violet-200">загрузка_творческих_материалов.zip</p>
                    <p className="text-[10px] text-violet-400/80">74% • 1.2 МБ/с • осталось 5 сек</p>
                  </div>
                </div>
                <div className="w-20 bg-zinc-800 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-gradient-to-r from-violet-500 to-fuchsia-500 h-1.5 w-[74%] rounded-full" />
                </div>
              </div>

            </div>
          </div>
        </motion.div>
      </main>

      {/* Features Grid Section */}
      <section id="features" className="relative z-10 w-full max-w-7xl mx-auto px-6 py-24 border-t border-white/5 light-theme:border-black/5">
        <h2 className="text-3xl md:text-5xl font-extrabold text-center tracking-tight">
          Всё необходимое для{" "}
          <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">совместной работы</span>
        </h2>
        <p className="text-zinc-500 text-center mt-3 max-w-xl mx-auto text-sm md:text-base">
          Спроектировано для быстрой работы, мгновенной синхронизации и надежности.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-16">
          <div className="p-6 rounded-2xl glass-panel relative overflow-hidden group">
            <div className="w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center group-hover:scale-110 transition-all">
              <Users className="w-6 h-6 text-violet-400" />
            </div>
            <h3 className="font-bold text-lg mt-5">Курсоры участников</h3>
            <p className="text-zinc-400 light-theme:text-zinc-600 text-sm mt-2 leading-relaxed">
              Отслеживайте курсоры и действия коллег в реальном времени, как в Figma. Вы всегда будете знать, кто и где работает.
            </p>
          </div>

          <div className="p-6 rounded-2xl glass-panel relative overflow-hidden group">
            <div className="w-12 h-12 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/20 flex items-center justify-center group-hover:scale-110 transition-all">
              <Upload className="w-6 h-6 text-fuchsia-400" />
            </div>
            <h3 className="font-bold text-lg mt-5">Быстрая загрузка файлов</h3>
            <p className="text-zinc-400 light-theme:text-zinc-600 text-sm mt-2 leading-relaxed">
              Перетаскивайте файлы любого размера прямо в браузер. Локальный загрузчик сохраняет их прямо на диск D.
            </p>
          </div>

          <div className="p-6 rounded-2xl glass-panel relative overflow-hidden group">
            <div className="w-12 h-12 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center group-hover:scale-110 transition-all">
              <FileText className="w-6 h-6 text-pink-400" />
            </div>
            <h3 className="font-bold text-lg mt-5">Совместные заметки</h3>
            <p className="text-zinc-400 light-theme:text-zinc-600 text-sm mt-2 leading-relaxed">
              Форматируемые текстовые документы с мгновенным сохранением. Пишите планы и ведите документацию совместно.
            </p>
          </div>

          <div className="p-6 rounded-2xl glass-panel relative overflow-hidden group">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center group-hover:scale-110 transition-all">
              <FolderPlus className="w-6 h-6 text-blue-400" />
            </div>
            <h3 className="font-bold text-lg mt-5">Структурирование папок</h3>
            <p className="text-zinc-400 light-theme:text-zinc-600 text-sm mt-2 leading-relaxed">
              Организуйте файлы с глубокой структурой каталогов, закреплением папок, избранным и корзиной для удаления.
            </p>
          </div>
        </div>
      </section>

      {/* Tech Stack Details */}
      <section id="tech" className="relative z-10 w-full max-w-5xl mx-auto px-6 py-12 border-t border-white/5 light-theme:border-black/5 text-center">
        <h3 className="font-bold text-lg tracking-wider text-zinc-500 uppercase">Локальные технологии для максимальной скорости</h3>
        <div className="flex flex-wrap justify-center items-center gap-8 md:gap-16 mt-8 opacity-65 grayscale hover:opacity-100 hover:grayscale-0 transition-all duration-300">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Zap className="w-5 h-5 text-yellow-400" /> Next.js 16 App Router
          </div>
          <div className="flex items-center gap-2 text-sm font-bold">
            <Database className="w-5 h-5 text-emerald-400" /> Локальная БД (Диск D)
          </div>
          <div className="flex items-center gap-2 text-sm font-bold">
            <Lock className="w-5 h-5 text-red-400" /> Cookies сессии
          </div>
          <div className="flex items-center gap-2 text-sm font-bold">
            <GithubIcon className="w-5 h-5" /> GitHub Репозиторий
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 py-8 border-t border-white/5 light-theme:border-black/5 mt-auto flex flex-col md:flex-row items-center justify-between text-xs text-zinc-500 gap-4">
        <p>© 2026 Team Cloud Workspace. Создано для локальной работы на ПК.</p>
        <div className="flex gap-6">
          <a href="#" className="hover:text-zinc-300 transition-colors">Политика конфиденциальности</a>
          <a href="#" className="hover:text-zinc-300 transition-colors">Условия использования</a>
          <a href="https://github.com" className="flex items-center gap-1 hover:text-zinc-300 transition-colors">
            <GithubIcon className="w-3.5 h-3.5" /> Проект на GitHub
          </a>
        </div>
      </footer>

    </div>
  );
}
