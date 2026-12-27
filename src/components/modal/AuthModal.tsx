import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCineStore } from '../../store/useCineStore';
import { isSupabaseConfigured } from '../../lib/supabase';

type EmailAuthMode = 'signin' | 'signup';

export function AuthModal() {
  const open = useCineStore((s) => s.authModalOpen);
  const authUser = useCineStore((s) => s.authUser);
  const syncStatus = useCineStore((s) => s.syncStatus);
  const setAuthModalOpen = useCineStore((s) => s.setAuthModalOpen);
  const signInWithOAuth = useCineStore((s) => s.signInWithOAuth);
  const signInWithEmailPassword = useCineStore((s) => s.signInWithEmailPassword);
  const signUpWithEmailPassword = useCineStore((s) => s.signUpWithEmailPassword);
  const signOut = useCineStore((s) => s.signOut);

  const [mode, setMode] = useState<EmailAuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  const handleModeSwitch = (nextMode: EmailAuthMode) => {
    setMode(nextMode);
    setAuthError(null);
    setConfirmSent(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setAuthError(null);
    setConfirmSent(false);

    if (mode === 'signin') {
      const res = await signInWithEmailPassword(email, password);
      setSubmitting(false);
      if (res.ok) {
        setPassword('');
      } else {
        setAuthError(res.error ?? '로그인에 실패했습니다.');
      }
    } else {
      const res = await signUpWithEmailPassword(email, password);
      setSubmitting(false);
      if (res.ok) {
        setPassword('');
        if (res.needsEmailConfirmation) {
          setConfirmSent(true);
        }
      } else {
        setAuthError(res.error ?? '회원가입에 실패했습니다.');
      }
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setAuthModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#05070d]/80 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#080d18] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#d4af37]">
                  CLOUD ARCHIVE
                </p>
                <h3 className="text-sm font-semibold text-slate-100">
                  {authUser ? '계정 및 동기화' : '로그인 · 클라우드 백업'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="닫기"
                className="rounded-full p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4">
              {!configured ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <CloudOff className="h-4 w-4" />
                    <span>Supabase 환경변수가 비어 있습니다</span>
                  </div>
                  <p className="mt-1.5 text-amber-200/85">
                    <code>.env.local</code>에 <code>VITE_SUPABASE_URL</code>과{' '}
                    <code>VITE_SUPABASE_ANON_KEY</code>를 입력하고 개발 서버를 재시작하면
                    클라우드 동기화가 활성화됩니다.
                  </p>
                </div>
              ) : authUser ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 rounded-xl border border-slate-800/90 bg-[#0b1120] p-3">
                    {authUser.avatarUrl ? (
                      <img
                        src={authUser.avatarUrl}
                        alt={authUser.name ?? '프로필'}
                        crossOrigin="anonymous"
                        className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-700"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d4af37]/20 font-mono text-sm font-semibold text-[#f3dca2]">
                        {(authUser.name ?? authUser.email ?? 'M')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-100">
                        {authUser.name ?? 'Mtropy 사용자'}
                      </div>
                      {authUser.email && (
                        <div className="truncate font-mono text-[11px] text-slate-400">
                          {authUser.email}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#0b1120]/70 px-3.5 py-2.5 text-xs">
                    <span className="flex items-center gap-2 text-slate-300">
                      {syncStatus === 'syncing' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d4af37]" />
                      ) : (
                        <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      <span>동기화 상태</span>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-300">
                      {syncStatus === 'syncing'
                        ? 'SYNCING...'
                        : syncStatus === 'error'
                          ? 'ERROR'
                          : 'SYNCED'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 text-xs font-medium text-slate-300 transition active:scale-[0.98]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>로그아웃 (게스트 모드로 전환)</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2 rounded-xl border border-slate-800/90 bg-[#0b1120]/80 p-3 text-[11px] leading-relaxed text-slate-300">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#d4af37]" />
                    <span>
                      <strong className="font-semibold text-slate-100">
                        로그인 없이도 이 기기에 바로 저장돼요.
                      </strong>{' '}
                      클라우드 백업이나 기기 동기화가 필요할 때 로그인하면 현재 기록이
                      자동으로 이관됩니다.
                    </span>
                  </div>

                  {/* OAuth Providers */}
                  <button
                    type="button"
                    onClick={() => void signInWithOAuth('google')}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-100 py-2.5 text-xs font-semibold text-slate-900 transition active:scale-[0.98]"
                  >
                    <span>Google로 계속하기</span>
                  </button>

                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[#FEE500]/45 py-2.5 text-xs font-semibold text-[#191919]/75"
                  >
                    <span>카카오로 계속하기</span>
                    <span className="rounded-full bg-[#191919]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-[#191919]/80">
                      준비 중
                    </span>
                  </button>

                  {/* Divider */}
                  <div className="flex items-center gap-2 py-0.5">
                    <span className="h-px flex-1 bg-slate-800" />
                    <span className="font-mono text-[10px] text-slate-500">
                      OR EMAIL
                    </span>
                    <span className="h-px flex-1 bg-slate-800" />
                  </div>

                  {/* Email + Password Mode Tabs */}
                  <div className="grid grid-cols-2 rounded-xl border border-slate-800/90 bg-[#060a14] p-0.5">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('signin')}
                      className={`rounded-lg py-1.5 text-xs font-medium transition ${
                        mode === 'signin'
                          ? 'bg-slate-800/95 text-slate-100 ring-1 ring-[#d4af37]/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      이메일 로그인
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('signup')}
                      className={`rounded-lg py-1.5 text-xs font-medium transition ${
                        mode === 'signup'
                          ? 'bg-slate-800/95 text-slate-100 ring-1 ring-[#d4af37]/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      이메일 회원가입
                    </button>
                  </div>

                  {/* Email + Password Form */}
                  {confirmSent ? (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200">
                      <strong>{email}</strong>로 가입 확인 메일을 보냈습니다. 메일함에서
                      확인 링크를 누른 뒤 로그인해 주세요.
                    </div>
                  ) : (
                    <form onSubmit={handleEmailSubmit} className="space-y-2">
                      <div className="relative flex items-center">
                        <Mail className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="이메일 주소"
                          className="w-full rounded-xl border border-slate-700/80 bg-[#0b1120] py-2.5 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                        />
                      </div>

                      <div className="relative flex items-center">
                        <Lock className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete={
                            mode === 'signup' ? 'new-password' : 'current-password'
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            mode === 'signup'
                              ? '비밀번호 (6자 이상)'
                              : '비밀번호'
                          }
                          className="w-full rounded-xl border border-slate-700/80 bg-[#0b1120] py-2.5 pl-9 pr-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                          className="absolute right-2.5 rounded p-1 text-slate-500 hover:text-slate-300"
                        >
                          {showPassword ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>

                      {authError && (
                        <p className="text-[11px] leading-relaxed text-rose-300">
                          {authError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d4af37]/50 bg-[#d4af37]/15 py-2.5 text-xs font-semibold text-[#f3dca2] transition active:scale-[0.98] disabled:opacity-50"
                      >
                        {submitting && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>
                          {mode === 'signin'
                            ? '이메일로 로그인'
                            : '가입하고 바로 시작하기'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
