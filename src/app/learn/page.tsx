'use client';
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Lock,
  ChevronLeft,
  RefreshCw,
  Zap,
  CheckCircle2,
  BookOpen,
  Sparkles,
  MessageSquare,
  Compass,
} from 'lucide-react';
import { getLevelColor } from '@/lib/words';
import type { Unit } from '@/lib/words';
import InteractiveUnitStory from '@/components/InteractiveUnitStory';
import LoadingScreen from '@/components/LoadingScreen';
import {
  InteractivePageShell,
  Hero3DCard,
  SpotlightCard,
  MagneticButton,
  CountUp,
  staggerContainer,
  staggerItem,
} from '@/components/InteractiveUI';

const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const LEVEL_LABELS: Record<string, string> = {
  A1: 'مبتدئ',
  A2: 'مبتدئ متقدم',
  B1: 'متوسط',
  B2: 'متوسط متقدم',
  C1: 'متقدم',
  C2: 'محترف',
};

const LEVEL_ICONS: Record<string, string> = {
  A1: '🌱',
  A2: '🌿',
  B1: '🚀',
  B2: '⚡',
  C1: '🎯',
  C2: '👑',
};

interface UnitWithLevel extends Unit {
  level: string;
}

export default function LearnPage() {
  const router = useRouter();
  const [allUnits, setAllUnits] = useState<UnitWithLevel[]>([]);
  const [userLevel, setUserLevel] = useState('A1');
  const [wordProgress, setWordProgress] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [retakingTest, setRetakingTest] = useState(false);
  const [selectedStoryUnit, setSelectedStoryUnit] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/user').then((r) => r.json()),
      fetch('/api/words').then((r) => r.json()),
    ]).then(async ([u, w]) => {
      if (!u.data?.placement_completed) {
        router.replace('/placement-test');
        return;
      }

      let level = u.data?.level ?? 'A1';

      const prog: Record<string, number> = {};
      (w.data ?? []).forEach((wp: { word_id: string; stage: number }) => {
        prog[wp.word_id] = wp.stage;
      });
      setWordProgress(prog);

      const wordsData = await import('@/data/words.json');
      const data = wordsData.default as { levels: Record<string, { units: Unit[] }> };
      const units: UnitWithLevel[] = LEVEL_ORDER
        .filter((lvl) => data.levels[lvl])
        .flatMap((lvl) => data.levels[lvl].units.map((un) => ({ ...un, level: lvl })));
      setAllUnits(units);

      const currentLvlUnits = units.filter((un) => un.level === level);
      const currentLvlTotal = currentLvlUnits.reduce((acc, un) => acc + un.words.length, 0);
      const currentLvlDone = currentLvlUnits.reduce(
        (acc, un) => acc + un.words.filter((wd) => (prog[wd.id] ?? 0) >= 5).length,
        0
      );

      if (currentLvlTotal > 0 && currentLvlDone >= currentLvlTotal) {
        const currentIdx = LEVEL_ORDER.indexOf(level);
        if (currentIdx + 1 < LEVEL_ORDER.length) {
          const nextLvl = LEVEL_ORDER[currentIdx + 1];
          fetch('/api/user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update-level', level: nextLvl }),
          });
          level = nextLvl;
        }
      }

      setUserLevel(level);
      setLoading(false);
    });
  }, [router]);

  const handleRetakePlacement = async () => {
    const confirmed = window.confirm(
      'هل ترغب حقاً في إعادة اختبار تحديد المستوى؟\nسيتم تقييم مستواك الحالي وفتح الوحدات المناسبة له.'
    );
    if (!confirmed) return;

    setRetakingTest(true);
    try {
      await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset-placement' }),
      });
      router.push('/placement-test');
    } catch {
      setRetakingTest(false);
    }
  };

  const getUnitProgress = (unit: Unit) => {
    const done = unit.words.filter((w) => (wordProgress[w.id] ?? 0) >= 5).length;
    return {
      done,
      total: unit.words.length,
      pct: Math.round((done / unit.words.length) * 100),
    };
  };

  const userLevelIndex = LEVEL_ORDER.indexOf(userLevel.substring(0, 2).toUpperCase());

  const grouped = useMemo(
    () =>
      LEVEL_ORDER.filter((lvl) => allUnits.some((u) => u.level === lvl)).map((lvl) => {
        const lvlUnits = allUnits.filter((u) => u.level === lvl);
        const totalWords = lvlUnits.reduce((acc, u) => acc + u.words.length, 0);
        const doneWords = lvlUnits.reduce(
          (acc, u) => acc + u.words.filter((w) => (wordProgress[w.id] ?? 0) >= 5).length,
          0
        );
        const lvlIndex = LEVEL_ORDER.indexOf(lvl);
        let allPrevCompleted = true;
        for (let i = 0; i < lvlIndex; i++) {
          const pLvl = LEVEL_ORDER[i];
          const pUnits = allUnits.filter((u) => u.level === pLvl);
          const pTotal = pUnits.reduce((acc, u) => acc + u.words.length, 0);
          const pDone = pUnits.reduce(
            (acc, u) => acc + u.words.filter((w) => (wordProgress[w.id] ?? 0) >= 5).length,
            0
          );
          if (pTotal > 0 && pDone / pTotal < 0.8) {
            allPrevCompleted = false;
            break;
          }
        }
        const isLevelLocked = lvlIndex > userLevelIndex && !allPrevCompleted;
        return {
          level: lvl,
          label: LEVEL_LABELS[lvl] ?? lvl,
          icon: LEVEL_ICONS[lvl] ?? '📘',
          units: lvlUnits,
          totalWords,
          doneWords,
          pct: totalWords > 0 ? Math.round((doneWords / totalWords) * 100) : 0,
          isLevelLocked,
        };
      }),
    [allUnits, wordProgress, userLevelIndex]
  );

  // Overall stats & next unit to continue
  const totalCurriculumWords = allUnits.reduce((acc, u) => acc + u.words.length, 0);
  const doneCurriculumWords = allUnits.reduce(
    (acc, u) => acc + u.words.filter((w) => (wordProgress[w.id] ?? 0) >= 5).length,
    0
  );
  const overallPct =
    totalCurriculumWords > 0 ? Math.round((doneCurriculumWords / totalCurriculumWords) * 100) : 0;

  const nextActiveUnit = useMemo(() => {
    for (const grp of grouped) {
      if (grp.isLevelLocked) continue;
      let prevPct = 100;
      for (const un of grp.units) {
        const done = un.words.filter((w) => (wordProgress[w.id] ?? 0) >= 5).length;
        const pct = Math.round((done / un.words.length) * 100);
        const locked = prevPct < 50;
        if (!locked && done < un.words.length) {
          return un;
        }
        prevPct = pct;
      }
    }
    return allUnits[0] ?? null;
  }, [grouped, wordProgress, allUnits]);

  const scrollToLevel = (lvl: string) => {
    const el = document.getElementById(`level-${lvl}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <LoadingScreen
        message="جاري تحميل مسار التعلم..."
        subtitle="نجهز لك الوحدات والقصص المخصصة لمستواك"
        icon="📖"
      />
    );
  }

  return (
    <InteractivePageShell>
      <div className="w-full max-w-2xl lg:max-w-3xl xl:max-w-4xl px-4 lg:px-8 py-4 lg:py-8 relative z-10">
        {/* ═══════════ TOP HEADER ═══════════ */}
        <div className="mb-5 lg:mb-6 flex items-center justify-between gap-3">
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            <h1 className="text-2xl lg:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-2.5">
              <span>📖</span>
              <span>وحدات التعلم</span>
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-slate-400 dark:text-slate-400 text-xs lg:text-sm font-semibold">
                مسارك المخصص من A1 إلى C2
              </span>
            </div>
          </motion.div>

          <motion.button
            whileHover={{ scale: 1.08, rotate: 180 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            onClick={handleRetakePlacement}
            disabled={retakingTest}
            title="إعادة اختبار تحديد المستوى"
            className="p-2.5 rounded-xl glass-card hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200/80 dark:border-slate-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer flex-none"
          >
            <RefreshCw size={16} className={retakingTest ? 'animate-spin' : ''} />
          </motion.button>
        </div>

        {/* ═══════════ 3D CURRICULUM HERO HUB ═══════════ */}
        <Hero3DCard className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 dark:from-[#131b34] dark:via-[#161c38] dark:to-[#0f1426] border border-indigo-400/30 dark:border-indigo-500/25 p-5 sm:p-7 text-white shadow-2xl shadow-indigo-500/20 mb-6 lg:mb-8 will-change-transform">
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <div className="inline-flex items-center gap-2 bg-white/15 dark:bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/25 text-xs sm:text-sm font-black">
              <span>{LEVEL_ICONS[userLevel] || '🎯'}</span>
              <span>مستواك الحالي: {userLevel}</span>
              <span className="w-1 h-1 rounded-full bg-white/50" />
              <span className="text-white/85 font-semibold text-xs">
                {LEVEL_LABELS[userLevel] || userLevel}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-white/85 bg-black/20 dark:bg-black/35 backdrop-blur-md px-3 py-1 rounded-full border border-white/15">
              <Sparkles size={12} className="text-amber-300" />
              <span>{allUnits.length.toLocaleString('en-US')} وحدة تعليمية</span>
            </div>
          </div>

          <div className="mb-4">
            <div className="flex items-end justify-between gap-3 mb-2">
              <div>
                <h2 className="text-lg sm:text-2xl font-black text-white">إنجاز المنهج الشامل</h2>
                <p className="text-xs sm:text-sm text-indigo-100/80 dark:text-slate-300 font-medium mt-0.5">
                  أكملت <CountUp target={doneCurriculumWords} className="font-black text-white" /> من{' '}
                  <span className="font-bold text-white">
                    {totalCurriculumWords.toLocaleString('en-US')}
                  </span>{' '}
                  كلمة
                </p>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-amber-300">
                <CountUp target={overallPct} />%
              </div>
            </div>

            <div className="h-2.5 sm:h-3 bg-white/15 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(4, overallPct)}%` }}
                transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                className="h-full bg-gradient-to-r from-emerald-400 via-teal-300 to-indigo-300 rounded-full relative"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              </motion.div>
            </div>
          </div>

          {/* Quick Level Jump Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-4 no-scrollbar">
            {grouped.map((g) => (
              <motion.button
                key={g.level}
                whileHover={{ scale: 1.06, y: -1 }}
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={() => scrollToLevel(g.level)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all flex-none cursor-pointer border ${
                  g.level === userLevel
                    ? 'bg-white text-indigo-700 border-white shadow-md'
                    : g.isLevelLocked
                      ? 'bg-black/20 text-white/50 border-white/10 hover:bg-black/30'
                      : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                }`}
              >
                <span>{g.icon}</span>
                <span>{g.level}</span>
                {g.isLevelLocked ? (
                  <Lock size={10} />
                ) : g.pct === 100 ? (
                  <CheckCircle2 size={11} className="text-emerald-400" />
                ) : null}
              </motion.button>
            ))}
          </div>

          {/* Magnetic Resume Active Unit CTA */}
          {nextActiveUnit && (
            <MagneticButton href={`/learn/${nextActiveUnit.id}`}>
              <span>متابعة: {nextActiveUnit.titleAr}</span>
              <ChevronLeft
                size={18}
                className="transition-transform duration-200 group-hover:-translate-x-1"
              />
            </MagneticButton>
          )}
        </Hero3DCard>

        {/* ═══════════ LEVELS & UNITS LIST ═══════════ */}
        <div className="space-y-8 lg:space-y-10">
          {grouped.map(({ level, label, icon, units, totalWords, doneWords, pct, isLevelLocked }) => {
            let prevUnitPct = 100;

            return (
              <section key={level} id={`level-${level}`} className="scroll-mt-24 space-y-3.5 lg:space-y-4">
                {/* Level Header Card */}
                <div className="glass-card px-4 py-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 shadow-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
                    <div className="flex items-center gap-2.5 lg:gap-3">
                      <span className="text-xl lg:text-2xl">{icon}</span>
                      <span
                        className={`text-xs lg:text-sm font-black px-2.5 py-0.5 lg:px-3 lg:py-1 rounded-lg ${getLevelColor(
                          level
                        )}`}
                      >
                        {level}
                      </span>
                      <span className="text-sm lg:text-lg font-black text-slate-700 dark:text-slate-200">
                        {label}
                      </span>
                    </div>

                    <div>
                      {isLevelLocked ? (
                        <span className="text-[11px] lg:text-xs font-bold text-slate-400 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-800/80 px-2.5 py-1 lg:px-3 lg:py-1.5 rounded-full flex items-center gap-1.5 border border-slate-200 dark:border-slate-700">
                          <Lock size={12} />
                          <span>أكمل المستوى السابق</span>
                        </span>
                      ) : pct === 100 ? (
                        <span className="text-[11px] lg:text-xs font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 lg:px-3 lg:py-1.5 rounded-full flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-800/60">
                          <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                          <span>مكتمل بالكامل 100%</span>
                        </span>
                      ) : (
                        <span className="text-[11px] lg:text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 lg:px-3 lg:py-1.5 rounded-full flex items-center gap-1.5 border border-indigo-100 dark:border-indigo-800/60">
                          <span>
                            {doneWords.toLocaleString('en-US')}/{totalWords.toLocaleString('en-US')} كلمة
                          </span>
                          <span className="font-black text-indigo-600 dark:text-indigo-400">({pct}%)</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Level Micro Progress */}
                  <div className="h-1.5 bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${pct}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className={`h-full rounded-full ${
                        pct === 100
                          ? 'bg-gradient-to-l from-emerald-400 to-teal-500'
                          : 'bg-gradient-to-l from-indigo-500 to-purple-500'
                      }`}
                    />
                  </div>
                </div>

                {/* Units List */}
                <motion.div
                  variants={staggerContainer}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true, amount: 0.05 }}
                  className="space-y-3 lg:space-y-4"
                >
                  {units.map((unit, unitIdx) => {
                    const { done, total, pct: unitPct } = getUnitProgress(unit);
                    const isCompleted = done === total && total > 0;
                    const isLocked = isLevelLocked || (unitIdx > 0 && prevUnitPct < 50);
                    prevUnitPct = unitPct;

                    return (
                      <motion.div key={unit.id} variants={staggerItem}>
                        <SpotlightCard
                          disabled={isLocked}
                          onClick={() => {
                            if (!isLocked) router.push(`/learn/${unit.id}`);
                          }}
                          spotlightColor={
                            isCompleted ? 'rgba(16, 185, 129, 0.14)' : 'rgba(99, 102, 241, 0.15)'
                          }
                          borderGlowColor={
                            isCompleted ? 'rgba(52, 211, 153, 0.55)' : 'rgba(129, 140, 248, 0.6)'
                          }
                          tiltIntensity={4}
                          className={`block rounded-2xl lg:rounded-3xl p-4 lg:p-6 border transition-all ${
                            isLocked
                              ? 'opacity-45 cursor-not-allowed border-slate-200/50 dark:border-slate-800/50 bg-slate-100/50 dark:bg-slate-900/40'
                              : isCompleted
                                ? 'group bg-white/90 dark:bg-slate-900/80 border-emerald-500/25 dark:border-emerald-500/20 shadow-xs hover:shadow-xl hover:shadow-emerald-500/10 cursor-pointer'
                                : 'group bg-white/90 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-xl hover:shadow-indigo-500/10 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 lg:gap-5">
                            {/* Unit Icon */}
                            <div
                              className={`w-12 h-12 lg:w-16 lg:h-16 rounded-xl lg:rounded-2xl flex items-center justify-center text-xl lg:text-3xl flex-none shadow-xs transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 ${
                                isCompleted
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/60'
                                  : isLocked
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'
                                    : done > 0
                                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/60'
                                      : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-700'
                              }`}
                            >
                              {isCompleted ? (
                                <CheckCircle2
                                  size={24}
                                  className="lg:w-8 lg:h-8 text-emerald-500 fill-emerald-50 dark:fill-emerald-950"
                                />
                              ) : isLocked ? (
                                <Lock size={18} className="lg:w-6 lg:h-6 text-slate-400" />
                              ) : done > 0 ? (
                                <BookOpen size={20} className="lg:w-7 lg:h-7 text-indigo-600 dark:text-indigo-400" />
                              ) : (
                                <span>📖</span>
                              )}
                            </div>

                            {/* Unit Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="font-black text-slate-800 dark:text-white text-sm sm:text-base lg:text-xl truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                                  {unit.titleAr}
                                </div>
                                <div className="text-xs lg:text-base font-bold flex-none">
                                  {isCompleted ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-black">100%</span>
                                  ) : done > 0 ? (
                                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                                      {done}/{total}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 dark:text-slate-400 font-medium">
                                      {total} كلمات
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-xs sm:text-sm lg:text-base text-slate-400 dark:text-slate-400 ltr truncate mt-0.5">
                                {unit.title}
                              </div>

                              <div className="mt-2.5 h-2 lg:h-2.5 bg-slate-100 dark:bg-slate-800/80 rounded-full overflow-hidden relative">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isCompleted
                                      ? 'bg-gradient-to-l from-emerald-400 via-teal-400 to-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                                      : 'bg-gradient-to-l from-indigo-500 via-purple-500 to-pink-500 shadow-[0_0_12px_rgba(99,102,241,0.3)]'
                                  }`}
                                  style={{ width: `${unitPct}%` }}
                                />
                              </div>
                            </div>

                            {/* Chevron */}
                            <div
                              className={`flex-none transition-transform duration-200 ${
                                isCompleted
                                  ? 'text-emerald-400 dark:text-emerald-500 group-hover:-translate-x-1'
                                  : isLocked
                                    ? 'text-slate-200 dark:text-slate-700'
                                    : 'text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 group-hover:-translate-x-1'
                              }`}
                            >
                              <ChevronLeft size={20} className="lg:w-6 lg:h-6" />
                            </div>
                          </div>

                          {/* Completed Unit Actions */}
                          {isCompleted && (
                            <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2 sm:justify-end">
                              <motion.button
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.95 }}
                                type="button"
                                title="قراءة واستماع قصة الوحدة التفاعلية (+20 XP)"
                                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 text-xs lg:text-sm font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50/80 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/80 px-3 py-2 lg:px-4 lg:py-2.5 rounded-xl transition-all shadow-xs cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedStoryUnit(unit.id);
                                }}
                              >
                                <BookOpen size={14} className="text-indigo-600 dark:text-indigo-400" />
                                <span>قصة الوحدة</span>
                              </motion.button>

                              <motion.button
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.95 }}
                                type="button"
                                title="خوض محادثة تفاعلية موجهة مع الذكاء الاصطناعي (+30 XP)"
                                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 text-xs lg:text-sm font-bold text-purple-700 dark:text-purple-300 bg-purple-50/80 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200/80 dark:border-purple-800/80 px-3 py-2 lg:px-4 lg:py-2.5 rounded-xl transition-all shadow-xs cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(`/roleplay?unit=${unit.id}`);
                                }}
                              >
                                <MessageSquare size={14} className="text-purple-600 dark:text-purple-400" />
                                <span>محادثة AI</span>
                              </motion.button>
                            </div>
                          )}

                          {/* In-Progress Fast-Track Test Strip */}
                          {!isCompleted && !isLocked && (
                            <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                              <span className="text-[11px] lg:text-xs text-slate-400 dark:text-slate-500 font-medium truncate">
                                {done === 0
                                  ? 'ابدأ بالتعلم أو تخطَّ الكلمات المعروفة'
                                  : `واصل التعلم (${total - done} كلمات متبقية)`}
                              </span>
                              <motion.button
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.95 }}
                                type="button"
                                title="إجراء فحص سريع لتخطي الكلمات المعروفة مسبقاً"
                                className="flex items-center gap-1.5 text-xs lg:text-sm font-bold text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-300/80 dark:border-amber-800/80 px-3 py-1.5 lg:px-4 lg:py-2 rounded-xl transition-all shadow-xs flex-none cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(`/learn/${unit.id}?quiz=1`);
                                }}
                              >
                                <Zap size={14} className="fill-amber-500 text-amber-500" />
                                <span>فحص سريع</span>
                              </motion.button>
                            </div>
                          )}
                        </SpotlightCard>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </section>
            );
          })}
        </div>

        {/* ── Interactive Unit Story Modal ─────────────────────────────── */}
        {selectedStoryUnit && (
          <InteractiveUnitStory
            unitId={selectedStoryUnit}
            onClose={() => setSelectedStoryUnit(null)}
          />
        )}
      </div>
    </InteractivePageShell>
  );
}
