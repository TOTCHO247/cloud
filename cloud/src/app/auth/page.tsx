'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cloud,
  Mail,
  ArrowRight,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase/client';
import Link from 'next/link';

const ChromeIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="4" />
    <line x1="21.17" y1="8" x2="12" y2="8" />
    <line x1="3.95" y1="6.06" x2="8.54" y2="14" />
    <line x1="10.88" y1="21.94" x2="15.46" y2="14" />
  </svg>
);

const GithubIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
  </svg>
);

export default function AuthPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#08090a] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
      </div>
    }>
      <AuthPageContent />
    </Suspense>
  );
}

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteWorkspaceId = searchParams.get('invite') || null;
  const { signIn, user, profile, loading, initialize } = useAuthStore();
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [onboardingInProgress, setOnboardingInProgress] = useState(false);
  const [username, setUsername] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (user && !onboardingInProgress) {
      if (inviteWorkspaceId && profile) {
        fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'join_workspace', inviteWorkspaceId, userId: profile.id })
        }).then(() => {
          localStorage.setItem('__workspace_active_id', inviteWorkspaceId);
          router.push('/dashboard');
        }).catch(() => {
          router.push('/dashboard');
        });
      } else {
        router.push('/dashboard');
      }
    }
  }, [user, onboardingInProgress, router, inviteWorkspaceId, profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setErrorMsg('');
    try {
      const { error, isNew } = await signIn(email, inviteWorkspaceId || undefined);
      if (error) {
        setErrorMsg(error.message || 'Ошибка авторизации. Попробуйте еще раз.');
      } else {
        if (isNew) {
          setOnboardingInProgress(true);
        }
        setSubmitted(true);
        setTimeout(() => {
          if (isNew) {
            setOnboardingStep(1);
          } else {
            if (inviteWorkspaceId) {
              localStorage.setItem('__workspace_active_id', inviteWorkspaceId);
            }
            router.push('/dashboard');
          }
        }, 1500);
      }
    } catch (_err) {
      setErrorMsg('Произошла непредвиденная ошибка.');
    }
  };

  const handleFinishOnboarding = async () => {
    if (!profile) return;

    try {
      const cleanUsername = username.trim();
      const safeSlug = cleanUsername.toLowerCase().replace(/[^a-z0-9_]+/g, '');

      await supabase
        .from('profiles')
        .update({
          full_name: cleanUsername,
          username: safeSlug || profile.username
        })
        .eq('id', profile.id);

      const cleanWsName = workspaceName.trim();
      const wsSlug = cleanWsName.toLowerCase().replace(/[^a-z0-9-]+/g, '-');

      await supabase
        .from('workspaces')
        .insert({
          name: cleanWsName || 'Моя рабочая область',
          slug: wsSlug || 'my-workspace',
          owner_id: profile.id
        });

      const { data: updatedProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', profile.id)
        .single();

      if (updatedProfile) {
        useAuthStore.setState({ profile: updatedProfile });
      }
    } catch (err) {
      console.error('Onboarding sync error:', err);
    } finally {
      setOnboardingInProgress(false);
      router.push('/dashboard');
    }
  };

  return (
    <div className="glow-grid-container min-h-screen flex items-center justify-center bg-[#08090a] text-zinc-50 px-4 relative overflow-hidden">
      <div className="radial-glow top-[10%] left-[20%] w-[500px] h-[500px]" />
      <div className="radial-glow bottom-[10%] right-[20%] w-[500px] h-[500px] opacity-60" />

      <Link
        href="/"
        className="absolute top-6 left-6 flex items-center gap-2 text-zinc-500 hover:text-zinc-300 text-sm transition-colors"
      >
        <Cloud className="w-4 h-4 text-violet-400" />
        <span>На главную</span>
      </Link>

      <div className="w-full max-w-md relative z-10">
        <AnimatePresence mode="wait">

          {/* STEP 0: AUTHENTICATION FORM */}
          {onboardingStep === 0 && (
            <motion.div
              key="auth-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-5 sm:p-8 rounded-2xl glass-panel shadow-2xl relative overflow-hidden"
            >
              <div className="flex flex-col items-center text-center gap-3 mb-8">
                <div className="p-3.5 rounded-2xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center">
                  <Cloud className="w-7 h-7 text-violet-400" />
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight">Добро пожаловать</h2>
                <p className="text-zinc-500 text-sm max-w-[280px]">
                  Войдите или создайте аккаунт с помощью адреса почты.
                </p>
              </div>

              {submitted ? (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex flex-col items-center text-center py-6 gap-4"
                >
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg text-emerald-200">Вход выполнен успешно</h4>
                    <p className="text-zinc-400 text-sm mt-1">Инициализация вашей рабочей области...</p>
                  </div>
                  <Loader2 className="w-5 h-5 text-violet-400 animate-spin mt-2" />
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  {errorMsg && (
                    <div className="p-3 rounded-xl border border-red-500/20 bg-red-500/10 flex items-center gap-2.5 text-xs text-red-300">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-zinc-400 ml-1">Электронная почта</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-zinc-500" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="username@company.com"
                        className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all outline-none text-sm placeholder:text-zinc-600"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm flex items-center justify-center gap-2 hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        Войти через почту
                        <ArrowRight className="w-4.5 h-4.5" />
                      </>
                    )}
                  </button>

                  <div className="relative my-4 flex items-center justify-center">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-white/5"></div>
                    </div>
                    <span className="relative px-3 text-[10px] uppercase font-bold text-zinc-600 bg-[#08090a]">Или использовать</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => signIn('google@workspace.cloud')}
                      className="py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-zinc-400 hover:text-white flex items-center justify-center gap-2 text-xs font-semibold active:scale-95 transition-all"
                    >
                      <ChromeIcon className="w-4 h-4 text-red-400" />
                      Google
                    </button>
                    <button
                      type="button"
                      onClick={() => signIn('github@workspace.cloud')}
                      className="py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-zinc-400 hover:text-white flex items-center justify-center gap-2 text-xs font-semibold active:scale-95 transition-all"
                    >
                      <GithubIcon className="w-4 h-4" />
                      GitHub
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          )}

          {/* STEP 1: ONBOARDING PROFILE */}
          {onboardingStep === 1 && (
            <motion.div
              key="onboard-user"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-5 sm:p-8 rounded-2xl glass-panel shadow-2xl relative overflow-hidden"
            >
              <div className="flex flex-col items-center text-center gap-3 mb-8">
                <div className="p-3.5 rounded-2xl bg-fuchsia-600/20 border border-fuchsia-500/30 flex items-center justify-center">
                  <Sparkles className="w-7 h-7 text-fuchsia-400" />
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight">Настройка профиля</h2>
                <p className="text-zinc-500 text-sm">
                  Расскажите коллегам, как к вам обращаться.
                </p>
              </div>

              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-zinc-400 ml-1">Ваше полное имя</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Алексей Ривера"
                    className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 focus:border-fuchsia-500 transition-all outline-none text-sm placeholder:text-zinc-600"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setOnboardingStep(2)}
                  disabled={!username}
                  className="w-full py-3 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
                >
                  Следующий шаг
                  <ArrowRight className="w-4.5 h-4.5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: ONBOARDING WORKSPACE */}
          {onboardingStep === 2 && (
            <motion.div
              key="onboard-workspace"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-5 sm:p-8 rounded-2xl glass-panel shadow-2xl relative overflow-hidden"
            >
              <div className="flex flex-col items-center text-center gap-3 mb-8">
                <div className="p-3.5 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                  <Cloud className="w-7 h-7 text-blue-400" />
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight">Создание пространства</h2>
                <p className="text-zinc-500 text-sm">
                  Создайте общее рабочее пространство для файлов и документов вашей команды.
                </p>
              </div>

              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-zinc-400 ml-1">Название пространства</label>
                  <input
                    type="text"
                    required
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Командный Хаб"
                    className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 focus:border-blue-500 transition-all outline-none text-sm placeholder:text-zinc-600"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleFinishOnboarding}
                  disabled={!workspaceName}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
                >
                  Создать и начать работу
                  <CheckCircle2 className="w-4.5 h-4.5" />
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
