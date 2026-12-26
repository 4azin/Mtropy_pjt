import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Cloud, CloudOff, Loader2, LogOut, Mail, ShieldCheck, X } from 'lucide-react';
import { useCineStore } from '../../store/useCineStore';
import { isSupabaseConfigured } from '../../lib/supabase';

export function AuthModal() {
  const open = useCineStore((s) => s.authModalOpen);
  const authUser = useCineStore((s) => s.authUser);
  const syncStatus = useCineStore((s) => s.syncStatus);
  const setAuthModalOpen = useCineStore((s) => s.setAuthModalOpen);
  const signInWithOAuth = useCineStore((s) => s.signInWithOAuth);
  const signInWithEmailOtp = useCineStore((s) => s.signInWithEmailOtp);
  const signOut = useCineStore((s) => s.signOut);

  const [email, setEmail] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setOtpSending(true);
    setOtpError(null);
    const res = await signInWithEmailOtp(email);
    setOtpSending(false);
    if (res.ok) {
      setOtpSent(true);
    } else {
      setOtpError(res.error ?? '메일 발송에 실패했습니다.');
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
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-700/80 bg-[#080d18] shadow-2xl"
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
                      로그인하면 현재 기기에 기록해 둔 영화와 TOP 10 순위가 Supabase
                      클라우드에 안전하게 자동 이관됩니다.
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
                    onClick={() => void signInWithOAuth('kakao')}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] py-2.5 text-xs font-semibold text-[#191919] transition active:scale-[0.98]"
                  >
                    <span>카카오로 계속하기</span>
                  </button>

                  {/* Divider */}
                  <div className="flex items-center gap-2 py-1">
                    <span className="h-px flex-1 bg-slate-800" />
                    <span className="font-mono text-[10px] text-slate-500">
                      OR EMAIL LINK
                    </span>
                    <span className="h-px flex-1 bg-slate-800" />
                  </div>

                  {/* Email Magic Link (Zero OAuth console setup required!) */}
                  {otpSent ? (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200">
                      <strong>{email}</strong>로 로그인 링크를 보냈습니다. 메일함에서
                      링크를 탭하면 바로 로그인됩니다.
                    </div>
                  ) : (
                    <form onSubmit={handleEmailSubmit} className="space-y-2">
                      <div className="relative flex items-center">
                        <Mail className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="이메일로 로그인 링크 받기"
                          className="w-full rounded-xl border border-slate-700/80 bg-[#0b1120] py-2.5 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                        />
                      </div>
                      {otpError && (
                        <p className="text-[11px] text-rose-300">{otpError}</p>
                      )}
                      <button
                        type="submit"
                        disabled={otpSending}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d4af37]/50 bg-[#d4af37]/15 py-2.5 text-xs font-semibold text-[#f3dca2] transition active:scale-[0.98] disabled:opacity-50"
                      >
                        {otpSending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>이메일 매직 링크 보내기</span>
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
