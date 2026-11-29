'use client';
import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getLevelLabel, getLevelColor, getQuestionTypeLabel } from '@/lib/words';
import { CheckCircle2, XCircle, Brain, ArrowRight, BarChart3, Sparkles } from 'lucide-react';
import LoadingScreen from '@/components/LoadingScreen';
import {
  InteractivePageShell,
  SpotlightCard,
  MagneticButton,
  CountUp,
} from '@/components/InteractiveUI';

interface Question {
  id: string;
  level: string;
  type: string;
  question: string;
  questionAr: string;
  options: string[];
  correct: string;
}

const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function PlacementTest() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<{ level: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [answers, setAnswers] = useState<{ questionId: string; correct: boolean; level: string }[]>([]);
  const [consecutiveWrong, setConsecutiveWrong] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);

  useEffect(() => {
    fetch('/api/placement')
      .then((r) => r.json())
      .then((d) => {
        setQuestions(d.data ?? []);
        setLoading(false);
      });
  }, []);

  const levelProgress = useMemo(() => {
    const prog: Record<string, { correct: number; total: number }> = {};
    for (const level of LEVEL_ORDER) {
      prog[level] = { correct: 0, total: 0 };
    }
    for (const a of answers) {
      prog[a.level].total++;
      if (a.correct) prog[a.level].correct++;
    }
    return prog;
  }, [answers]);

  const handleAnswer = async (option: string) => {
    if (selected) return;
    setSelected(option);

    const q = questions[current];
    const correct = option === q.correct;
    const newScore = score + (correct ? 1 : 0);
    if (correct) setScore(newScore);

    const newAnswers = [...answers, { questionId: q.id, correct, level: q.level }];
    setAnswers(newAnswers);

    const newConsecutiveWrong = correct ? 0 : consecutiveWrong + 1;
    setConsecutiveWrong(newConsecutiveWrong);

    setShowExplanation(true);

    const shouldStopEarly = newConsecutiveWrong >= 3 && current >= 5;

    setTimeout(async () => {
      setShowExplanation(false);

      if (current + 1 >= questions.length || shouldStopEarly) {
        setSubmitting(true);
        try {
          const res = await fetch('/api/placement', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              score: newScore,
              total: shouldStopEarly ? current + 1 : questions.length,
              answers: newAnswers,
            }),
          });
          const data = await res.json();
          setResult(data.data ?? { level: 'A1' });
        } catch {
          setResult({ level: 'A1' });
        } finally {
          setSubmitting(false);
          setFinished(true);
        }
      } else {
        setCurrent((c) => c + 1);
        setSelected(null);
      }
    }, 500);
  };

  if (loading || submitting) {
    return (
      <LoadingScreen
        message={
          submitting
            ? 'جاري تحليل إجاباتك وتحديد مستواك بدقة...'
            : 'جاري تحضير اختبار تحديد المستوى...'
        }
        subtitle={
          submitting
            ? 'نقوم بضبط وحدات التعلم الملائمة لمستواك الحقيقي'
            : 'أسئلة تفاعلية ذكية متدرجة الصعوبة'
        }
        icon={submitting ? '🎯' : '🧠'}
      />
    );
  }

  // ── Results screen ─────────────────────────────────────────────────────────
  if (finished && result) {
    const label = getLevelLabel(result.level);
    const color = getLevelColor(result.level);

    const levelStats = LEVEL_ORDER.map((level) => {
      const p = levelProgress[level];
      return {
        level,
        correct: p.correct,
        total: p.total,
        pct: p.total > 0 ? Math.round((p.correct / p.total) * 100) : -1,
        passed: p.total > 0 && p.correct / p.total >= 0.6,
      };
    }).filter((s) => s.total > 0);

    return (
      <InteractivePageShell
        showNavbar={false}
        className="min-h-screen flex items-center justify-center p-4 bg-[#f8fafc] dark:bg-[#0b0f19] page-ambient relative overflow-hidden"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-md w-full relative z-10"
        >
          {/* Trophy Header */}
          <div className="text-center mb-6">
            <div className="relative mb-4 flex items-center justify-center">
              <div className="absolute w-28 h-28 bg-amber-400/25 rounded-full blur-xl animate-pulse" />
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                className="absolute w-24 h-24 rounded-full border-2 border-dashed border-amber-400/40 pointer-events-none"
              />
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, delay: 0.15 }}
                className="relative w-20 h-20 bg-gradient-to-tr from-amber-400 to-orange-500 text-white rounded-3xl flex items-center justify-center text-4xl shadow-xl shadow-orange-500/25"
              >
                🏆
              </motion.div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white mb-1">
              اكتمل الاختبار بنجاح!
            </h1>
            <p className="text-slate-400 dark:text-slate-400 text-xs sm:text-sm font-semibold">
              أجبت على <CountUp target={score} className="font-black text-emerald-500" /> من{' '}
              {answers.length.toLocaleString('en-US')} سؤال بشكل صحيح
            </p>
          </div>

          {/* Level result card */}
          <SpotlightCard
            spotlightColor="rgba(99, 102, 241, 0.16)"
            borderGlowColor="rgba(129, 140, 248, 0.6)"
            tiltIntensity={5}
            className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 mb-4 text-center border border-slate-200/80 dark:border-slate-800 shadow-lg"
          >
            <div className="text-xs font-bold text-slate-400 dark:text-slate-400 mb-2 flex items-center justify-center gap-1.5">
              <Sparkles size={13} className="text-amber-400" />
              <span>مستواك المحدد بناءً على إجاباتك:</span>
            </div>
            <div className={`inline-block px-7 py-2.5 rounded-2xl text-3xl font-black mb-2 ${color}`}>
              {result.level}
            </div>
            <div className="text-lg font-black text-slate-700 dark:text-slate-200">{label}</div>
          </SpotlightCard>

          {/* Per-level breakdown */}
          <SpotlightCard
            tiltIntensity={3}
            className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-5 mb-5 border border-slate-200/80 dark:border-slate-800 shadow-sm"
          >
            <div className="flex items-center gap-2 mb-3.5">
              <BarChart3 size={17} className="text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs font-black text-slate-700 dark:text-slate-200">
                تفاصيل الأداء حسب المستوى
              </span>
            </div>
            <div className="space-y-2.5">
              {levelStats.map((s) => (
                <div key={s.level} className="flex items-center gap-3">
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-md min-w-[36px] text-center ${getLevelColor(
                      s.level
                    )}`}
                  >
                    {s.level}
                  </span>
                  <div className="flex-1">
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${s.pct}%` }}
                        transition={{ duration: 0.6, delay: 0.35 }}
                        className={`h-full rounded-full ${s.passed ? 'bg-emerald-500' : 'bg-rose-400'}`}
                      />
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold min-w-[48px] text-left ${
                      s.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                    }`}
                  >
                    {s.correct}/{s.total}
                    {s.passed ? ' ✓' : ' ✗'}
                  </span>
                </div>
              ))}
            </div>
          </SpotlightCard>

          <p className="text-slate-400 dark:text-slate-400 text-center mb-5 text-xs font-medium leading-relaxed">
            تم فتح الوحدات المناسبة لمستواك، واحتساب المستويات السابقة كمكتملة تلقائياً لتوفير وقتك.
          </p>

          <MagneticButton
            onClick={() => {
              window.location.href = '/';
            }}
            wrapperClassName="w-full"
          >
            <span>ابدأ مسار التعلم الآن</span>
            <ArrowRight size={18} />
          </MagneticButton>
        </motion.div>
      </InteractivePageShell>
    );
  }

  // ── Question view ──────────────────────────────────────────────────────────
  if (!questions.length) return null;
  const q = questions[current];
  const progress = ((current + 1) / questions.length) * 100;
  const typeInfo = getQuestionTypeLabel(q.type);
  const currentLevelIdx = LEVEL_ORDER.indexOf(q.level);

  return (
    <InteractivePageShell
      showNavbar={false}
      className="min-h-screen bg-[#f8fafc] dark:bg-[#0b0f19] p-4 flex flex-col justify-center page-ambient relative"
    >
      <div className="max-w-2xl mx-auto w-full relative z-10">
        {/* Top header */}
        <div className="mb-5">
          <div className="flex justify-between items-center mb-2 text-xs">
            <div className="flex items-center gap-1.5 font-black text-slate-700 dark:text-slate-200">
              <Brain size={16} className="text-indigo-600 dark:text-indigo-400" />
              <span>اختبار تحديد المستوى التفاعلي</span>
            </div>
            <span className="text-slate-500 dark:text-slate-400 font-bold bg-white/80 dark:bg-slate-900/80 px-2.5 py-0.5 rounded-full border border-slate-200/70 dark:border-slate-800">
              السؤال {(current + 1).toLocaleString('en-US')} من {questions.length.toLocaleString('en-US')}
            </span>
          </div>

          <div className="h-2.5 bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden mb-3">
            <motion.div
              className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full relative"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.35 }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
            </motion.div>
          </div>

          {/* Level Progression Dots (Full Dark Mode Support) */}
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {LEVEL_ORDER.map((level, i) => {
              const p = levelProgress[level];
              const isActive = level === q.level;
              const isPassed = p.total > 0 && p.correct / p.total >= 0.6;
              const isFailed = p.total > 0 && p.correct / p.total < 0.6;
              const isUpcoming = p.total === 0 && i > currentLevelIdx;

              return (
                <div key={level} className="flex items-center gap-1.5">
                  <div
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-black transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white scale-110 shadow-sm shadow-indigo-300 dark:shadow-indigo-950'
                        : isPassed
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : isFailed
                            ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                            : isUpcoming
                              ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500'
                              : 'bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {level}
                  </div>
                  {i < LEVEL_ORDER.length - 1 && (
                    <div
                      className={`w-3 h-0.5 ${
                        isPassed ? 'bg-emerald-300 dark:bg-emerald-700' : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Question card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.22 }}
          >
            <SpotlightCard
              tiltIntensity={3}
              spotlightColor="rgba(99, 102, 241, 0.13)"
              borderGlowColor="rgba(129, 140, 248, 0.5)"
              className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 md:p-8 border border-slate-200/80 dark:border-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span>{typeInfo.emoji}</span>
                  <span>{typeInfo.label}</span>
                </div>
                <span className={`text-xs font-black px-2.5 py-0.5 rounded-md ${getLevelColor(q.level)}`}>
                  {q.level}
                </span>
              </div>

              <h2 className="text-xl md:text-2xl font-black text-slate-800 dark:text-white mb-1.5 ltr leading-relaxed">
                {q.question}
              </h2>
              <p className="text-slate-400 dark:text-slate-400 text-xs md:text-sm mb-6 leading-relaxed font-medium">
                {q.questionAr}
              </p>

              <div className="space-y-2.5">
                {q.options.map((opt, i) => {
                  const isSelected = selected === opt;
                  const isCorrect = opt === q.correct;
                  const hasAnswered = selected !== null;
                  const optionLetter = ['A', 'B', 'C', 'D'][i] ?? `${i + 1}`;

                  let btnStyle =
                    'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-slate-700/60 text-slate-800 dark:text-white cursor-pointer';
                  let badgeStyle = 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300';

                  if (hasAnswered) {
                    if (isCorrect) {
                      btnStyle =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 shadow-sm';
                      badgeStyle = 'bg-emerald-500 text-white';
                    } else if (isSelected) {
                      btnStyle =
                        'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 shadow-sm';
                      badgeStyle = 'bg-rose-500 text-white';
                    } else {
                      btnStyle =
                        'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-400 opacity-40';
                      badgeStyle = 'bg-slate-200 dark:bg-slate-800 text-slate-400';
                    }
                  }

                  return (
                    <motion.button
                      key={opt}
                      whileHover={!hasAnswered ? { scale: 1.01, x: 2 } : undefined}
                      whileTap={!hasAnswered ? { scale: 0.985 } : undefined}
                      onClick={() => handleAnswer(opt)}
                      disabled={hasAnswered}
                      className={`w-full text-right px-4 py-3.5 rounded-2xl border-2 font-bold ltr flex items-center justify-between transition-all duration-200 ${btnStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-8 h-8 rounded-xl text-xs font-black flex items-center justify-center flex-none ${badgeStyle}`}
                        >
                          {optionLetter}
                        </span>
                        <span className="font-bold text-sm md:text-base">{opt}</span>
                      </div>

                      {hasAnswered && isCorrect && (
                        <CheckCircle2 size={20} className="text-emerald-500 flex-none ml-2" />
                      )}
                      {hasAnswered && isSelected && !isCorrect && (
                        <XCircle size={20} className="text-rose-500 flex-none ml-2" />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <AnimatePresence>
                {showExplanation && selected && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`mt-4 p-3 rounded-xl text-center text-xs font-black border ${
                      selected === q.correct
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    {selected === q.correct
                      ? '✅ إجابة صحيحة! أحسنت'
                      : `❌ الإجابة الصحيحة هي: ${q.correct}`}
                  </motion.div>
                )}
              </AnimatePresence>
            </SpotlightCard>
          </motion.div>
        </AnimatePresence>

        {/* Score indicator */}
        <div className="mt-4 text-center">
          <span className="text-xs text-slate-400 font-bold">
            الإجابات الصحيحة:{' '}
            <span className="text-emerald-600 dark:text-emerald-400 font-black">
              {score.toLocaleString('en-US')}
            </span>
            {'  ·  '}
            غير الصحيحة:{' '}
            <span className="text-rose-500 dark:text-rose-400 font-black">
              {(answers.length - score).toLocaleString('en-US')}
            </span>
          </span>
        </div>
      </div>
    </InteractivePageShell>
  );
}
