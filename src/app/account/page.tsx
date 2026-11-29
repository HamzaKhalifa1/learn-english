'use client';

import { Suspense, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Cloud,
  Download,
  Edit3,
  Flame,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Zap,
  BookOpen,
  Calendar,
  LogIn,
  AlertCircle,
  Trash2,
  X,
} from 'lucide-react';
import LoadingScreen from '@/components/LoadingScreen';
import GoogleAuthButton from '@/components/GoogleAuthButton';
import { supabase } from '@/lib/supabase';
import {
  InteractivePageShell,
  Hero3DCard,
  SpotlightCard,
  CountUp,
  staggerContainer,
  staggerItem,
} from '@/components/InteractiveUI';
import { getLevelLabel } from '@/lib/words';

interface AccountData {
  user: {
    id: number;
    name: string;
    email?: string | null;
    avatar_url?: string | null;
    auth_provider?: string | null;
    level: string;
    xp: number;
    streak: number;
    placement_completed: number;
    created_at: string;
  };
  stats: {
    totalWords: number;
    learnedWords: number;
    masteredWords: number;
    reviewDue: number;
    xp: number;
    streak: number;
    level: string;
  };
  isAuthenticated: boolean;
  isGuest: boolean;
  providerMode: 'direct' | 'supabase' | 'unconfigured';
  callbackUrl: string;
}

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justLinked = searchParams.get('linked') === '1';

  const [account, setAccount] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [resettingPlacement, setResettingPlacement] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [unavailableNotice, setUnavailableNotice] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadAccount = async () => {
    try {
      const res = await fetch('/api/account', { cache: 'no-store' });
      const json = await res.json();
      if (json?.success && json.data) {
        setAccount(json.data);
        setDisplayName(json.data.user.name || '');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccount();
  }, []);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || savingName) return;
    setSavingName(true);
    setNameFeedback(null);

    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: displayName.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setNameFeedback({ type: 'err', text: json.error || 'تعذر حفظ الاسم' });
      } else {
        setAccount((prev) =>
          prev
            ? {
                ...prev,
                user: { ...prev.user, name: json.data.name },
              }
            : prev
        );
        setNameFeedback({ type: 'ok', text: 'تم تحديث اسمك بنجاح ✓' });
        window.dispatchEvent(new Event('auth-updated'));
      }
    } catch {
      setNameFeedback({ type: 'err', text: 'حدث خطأ في الاتصال بالخادم' });
    } finally {
      setSavingName(false);
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/account?export=1', { cache: 'no-store' });
      const json = await res.json();
      if (json?.success && json.data) {
        const blob = new Blob([JSON.stringify(json.data, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `learn-english-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleRetakePlacement = async () => {
    const ok = window.confirm(
      'هل ترغب في إعادة اختبار تحديد المستوى؟\nسيتم تحديث مستواك وخطتك بناءً على نتيجتك الجديدة.'
    );
    if (!ok) return;
    setResettingPlacement(true);
    try {
      await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset-placement' }),
      });
      router.push('/placement-test');
    } catch {
      setResettingPlacement(false);
    }
  };

  const handleSignOut = async () => {
    const msg = account?.isGuest
      ? 'هل تريد تسجيل الخروج وبدء جلسة ضيف جديدة نظيفة؟'
      : 'هل تريد تسجيل الخروج من حساب Google على هذا المتصفح؟\n(بياناتك ستبقى محفوظة في حسابك عند تسجيل الدخول من أي مكان)';
    if (!window.confirm(msg)) return;

    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotateGuest: true }),
      });
      window.dispatchEvent(new Event('auth-updated'));
      router.push('/login');
    } catch {
      setLoggingOut(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deletingAccount) return;
    setDeletingAccount(true);
    setDeleteError(null);

    try {
      const res = await fetch('/api/account', { method: 'DELETE' });
      const json = await res.json();
      if (res.ok && json?.success) {
        await supabase?.auth.signOut().catch(() => {});
        setShowDeleteConfirm(false);
        window.dispatchEvent(new Event('auth-updated'));
        router.replace('/login?deleted=1');
      } else {
        setDeleteError(json?.error || 'حدث خطأ أثناء حذف الحساب. حاول مجدداً.');
        setDeletingAccount(false);
      }
    } catch {
      setDeleteError('تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت وحاول مجدداً.');
      setDeletingAccount(false);
    }
  };

  if (loading || !account) {
    return (
      <LoadingScreen
        message="جاري تحميل إعدادات الحساب..."
        subtitle="نسترجع ملفك الشخصي وحالة المزامنة السحابية"
        icon="👤"
      />
    );
  }

  const { user, stats, isAuthenticated, isGuest, providerMode } = account;
  const joinedDate = new Date(user.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <InteractivePageShell>
      <main className="w-full max-w-2xl lg:max-w-3xl xl:max-w-4xl px-4 lg:px-8 py-5 lg:py-8 relative z-10">
        {/* Just Linked Celebration Banner */}
        <AnimatePresence>
          {justLinked && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mb-5 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 flex items-center gap-3 text-sm font-bold shadow-sm"
            >
              <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
              <span>تم ربط حسابك بـ Google بنجاح! يمكنك الآن التحكم في حسابك واستعادة تقدمك من أي جهاز.</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Page Title */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              إدارة الحساب والمزامنة
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              تحكم في بياناتك الشخصية واربط حسابك بـ Gmail للوصول إليه من أي مكان
            </p>
          </div>
          <Link
            href="/"
            className="px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            الرئيسية
          </Link>
        </div>

        {/* ═══════════ HERO PROFILE CARD ═══════════ */}
        <Hero3DCard className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 dark:from-[#131b34] dark:via-[#161c38] dark:to-[#0f1426] border border-indigo-400/30 dark:border-indigo-500/25 p-5 sm:p-7 text-white shadow-2xl shadow-indigo-500/20 mb-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {/* Avatar */}
            <div className="relative shrink-0 self-start sm:self-center">
              {user.avatar_url && !avatarError ? (
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl border-2 border-white/40 shadow-xl object-cover"
                />
              ) : (
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-3xl sm:text-4xl font-black shadow-xl">
                  {isAuthenticated ? user.name.charAt(0).toUpperCase() : <UserIcon size={36} />}
                </div>
              )}
              <span
                title={isAuthenticated ? 'متصل بـ Google' : 'حساب ضيف'}
                className={`absolute -bottom-1 -left-1 w-6 h-6 rounded-full border-2 border-indigo-700 flex items-center justify-center shadow-md ${
                  isAuthenticated ? 'bg-emerald-400 text-slate-900' : 'bg-amber-400 text-slate-900'
                }`}
              >
                {isAuthenticated ? <Cloud size={12} /> : <UserIcon size={12} />}
              </span>
            </div>

            {/* Identity & Status */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full border ${
                    isAuthenticated
                      ? 'bg-emerald-400/20 border-emerald-300/40 text-emerald-100'
                      : 'bg-amber-400/20 border-amber-300/40 text-amber-100'
                  }`}
                >
                  {isAuthenticated ? <ShieldCheck size={13} /> : <Sparkles size={13} />}
                  <span>
                    {isAuthenticated ? 'حساب Google موثق ومتزامن' : 'وضع الضيف (محلي في هذا المتصفح)'}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-black/25 px-2.5 py-1 rounded-full border border-white/15 text-white/85">
                  <Calendar size={12} />
                  <span>انضم {joinedDate}</span>
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black tracking-tight truncate">
                {user.name}
              </h2>

              <p className="text-xs sm:text-sm text-indigo-100/85 mt-1 font-medium">
                {user.email ? (
                  <span dir="ltr" className="font-mono">
                    {user.email}
                  </span>
                ) : (
                  'اربط بريدك في Gmail حتى لا تفقد كلماتك وتصل لحسابك من أي هاتف أو كمبيوتر'
                )}
              </p>
            </div>
          </div>

          {/* Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-6">
            <div className="bg-black/20 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <div className="text-[11px] text-white/75 font-bold mb-0.5">المستوى</div>
              <div className="text-lg sm:text-xl font-black">
                {stats.level}{' '}
                <span className="text-xs font-semibold text-white/80">
                  ({getLevelLabel(stats.level)})
                </span>
              </div>
            </div>

            <div className="bg-black/20 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <div className="text-[11px] text-white/75 font-bold mb-0.5 flex items-center gap-1">
                <Zap size={12} className="text-amber-300" />
                <span>نقاط XP</span>
              </div>
              <div className="text-lg sm:text-xl font-black">
                <CountUp target={stats.xp} />
              </div>
            </div>

            <div className="bg-black/20 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <div className="text-[11px] text-white/75 font-bold mb-0.5 flex items-center gap-1">
                <BookOpen size={12} className="text-blue-300" />
                <span>كلمات متعلمة</span>
              </div>
              <div className="text-lg sm:text-xl font-black">
                <CountUp target={stats.learnedWords} />
              </div>
            </div>

            <div className="bg-black/20 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <div className="text-[11px] text-white/75 font-bold mb-0.5 flex items-center gap-1">
                <Flame size={12} className="text-orange-300" />
                <span>سلسلة الالتزام</span>
              </div>
              <div className="text-lg sm:text-xl font-black">
                <CountUp target={stats.streak} /> <span className="text-xs font-bold">يوم</span>
              </div>
            </div>
          </div>
        </Hero3DCard>

        {/* ═══════════ GOOGLE CONNECTION CARD ═══════════ */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-5"
        >
          <SpotlightCard
            spotlightColor={isGuest ? 'rgba(99, 102, 241, 0.16)' : 'rgba(16, 185, 129, 0.16)'}
            borderGlowColor={isGuest ? 'rgba(129, 140, 248, 0.55)' : 'rgba(52, 211, 153, 0.55)'}
            tiltIntensity={3}
            className={`rounded-3xl p-5 sm:p-6 border backdrop-blur-xl ${
              isGuest
                ? 'bg-gradient-to-r from-indigo-500/10 via-purple-500/5 to-white/90 dark:to-slate-900/90 border-indigo-200/80 dark:border-indigo-800/60'
                : 'bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-white/90 dark:to-slate-900/90 border-emerald-200/80 dark:border-emerald-800/60'
            }`}
          >
            {isGuest ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-md">
                    <Cloud size={22} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                      اربط حساب الضيف بـ Google / Gmail الآن
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      بربط بريدك في Gmail سيتم نقل جميع نقاطك ({stats.xp.toLocaleString('en-US')} XP) و{' '}
                      {stats.learnedWords.toLocaleString('en-US')} كلمة إلى السحابة، لتستطيع الدخول من الهاتف أو أي متصفح آخر بنفس حسابك.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <GoogleAuthButton
                    mode="link"
                    next="/account"
                    providerMode={providerMode}
                    onUnconfigured={() => setUnavailableNotice(true)}
                    variant="gradient"
                    size="md"
                    label="ربط وحفظ تقدمي بحساب Google"
                    className="flex-1"
                  />
                  <GoogleAuthButton
                    mode="fresh"
                    next="/account"
                    providerMode={providerMode}
                    onUnconfigured={() => setUnavailableNotice(true)}
                    variant="white"
                    size="md"
                    label="الدخول بحساب Google آخر"
                  />
                </div>

                <AnimatePresence>
                  {unavailableNotice && providerMode === 'unconfigured' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2 font-bold">
                        <AlertCircle size={15} className="shrink-0" />
                        <span>خدمة الربط عبر Google قيد التفعيل حالياً. يمكنك متابعة التعلم كضيف أو تحميل نسخة احتياطية لبياناتك.</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0 shadow-md">
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                      حسابك محمي ومتزامن بالكامل ☁️
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                      يمكنك تسجيل الدخول بنفس Gmail من أي جهاز لاسترجاع كافة بياناتك فوراً.
                    </p>
                  </div>
                </div>

                <GoogleAuthButton
                  mode="fresh"
                  next="/account"
                  providerMode={providerMode}
                  onUnconfigured={() => setUnavailableNotice(true)}
                  variant="white"
                  size="sm"
                  label="تبديل حساب Google"
                />
              </div>
            )}
          </SpotlightCard>
        </motion.div>

        {/* ═══════════ EDIT PROFILE NAME & CONTROLS GRID ═══════════ */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {/* Display Name Editor */}
          <motion.div variants={staggerItem} className="md:col-span-2">
            <SpotlightCard
              spotlightColor="rgba(99, 102, 241, 0.12)"
              borderGlowColor="rgba(129, 140, 248, 0.45)"
              tiltIntensity={2}
              className="rounded-3xl p-5 sm:p-6 bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 shadow-xs"
            >
              <div className="flex items-center gap-2 mb-3">
                <Edit3 size={18} className="text-indigo-500" />
                <h3 className="font-black text-base text-slate-900 dark:text-white">
                  تعديل الاسم المعروض في الحساب
                </h3>
              </div>

              <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={50}
                  placeholder="اكتب اسمك هنا..."
                  className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={savingName || !displayName.trim()}
                  className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {savingName ? 'جاري الحفظ...' : 'حفظ الاسم'}
                </button>
              </form>

              {nameFeedback && (
                <p
                  className={`mt-2 text-xs font-bold ${
                    nameFeedback.type === 'ok'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {nameFeedback.text}
                </p>
              )}
            </SpotlightCard>
          </motion.div>

          {/* Export JSON Backup */}
          <motion.div variants={staggerItem}>
            <SpotlightCard
              spotlightColor="rgba(20, 184, 166, 0.14)"
              borderGlowColor="rgba(45, 212, 191, 0.5)"
              tiltIntensity={5}
              fullHeight
              className="rounded-3xl p-5 bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 shadow-xs"
            >
              <div className="flex flex-col justify-between h-full gap-4">
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/70 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-3">
                    <Download size={20} />
                  </div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white mb-1">
                    تنزيل نسخة احتياطية
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    صدّر كافة كلماتك المحفوظة وتقدمك ونقاطك في ملف JSON للاحتفاظ بها في أي وقت.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportBackup}
                  disabled={exporting}
                  className="w-full py-3 px-4 rounded-2xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/70 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/60 font-black text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  {exporting ? 'جاري التجهيز...' : 'تحميل بياناتي (JSON)'}
                </button>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* Retake Placement Test */}
          <motion.div variants={staggerItem}>
            <SpotlightCard
              spotlightColor="rgba(245, 158, 11, 0.14)"
              borderGlowColor="rgba(251, 191, 36, 0.5)"
              tiltIntensity={5}
              fullHeight
              className="rounded-3xl p-5 bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 shadow-xs"
            >
              <div className="flex flex-col justify-between h-full gap-4">
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                    <RefreshCw size={20} className={resettingPlacement ? 'animate-spin' : ''} />
                  </div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white mb-1">
                    إعادة تحديد المستوى
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    أعد اختبار تحديد المستوى إذا تحسنت لغتك أو رغبت في إعادة ضبط المسار التعليمي.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRetakePlacement}
                  disabled={resettingPlacement}
                  className="w-full py-3 px-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/70 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 font-black text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  {resettingPlacement ? 'جاري التجهيز...' : 'إعادة اختبار المستوى'}
                </button>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* Login / Switch Account Portal & Sign Out */}
          <motion.div variants={staggerItem} className="md:col-span-2">
            <SpotlightCard
              spotlightColor="rgba(244, 63, 94, 0.12)"
              borderGlowColor="rgba(251, 113, 133, 0.45)"
              tiltIntensity={2}
              className="rounded-3xl p-5 bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 shadow-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    التبديل وتسجيل الخروج
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAuthenticated
                      ? 'يمكنك الخروج من هذا الجهاز والعودة في أي وقت عبر حساب Google الخاص بك.'
                      : 'انتقل لبوابة الدخول لتبديل الحساب أو سجّل الخروج لبدء جلسة ضيف جديدة.'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Link
                    href={isGuest ? '/login' : '/login?switch=1'}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-colors"
                  >
                    <LogIn size={15} />
                    <span>{isGuest ? 'بوابة الدخول' : 'تبديل الحساب'}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={loggingOut}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-800/60 font-black text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <LogOut size={15} />
                    <span>{loggingOut ? 'جاري الخروج...' : 'تسجيل الخروج'}</span>
                  </button>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* ═══════════ DELETE ACCOUNT ═══════════ */}
          {isAuthenticated && (
            <motion.div variants={staggerItem} className="md:col-span-2">
              <SpotlightCard
                spotlightColor="rgba(239, 68, 68, 0.08)"
                borderGlowColor="rgba(239, 68, 68, 0.3)"
                tiltIntensity={2}
                className="rounded-3xl p-5 bg-white/90 dark:bg-slate-900/85 border border-red-200/60 dark:border-red-900/50 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                      <Trash2 size={20} />
                    </div>
                    <div>
                      <h3 className="font-black text-base text-red-700 dark:text-red-400">
                        حذف الحساب نهائياً
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        سيتم مسح جميع بياناتك بشكل دائم — الكلمات والنقاط والمستوى. هذا الإجراء لا يمكن التراجع عنه.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setShowDeleteConfirm(true);
                    }}
                    disabled={deletingAccount}
                    className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-black text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-red-600/20"
                  >
                    <Trash2 size={15} />
                    <span>{deletingAccount ? 'جاري الحذف...' : 'حذف حسابي'}</span>
                  </button>
                </div>
              </SpotlightCard>
            </motion.div>
          )}
        </motion.div>

        {/* Delete Account Confirmation Modal */}
        <AnimatePresence>
          {showDeleteConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-900/65 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.92, opacity: 0, y: 12 }}
                className="relative w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 p-6 shadow-2xl text-right"
              >
                <button
                  type="button"
                  onClick={() => !deletingAccount && setShowDeleteConfirm(false)}
                  disabled={deletingAccount}
                  aria-label="إغلاق"
                  className="absolute top-4 left-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <X size={18} />
                </button>

                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <Trash2 size={26} />
                </div>

                <h3 className="text-xl font-black text-slate-900 dark:text-white text-center mb-2">
                  تأكيد حذف الحساب نهائياً
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-center mb-4">
                  هذا الإجراء <span className="font-black text-red-600 dark:text-red-400">لا يمكن التراجع عنه</span>. سيتم مسح جميع بياناتك بشكل دائم:
                </p>

                <ul className="space-y-1.5 mb-5 p-3.5 rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/40 text-xs text-slate-700 dark:text-slate-300 font-bold">
                  <li>• جميع الكلمات المحفوظة وتقدم المراجعة</li>
                  <li>• نقاط XP وسلسلة الالتزام اليومية</li>
                  <li>• نتائج تحديد المستوى وسجل التمارين</li>
                </ul>

                {deleteError && (
                  <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{deleteError}</span>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    disabled={deletingAccount}
                    className="flex-1 py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    إلغاء والاحتفاظ بالحساب
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteAccount}
                    disabled={deletingAccount}
                    className="flex-1 py-3 px-4 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50 shadow-lg shadow-red-600/25"
                  >
                    {deletingAccount ? 'جاري الحذف النهائي...' : 'نعم، احذف حسابي نهائياً'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </InteractivePageShell>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <LoadingScreen
          message="جاري تحميل إعدادات الحساب..."
          subtitle="لحظة واحدة من فضلك"
          icon="👤"
        />
      }
    >
      <AccountContent />
    </Suspense>
  );
}
