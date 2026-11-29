import React from 'react';
import Link from 'next/link';
import { ArrowRight, GraduationCap, Mail, ShieldCheck } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';

export interface LegalSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

interface LegalDocumentLayoutProps {
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  sections: LegalSection[];
  englishSummaryTitle: string;
  englishSummaryPoints: string[];
  siblingLink: {
    href: string;
    label: string;
  };
}

/** Shared accessible RTL layout shell for public legal pages (/privacy and /terms). */
export default function LegalDocumentLayout({
  badge,
  title,
  subtitle,
  lastUpdated,
  sections,
  englishSummaryTitle,
  englishSummaryPoints,
  siblingLink,
}: LegalDocumentLayoutProps) {
  return (
    <div
      className="min-h-screen bg-[#f8fafc] dark:bg-[#0b0f19] text-slate-800 dark:text-slate-100 page-ambient transition-colors duration-200"
      dir="rtl"
    >
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-slate-800 dark:text-white font-black text-sm sm:text-base hover:opacity-90 transition-opacity"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
              <GraduationCap size={19} />
            </span>
            <span>تعلّم الإنجليزية</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href={siblingLink.href}
              className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {siblingLink.label}
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors"
            >
              <ArrowRight size={14} />
              <span>الرئيسية</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <article className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-200/40 dark:shadow-black/40 p-6 sm:p-10 space-y-8">
          {/* Hero Header */}
          <div className="border-b border-slate-200/80 dark:border-slate-800 pb-6 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60">
              <ShieldCheck size={14} />
              <span>{badge}</span>
            </span>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {title}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {subtitle}
            </p>

            <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">
              آخر تحديث: {lastUpdated}
            </p>
          </div>

          {/* Legal Sections */}
          <div className="space-y-6">
            {sections.map((section) => (
              <section key={section.title} className="space-y-2.5">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {section.title}
                </h2>
                {section.paragraphs.map((text, idx) => (
                  <p
                    key={idx}
                    className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed"
                  >
                    {text}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="list-disc list-inside space-y-1.5 text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 pr-2">
                    {section.bullets.map((bullet, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {/* English Summary Box */}
          <section
            dir="ltr"
            className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-5 space-y-2.5 text-left"
          >
            <h2 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
              {englishSummaryTitle}
            </h2>
            <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {englishSummaryPoints.map((point, idx) => (
                <li key={idx} className="leading-relaxed">
                  {point}
                </li>
              ))}
            </ul>
          </section>

          {/* Contact & Footer Navigation */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <Mail size={16} className="text-indigo-500 flex-none" />
              <span>للتواصل والدعم:</span>
              <a
                href="mailto:enghamzakha@gmail.com"
                className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                dir="ltr"
              >
                enghamzakha@gmail.com
              </a>
            </div>

            <div className="flex items-center gap-3 text-xs font-bold">
              <Link
                href={siblingLink.href}
                className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                {siblingLink.label}
              </Link>
              <span aria-hidden className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <Link
                href="/login"
                className="text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                تسجيل الدخول
              </Link>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}
