import { NextResponse } from 'next/server';
import { getStats } from '@/lib/db';
import { getGuestUserId } from '@/lib/session';

// ─── Badge definitions ────────────────────────────────────────────────────────
export interface Badge {
  id: string;
  emoji: string;
  title: string;
  description: string;
  xpReward: number;
  unlocked: boolean;
  progress: number;   // 0-100
  category: 'words' | 'streak' | 'mastery' | 'xp' | 'special';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

function computeBadges(stats: {
  learnedWords: number;
  masteredWords: number;
  xp: number;
  streak: number;
}): Badge[] {
  const { learnedWords, masteredWords, xp, streak } = stats;

  const pct = (val: number, max: number) => Math.min(100, Math.round((val / max) * 100));

  return [
    // ── Words badges ──
    {
      id: 'first_word',
      emoji: '🌱',
      title: 'بداية الرحلة',
      description: 'تعلّم أول كلمة إنجليزية',
      xpReward: 10,
      unlocked: learnedWords >= 1,
      progress: pct(learnedWords, 1),
      category: 'words',
      rarity: 'common',
    },
    {
      id: 'ten_words',
      emoji: '📗',
      title: 'العشرة المتميزة',
      description: 'تعلّم 10 كلمات جديدة',
      xpReward: 25,
      unlocked: learnedWords >= 10,
      progress: pct(learnedWords, 10),
      category: 'words',
      rarity: 'common',
    },
    {
      id: 'fifty_words',
      emoji: '🚀',
      title: 'الخمسون كلمة',
      description: 'تعلّم 50 كلمة — أنت متعلم حقيقي!',
      xpReward: 75,
      unlocked: learnedWords >= 50,
      progress: pct(learnedWords, 50),
      category: 'words',
      rarity: 'rare',
    },
    {
      id: 'hundred_words',
      emoji: '💯',
      title: 'المئة الذهبية',
      description: 'تعلّم 100 كلمة — إنجاز ضخم!',
      xpReward: 150,
      unlocked: learnedWords >= 100,
      progress: pct(learnedWords, 100),
      category: 'words',
      rarity: 'rare',
    },
    {
      id: 'three_hundred',
      emoji: '⚡',
      title: 'مخزون اللغة',
      description: 'تعلّم 300 كلمة — حصيلة ثرية',
      xpReward: 300,
      unlocked: learnedWords >= 300,
      progress: pct(learnedWords, 300),
      category: 'words',
      rarity: 'epic',
    },
    {
      id: 'six_hundred',
      emoji: '👑',
      title: 'نخبة المتعلمين',
      description: 'تعلّم 600 كلمة — أنت في القمة!',
      xpReward: 500,
      unlocked: learnedWords >= 600,
      progress: pct(learnedWords, 600),
      category: 'words',
      rarity: 'legendary',
    },

    // ── Mastery badges ──
    {
      id: 'first_mastered',
      emoji: '⭐',
      title: 'إتقان أول كلمة',
      description: 'أتقن كلمة واحدة بالكامل',
      xpReward: 20,
      unlocked: masteredWords >= 1,
      progress: pct(masteredWords, 1),
      category: 'mastery',
      rarity: 'common',
    },
    {
      id: 'ten_mastered',
      emoji: '🌟',
      title: 'إتقان العشرة',
      description: 'أتقن 10 كلمات بالكامل',
      xpReward: 80,
      unlocked: masteredWords >= 10,
      progress: pct(masteredWords, 10),
      category: 'mastery',
      rarity: 'rare',
    },
    {
      id: 'fifty_mastered',
      emoji: '💎',
      title: 'ماستر المفردات',
      description: 'أتقن 50 كلمة بالكامل',
      xpReward: 250,
      unlocked: masteredWords >= 50,
      progress: pct(masteredWords, 50),
      category: 'mastery',
      rarity: 'epic',
    },
    {
      id: 'hundred_mastered',
      emoji: '🏆',
      title: 'بطل الإتقان',
      description: 'أتقن 100 كلمة — مستوى أسطوري!',
      xpReward: 500,
      unlocked: masteredWords >= 100,
      progress: pct(masteredWords, 100),
      category: 'mastery',
      rarity: 'legendary',
    },

    // ── Streak badges ──
    {
      id: 'streak_3',
      emoji: '🔥',
      title: 'ثلاثة أيام متتالية',
      description: 'سجّل حضوراً 3 أيام على التوالي',
      xpReward: 30,
      unlocked: streak >= 3,
      progress: pct(streak, 3),
      category: 'streak',
      rarity: 'common',
    },
    {
      id: 'streak_7',
      emoji: '🌊',
      title: 'أسبوع كامل',
      description: 'استمر 7 أيام بلا انقطاع',
      xpReward: 100,
      unlocked: streak >= 7,
      progress: pct(streak, 7),
      category: 'streak',
      rarity: 'rare',
    },
    {
      id: 'streak_30',
      emoji: '🌙',
      title: 'شهر الثبات',
      description: 'تعلّم 30 يوماً متواصلة — ملتزم حقيقي!',
      xpReward: 400,
      unlocked: streak >= 30,
      progress: pct(streak, 30),
      category: 'streak',
      rarity: 'epic',
    },
    {
      id: 'streak_100',
      emoji: '🦅',
      title: 'المئة المتواصلة',
      description: '100 يوم بلا انقطاع — أسطوري!',
      xpReward: 1000,
      unlocked: streak >= 100,
      progress: pct(streak, 100),
      category: 'streak',
      rarity: 'legendary',
    },

    // ── XP badges ──
    {
      id: 'xp_100',
      emoji: '💫',
      title: 'مئة نقطة',
      description: 'اجمع 100 نقطة XP',
      xpReward: 15,
      unlocked: xp >= 100,
      progress: pct(xp, 100),
      category: 'xp',
      rarity: 'common',
    },
    {
      id: 'xp_500',
      emoji: '🎯',
      title: 'خمسمئة نقطة',
      description: 'اجمع 500 نقطة XP',
      xpReward: 50,
      unlocked: xp >= 500,
      progress: pct(xp, 500),
      category: 'xp',
      rarity: 'rare',
    },
    {
      id: 'xp_2000',
      emoji: '🏅',
      title: 'ألفان نقطة',
      description: 'اجمع 2000 نقطة XP',
      xpReward: 200,
      unlocked: xp >= 2000,
      progress: pct(xp, 2000),
      category: 'xp',
      rarity: 'epic',
    },
    {
      id: 'xp_5000',
      emoji: '🌍',
      title: 'خمسة آلاف نقطة',
      description: 'اجمع 5000 نقطة XP — عبقري اللغة!',
      xpReward: 500,
      unlocked: xp >= 5000,
      progress: pct(xp, 5000),
      category: 'xp',
      rarity: 'legendary',
    },
  ];
}

// ─── Daily Challenges ─────────────────────────────────────────────────────────
export interface DailyChallenge {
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

function computeDailyChallenges(stats: {
  learnedWords: number;
  masteredWords: number;
  reviewDue: number;
  xp: number;
  streak: number;
}): DailyChallenge[] {
  // Simulate today's progress from stats (simple approximation)
  const todayLearned = stats.learnedWords % 10 || (stats.learnedWords > 0 ? 10 : 0);
  const todayReviewed = stats.reviewDue > 0 ? 0 : Math.min(5, stats.learnedWords);

  return [
    {
      id: 'learn_5',
      emoji: '📖',
      title: 'تعلّم 5 كلمات',
      description: 'أضف 5 كلمات جديدة إلى مخزونك اليوم',
      xpReward: 50,
      target: 5,
      current: Math.min(5, todayLearned),
      completed: todayLearned >= 5,
      type: 'learn',
    },
    {
      id: 'review_5',
      emoji: '🔄',
      title: 'راجع 5 كلمات',
      description: 'راجع 5 كلمات مجدولة للتثبيت',
      xpReward: 30,
      target: 5,
      current: Math.min(5, todayReviewed),
      completed: todayReviewed >= 5,
      type: 'review',
    },
    {
      id: 'keep_streak',
      emoji: '🔥',
      title: 'حافظ على شعلتك',
      description: 'تعلّم أي شيء اليوم للحفاظ على سلسلتك',
      xpReward: 20,
      target: 1,
      current: stats.streak > 0 ? 1 : 0,
      completed: stats.streak > 0,
      type: 'streak',
    },
  ];
}

// ─── GET handler ──────────────────────────────────────────────────────────────
export async function GET() {
  try {
    const userId = await getGuestUserId();
    const stats = await getStats(userId);
    const badges = computeBadges(stats);
    const challenges = computeDailyChallenges(stats);

    const unlockedCount = badges.filter(b => b.unlocked).length;
    const totalCount = badges.length;
    const totalChallengesXP = challenges.filter(c => c.completed).reduce((s, c) => s + c.xpReward, 0);

    return NextResponse.json(
      {
        success: true,
        data: {
          badges,
          challenges,
          summary: {
            unlockedBadges: unlockedCount,
            totalBadges: totalCount,
            completedChallenges: challenges.filter(c => c.completed).length,
            totalChallenges: challenges.length,
            dailyXPEarned: totalChallengesXP,
          },
          stats,
        },
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (e) {
    return NextResponse.json({ success: false, error: String(e) }, { status: 500 });
  }
}
