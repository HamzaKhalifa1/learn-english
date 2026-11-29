'use client';
import { Suspense, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Volume2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Eye,
} from 'lucide-react';
import LoadingScreen from '@/components/LoadingScreen';
import {
  InteractivePageShell,
  SpotlightCard,
  MagneticButton,
  CountUp,
} from '@/components/InteractiveUI';
import { getWord, getLevelColor } from '@/lib/words';
import { playTTS } from '@/lib/tts';

interface WordProg {
  word_id: string;
  word: string;
  unit_id: string;
  level: string;
  stage: number;
}

function ReviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const customWordsParam = searchParams.get('words');

  const [reviewWords, setReviewWords] = useState<WordProg[]>([]);
  const [current, setCurrent] = useState(0);
  const [showMeaning, setShowMeaning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [rememberedCount, setRememberedCount] = useState(0);

  useEffect(() => {
    if (customWordsParam) {
      const targetIds = customWordsParam.split(',').map((s) => s.trim().toLowerCase());
      fetch('/api/words')
        .then((r) => r.json())
        .then((d) => {
          const all: WordProg[] = d.data ?? [];
          const filtered = all.filter((w) => targetIds.includes(w.word_id.toLowerCase()));
          setReviewWords(filtered);
          setLoading(false);
        });
    } else {
      fetch('/api/words/review')
        .then((r) => r.json())
        .then((d) => {
          setReviewWords(d.data ?? []);
          setLoading(false);
        });
    }
  }, [customWordsParam]);

  const speakWord = useCallback((word: string) => {
    setSpeaking(true);
    playTTS(word, { voice: 'en-US-AriaNeural' });
    setTimeout(() => setSpeaking(false), 1100);
  }, []);

  const handleResult = useCallback(
    (correct: boolean) => {
      const w = reviewWords[current];
      if (w) {
        fetch('/api/words/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'update', wordId: w.word_id, stage: 5, correct }),
        }).catch((err) => console.error('Failed to update progress', err));
      }

      if (correct) setRememberedCount((c) => c + 1);

      if (current + 1 >= reviewWords.length) {
        setDone(true);
      } else {
        setCurrent((c) => c + 1);
        setShowMeaning(false);
      }
    },
    [reviewWords, current]
  );

  // Keyboard shortcuts during active review
  useEffect(() => {
    if (loading || done || reviewWords.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!showMeaning && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        setShowMeaning(true);
      } else if (showMeaning) {
        if (e.key === '1' || e.code === 'ArrowLeft') {
          e.preventDefault();
          handleResult(true);
        } else if (e.key === '2' || e.code === 'ArrowRight') {
          e.preventDefault();
          handleResult(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, done, reviewWords.length, showMeaning, handleResult]);

  if (loading) {
    return (
      <LoadingScreen
        message="جاري تجهيز جلسة المراجعة الذكية..."
        subtitle="خوارزمية التكرار المتباعد تختار الكلمات الأكثر احتياجاً للتثبيت"
        icon="🔄"
      />
    );
  }

  if (reviewWords.length === 0) {
    return (
      <InteractivePageShell className="min-h-screen pb-28 pt-4 md:pt-24 bg-[#f8fafc] dark:bg-[#0b0f19] page-ambient flex flex-col items-center relative">
        <div className="max-w-md w-full mx-auto px-4 py-12 sm:py-16 relative z-10">
          <SpotlightCard
            spotlightColor="rgba(16, 185, 129, 0.16)"
            borderGlowColor="rgba(52, 211, 153, 0.6)"
            tiltIntensity={5}
            className="rounded-3xl p-7 sm:p-8 text-center bg-white/95 dark:bg-slate-900/90 border border-emerald-200/70 dark:border-emerald-800/50 shadow-2xl"
          >
            <div className="relative mb-5 flex items-center justify-center">
              <div className="absolute w-24 h-24 bg-emerald-400/20 rounded-full blur-xl animate-pulse" />
              <motion.div
                animate={{ scale: [1, 1.07, 1], y: [0, -3, 0] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="relative w-20 h-20 bg-emerald-50 dark:bg-emerald-950/70 rounded-3xl flex items-center justify-center text-4xl shadow-inner border border-emerald-200 dark:border-emerald-800/60"
              >
                ✅
              </motion.div>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white mb-2">
              لا توجد كلمات للمراجعة حالياً
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mb-6 font-medium leading-relaxed">
              جميع كلماتك مراجعة ومحفوظة بنجاح! يمكنك تحديد كلمات معينة من بنك المفردات أو دراسة كلمات جديدة.
            </p>
            <div className="flex flex-col gap-2.5">
              <MagneticButton href="/vocabulary" wrapperClassName="w-full">
                <span>الذهاب لبنك المفردات 📦</span>
              </MagneticButton>
              <button
                onClick={() => router.push('/learn')}
                className="w-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 py-3.5 rounded-2xl font-bold text-xs sm:text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors active:scale-95 cursor-pointer"
              >
                متابعة الدروس 📖
              </button>
            </div>
          </SpotlightCard>
        </div>
      </InteractivePageShell>
    );
  }

  if (done) {
    return (
      <InteractivePageShell
        showNavbar={false}
        className="min-h-screen flex items-center justify-center p-4 bg-[#f8fafc] dark:bg-[#0b0f19] page-ambient relative overflow-hidden"
      >
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-amber-500/15 rounded-full blur-3xl pointer-events-none animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-orange-500/15 rounded-full blur-3xl pointer-events-none animate-pulse" />

        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 14 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', damping: 18 }}
          className="text-center max-w-md w-full relative z-10 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xl rounded-3xl p-7 sm:p-8 shadow-2xl border border-amber-200/70 dark:border-slate-800"
        >
          <div className="relative mb-5 flex items-center justify-center">
            <div className="absolute w-28 h-28 bg-gradient-to-tr from-amber-400/30 via-orange-500/30 to-pink-500/20 rounded-full blur-xl animate-pulse" />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
              className="absolute w-24 h-24 rounded-full border-2 border-dashed border-amber-400/40 dark:border-amber-400/25 pointer-events-none"
            />
            <motion.div
              animate={{ scale: [1, 1.06, 1], y: [0, -4, 0] }}
              transition={{ duration: 3, repeat: Infinity }}
              className="relative w-20 h-20 bg-gradient-to-tr from-amber-400 to-orange-500 text-white rounded-3xl flex items-center justify-center text-4xl shadow-xl shadow-orange-500/25"
            >
              🎊
            </motion.div>
          </div>

          <div className="inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-black px-3.5 py-1 rounded-full border border-amber-200/80 dark:border-amber-800/80 mb-2.5">
            <Sparkles size={13} className="text-amber-500" />
            <span>جلسة تكرار متباعد مكتملة</span>
          </div>

          <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-1">
            اكتملت المراجعة بنجاح!
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mb-5 font-semibold">
            راجعت <CountUp target={reviewWords.length} className="font-black text-amber-600 dark:text-amber-400" /> كلمة
            {' · '}تذكرت بنجاح{' '}
            <CountUp target={rememberedCount} className="font-black text-emerald-600 dark:text-emerald-400" />
          </p>

          <div className="flex flex-col gap-2.5">
            <MagneticButton
              onClick={() => {
                setDone(false);
                setCurrent(0);
                setRememberedCount(0);
                setShowMeaning(false);
              }}
              wrapperClassName="w-full"
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white py-3.5 rounded-2xl font-black text-xs sm:text-sm transition-all shadow-lg shadow-orange-500/25 flex items-center justify-center gap-1.5 btn-shimmer cursor-pointer overflow-hidden relative"
            >
              <RotateCcw size={15} />
              <span>إعادة مراجعة نفس الكلمات</span>
            </MagneticButton>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => router.push('/vocabulary')}
                className="bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 py-3 rounded-2xl font-bold text-xs hover:bg-purple-100 dark:hover:bg-purple-900/60 transition-colors active:scale-95 cursor-pointer"
              >
                بنك المفردات 📦
              </button>
              <button
                onClick={() => router.push('/')}
                className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 py-3 rounded-2xl font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors active:scale-95 cursor-pointer"
              >
                الرئيسية 🏠
              </button>
            </div>
          </div>
        </motion.div>
      </InteractivePageShell>
    );
  }

  const w = reviewWords[current];
  const wordData = getWord(w.word_id);
  const progressPct = ((current + 1) / reviewWords.length) * 100;

  return (
    <InteractivePageShell className="min-h-screen pb-28 pt-4 md:pt-24 bg-[#f8fafc] dark:bg-[#0b0f19] page-ambient flex flex-col items-center relative">
      <div className="w-full max-w-2xl lg:max-w-3xl xl:max-w-4xl px-4 lg:px-8 py-4 lg:py-8 relative z-10">
        {/* Header Progress */}
        <div className="mb-5 lg:mb-7">
          <div className="flex justify-between items-center text-xs lg:text-sm mb-2.5">
            <span className="font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5 lg:gap-2">
              <span className="text-base lg:text-lg">🔄</span>
              <span>{customWordsParam ? 'مراجعة الكلمات المحددة' : 'المراجعة الذكية المجدولة'}</span>
            </span>
            <span className="font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-3 py-1 rounded-full border border-amber-200/70 dark:border-amber-800/60">
              الكلمة {(current + 1).toLocaleString('en-US')} من {reviewWords.length.toLocaleString('en-US')}
            </span>
          </div>
          <div className="h-2.5 lg:h-3 bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 rounded-full relative"
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.35 }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
            </motion.div>
          </div>
        </div>

        {/* Word Flashcard */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.98 }}
            transition={{ duration: 0.2 }}
          >
            <SpotlightCard
              spotlightColor="rgba(99, 102, 241, 0.14)"
              borderGlowColor="rgba(129, 140, 248, 0.55)"
              tiltIntensity={4}
              className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 md:p-8 lg:p-12 text-center border border-slate-200/80 dark:border-slate-800 shadow-2xl"
            >
              <span
                className={`text-[10px] lg:text-xs font-black px-3 py-1 rounded-lg mb-4 inline-block ${getLevelColor(
                  w.level
                )}`}
              >
                {w.level}
              </span>

              <div className="text-4xl md:text-5xl lg:text-6xl font-black text-slate-800 dark:text-white mb-1.5 ltr tracking-tight">
                {w.word}
              </div>
              {wordData && (
                <div className="text-base lg:text-xl mb-6 lg:mb-8 ltr text-slate-400 dark:text-slate-400 font-mono font-bold">
                  {wordData.phonetic}
                </div>
              )}

              {/* Interactive Audio Button with Pulse Ring */}
              <div className="relative w-16 h-16 lg:w-20 lg:h-20 mx-auto mb-8 flex items-center justify-center">
                {speaking && (
                  <motion.span
                    initial={{ scale: 1, opacity: 0.7 }}
                    animate={{ scale: 1.55, opacity: 0 }}
                    transition={{ duration: 0.9, repeat: Infinity }}
                    className="absolute inset-0 rounded-2xl lg:rounded-3xl bg-indigo-500/40 pointer-events-none"
                  />
                )}
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => speakWord(w.word)}
                  title="استمع للنطق"
                  className="relative w-full h-full bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-600 dark:text-indigo-400 rounded-2xl lg:rounded-3xl flex items-center justify-center transition-colors shadow-xs border border-indigo-200/80 dark:border-indigo-800/60 cursor-pointer"
                >
                  <Volume2 size={26} className={`lg:w-8 lg:h-8 ${speaking ? 'animate-pulse' : ''}`} />
                </motion.button>
              </div>

              {!showMeaning ? (
                <MagneticButton
                  onClick={() => setShowMeaning(true)}
                  wrapperClassName="w-full"
                  className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white py-4 lg:py-5 rounded-2xl font-black hover:brightness-110 transition-all shadow-lg shadow-indigo-500/25 text-sm lg:text-lg btn-shimmer cursor-pointer overflow-hidden relative"
                >
                  <Eye size={19} />
                  <span>أظهر المعنى</span>
                </MagneticButton>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                >
                  {wordData && (
                    <div className="bg-indigo-50/80 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/60 rounded-2xl lg:rounded-3xl p-5 lg:p-7 mb-6 text-center">
                      <div className="text-2xl lg:text-4xl font-black text-indigo-900 dark:text-indigo-200 mb-1.5">
                        {wordData.meaningAr}
                      </div>
                      <div className="text-xs lg:text-base text-slate-500 dark:text-slate-400 ltr leading-relaxed font-medium">
                        {wordData.meaningEn}
                      </div>
                    </div>
                  )}
                  <div className="flex gap-3 lg:gap-4">
                    <motion.button
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleResult(false)}
                      className="flex-1 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-2 border-rose-200 dark:border-rose-800/60 py-3.5 lg:py-4.5 rounded-2xl font-black hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors flex items-center justify-center gap-2 text-xs md:text-sm lg:text-base cursor-pointer"
                    >
                      <XCircle size={18} className="lg:w-5 lg:h-5" />
                      <span>لم أتذكر</span>
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleResult(true)}
                      className="flex-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-800/60 py-3.5 lg:py-4.5 rounded-2xl font-black hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors flex items-center justify-center gap-2 text-xs md:text-sm lg:text-base cursor-pointer"
                    >
                      <CheckCircle2 size={18} className="lg:w-5 lg:h-5" />
                      <span>تذكرت بنجاح</span>
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {/* Subtle desktop keyboard shortcut hint */}
              <div className="hidden md:flex items-center justify-center gap-3 mt-5 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                {!showMeaning ? (
                  <span>اختصار: اضغط Space لإظهار المعنى</span>
                ) : (
                  <>
                    <span>1 / ← تذكرت</span>
                    <span>·</span>
                    <span>2 / → لم أتذكر</span>
                  </>
                )}
              </div>
            </SpotlightCard>
          </motion.div>
        </AnimatePresence>
      </div>
    </InteractivePageShell>
  );
}

export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <LoadingScreen
          message="جاري تحضير جلسة المراجعة..."
          subtitle="لحظات ونبدأ التكرار المتباعد"
          icon="🔄"
        />
      }
    >
      <ReviewContent />
    </Suspense>
  );
}
