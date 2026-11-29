'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { OAuthMode } from '@/lib/auth';
import { sanitizeRedirectPath } from '@/lib/redirect';

interface GoogleAuthButtonProps {
  mode?: OAuthMode;
  next?: string;
  label?: string;
  providerMode?: 'direct' | 'supabase' | 'unconfigured';
  onUnconfigured?: () => void;
  variant?: 'white' | 'gradient' | 'outline';
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function GoogleLogo({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export default function GoogleAuthButton({
  mode = 'login',
  next = '/',
  label = 'المتابعة باستخدام Google / Gmail',
  providerMode,
  onUnconfigured,
  variant = 'white',
  className = '',
  size = 'lg',
}: GoogleAuthButtonProps) {
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    const resetRedirectState = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setRedirecting(false);
      }
    };
    window.addEventListener('pageshow', resetRedirectState);
    return () => window.removeEventListener('pageshow', resetRedirectState);
  }, []);

  const handleClick = async () => {
    if (redirecting) return;

    if (providerMode === 'unconfigured' && onUnconfigured) {
      onUnconfigured();
      return;
    }

    setRedirecting(true);
    const safeNext = sanitizeRedirectPath(next);

    try {
      let resolvedMode = providerMode;
      if (!resolvedMode) {
        const res = await fetch('/api/auth/status', { cache: 'no-store' });
        const json = await res.json();
        resolvedMode = json?.data?.providerMode || 'unconfigured';
      }

      if (resolvedMode === 'supabase' && supabase) {
        const redirectTo = `${window.location.origin}/auth/callback?mode=${mode}&next=${encodeURIComponent(safeNext)}`;
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            queryParams: {
              prompt: 'select_account',
            },
          },
        });
        if (error) {
          console.error('Supabase OAuth start error:', error);
          setRedirecting(false);
          if (onUnconfigured) onUnconfigured();
        }
        return;
      }

      if (resolvedMode === 'unconfigured' && onUnconfigured) {
        setRedirecting(false);
        onUnconfigured();
        return;
      }

      window.location.href = `/api/auth/google?mode=${mode}&next=${encodeURIComponent(safeNext)}`;
    } catch {
      window.location.href = `/api/auth/google?mode=${mode}&next=${encodeURIComponent(safeNext)}`;
    }
  };

  const sizeStyles =
    size === 'sm'
      ? 'px-3.5 py-2 text-xs rounded-xl gap-2'
      : size === 'md'
        ? 'px-4 py-3 text-sm rounded-2xl gap-2.5'
        : 'px-5 py-3.5 sm:py-4 text-sm sm:text-base rounded-2xl gap-3';

  const variantStyles =
    variant === 'gradient'
      ? 'bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 text-white shadow-xl shadow-indigo-500/25 hover:shadow-indigo-500/40 border border-indigo-400/30'
      : variant === 'outline'
        ? 'bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
        : 'bg-white dark:bg-slate-800/95 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-white border border-slate-200/90 dark:border-slate-700 shadow-md shadow-slate-900/5 dark:shadow-black/30';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={redirecting}
      className={`inline-flex items-center justify-center font-black transition-all duration-200 cursor-pointer hover:scale-[1.015] active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait ${sizeStyles} ${variantStyles} ${className}`}
    >
      {redirecting ? (
        <Loader2 size={size === 'sm' ? 16 : 20} className="animate-spin" />
      ) : (
        <div
          data-keep-light={variant === 'gradient' ? 'true' : undefined}
          className={variant === 'gradient' ? 'bg-white rounded-full p-1 shadow-xs' : ''}
        >
          <GoogleLogo size={size === 'sm' ? 16 : 20} />
        </div>
      )}
      <span>{redirecting ? 'جاري التحويل إلى Google...' : label}</span>
    </button>
  );
}
