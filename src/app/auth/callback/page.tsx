'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import LoadingScreen from '@/components/LoadingScreen';
import { InteractivePageShell, Hero3DCard } from '@/components/InteractiveUI';
import { supabase } from '@/lib/supabase';
import { sanitizeRedirectPath } from '@/lib/redirect';
import { AlertCircle } from 'lucide-react';

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode') || 'login';
  const next = sanitizeRedirectPath(searchParams.get('next'));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function finalizeSupabaseOAuth() {
      if (!supabase) {
        if (active) setErrorMsg('خدمة Supabase غير مفعّلة.');
        return;
      }

      try {
        const code = searchParams.get('code');
        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            throw exchangeError;
          }
        }

        const { data, error: sessionErr } = await supabase.auth.getSession();
        if (sessionErr || !data?.session?.access_token) {
          throw sessionErr || new Error('لم يتم العثور على جلسة دخول صالحة من Google.');
        }

        const res = await fetch('/api/auth/supabase-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken: data.session.access_token,
            mode,
            next,
          }),
        });

        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error || 'فشل ربط حساب Google مع قاعدة البيانات.');
        }

        window.dispatchEvent(new Event('auth-updated'));
        router.replace(json.data?.redirectTo || '/');
      } catch (err: any) {
        if (active) {
          setErrorMsg(err?.message || 'حدث خطأ أثناء إتمام تسجيل الدخول.');
        }
      }
    }

    finalizeSupabaseOAuth();
    return () => {
      active = false;
    };
  }, [searchParams, mode, next, router]);

  if (errorMsg) {
    return (
      <InteractivePageShell>
        <main className="w-full max-w-md px-4 py-16 relative z-10">
          <Hero3DCard className="p-6 sm:p-8 rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-rose-200 dark:border-rose-900/60 text-center space-y-4 shadow-xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle size={28} />
            </div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">
              تعذر إتمام تسجيل الدخول
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {errorMsg}
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center w-full py-3.5 px-5 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 transition-colors"
            >
              العودة لصفحة تسجيل الدخول
            </Link>
          </Hero3DCard>
        </main>
      </InteractivePageShell>
    );
  }

  return (
    <LoadingScreen
      message="جاري تأكيد حساب Google الخاص بك..."
      subtitle="نربط بياناتك ونسترجع تقدمك السحابي الآن"
      icon="☁️"
    />
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <LoadingScreen
          message="جاري تأكيد الحساب..."
          subtitle="لحظة واحدة من فضلك"
          icon="☁️"
        />
      }
    >
      <AuthCallbackInner />
    </Suspense>
  );
}
