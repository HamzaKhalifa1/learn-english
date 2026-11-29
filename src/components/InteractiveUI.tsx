'use client';
import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionTemplate,
} from 'framer-motion';
import Link from 'next/link';
import Navbar from '@/components/Navbar';

/* ═══════════════ Deterministic Particles (SSR-Safe) ═══════════════ */
const PARTICLES = [
  { id: 0, x: 10, y: 16, size: 3.5, dur: 12, delay: 0.2, opacity: 0.28 },
  { id: 1, x: 24, y: 74, size: 2.5, dur: 15, delay: 1.5, opacity: 0.2 },
  { id: 2, x: 38, y: 28, size: 4, dur: 11, delay: 0.8, opacity: 0.24 },
  { id: 3, x: 52, y: 62, size: 3, dur: 14, delay: 2.1, opacity: 0.22 },
  { id: 4, x: 68, y: 18, size: 4.5, dur: 16, delay: 0.5, opacity: 0.3 },
  { id: 5, x: 82, y: 44, size: 2.5, dur: 13, delay: 1.8, opacity: 0.18 },
  { id: 6, x: 91, y: 78, size: 3.5, dur: 17, delay: 0.9, opacity: 0.26 },
  { id: 7, x: 14, y: 52, size: 3, dur: 14, delay: 2.7, opacity: 0.22 },
  { id: 8, x: 45, y: 86, size: 4, dur: 12, delay: 1.1, opacity: 0.24 },
  { id: 9, x: 75, y: 68, size: 3, dur: 15, delay: 0.3, opacity: 0.21 },
  { id: 10, x: 61, y: 34, size: 2.5, dur: 11, delay: 2.4, opacity: 0.19 },
  { id: 11, x: 31, y: 46, size: 3.5, dur: 16, delay: 1.3, opacity: 0.23 },
];

/* ═══════════════ Counting Animated Number ═══════════════ */
/** Animates smoothly from 0 to target using crisp en-US numerals. */
export function CountUp({
  target,
  duration = 0.95,
  className,
}: {
  target: number;
  duration?: number;
  className?: string;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (target === 0) {
      setCount(0);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return <span className={className}>{count.toLocaleString('en-US')}</span>;
}

/* ═══════════════ Ambient Floating Particles (Parallax) ═══════════════ */
export function FloatingParticles({
  parallaxX,
  parallaxY,
}: {
  parallaxX: ReturnType<typeof useSpring>;
  parallaxY: ReturnType<typeof useSpring>;
}) {
  const shiftX = useTransform(parallaxX, [-1, 1], [-18, 18]);
  const shiftY = useTransform(parallaxY, [-1, 1], [-18, 18]);

  return (
    <motion.div
      style={{ x: shiftX, y: shiftY }}
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
      aria-hidden
    >
      {PARTICLES.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-indigo-500/65 dark:bg-indigo-300"
          style={{
            width: p.size,
            height: p.size,
            left: `${p.x}%`,
            top: `${p.y}%`,
          }}
          animate={{
            y: [0, -28, 0],
            opacity: [p.opacity * 0.45, p.opacity, p.opacity * 0.45],
            scale: [0.85, 1.2, 0.85],
          }}
          transition={{
            duration: p.dur,
            repeat: Infinity,
            delay: p.delay,
            ease: 'easeInOut',
          }}
        />
      ))}
    </motion.div>
  );
}

/* ═══════════════ Cursor-Reactive Page Shell ═══════════════ */
/** Wraps a page with pointer-tracking cursor aurora, parallax particles, and optional Navbar. */
export function InteractivePageShell({
  children,
  showNavbar = true,
  className = 'min-h-screen pb-28 pt-0 md:pt-24 bg-[#f8fafc] dark:bg-[#0b0f19] page-ambient flex flex-col items-center relative',
}: {
  children: React.ReactNode;
  showNavbar?: boolean;
  className?: string;
}) {
  const normMouseX = useMotionValue(0);
  const normMouseY = useMotionValue(0);
  const smoothNormX = useSpring(normMouseX, { stiffness: 70, damping: 20 });
  const smoothNormY = useSpring(normMouseY, { stiffness: 70, damping: 20 });

  const cursorX = useMotionValue(-500);
  const cursorY = useMotionValue(-500);
  const smoothCursorX = useSpring(cursorX, { stiffness: 120, damping: 22 });
  const smoothCursorY = useSpring(cursorY, { stiffness: 120, damping: 22 });
  const [pointerActive, setPointerActive] = useState(false);

  const pageAura = useMotionTemplate`radial-gradient(560px circle at ${smoothCursorX}px ${smoothCursorY}px, rgba(99, 102, 241, 0.11), transparent 70%)`;

  const handleGlobalPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse') return;
      setPointerActive(true);
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      normMouseX.set(nx);
      normMouseY.set(ny);
    },
    [cursorX, cursorY, normMouseX, normMouseY]
  );

  return (
    <div
      onPointerMove={handleGlobalPointerMove}
      onPointerLeave={() => setPointerActive(false)}
      className={className}
    >
      <motion.div
        aria-hidden
        className="fixed inset-0 pointer-events-none z-0 transition-opacity duration-500"
        style={{
          opacity: pointerActive ? 1 : 0,
          background: pageAura,
        }}
      />
      <FloatingParticles parallaxX={smoothNormX} parallaxY={smoothNormY} />
      {showNavbar && <Navbar />}
      {children}
    </div>
  );
}

