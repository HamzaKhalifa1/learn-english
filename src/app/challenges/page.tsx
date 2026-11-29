'use client';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import LoadingScreen from '@/components/LoadingScreen';
import {
  InteractivePageShell,
  SpotlightCard,
  staggerContainer,
  staggerItem,
} from '@/components/InteractiveUI';
import {
  Trophy,
  Flame,
  Zap,
  Star,
  CheckCircle2,
  Lock,
  ArrowRight,
  Target,
  BookOpen,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

// ─── Types (must match API) ───────────────────────────────────────────────────
interface Badge {
  id: string;
  emoji: string;
  title: string;
  description: string;
  xpReward: number;
  unlocked: boolean;
  progress: number;
  category: 'words' | 'streak' | 'mastery' | 'xp' | 'special';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

interface DailyChallenge {
  id: string;
  emoji: string;
  title: string;
  description: string;
  xpReward: number;
  target: number;
  current: number;
  completed: boolean;
  type: 'learn' | 'review' | 'mastery' | 'xp' | 'streak';
}

interface Summary {
  unlockedBadges: number;
  totalBadges: number;
  completedChallenges: number;
  totalChallenges: number;
  dailyXPEarned: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const RARITY_STYLES: Record<string, { border: string; badge: string; glow: string; label: string }> = {
  common: {
    border: 'border-slate-200/80 dark:border-slate-700/70',
    badge: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300',
    glow: 'rgba(148, 163, 184, 0.3)',
    label: 'عادي',
  },
  rare: {
    border: 'border-blue-200/80 dark:border-blue-800/60',
    badge: 'bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-300',
    glow: 'rgba(59, 130, 246, 0.35)',
    label: 'نادر',
  },
  epic: {
    border: 'border-purple-200/80 dark:border-purple-800/60',
    badge: 'bg-purple-50 dark:bg-purple-950/80 text-purple-600 dark:text-purple-300',
    glow: 'rgba(168, 85, 247, 0.4)',
    label: 'ملحمي',
  },
  legendary: {
    border: 'border-amber-300/80 dark:border-amber-700/60',
    badge: 'bg-amber-50 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400',
    glow: 'rgba(251, 191, 36, 0.5)',
    label: 'أسطوري',
  },
};

const CATEGORY_ICONS: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  words:   { icon: <BookOpen size={14} />,  label: 'الكلمات',  color: 'text-blue-500' },
  streak:  { icon: <Flame size={14} />,     label: 'السلسلة',  color: 'text-orange-500' },
  mastery: { icon: <Star size={14} />,      label: 'الإتقان',  color: 'text-purple-500' },
  xp:      { icon: <Zap size={14} />,       label: 'النقاط',   color: 'text-amber-500' },
  special: { icon: <Sparkles size={14} />,  label: 'خاص',      color: 'text-pink-500' },
};

const CHALLENGE_ICONS: Record<string, React.ReactNode> = {
  learn:   <BookOpen size={20} />,
  review:  <RotateCcw size={20} />,
  mastery: <Star size={20} />,
  xp:      <Zap size={20} />,
  streak:  <Flame size={20} />,
};

const CHALLENGE_HREFS: Record<string, string> = {
  learn:   '/learn',
  review:  '/review',
  mastery: '/vocabulary',
  xp:      '/stats',
  streak:  '/learn',
};

const CHALLENGE_GRADIENTS: Record<string, string> = {
  learn:   'from-indigo-500 to-blue-600',
  review:  'from-teal-500 to-emerald-600',
  mastery: 'from-purple-500 to-violet-600',
  xp:      'from-amber-500 to-orange-500',
  streak:  'from-orange-500 to-red-500',
};

type FilterKey = 'all' | 'words' | 'streak' | 'mastery' | 'xp';

// ─── Component ────────────────────────────────────────────────────────────────
export default function ChallengesPage() {
  const [badges, setBadges] = useState<Badge[]>([]);
  const [challenges, setChallenges] = useState<DailyChallenge[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [showUnlocked, setShowUnlocked] = useState(false);

  useEffect(() => {
    fetch('/api/challenges', { cache: 'no-store' })
      .then(r => r.json())
      .then(json => {
        if (json.success) {
          setBadges(json.data.badges);
          setChallenges(json.data.challenges);
          setSummary(json.data.summary);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredBadges = badges.filter(b => {
    const categoryMatch = filter === 'all' || b.category === filter;
    const unlockedMatch = !showUnlocked || b.unlocked;
    return categoryMatch && unlockedMatch;
  });

  if (loading) {
    return (
      <LoadingScreen
        message="جاري تحميل التحديات..."
        subtitle="نحسب شاراتك وإنجازاتك"
        icon="🏆"
      />
    );
  }

  const allDone = challenges.every(c => c.completed);

  return (
    <InteractivePageShell>
      <main className="w-full max-w-2xl lg:max-w-3xl xl:max-w-4xl px-4 lg:px-8 py-4 lg:py-8 relative z-10">

        {/* ─── Header ─── */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 lg:mb-8"
        >
          <div className="flex items-center gap-3 mb-1">
            <motion.span
              className="text-3xl sm:text-4xl"
              animate={{ rotate: [0, -10, 10, -6, 0], scale: [1, 1.15, 1] }}
              transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 4 }}
            >
              🏆
            </motion.span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white">
                التحديات والشارات
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                أنجز التحديات اليومية واجمع الشارات للتقدم
              </p>
            </div>
          </div>
        </motion.div>

        {/* ─── Summary Strip ─── */}
        {summary && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="grid grid-cols-3 gap-3 mb-6"
          >
            {[
              {
                icon: <Trophy size={16} className="text-amber-500" />,
                label: 'شاراتك',
                value: `${summary.unlockedBadges} / ${summary.totalBadges}`,
                color: 'text-amber-600 dark:text-amber-400',
              },
              {
                icon: <Target size={16} className="text-indigo-500" />,
                label: 'تحديات اليوم',
                value: `${summary.completedChallenges} / ${summary.totalChallenges}`,
                color: 'text-indigo-600 dark:text-indigo-400',
              },
              {
                icon: <Zap size={16} className="text-emerald-500" />,
                label: 'XP اليوم',
                value: `+${summary.dailyXPEarned}`,
                color: 'text-emerald-600 dark:text-emerald-400',
              },
            ].map((item) => (
              <SpotlightCard
                key={item.label}
                className="rounded-2xl p-3 sm:p-4 border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 text-center shadow-xs"
              >
                <div className="flex justify-center mb-1.5">{item.icon}</div>
                <div className={`text-lg sm:text-xl font-black ${item.color}`}>
                  {item.value}
                </div>
                <div className="text-[11px] text-slate-400 font-medium mt-0.5">{item.label}</div>
              </SpotlightCard>
            ))}
          </motion.div>
        )}

        {/* ─── Daily Challenges ─── */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="mb-8"
        >
          <div className="flex items-center gap-2 mb-4 px-0.5">
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 3 }}
            >
              <Target size={18} className="text-indigo-600 dark:text-indigo-400" />
            </motion.div>
            <h2 className="font-black text-sm sm:text-base text-slate-800 dark:text-slate-200">
              تحديات اليوم
            </h2>
            {allDone && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800"
              >
                <CheckCircle2 size={10} />
                <span>مكتملة كلها!</span>
              </motion.span>
            )}
            <span className="mr-auto text-xs text-slate-400 font-medium">تتجدد يومياً</span>
          </div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="space-y-3"
          >
            {challenges.map((ch) => (
              <motion.div key={ch.id} variants={staggerItem}>
                <Link href={ch.completed ? '#' : CHALLENGE_HREFS[ch.type]}>
                  <SpotlightCard
                    className={`group rounded-2xl p-4 sm:p-5 border transition-all ${
                      ch.completed
                        ? 'border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/30'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 hover:shadow-lg cursor-pointer'
                    } shadow-xs`}
                  >
                    <div className="flex items-center gap-3 sm:gap-4">
                      {/* Icon */}
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shadow-md flex-none bg-gradient-to-tr ${
                          ch.completed
                            ? 'from-emerald-500 to-teal-500 text-white'
                            : `${CHALLENGE_GRADIENTS[ch.type]} text-white`
                        }`}
                      >
                        {ch.completed ? <CheckCircle2 size={22} /> : CHALLENGE_ICONS[ch.type]}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-black text-sm sm:text-base text-slate-800 dark:text-white">
                            {ch.title}
                          </span>
                          <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded-full">
                            +{ch.xpReward} XP
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-2.5 line-clamp-1">
                          {ch.description}
                        </p>

                        {/* Progress bar */}
                        <div className="relative h-2 rounded-full bg-slate-200/70 dark:bg-slate-800/80 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(ch.current / ch.target) * 100}%` }}
                            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                            className={`h-full rounded-full ${
                              ch.completed
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                                : 'bg-gradient-to-r from-indigo-500 to-purple-500'
                            }`}
                          />
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium mt-1">
                          {ch.current} / {ch.target}
                        </div>
                      </div>

                      {/* Arrow or check */}
                      <div className="flex-none">
                        {ch.completed ? (
                          <CheckCircle2 size={22} className="text-emerald-500" />
                        ) : (
                          <ArrowRight
                            size={18}
                            className="text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 group-hover:-translate-x-1 transition-all"
                          />
                        )}
                      </div>
                    </div>
                  </SpotlightCard>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </motion.section>

        {/* ─── Badges Section ─── */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center gap-2 mb-4 px-0.5">
            <motion.span
              className="text-lg"
              animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.15, 1] }}
              transition={{ duration: 2, repeat: Infinity, repeatDelay: 5 }}
            >
              🎖️
            </motion.span>
            <h2 className="font-black text-sm sm:text-base text-slate-800 dark:text-slate-200">
              شارات الإنجاز
            </h2>
            <span className="mr-auto text-xs text-slate-400 font-medium">
              {summary?.unlockedBadges} / {summary?.totalBadges} مفتوحة
            </span>
          </div>

          {/* Filter bar */}
          <div className="flex flex-wrap gap-2 mb-5">
            {(['all', 'words', 'streak', 'mastery', 'xp'] as FilterKey[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                  filter === f
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-400 dark:hover:border-indigo-600 bg-white/80 dark:bg-slate-900/80'
                }`}
              >
                {f === 'all'
                  ? 'الكل'
                  : CATEGORY_ICONS[f]
                  ? CATEGORY_ICONS[f].label
                  : f}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowUnlocked(p => !p)}
              className={`mr-auto px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                showUnlocked
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-900/80'
              }`}
            >
              {showUnlocked ? '✅ المفتوحة فقط' : 'الكل'}
            </button>
          </div>

          {/* Badges Grid */}
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4"
          >
            <AnimatePresence mode="popLayout">
              {filteredBadges.map((badge) => {
                const rStyle = RARITY_STYLES[badge.rarity];
                return (
                  <motion.div
                    key={badge.id}
                    variants={staggerItem}
                    layout
                    exit={{ opacity: 0, scale: 0.8 }}
                  >
                    <SpotlightCard
                      spotlightColor={badge.unlocked ? rStyle.glow : 'rgba(148,163,184,0.1)'}
                      className={`group rounded-2xl sm:rounded-3xl p-4 sm:p-5 border ${rStyle.border} ${
                        badge.unlocked
                          ? 'bg-white/95 dark:bg-slate-900/90 shadow-md'
                          : 'bg-slate-50/80 dark:bg-slate-900/50 opacity-75'
                      } transition-all`}
                    >
                      {/* Emoji & Lock */}
                      <div className="relative mb-3 flex justify-center">
                        <motion.span
                          className={`text-4xl sm:text-5xl block text-center select-none ${
                            badge.unlocked ? '' : 'grayscale opacity-40'
                          }`}
                          animate={badge.unlocked
                            ? { scale: [1, 1.08, 1] }
                            : undefined
                          }
                          transition={{ duration: 2, repeat: Infinity, repeatDelay: 4 }}
                        >
                          {badge.emoji}
                        </motion.span>
                        {!badge.unlocked && (
                          <div className="absolute -bottom-1 -left-1 bg-slate-200 dark:bg-slate-700 rounded-full p-0.5">
                            <Lock size={10} className="text-slate-500 dark:text-slate-400" />
                          </div>
                        )}
                        {badge.unlocked && (
                          <motion.div
                            className="absolute -top-1 -right-1 bg-emerald-500 rounded-full p-0.5"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring' }}
                          >
                            <CheckCircle2 size={10} className="text-white" />
                          </motion.div>
                        )}
                      </div>

                      {/* Title */}
                      <h3 className={`font-black text-xs sm:text-sm text-center mb-0.5 ${
                        badge.unlocked
                          ? 'text-slate-800 dark:text-white'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}>
                        {badge.title}
                      </h3>

                      {/* Description */}
                      <p className="text-[10px] sm:text-xs text-center text-slate-400 dark:text-slate-500 font-medium line-clamp-2 mb-3">
                        {badge.description}
                      </p>

                      {/* Progress */}
                      {!badge.unlocked && (
                        <div className="mb-2">
                          <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${badge.progress}%` }}
                              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.4 }}
                              className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-purple-500"
                            />
                          </div>
                          <div className="text-[9px] text-slate-400 font-bold text-center mt-1">
                            {badge.progress}%
                          </div>
                        </div>
                      )}

                      {/* Footer: rarity + xp */}
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <span className={`text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full border ${rStyle.badge}`}>
                          {rStyle.label}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-black text-amber-600 dark:text-amber-400">
                          +{badge.xpReward} XP
                        </span>
                      </div>
                    </SpotlightCard>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>

          {filteredBadges.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-16 text-slate-400 dark:text-slate-500"
            >
              <span className="text-5xl mb-3 block">🔍</span>
              <p className="font-bold text-sm">لا توجد شارات بهذا الفلتر</p>
            </motion.div>
          )}
        </motion.section>

      </main>
    </InteractivePageShell>
  );
}
