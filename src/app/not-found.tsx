'use client';
import { motion } from 'framer-motion';
import { Home } from 'lucide-react';
import {
  InteractivePageShell,
  SpotlightCard,
  MagneticButton,
} from '@/components/InteractiveUI';

export default function NotFound() {
  return (
    <InteractivePageShell
      showNavbar={false}
      className="min-h-screen flex items-center justify-center p-4 bg-[#f8fafc] dark:bg-[#0b0f19] page-ambient relative overflow-hidden"
    >
      <SpotlightCard
        spotlightColor="rgba(99, 102, 241, 0.18)"
        borderGlowColor="rgba(129, 140, 248, 0.6)"
        tiltIntensity={6}
        className="max-w-md w-full rounded-3xl p-8 text-center bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-2xl relative z-10"
      >
        <motion.div
          animate={{ y: [0, -8, 0], rotate: [0, 5, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="text-7xl mb-5 select-none"
        >
          🔍
        </motion.div>
        <div className="inline-block text-xs font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/70 px-3 py-1 rounded-full border border-indigo-200/70 dark:border-indigo-800 mb-3">
          404
        </div>
        <h1 className="text-2xl font-black text-slate-800 dark:text-white mb-2">
          الصفحة غير موجودة
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mb-7 font-medium">
          لم نتمكن من إيجاد الصفحة التي تبحث عنها. لنعد إلى مسار التعلم!
        </p>
        <MagneticButton href="/" wrapperClassName="w-full">
          <Home size={17} />
          <span>العودة للرئيسية</span>
        </MagneticButton>
      </SpotlightCard>
    </InteractivePageShell>
  );
}
