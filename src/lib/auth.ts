import crypto from 'crypto';
import { cookies } from 'next/headers';

export const AUTH_COOKIE_NAME = 'learn_auth_session';
export const OAUTH_STATE_COOKIE_NAME = 'learn_oauth_state';
export const GUEST_COOKIE_NAME = 'learn_guest_session';

const AUTH_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 90; // 90 days
const OAUTH_STATE_TTL_MS = 1000 * 60 * 10; // 10 minutes

export interface AuthSessionPayload {
  userId: number;
  email: string;
  name: string;
  avatarUrl?: string | null;
  googleId: string;
  provider: 'google';
  iat: number;
  exp: number;
}

export type OAuthMode = 'login' | 'link' | 'fresh';

export interface OAuthStatePayload {
  nonce: string;
  mode: OAuthMode;
  next: string;
  iat: number;
  exp: number;
}

function getAuthSecret(): string {
  const configured =
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();
  if (configured) return configured;

  const fallbackSeed =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'learn-eng-local-dev-secret';
  return crypto
    .createHash('sha256')
    .update(`${fallbackSeed}:learn-eng-auth-v1`)
    .digest('hex');
}

function signBase64Payload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function signToken<T extends object>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signBase64Payload(encoded);
  return `${encoded}.${signature}`;
}

export function verifyToken<T extends { exp?: number }>(token: string | undefined): T | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signBase64Payload(encoded);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    if (typeof parsed.exp === 'number' && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createAuthSessionToken(
  data: Omit<AuthSessionPayload, 'iat' | 'exp'>
): string {
  const now = Date.now();
  return signToken<AuthSessionPayload>({
    ...data,
    iat: now,
    exp: now + AUTH_SESSION_TTL_MS,
  });
}

export function createOAuthStateToken(mode: OAuthMode, next: string): string {
  const now = Date.now();
  return signToken<OAuthStatePayload>({
    nonce: crypto.randomUUID(),
    mode,
    next: sanitizeRedirectPath(next),
    iat: now,
    exp: now + OAUTH_STATE_TTL_MS,
  });
}

export async function getAuthSession(): Promise<AuthSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    const payload = verifyToken<AuthSessionPayload>(raw);
    if (!payload || !payload.userId || !payload.email) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: AUTH_SESSION_TTL_MS / 1000,
  };
}

export function sanitizeRedirectPath(nextPath: string | null | undefined): string {
  if (!nextPath) return '/';
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/';
  }
  return trimmed;
}

export function getRequestOrigin(req: Request): string {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const url = new URL(req.url);

  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();

  if (forwardedHost) {
    const proto = forwardedProto || (forwardedHost.startsWith('localhost') ? 'http' : 'https');
    return `${proto}://${forwardedHost}`;
  }

  if (configuredUrl && !url.hostname.includes('localhost') && !url.hostname.includes('127.0.0.1')) {
    return configuredUrl.replace(/\/+$/, '');
  }

  return url.origin;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
    process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

let cachedSupabaseGoogleCheck: { value: boolean; expiresAt: number } | null = null;

export async function isSupabaseGoogleAuthEnabled(): Promise<boolean> {
  if (cachedSupabaseGoogleCheck && Date.now() < cachedSupabaseGoogleCheck.expiresAt) {
    return cachedSupabaseGoogleCheck.value;
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://gghrobrmecbalfjrwlkb.supabase.co';
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'sb_publishable_v7ZykRJZ-NTwFTr4dc_kEg_yZ9TZkZo';

  if (!supabaseUrl || !supabaseKey) return false;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseKey },
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);

    if (!res.ok) return false;
    const settings = await res.json();
    const enabled = Boolean(settings?.external?.google);
    cachedSupabaseGoogleCheck = {
      value: enabled,
      expiresAt: Date.now() + 30_000,
    };
    return enabled;
  } catch {
    return false;
  }
}

export function getGoogleSessionToken(email: string): string {
  return `google:${email.trim().toLowerCase()}`;
}
