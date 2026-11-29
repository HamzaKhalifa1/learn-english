'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Cloud,
  UserCheck,
  Sparkles,
  ShieldCheck,
  Globe,
  User as UserIcon,
  ArrowLeft,
  AlertCircle,
  Settings,
  Loader2,
} from 'lucide-react';
import LoadingScreen from '@/components/LoadingScreen';
import GoogleAuthButton from '@/components/GoogleAuthButton';
import LegalFooter from '@/components/LegalFooter';
import {
  InteractivePageShell,
  Hero3DCard,
  SpotlightCard,
  staggerContainer,
  staggerItem,
} from '@/components/InteractiveUI';
import { supabase } from '@/lib/supabase';
import { sanitizeRedirectPath } from '@/lib/redirect';

interface AuthStatusData {
  googleConfigured: boolean;
  supabaseGoogleEnabled: boolean;
  providerMode: 'direct' | 'supabase' | 'unconfigured';
  callbackUrl: string;
  supabaseCallbackUrl: string;
  isAuthenticated: boolean;
  isGuest: boolean;
  user: {
    id: number;
    name: string;
    email?: string | null;
    avatar_url?: string | null;
    level: string;
    xp: number;
    streak: number;
    placement_completed: number;
  };
}

const ERROR_MESSAGES: Record<string, string> = {
  cancelled: 'تم إلغاء تسجيل الدخول بحساب Google. يمكنك المحاولة مجدداً أو الدخول كضيف في أي وقت.',
  invalid_state: 'انتهت صلاحية جلسة التحقق الأمنية. يرجى إعادة المحاولة.',
  token_exchange_failed: 'تعذر إتمام الاتصال بخوادم Google. يرجى المحاولة مرة أخرى لاحقاً.',
  profile_fetch_failed: 'تعذر جلب بيانات الملف الشخصي من Google.',
  email_unverified: 'يجب أن يكون بريدك الإلكتروني في Gmail مؤكداً للمتابعة.',
  google_not_configured: 'تسجيل الدخول عبر Google قيد التفعيل حالياً. يمكنك المتابعة كضيف وسيتم حفظ تقدمك على هذا المتصفح.',
  oauth_callback_error: 'حدث خطأ غير متوقع أثناء تسجيل الدخول بحساب Google.',
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get('error');
  const deletedParam = searchParams.get('deleted') === '1';
  const nextParam = sanitizeRedirectPath(searchParams.get('next'));
  const triggerParam = searchParams.get('trigger');
  const switchParam = searchParams.get('switch') === '1';
  const modeParam = (searchParams.get('mode') as 'login' | 'link' | 'fresh') || 'login';

  const [status, setStatus] = useState<AuthStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [enteringGuest, setEnteringGuest] = useState(false);
  const [unavailableNotice, setUnavailableNotice] = useState(false);

  const loadAuthStatus = useCallback(() => {
    fetch('/api/auth/status', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res.data) {
          setStatus(res.data);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAuthStatus();
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        loadAuthStatus();
      }
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [loadAuthStatus]);

  const shouldAutoRedirect = Boolean(
    !loading &&
      status?.isAuthenticated &&
      !switchParam &&
      !errorParam &&
      !deletedParam &&
      triggerParam !== 'supabase-google'
  );

  // Never keep already-signed-in learners stuck on /login unless explicitly switching accounts
  useEffect(() => {
    if (!shouldAutoRedirect) return;
    window.dispatchEvent(new Event('auth-updated'));
    router.replace(nextParam);
    const fallbackTimer = window.setTimeout(() => {
      if (window.location.pathname === '/login') {
        window.location.replace(nextParam);
      }
    }, 350);
    return () => window.clearTimeout(fallbackTimer);
  }, [shouldAutoRedirect, nextParam, router]);

  // Auto-trigger Supabase Google OAuth when redirected via /api/auth/google fallback
  useEffect(() => {
    if (triggerParam === 'supabase-google' && status?.providerMode === 'supabase' && supabase) {
      const redirectTo = `${window.location.origin}/auth/callback?mode=${modeParam}&next=${encodeURIComponent(nextParam)}`;
      supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: { prompt: 'select_account' },
        },
      });
    }
  }, [triggerParam, status?.providerMode, modeParam, nextParam]);

  const handleEnterAsGuest = async (fresh = false) => {
    setEnteringGuest(true);
    try {
      await fetch('/api/auth/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fresh }),
      });
      window.dispatchEvent(new Event('auth-updated'));
      router.push(nextParam);
    } catch {
      setEnteringGuest(false);
    }
  };

  if (loading || triggerParam === 'supabase-google' || shouldAutoRedirect) {
    return (
      <LoadingScreen
        message={
          shouldAutoRedirect
            ? 'تم تسجيل الدخول بنجاح! ✅'
            : triggerParam === 'supabase-google'
              ? 'جاري تحويلك إلى بوابة Google الآمنة...'
              : 'جاري تجهيز بوابة الحسابات...'
        }
        subtitle={
          shouldAutoRedirect
            ? 'جاري نقلك الآن إلى لوحة التعلم...'
            : 'نتحقق من حالة تسجيل الدخول والمزامنة السحابية'
        }
        icon={shouldAutoRedirect ? '🚀' : '🔐'}
      />
    );
  }

  const user = status?.user;
  const hasExistingGuestProgress = Boolean(
    status?.isGuest && user && (user.xp > 0 || user.placement_completed > 0)
  );
  const errorText = errorParam
    ? ERROR_MESSAGES[errorParam] || ERROR_MESSAGES.oauth_callback_error
    : unavailableNotice
      ? ERROR_MESSAGES.google_not_configured
      : null;

  return (
    <InteractivePageShell>
      <main className="w-full max-w-xl lg:max-w-2xl px-4 py-6 sm:py-10 relative z-10">
        {/* Error Alert */}
        <AnimatePresence>
          {errorText && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mb-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 flex items-start gap-3 text-sm font-bold"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Account Deleted Success Banner */}
        <AnimatePresence>
          {deletedParam && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mb-4 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 flex items-start gap-3 text-sm font-bold"
            >
              <span className="shrink-0 mt-0.5">✅</span>
              <span>تم حذف حسابك بنجاح. يمكنك البدء من جديد أو الدخول بحساب آخر.</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main 3D Auth Hero Card */}
        <Hero3DCard className="relative overflow-hidden rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-2xl shadow-indigo-500/10 dark:shadow-black/50 p-6 sm:p-8 mb-6">
          {/* Top Gradient Accent */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />

          {/* Header Badge */}
          <div className="flex items-center justify-between gap-2 mb-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/70 dark:border-indigo-800/60 text-indigo-600 dark:text-indigo-400 text-xs font-black">
              <Cloud size={14} />
              <span>مزامنة عبر Gmail من أي مكان</span>
            </span>

            {status && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  status.isAuthenticated
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    status.isAuthenticated ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span>{status.isAuthenticated ? 'حساب Gmail متصل' : 'وضع الضيف'}</span>
              </span>
            )}
          </div>

          {/* Currently Signed In With Google */}
          {status?.isAuthenticated && user ? (
            <div className="text-center space-y-5">
              <div className="flex flex-col items-center">
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-full border-4 border-indigo-500/30 shadow-lg object-cover mb-3"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center text-3xl font-black shadow-lg mb-3">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  أهلاً بك يا {user.name}!
                </h1>
                {user.email && (
                  <p className="text-sm font-mono text-slate-500 dark:text-slate-400 mt-1" dir="ltr">
                    {user.email}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center">
                <div>
                  <div className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                    {user.level}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">المستوى</div>
                </div>
                <div className="border-x border-slate-200 dark:border-slate-700">
                  <div className="text-lg font-black text-amber-600 dark:text-amber-400">
                    {user.xp.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">نقاط XP</div>
                </div>
                <div>
                  <div className="text-lg font-black text-orange-600 dark:text-orange-400">
                    {user.streak.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">سلسلة الأيام</div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/"
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-black text-sm sm:text-base shadow-lg shadow-indigo-500/25 hover:scale-[1.015] active:scale-[0.98] transition-all"
                >
                  <span>الذهاب للوحة التعلم</span>
                  <ArrowLeft size={18} />
                </Link>
                <Link
                  href="/account"
                  className="flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm transition-all"
                >
                  <Settings size={17} />
                  <span>إدارة الحساب</span>
                </Link>
              </div>

              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <GoogleAuthButton
                  mode="fresh"
                  next="/"
                  providerMode={status.providerMode}
                  onUnconfigured={() => setUnavailableNotice(true)}
                  variant="outline"
                  size="md"
                  label="تبديل أو تسجيل الدخول بحساب Google آخر"
                  className="w-full"
                />
              </div>
            </div>
          ) : (
            /* Guest or First-Time Sign In View */
            <div>
              <div className="text-center mb-6">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 flex items-center justify-center text-white text-3xl shadow-xl shadow-indigo-500/25">
                  🎓
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
                  حسابك التعليمي السحابي
                </h1>
                <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  سجّل الدخول عبر Gmail للتحكم في حسابك وحفظ كلماتك من أي جهاز، أو ادخل كضيف فوراً.
                </p>
              </div>

              {/* Existing Guest Progress Banner */}
              {hasExistingGuestProgress && user && (
                <div className="mb-5 p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-purple-500/10 border border-amber-400/35 dark:border-amber-500/30">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Sparkles size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-sm font-black text-slate-800 dark:text-white">
                        لديك تقدم محفوظ كضيف على هذا الجهاز!
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        المستوى <span className="font-black text-indigo-600 dark:text-indigo-400">{user.level}</span> ·{' '}
                        <span className="font-black text-amber-600 dark:text-amber-400">
                          {user.xp.toLocaleString('en-US')} XP
                        </span>{' '}
                        — عند ربط حسابك بـ Google سيتم حفظ كل هذا التقدم معك أينما ذهبت.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Primary Google Auth Actions */}
              <div className="space-y-3">
                <GoogleAuthButton
                  mode={hasExistingGuestProgress ? 'link' : 'login'}
                  next={nextParam}
                  providerMode={status?.providerMode}
                  onUnconfigured={() => setUnavailableNotice(true)}
                  variant="gradient"
                  size="lg"
                  label={
                    hasExistingGuestProgress
                      ? 'ربط تقدمي الحالي بـ Google / Gmail'
                      : 'تسجيل الدخول بحساب Google / Gmail'
                  }
                  className="w-full"
                />

                {hasExistingGuestProgress && (
                  <GoogleAuthButton
                    mode="fresh"
                    next={nextParam}
                    providerMode={status?.providerMode}
                    onUnconfigured={() => setUnavailableNotice(true)}
                    variant="white"
                    size="md"
                    label="تسجيل الدخول بحساب Google آخر موجود مسبقاً"
                    className="w-full"
                  />
                )}

                <div className="relative py-2 flex items-center justify-center">
                  <div className="absolute inset-x-0 h-px bg-slate-200 dark:bg-slate-800" />
                  <span className="relative bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-400">
                    أو
                  </span>
                </div>

                {/* Guest Mode Button */}
                <button
                  type="button"
                  onClick={() => handleEnterAsGuest(false)}
                  disabled={enteringGuest}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 font-black text-sm sm:text-base transition-all cursor-pointer hover:scale-[1.01] active:scale-[0.98] disabled:opacity-60"
                >
                  {enteringGuest ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <UserIcon size={18} className="text-indigo-500" />
                  )}
                  <span>
                    {hasExistingGuestProgress
                      ? 'متابعة التعلم كضيف الآن'
                      : 'الدخول كضيف (بدون تسجيل)'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </Hero3DCard>

        {/* 3 Feature Benefits Cards */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          {[
            {
              icon: Globe,
              title: 'تحكم من أي جهاز',
              desc: 'افتح حسابك من الهاتف أو اللابتوب واستأنف من حيث توقفت.',
              spotlight: 'rgba(99, 102, 241, 0.14)',
              borderGlow: 'rgba(129, 140, 248, 0.5)',
              color: 'text-indigo-600 dark:text-indigo-400',
            },
            {
              icon: ShieldCheck,
              title: 'حفظ سحابي آمن',
              desc: 'كل كلماتك ونقاطك وسلسلتك اليومية محفوظة ومربوطة ببريدك.',
              spotlight: 'rgba(16, 185, 129, 0.14)',
              borderGlow: 'rgba(52, 211, 153, 0.5)',
              color: 'text-emerald-600 dark:text-emerald-400',
            },
            {
              icon: UserCheck,
              title: 'مرونة وضع الضيف',
              desc: 'ابدأ فوراً كضيف ويمكنك ترقية حسابك لـ Gmail لاحقاً دون فقدان أي تقدم.',
              spotlight: 'rgba(245, 158, 11, 0.14)',
              borderGlow: 'rgba(251, 191, 36, 0.5)',
              color: 'text-amber-600 dark:text-amber-400',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <motion.div key={feat.title} variants={staggerItem} className="h-full">
                <SpotlightCard
                  spotlightColor={feat.spotlight}
                  borderGlowColor={feat.borderGlow}
                  tiltIntensity={5}
                  fullHeight
                  className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs"
                >
                  <Icon size={20} className={`${feat.color} mb-2`} />
                  <h3 className="font-black text-xs sm:text-sm text-slate-800 dark:text-white mb-1">
                    {feat.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {feat.desc}
                  </p>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </motion.div>

        <LegalFooter className="mt-8 pb-4" />
      </main>
    </InteractivePageShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <LoadingScreen
          message="جاري تحميل صفحة تسجيل الدخول..."
          subtitle="يرجى الانتظار لحظة"
          icon="🔐"
        />
      }
    >
      <LoginContent />
    </Suspense>
  );
}
