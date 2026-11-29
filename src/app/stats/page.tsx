'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import LoadingScreen from '@/components/LoadingScreen';
import {
  InteractivePageShell,
  Hero3DCard,
  SpotlightCard,
  CountUp,
  staggerContainer,
  staggerItem,
} from '@/components/InteractiveUI';
import { getLevelLabel, getLevelColor } from '@/lib/words';
import { RefreshCw, Target, Zap, Flame, Sparkles, ArrowUpRight, Award } from 'lucide-react';

interface Stats {
  totalWords: number;
  learnedWords: number;
  masteredWords: number;
  reviewDue: number;
  xp: number;
  streak: number;
  level: string;
}

const LEVEL_THRESHOLDS: Record<string, number> = {
  A1: 0,
  A2: 500,
  B1: 1500,
  B2: 3000,
  C1: 5000,
  C2: 8000,
};
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const MILESTONES = [
  { target: 25, label: 'بداية قوية', emoji: '🌱' },
  { target: 100, label: 'متعلم مثابر', emoji: '🚀' },
  { target: 300, label: 'حصيلة ثرية', emoji: '⚡' },
  { target: 600, label: 'نخبة الإتقان', emoji: '👑' },
];

export default function StatsPage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    fetch('/api/stats', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setStats(d.data));
  }, []);

  const handleRetakeTest = async () => {
    if (!confirm('هل أنت متأكد من رغبتك في إعادة اختبار تحديد المستوى وتحديث مستواك؟')) return;
    setResetting(true);
    try {
      await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset-placement' }),
      });
      router.push('/placement-test');
    } catch {
      setResetting(false);
    }
  };

  if (!stats) {
    return (
      <LoadingScreen
        message="جاري تجميع إحصائياتك وتحليلاتك..."
        subtitle="نقيس سرعة تقدمك ومعدل إتقانك للمفردات"
        icon="📊"
      />
    );
  }

  const userLevel = stats.level.toUpperCase();
  const currentIdx = LEVELS.indexOf(userLevel);
  const nextLevel = LEVELS[currentIdx + 1];
  const currentThreshold = LEVEL_THRESHOLDS[userLevel] ?? 0;
  const nextThreshold = nextLevel ? LEVEL_THRESHOLDS[nextLevel] : currentThreshold + 1000;
  const xpInLevel = Math.max(0, stats.xp - currentThreshold);
  const xpNeeded = nextThreshold - currentThreshold;
  const hasLevelXPProgress = Boolean(nextLevel) && stats.xp >= currentThreshold;
  const xpPct = hasLevelXPProgress
    ? Math.min(100, Math.max(6, (xpInLevel / xpNeeded) * 100))
    : stats.learnedWords > 0
      ? Math.min(100, Math.max(8, Math.round((stats.learnedWords / 780) * 100)))
      : 4;

  const cards = [
    {
      label: 'المستوى الحالي',
      numericValue: null as number | null,
      textValue: stats.level,
      sub: getLevelLabel(stats.level),
      icon: '🎯',
      badge: 'المستوى',
      href: '/learn',
      spotlight: 'rgba(99, 102, 241, 0.17)',
      borderGlow: 'rgba(129, 140, 248, 0.6)',
      accentBg: 'from-indigo-500/10 via-blue-500/5 to-transparent',
      border: 'border-indigo-200/70 dark:border-indigo-900/40',
    },
    {
      label: 'نقاط XP الإجمالية',
      numericValue: stats.xp,
      textValue: '',
      sub: 'نقطة خبرة مكتسبة',
      icon: '⭐',
      badge: 'XP',
      href: '/learn',
      spotlight: 'rgba(245, 158, 11, 0.17)',
      borderGlow: 'rgba(251, 191, 36, 0.6)',
      accentBg: 'from-amber-500/10 via-yellow-500/5 to-transparent',
      border: 'border-amber-200/70 dark:border-amber-900/40',
    },
    {
      label: 'الكلمات المتعلمة',
      numericValue: stats.learnedWords,
      textValue: '',
      sub: 'كلمة أتممت مراحلها',
      icon: '📚',
      badge: 'مفردات',
      href: '/vocabulary',
      spotlight: 'rgba(59, 130, 246, 0.17)',
      borderGlow: 'rgba(96, 165, 250, 0.6)',
      accentBg: 'from-blue-500/10 via-indigo-500/5 to-transparent',
      border: 'border-blue-200/70 dark:border-blue-900/40',
    },
    {
      label: 'سلسلة الالتزام',
      numericValue: stats.streak,
      suffix: 'يوم',
      textValue: '',
      sub: 'أيام متتالية',
      icon: '🔥',
      badge: 'يومي',
      href: '/',
      spotlight: 'rgba(249, 115, 22, 0.19)',
      borderGlow: 'rgba(251, 146, 60, 0.65)',
      accentBg: 'from-orange-500/10 via-red-500/5 to-transparent',
      border: 'border-orange-200/70 dark:border-orange-900/40',
      isStreak: true,
    },
    {
      label: 'للمراجعة اليوم',
      numericValue: stats.reviewDue,
      textValue: '',
      sub: 'كلمة مجدولة',
      icon: '🔄',
      badge: 'تكرار متباعد',
      href: '/review',
      spotlight: 'rgba(20, 184, 166, 0.17)',
      borderGlow: 'rgba(45, 212, 191, 0.6)',
      accentBg: 'from-teal-500/10 via-emerald-500/5 to-transparent',
      border: 'border-teal-200/70 dark:border-teal-900/40',
    },
    {
      label: 'الكلمات المتقنة',
      numericValue: stats.masteredWords,
      textValue: '',
      sub: 'إتقان تام وتكرار عالي',
      icon: '👑',
      badge: 'إتقان',
      href: '/vocabulary',
      spotlight: 'rgba(168, 85, 247, 0.17)',
      borderGlow: 'rgba(192, 132, 252, 0.6)',
      accentBg: 'from-purple-500/10 via-pink-500/5 to-transparent',
      border: 'border-purple-200/70 dark:border-purple-900/40',
    },
  ];

  const totalCurriculumPool = Math.max(stats.totalWords, stats.learnedWords, 780);

  return (
    <InteractivePageShell>
      <div className="w-full max-w-2xl lg:max-w-3xl xl:max-w-4xl px-4 lg:px-8 py-4 lg:py-8 relative z-10">
        {/* ═══════════ HEADER ═══════════ */}
        <div className="flex items-center justify-between gap-3 mb-5 lg:mb-6">
          <div>
            <h1 className="text-2xl lg:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-2.5">
              <span>📊</span>
              <span>مركز الإحصائيات</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 dark:text-slate-400 font-medium mt-0.5">
              تحليل أدائك وتقدمك نحو إتقان الإنجليزية
            </p>
          </div>

          <motion.button
            whileHover={{ scale: 1.08, rotate: 180 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            onClick={handleRetakeTest}
            disabled={resetting}
            title="إعادة اختبار تحديد المستوى"
            className="p-2.5 rounded-xl glass-card hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200/80 dark:border-slate-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer flex-none"
          >
            <RefreshCw size={16} className={resetting ? 'animate-spin' : ''} />
          </motion.button>
        </div>

        {/* ═══════════ 3D HERO PERFORMANCE SUMMARY ═══════════ */}
        <Hero3DCard className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 dark:from-[#131b34] dark:via-[#161c38] dark:to-[#0f1426] border border-indigo-400/30 dark:border-indigo-500/25 p-5 sm:p-7 text-white shadow-2xl shadow-indigo-500/20 mb-6 will-change-transform">
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <div className="inline-flex items-center gap-2 bg-white/15 dark:bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/25 text-xs sm:text-sm font-black">
              <span>🎯</span>
              <span>المستوى {stats.level}</span>
              <span className="w-1 h-1 rounded-full bg-white/50" />
              <span className="text-white/85 font-semibold text-xs">{getLevelLabel(stats.level)}</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-300/30 px-3 py-1 rounded-full text-xs font-black text-amber-200">
                <Flame size={13} className="fill-amber-400 text-amber-400" />
                <span>{stats.streak.toLocaleString('en-US')} يوم</span>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-black/25 border border-white/15 px-3 py-1 rounded-full text-xs font-black text-white">
                <Zap size={13} className="fill-amber-300 text-amber-300" />
                <span>{stats.xp.toLocaleString('en-US')} XP</span>
              </div>
            </div>
          </div>

          <div className="mb-3">
            <h2 className="text-lg sm:text-2xl font-black text-white mb-1">
              مؤشر النمو والخبرة
            </h2>
            <p className="text-xs sm:text-sm text-indigo-100/80 dark:text-slate-300 font-medium">
              {hasLevelXPProgress
                ? `متبقي ${(nextThreshold - stats.xp).toLocaleString('en-US')} XP للوصول للمستوى ${nextLevel}`
                : nextLevel
                  ? `واصل جمع النقاط والتدريب في مسار ${nextLevel}`
                  : 'أنت في قمة المستويات — حافظ على إتقانك للمفردات! 🏆'}
            </p>
          </div>

          <div className="bg-black/20 dark:bg-black/35 backdrop-blur-md p-3.5 rounded-2xl border border-white/10">
            <div className="flex justify-between items-center text-xs font-bold mb-2 text-white/95">
              <span className="flex items-center gap-1.5">
                <Sparkles size={13} className="text-amber-300" />
                <span>
                  {hasLevelXPProgress
                    ? `${xpInLevel.toLocaleString('en-US')} XP في هذا المستوى`
                    : `${stats.xp.toLocaleString('en-US')} XP إجمالي`}
                </span>
              </span>
              <span className="text-[11px] text-white/75">{Math.round(xpPct)}%</span>
            </div>
            <div className="h-2.5 bg-white/15 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${xpPct}%` }}
                transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                className="h-full bg-gradient-to-r from-amber-300 via-pink-400 to-indigo-300 rounded-full relative"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              </motion.div>
            </div>
          </div>
        </Hero3DCard>

        {/* ═══════════ 6 INTERACTIVE SPOTLIGHT STAT CARDS ═══════════ */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 lg:gap-4 mb-6"
        >
          {cards.map((c) => (
            <motion.div key={c.label} variants={staggerItem} className="h-full">
              <SpotlightCard
                href={c.href}
                spotlightColor={c.spotlight}
                borderGlowColor={c.borderGlow}
                tiltIntensity={7}
                fullHeight
                className={`group rounded-2xl sm:rounded-3xl p-4 sm:p-5 border ${c.border} bg-white/95 dark:bg-slate-900/80 bg-gradient-to-br ${c.accentBg} shadow-xs hover:shadow-xl ${
                  c.isStreak && stats.streak > 0 ? 'streak-glow' : ''
                }`}
              >
                <div className="flex flex-col justify-between h-full">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-2xl sm:text-3xl transition-transform duration-300 group-hover:scale-125 group-hover:rotate-6 inline-block">
                      {c.icon}
                    </span>
                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-300 bg-white/80 dark:bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-200/70 dark:border-slate-700">
                      <span>{c.badge}</span>
                      <ArrowUpRight
                        size={10}
                        className="opacity-60 group-hover:opacity-100 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-transform"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white mb-0.5">
                      {c.numericValue !== null ? (
                        <>
                          <CountUp target={c.numericValue} />{' '}
                          {c.suffix && (
                            <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                              {c.suffix}
                            </span>
                          )}
                        </>
                      ) : (
                        c.textValue
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-600 dark:text-slate-300">{c.label}</div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-400 mt-0.5">{c.sub}</div>
                  </div>
                </div>
              </SpotlightCard>
            </motion.div>
          ))}
        </motion.div>

        {/* ═══════════ VOCABULARY MASTERY BREAKDOWN ═══════════ */}
        <SpotlightCard
          tiltIntensity={3}
          spotlightColor="rgba(99, 102, 241, 0.12)"
          borderGlowColor="rgba(129, 140, 248, 0.45)"
          className="bg-white/95 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm mb-6"
        >
          <h2 className="font-black text-sm sm:text-base text-slate-800 dark:text-white mb-4 flex items-center gap-2">
            <Target size={17} className="text-indigo-600 dark:text-indigo-400" />
            <span>تقدم إتقان المفردات</span>
          </h2>
          <div className="space-y-4">
            {[
              {
                label: 'الكلمات المتعلمة (أكملت الـ 5 مراحل)',
                value: stats.learnedWords,
                max: totalCurriculumPool,
                gradient: 'from-emerald-400 to-teal-500',
              },
              {
                label: 'الكلمات المتقنة (مراجعات متكررة ناجحة)',
                value: stats.masteredWords,
                max: Math.max(stats.learnedWords, 1),
                gradient: 'from-indigo-500 to-purple-500',
              },
            ].map((item) => {
              const pct = Math.min(100, Math.round((item.value / item.max) * 100));
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-xs mb-1.5 font-bold">
                    <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                    <span className="text-slate-800 dark:text-white">
                      {item.value.toLocaleString('en-US')} / {item.max.toLocaleString('en-US')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full bg-gradient-to-r ${item.gradient} rounded-full relative`}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.9, ease: 'easeOut' }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-shimmer" />
                    </motion.div>
                  </div>
                </div>
              );
            })}
          </div>
        </SpotlightCard>

        {/* ═══════════ ACHIEVEMENT MILESTONES ═══════════ */}
        <SpotlightCard
          tiltIntensity={3}
          spotlightColor="rgba(245, 158, 11, 0.12)"
          borderGlowColor="rgba(251, 191, 36, 0.45)"
          className="bg-white/95 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm"
        >
          <h2 className="font-black text-sm sm:text-base text-slate-800 dark:text-white mb-4 flex items-center gap-2">
            <Award size={17} className="text-amber-500" />
            <span>شارات الإنجاز اللغوي</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {MILESTONES.map((m) => {
              const unlocked = stats.learnedWords >= m.target;
              return (
                <motion.div
                  key={m.target}
                  whileHover={{ scale: 1.04, y: -2 }}
                  className={`rounded-2xl p-3.5 text-center border transition-all ${
                    unlocked
                      ? 'bg-gradient-to-br from-amber-500/10 to-orange-500/5 border-amber-400/40 dark:border-amber-500/30 shadow-xs'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800 opacity-55 grayscale'
                  }`}
                >
                  <div className="text-2xl mb-1">{m.emoji}</div>
                  <div className="text-xs font-black text-slate-800 dark:text-white">{m.label}</div>
                  <div className="text-[10px] font-bold text-slate-400 dark:text-slate-400 mt-0.5">
                    {m.target} كلمة
                  </div>
                </motion.div>
              );
            })}
          </div>
        </SpotlightCard>
      </div>
    </InteractivePageShell>
  );
}
