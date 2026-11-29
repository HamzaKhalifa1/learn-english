'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  Home,
  Archive,
  BarChart2,
  MessageSquare,
  User as UserIcon,
  Cloud,
  LogIn,
  LogOut,
  Settings,
  ChevronDown,
  Trophy,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import { GoogleLogo } from './GoogleAuthButton';

const navItems = [
  { href: '/', label: 'الرئيسية', icon: Home },
  { href: '/learn', label: 'التعلم', icon: BookOpen },
  { href: '/roleplay', label: 'محادثة AI', icon: MessageSquare },
  { href: '/vocabulary', label: 'كلماتي', icon: Archive },
  { href: '/stats', label: 'إحصائياتي', icon: BarChart2 },
  { href: '/challenges', label: 'التحديات', icon: Trophy },
];

interface NavUser {
  name: string;
  email?: string | null;
  avatar_url?: string | null;
  auth_provider?: string | null;
}

function AccountMenu({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [user, setUser] = useState<NavUser | null>(null);
  const [isGuest, setIsGuest] = useState(true);
  const [open, setOpen] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const loadUser = () => {
    fetch('/api/user', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res.data) {
          setUser(res.data);
          const guest =
            res.auth?.isGuest ??
            res.data.auth_provider !== 'google';
          setIsGuest(Boolean(guest));
          setAvatarErr(false);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadUser();
    const handler = () => loadUser();
    window.addEventListener('auth-updated', handler);
    return () => window.removeEventListener('auth-updated', handler);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotateGuest: true }),
      });
      setOpen(false);
      window.dispatchEvent(new Event('auth-updated'));
      router.push('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const displayName = user?.name || 'متعلم';

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="قائمة الحساب"
        className={`flex items-center gap-1.5 rounded-xl border transition-all cursor-pointer select-none ${
          compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5'
        } ${
          !isGuest
            ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-200/80 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60'
            : 'bg-white dark:bg-slate-800/90 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
        }`}
      >
        <div className="relative shrink-0">
          {!isGuest && user?.avatar_url && !avatarErr ? (
            <img
              src={user.avatar_url}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarErr(true)}
              className="w-6 h-6 rounded-full object-cover border border-indigo-300 dark:border-indigo-700"
            />
          ) : (
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black ${
                !isGuest
                  ? 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {!isGuest ? displayName.charAt(0).toUpperCase() : <UserIcon size={13} />}
            </div>
          )}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-white dark:border-slate-900 ${
              !isGuest ? 'bg-emerald-500' : 'bg-amber-400'
            }`}
          />
        </div>

        <span className="text-xs font-bold max-w-[78px] lg:max-w-[110px] truncate">
          {!isGuest ? displayName.split(' ')[0] : 'ضيف'}
        </span>
        <ChevronDown
          size={13}
          className={`text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          dir="rtl"
          className="absolute left-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl shadow-slate-900/15 dark:shadow-black/60 p-2 z-50"
        >
          {/* Header */}
          <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 mb-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-sm text-slate-900 dark:text-white truncate">
                {displayName}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full ${
                  !isGuest
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300'
                }`}
              >
                {!isGuest ? <Cloud size={10} /> : <UserIcon size={10} />}
                <span>{!isGuest ? 'Gmail متصل' : 'وضع الضيف'}</span>
              </span>
            </div>
            {user?.email ? (
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-1" dir="ltr">
                {user.email}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                محفوظ محلياً في هذا المتصفح فقط
              </p>
            )}
          </div>

          {isGuest && (
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 w-full px-3 py-2.5 mb-1 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-black shadow-sm hover:opacity-95 transition-opacity"
            >
              <div data-keep-light="true" className="bg-white rounded-full p-0.5">
                <GoogleLogo size={14} />
              </div>
              <span>ربط أو الدخول بـ Google</span>
            </Link>
          )}

          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Settings size={15} className="text-indigo-500" />
            <span>إدارة الحساب والمزامنة</span>
          </Link>

          <Link
            href="/challenges"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Trophy size={15} className="text-amber-500" />
            <span>التحديات والشارات 🏆</span>
          </Link>

          <Link
            href={isGuest ? '/login' : '/login?switch=1'}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <LogIn size={15} className="text-slate-400" />
            <span>{isGuest ? 'صفحة تسجيل الدخول' : 'تبديل حساب Google'}</span>
          </Link>

          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <LogOut size={15} />
            <span>{loggingOut ? 'جاري الخروج...' : 'تسجيل الخروج'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  return (
    <>
      {/* Mobile Top Bar - Static at top of page, scrolls off naturally */}
      <header className="md:hidden w-full bg-white/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800 shadow-xs relative z-40">
        <div className="w-full max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 active:scale-95 transition-all">
            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center text-white text-base shadow-sm shadow-indigo-200 dark:shadow-indigo-950">
              📚
            </div>
            <span className="font-black text-slate-800 dark:text-white text-base tracking-tight">تعلّم</span>
          </Link>

          <div className="flex items-center gap-2">
            <AccountMenu compact />
            <ThemeToggle className="rounded-xl shadow-xs" />
          </div>
        </div>
      </header>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden">
        <div className="mx-3 mb-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)] border border-slate-200/80 dark:border-slate-800 p-1.5">
          <div className="grid grid-cols-5 gap-1">
            {navItems.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl transition-all duration-200 ${
                    active
                      ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 font-bold'
                      : 'text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-semibold'
                  }`}
                >
                  <div className={`transition-transform duration-200 ${active ? 'scale-110' : ''}`}>
                    <Icon size={20} strokeWidth={active ? 2.5 : 2} />
                  </div>
                  <span className="text-[10px] truncate max-w-full text-center leading-tight">{label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Desktop Top Nav */}
      <nav className="hidden md:block fixed top-0 left-0 right-0 z-50">
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800 shadow-[0_2px_12px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] flex justify-center">
          <div className="w-full max-w-5xl flex items-center justify-between px-4 sm:px-6 lg:px-8 h-16 lg:h-18">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2.5 shrink-0 hover:opacity-90 transition-opacity">
              <div className="w-9 h-9 lg:w-11 lg:h-11 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl lg:rounded-2xl flex items-center justify-center text-white text-base lg:text-xl shadow-sm shadow-indigo-200 dark:shadow-indigo-950">
                📚
              </div>
              <span className="font-black text-slate-800 dark:text-white text-lg lg:text-xl">تعلّم</span>
            </Link>

            {/* Actions: Segmented Nav Tabs + Account Menu + Theme Toggle */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-slate-800/80 p-1 lg:p-1.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
                {navItems.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`flex items-center gap-1.5 px-3 py-1.5 lg:px-4 lg:py-2 rounded-xl text-xs lg:text-sm font-bold transition-all duration-200 whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-slate-700/50'
                      }`}
                    >
                      <Icon size={16} strokeWidth={active ? 2.5 : 2} className="lg:w-4.5 lg:h-4.5 shrink-0" />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </div>

              {/* Account Dropdown Pill */}
              <AccountMenu />

              {/* Theme Toggle Button */}
              <ThemeToggle />
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