/* ═══════════════ Spotlight + 3D Tilt Interactive Card ═══════════════ */
export interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  borderGlowColor?: string;
  tiltIntensity?: number;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  fullHeight?: boolean;
}

/** Interactive card featuring cursor-tracking border glow, surface spotlight, and subtle 3D tilt. */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(99, 102, 241, 0.16)',
  borderGlowColor = 'rgba(129, 140, 248, 0.6)',
  tiltIntensity = 6,
  href,
  onClick,
  disabled = false,
  fullHeight = false,
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const smoothX = useSpring(mouseX, { stiffness: 280, damping: 26 });
  const smoothY = useSpring(mouseY, { stiffness: 280, damping: 26 });

  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springRotateX = useSpring(rotateX, { stiffness: 220, damping: 22 });
  const springRotateY = useSpring(rotateY, { stiffness: 220, damping: 22 });

  const surfaceGlow = useMotionTemplate`radial-gradient(280px circle at ${smoothX}px ${smoothY}px, ${spotlightColor}, transparent 72%)`;
  const borderGlow = useMotionTemplate`radial-gradient(210px circle at ${smoothX}px ${smoothY}px, ${borderGlowColor}, transparent 70%)`;

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      mouseX.set(px);
      mouseY.set(py);

      if (tiltIntensity > 0) {
        const nx = px / rect.width - 0.5;
        const ny = py / rect.height - 0.5;
        rotateX.set(-ny * tiltIntensity);
        rotateY.set(nx * tiltIntensity);
      }
    },
    [disabled, mouseX, mouseY, rotateX, rotateY, tiltIntensity]
  );

  const handleMouseEnter = useCallback(() => {
    if (!disabled) setHovered(true);
  }, [disabled]);

  const handleMouseLeave = useCallback(() => {
    setHovered(false);
    rotateX.set(0);
    rotateY.set(0);
  }, [rotateX, rotateY]);

  const innerContent = (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={disabled ? undefined : onClick}
      onKeyDown={
        !href && onClick && !disabled
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      role={!href && onClick ? 'button' : undefined}
      tabIndex={!href && onClick ? (disabled ? -1 : 0) : undefined}
      whileHover={disabled ? undefined : { y: -3.5, scale: 1.012 }}
      whileTap={disabled || (!href && !onClick) ? undefined : { scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      style={
        disabled
          ? undefined
          : {
              rotateX: springRotateX,
              rotateY: springRotateY,
              transformPerspective: 950,
            }
      }
      className={`relative overflow-hidden ${fullHeight ? 'h-full' : ''} will-change-transform ${className}`}
    >
      {!disabled && (
        <>
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] p-[1.5px] z-20 transition-opacity duration-300"
            style={{
              opacity: hovered ? 1 : 0,
              background: borderGlow,
              WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
            }}
          />

          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] z-10 transition-opacity duration-300"
            style={{
              opacity: hovered ? 1 : 0,
              background: surfaceGlow,
            }}
          />
        </>
      )}

      <div className={`relative z-10 ${fullHeight ? 'h-full' : ''}`}>{children}</div>
    </motion.div>
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={`block ${fullHeight ? 'h-full' : ''} focus:outline-none`}>
        {innerContent}
      </Link>
    );
  }

  return innerContent;
}

