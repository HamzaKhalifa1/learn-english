'use client';
import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  CheckCircle2,
  ChevronRight,
  Search,
  X,
  Target,
} from 'lucide-react';
import RoleplayChatModal from '@/components/RoleplayChatModal';
import AISettingsModal from '@/components/AISettingsModal';
import LoadingScreen from '@/components/LoadingScreen';
import {
  InteractivePageShell,
  Hero3DCard,
  SpotlightCard,
  CountUp,
  staggerContainer,
  staggerItem,
} from '@/components/InteractiveUI';
import { ROLEPLAY_SCENARIOS, RoleplayScenario } from '@/data/roleplayScenarios';

const LEVEL_TABS = ['الكل', 'A1', 'A2', 'B1', 'B2', 'C1'];

function RoleplayContent() {
  const searchParams = useSearchParams();
  const initialUnitId = searchParams.get('unit');
  const initialScenarioId = searchParams.get('id');

  const [selectedLevel, setSelectedLevel] = useState('الكل');
  const [searchQuery, setSearchQuery] = useState('');
  const [completedScenarios, setCompletedScenarios] = useState<string[]>([]);
  const [activeScenario, setActiveScenario] = useState<RoleplayScenario | null>(null);
  const [userXp, setUserXp] = useState<number | null>(null);
  const [showAISettings, setShowAISettings] = useState(false);
  const [hasAIKey, setHasAIKey] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const key = localStorage.getItem('user_ai_api_key');
      setHasAIKey(!!key);
    }
  }, [showAISettings]);

  useEffect(() => {
    if (initialUnitId || initialScenarioId) {
      const found = ROLEPLAY_SCENARIOS.find(
        (s) => s.unitId === initialUnitId || s.id === initialScenarioId || s.id === initialUnitId
      );
      if (found) {
        setActiveScenario(found);
        if (found.level) setSelectedLevel(found.level);
      }
    }
  }, [initialUnitId, initialScenarioId]);

  useEffect(() => {
    fetch('/api/roleplay')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data?.completedScenarios) {
          setCompletedScenarios(data.data.completedScenarios);
        }
      })
      .catch(() => {});

    fetch('/api/user')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setUserXp(data.data.xp);
        }
      })
      .catch(() => {});
  }, []);

  const levelCounts = useMemo(() => {
    const counts: Record<string, number> = { 'الكل': ROLEPLAY_SCENARIOS.length };
    ROLEPLAY_SCENARIOS.forEach((s) => {
      counts[s.level] = (counts[s.level] || 0) + 1;
    });
    return counts;
  }, []);

  const filteredScenarios = useMemo(() => {
    return ROLEPLAY_SCENARIOS.filter((s) => {
      if (selectedLevel !== 'الكل' && s.level !== selectedLevel) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = s.title.toLowerCase().includes(q) || s.titleAr.includes(q);
        const matchChar =
          s.character.name.toLowerCase().includes(q) ||
          (s.character.roleAr && s.character.roleAr.includes(q));
        const matchWords =
          s.targetWords.some((w) => w.toLowerCase().includes(q)) ||
          (s.targetWordDetails &&
            s.targetWordDetails.some(
              (d) => d.meaningAr.includes(q) || d.word.toLowerCase().includes(q)
            ));
        return matchTitle || matchChar || matchWords;
      }
      return true;
    });
  }, [selectedLevel, searchQuery]);

  const handleScenarioFinished = (earned: number) => {
    if (activeScenario && !completedScenarios.includes(activeScenario.id)) {
      setCompletedScenarios((prev) => [...prev, activeScenario.id]);
    }
    if (userXp !== null) {
      setUserXp((prev) => (prev || 0) + earned);
    }
  };

  const completedPct =
    ROLEPLAY_SCENARIOS.length > 0
      ? Math.round((completedScenarios.length / ROLEPLAY_SCENARIOS.length) * 100)
      : 0;

  return (
    <InteractivePageShell className="min-h-screen bg-[#f8fafc] dark:bg-[#0b0f19] text-slate-800 dark:text-slate-100 pb-28 pt-0 md:pt-24 page-ambient flex flex-col items-center relative">
      <main className="w-full max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto px-4 lg:px-8 pt-3 md:pt-4 lg:pt-6 relative z-10">
        {/* ═══════════ 3D HERO BANNER ═══════════ */}
        <Hero3DCard
          surfaceGlowColor="rgba(244, 114, 182, 0.24)"
          borderGlowColor="rgba(255, 255, 255, 0.55)"
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 dark:from-[#1e1b4b] dark:via-[#3b0764]/80 dark:to-[#131b34] border border-white/25 dark:border-purple-500/30 p-6 lg:p-8 text-white shadow-2xl shadow-purple-500/20 mb-5 lg:mb-7 will-change-transform"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-md px-3 py-1 lg:px-3.5 lg:py-1.5 rounded-full text-xs lg:text-sm font-bold text-white/95 mb-2.5 border border-white/20">
                <Sparkles size={14} className="text-amber-300" />
                <span>محادثات ذكية موجهة · AI Roleplay</span>
              </div>
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-black text-white tracking-tight">
                تحدث بالإنجليزية بثقة
              </h1>
              <p className="text-xs md:text-sm lg:text-base text-white/85 font-medium mt-1.5 max-w-xl leading-relaxed">
                حوارات واقعية وتدريب صوتي تفاعلي لكل وحدات المنهج ({ROLEPLAY_SCENARIOS.length.toLocaleString('en-US')} وحدة) مع الكلمات المستهدفة ومكافأة +30 XP!
              </p>

              {/* Completion mini progress */}
              <div className="mt-4 bg-black/20 backdrop-blur-md rounded-2xl p-3 border border-white/10 max-w-md">
                <div className="flex items-center justify-between text-[11px] font-bold text-white/90 mb-1.5">
                  <span>
                    أكملت <CountUp target={completedScenarios.length} className="font-black text-white" /> من{' '}
                    {ROLEPLAY_SCENARIOS.length.toLocaleString('en-US')} محادثة
                  </span>
                  <span className="text-amber-300 font-black">{completedPct}%</span>
                </div>
                <div className="h-2 bg-white/15 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(4, completedPct)}%` }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className="h-full bg-gradient-to-r from-amber-300 via-pink-300 to-emerald-300 rounded-full relative"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
                  </motion.div>
                </div>
              </div>

              <div className="mt-3.5 flex items-center gap-2 flex-wrap">
                <motion.button
                  whileHover={{ scale: 1.03, y: -1 }}
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={() => setShowAISettings(true)}
                  className="inline-flex items-center gap-2 bg-white/20 hover:bg-white/30 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-bold text-white transition-all shadow-xs border border-white/25 cursor-pointer"
                >
                  <Sparkles size={14} className={hasAIKey ? 'text-emerald-300' : 'text-amber-300'} />
                  <span>
                    {hasAIKey
                      ? 'الذكاء الاصطناعي الحي نشط ⚡'
                      : 'ربط محرك الذكاء الاصطناعي الحقيقي (Gemini / Groq) ⚙️'}
                  </span>
                </motion.button>
              </div>
            </div>

            <motion.div
              whileHover={{ scale: 1.1, rotate: 6 }}
              className="hidden sm:flex w-20 h-20 lg:w-24 lg:h-24 bg-white/15 backdrop-blur-md rounded-3xl items-center justify-center text-4xl lg:text-5xl shadow-inner border border-white/20 flex-none select-none"
            >
              💬
            </motion.div>
          </div>
        </Hero3DCard>

        {/* ═══════════ SEARCH INPUT ═══════════ */}
        <div className="relative mb-4 lg:mb-5">
          <Search
            size={18}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 lg:w-5 lg:h-5 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن وحدة، موضوع، أو كلمة مستهدفة (مثال: Health, Food, Success)..."
            className="w-full glass-card border border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-2xl py-3.5 lg:py-4 pr-11 lg:pr-13 pl-10 lg:pl-12 text-xs md:text-sm lg:text-base font-medium focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950 shadow-2xs transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 p-1 cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* ═══════════ ANIMATED LEVEL FILTER TABS ═══════════ */}
        <div className="flex items-center justify-between gap-2 mb-5 lg:mb-6 overflow-x-auto pb-1 no-scrollbar">
          <div className="flex items-center gap-1.5 glass-card p-1 lg:p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs flex-none">
            {LEVEL_TABS.map((tab) => {
              const active = selectedLevel === tab;
              const count = levelCounts[tab] || 0;
              return (
                <button
                  key={tab}
                  onClick={() => setSelectedLevel(tab)}
                  className={`relative px-3 py-1.5 lg:px-4 lg:py-2 rounded-xl text-xs lg:text-sm font-black transition-colors flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="roleplayLevelTab"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab}</span>
                  <span
                    className={`relative z-10 text-[10px] lg:text-xs px-1.5 py-0.2 lg:px-2 lg:py-0.5 rounded-full ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-300'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-xs lg:text-sm font-bold text-slate-400 dark:text-slate-400 flex-none hidden sm:block">
            {completedScenarios.length} من {ROLEPLAY_SCENARIOS.length} مكتمل
          </div>
        </div>

        {/* ═══════════ SCENARIOS LIST ═══════════ */}
        {filteredScenarios.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="text-4xl mb-3">🔍</div>
            <h3 className="font-black text-slate-800 dark:text-white text-base lg:text-lg mb-1">
              لم نجد محادثة مطابقة
            </h3>
            <p className="text-xs lg:text-sm text-slate-400 dark:text-slate-400">
              جرّب البحث بكلمة أخرى أو اختر تبويباً مختلفاً للمستوى.
            </p>
          </div>
        ) : (
          <motion.div
            key={`${selectedLevel}-${searchQuery}`}
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="space-y-3.5 lg:space-y-4"
          >
            {filteredScenarios.map((scenario) => {
              const isCompleted = completedScenarios.includes(scenario.id);

              return (
                <motion.div key={scenario.id} variants={staggerItem}>
                  <SpotlightCard
                    onClick={() => setActiveScenario(scenario)}
                    spotlightColor={
                      isCompleted ? 'rgba(16, 185, 129, 0.14)' : 'rgba(168, 85, 247, 0.16)'
                    }
                    borderGlowColor={
                      isCompleted ? 'rgba(52, 211, 153, 0.6)' : 'rgba(192, 132, 252, 0.65)'
                    }
                    tiltIntensity={4}
                    className={`w-full rounded-3xl p-4 md:p-5 lg:p-6 border transition-all cursor-pointer group text-right ${
                      isCompleted
                        ? 'bg-white/90 dark:bg-slate-900/80 border-emerald-500/25 dark:border-emerald-500/20 shadow-xs hover:shadow-xl hover:shadow-emerald-500/10'
                        : 'bg-white/90 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-xl hover:shadow-purple-500/10'
                    }`}
                  >
                    <div className="flex items-start gap-4 lg:gap-5">
                      {/* Character Avatar */}
                      <div className="w-14 h-14 lg:w-18 lg:h-18 rounded-2xl bg-gradient-to-tr from-indigo-50/80 to-purple-50/80 dark:from-slate-800 dark:to-indigo-950/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-3xl lg:text-4xl shadow-xs group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300 flex-none">
                        {scenario.character.avatar}
                      </div>

                      {/* Scenario Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-xs lg:text-sm font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-lg border border-indigo-100 dark:border-indigo-800/60">
                            {scenario.level}
                          </span>
                          <h3 className="font-extrabold text-slate-800 dark:text-white text-base lg:text-xl group-hover:text-purple-600 dark:group-hover:text-purple-300 transition-colors">
                            {scenario.titleAr}
                          </h3>
                          {isCompleted && (
                            <span className="text-[10px] lg:text-xs bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-black px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                              <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400" />
                              <span>مكتملة (+30 XP)</span>
                            </span>
                          )}
                        </div>

                        <div className="text-xs lg:text-sm text-slate-400 dark:text-slate-400 font-medium ltr mb-2">
                          {scenario.title} · with {scenario.character.name} (
                          {scenario.character.roleAr || scenario.character.role})
                        </div>

                        <div className="text-xs lg:text-base text-slate-500 dark:text-slate-400 font-semibold line-clamp-1 mb-2.5">
                          {scenario.descriptionAr}
                        </div>

                        {/* Target words */}
                        <div className="flex items-center gap-1.5 lg:gap-2 flex-wrap">
                          <span className="text-[10px] lg:text-xs text-slate-400 dark:text-slate-400 font-bold flex items-center gap-1">
                            <Target size={12} className="text-indigo-500 dark:text-indigo-400" />
                            <span>الكلمات المستهدفة ({scenario.targetWords.length}):</span>
                          </span>
                          {scenario.targetWords.slice(0, 5).map((w) => (
                            <span
                              key={w}
                              className="text-[10px] lg:text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-md"
                            >
                              {w}
                            </span>
                          ))}
                          {scenario.targetWords.length > 5 && (
                            <span className="text-[10px] lg:text-xs text-slate-400 dark:text-slate-400 font-bold">
                              +{scenario.targetWords.length - 5}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Launch Action */}
                      <div className="flex flex-col items-center justify-center flex-none self-center">
                        <div className="w-10 h-10 lg:w-13 lg:h-13 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 group-hover:bg-gradient-to-tr group-hover:from-indigo-600 group-hover:to-purple-600 group-hover:text-white flex items-center justify-center transition-all shadow-2xs group-hover:scale-110">
                          <ChevronRight size={20} className="transform rotate-180 group-hover:-translate-x-0.5 transition-transform" />
                        </div>
                        <span className="text-[10px] lg:text-xs font-black text-amber-600 dark:text-amber-400 mt-1.5">
                          +30 XP
                        </span>
                      </div>
                    </div>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </main>

      {/* ── Active Roleplay Chat Modal ──────────────────────────────── */}
      <AnimatePresence>
        {activeScenario && (
          <RoleplayChatModal
            scenario={activeScenario}
            onClose={() => setActiveScenario(null)}
            onFinish={handleScenarioFinished}
          />
        )}
      </AnimatePresence>

      {/* ── AI Settings Modal ────────────────────────────────────────── */}
      <AISettingsModal
        isOpen={showAISettings}
        onClose={() => setShowAISettings(false)}
        onKeyUpdated={(k) => setHasAIKey(k)}
      />
    </InteractivePageShell>
  );
}

export default function RoleplayPage() {
  return (
    <Suspense
      fallback={
        <LoadingScreen
          message="جاري تحضير محادثات الذكاء الاصطناعي..."
          subtitle="حوارات واقعية وتدريب صوتي تفاعلي لكل وحدات المنهج"
          icon="💬"
        />
      }
    >
      <RoleplayContent />
    </Suspense>
  );
}
