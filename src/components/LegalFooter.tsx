import Link from 'next/link';

interface LegalFooterProps {
  compact?: boolean;
  className?: string;
}

/** Shared compact footer displaying Privacy Policy and Terms of Service links. */
export default function LegalFooter({ compact = false, className = '' }: LegalFooterProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-slate-400 dark:text-slate-500 ${
        compact ? 'text-[11px]' : 'text-xs'
      } ${className}`}
    >
      <Link
        href="/privacy"
        className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-semibold"
      >
        سياسة الخصوصية
      </Link>
      <span aria-hidden className="opacity-40">
        ·
      </span>
      <Link
        href="/terms"
        className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-semibold"
      >
        شروط الاستخدام
      </Link>
    </div>
  );
}