/* ═══════════════ 3D Interactive Hero Card ═══════════════ */
/** Hero banner with 3D perspective tilt, glowing border spotlight, and inner depth parallax orbs. */
export function Hero3DCard({
  children,
  className = 'relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 dark:from-[#131b34] dark:via-[#161c38] dark:to-[#0f1426] border border-indigo-400/30 dark:border-indigo-500/25 p-5 sm:p-7 text-white shadow-2xl shadow-indigo-500/20 will-change-transform',
  surfaceGlowColor = 'rgba(165, 180, 252, 0.25)',
  borderGlowColor = 'rgba(255, 255, 255, 0.55)',
  delay = 0.05,
}: {
  children: React.ReactNode;
  className?: string;
  surfaceGlowColor?: string;
  borderGlowColor?: string;
  delay?: number;
}) {
  const heroRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothMX = useSpring(mouseX, { stiffness: 200, damping: 22 });
  const smoothMY = useSpring(mouseY, { stiffness: 200, damping: 22 });

  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springRX = useSpring(rotateX, { stiffness: 180, damping: 20 });
  const springRY = useSpring(rotateY, { stiffness: 180, damping: 20 });

  const innerOffsetX = useTransform(springRY, [-6, 6], [-10, 10]);
  const innerOffsetY = useTransform(springRX, [-6, 6], [10, -10]);

  const surfaceGlow = useMotionTemplate`radial-gradient(380px circle at ${smoothMX}px ${smoothMY}px, ${surfaceGlowColor}, transparent 70%)`;
  const borderGlow = useMotionTemplate`radial-gradient(280px circle at ${smoothMX}px ${smoothMY}px, ${borderGlowColor}, transparent 70%)`;

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!heroRef.current) return;
      const rect = heroRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      mouseX.set(px);
      mouseY.set(py);
      const nx = px / rect.width - 0.5;
      const ny = py / rect.height - 0.5;
      rotateX.set(-ny * 6.5);
      rotateY.set(nx * 6.5);
    },
    [mouseX, mouseY, rotateX, rotateY]
  );

  const handleMouseLeave = useCallback(() => {
    setHovered(false);
    rotateX.set(0);
    rotateY.set(0);
  }, [rotateX, rotateY]);

  return (
    <motion.div
      ref={heroRef}
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay, ease: [0.16, 1, 0.3, 1] }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateX: springRX,
        rotateY: springRY,
        transformPerspective: 1100,
      }}
      className={className}
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] p-[1.5px] z-20 transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background: borderGlow,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-[2] transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background: surfaceGlow,
        }}
      />

      {/* Parallax Ambient Orbs */}
      <motion.div
        style={{ x: innerOffsetX, y: innerOffsetY }}
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-12 -left-12 w-60 h-60 bg-white/10 dark:bg-indigo-500/25 rounded-full blur-3xl pointer-events-none"
      />
      <motion.div
        style={{ x: innerOffsetX, y: innerOffsetY }}
        animate={{ scale: [1.05, 0.95, 1.05] }}
        transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-14 -right-14 w-64 h-64 bg-purple-400/20 dark:bg-purple-500/25 rounded-full blur-3xl pointer-events-none"
      />

      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

/* ═══════════════ Magnetic CTA Button ═══════════════ */
/** Primary call-to-action button that subtly pulls toward the cursor with an internal spotlight. */
export function MagneticButton({
  href,
  onClick,
  children,
  className = 'group relative w-full bg-gradient-to-r from-indigo-500 via-purple-600 to-pink-500 hover:brightness-110 text-white py-3.5 sm:py-4 px-6 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/35 hover:shadow-xl hover:shadow-pink-500/30 transition-all btn-shimmer cursor-pointer overflow-hidden',
  wrapperClassName = 'flex-1',
  disabled = false,
}: {
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  wrapperClassName?: string;
  disabled?: boolean;
}) {
  const btnRef = useRef<HTMLDivElement>(null);
  const pullX = useMotionValue(0);
  const pullY = useMotionValue(0);
  const springPullX = useSpring(pullX, { stiffness: 260, damping: 18 });
  const springPullY = useSpring(pullY, { stiffness: 260, damping: 18 });

  const spotX = useMotionValue(0);
  const spotY = useMotionValue(0);
  const [active, setActive] = useState(false);

  const spotBg = useMotionTemplate`radial-gradient(130px circle at ${spotX}px ${spotY}px, rgba(255,255,255,0.3), transparent 70%)`;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    spotX.set(px);
    spotY.set(py);
    pullX.set(((px / rect.width) - 0.5) * 10);
    pullY.set(((py / rect.height) - 0.5) * 7);
  };

  const handleLeave = () => {
    setActive(false);
    pullX.set(0);
    pullY.set(0);
  };

  const content = (
    <>
      {!disabled && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{ opacity: active ? 1 : 0, background: spotBg }}
        />
      )}
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </>
  );

  return (
    <motion.div
      ref={btnRef}
      onMouseMove={handleMove}
      onMouseEnter={() => !disabled && setActive(true)}
      onMouseLeave={handleLeave}
      style={disabled ? undefined : { x: springPullX, y: springPullY }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={wrapperClassName}
    >
      {href ? (
        <Link href={href} className={className}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={onClick} disabled={disabled} className={className}>
          {content}
        </button>
      )}
    </motion.div>
  );
}

/* ═══════════════ Shared Stagger Animation Variants ═══════════════ */
export const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
  },
};
