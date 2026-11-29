import { cookies } from 'next/headers';
import { getDb, getUser, findOrCreateGoogleUser, User } from './db';
import { supabase, isSupabaseConfigured } from './supabase';
import { AUTH_COOKIE_NAME, GUEST_COOKIE_NAME, AuthSessionPayload, getAuthSession, getGoogleSessionToken } from './auth';

export { AUTH_COOKIE_NAME, GUEST_COOKIE_NAME };

export interface SessionContext {
  user: User;
  isGuest: boolean;
  isAuthenticated: boolean;
  authSession: AuthSessionPayload | null;
}

/** Looks up or lazily creates the visitor's Guest account from the guest cookie. */
export async function getOrCreateGuestOnlyUser(): Promise<User> {
  let token: string | undefined;

  try {
    const cookieStore = await cookies();
    token = cookieStore.get(GUEST_COOKIE_NAME)?.value;
  } catch {
    // Outside request context
  }

  // 1. Supabase Mode (Vercel / Cloud)
  if (isSupabaseConfigured && supabase) {
    if (token) {
      const { data: existing } = await supabase
        .from('app_users')
        .select('*')
        .eq('session_token', token)
        .maybeSingle();

      if (existing) {
        return existing as User;
      }

      // Create new guest user in Supabase
      const { data: created } = await supabase
        .from('app_users')
        .insert({
          name: 'متعلم',
          level: 'A1',
          xp: 0,
          streak: 0,
          placement_completed: 0,
          session_token: token,
        })
        .select()
        .single();

      if (created) return created as User;
    }

    // Default user fallback in Supabase
    const { data: user1 } = await supabase
      .from('app_users')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (user1) return user1 as User;

    const { data: created1 } = await supabase
      .from('app_users')
      .upsert({ id: 1, name: 'متعلم', level: 'A1', xp: 0, streak: 0, placement_completed: 0 })
      .select()
      .single();

    return (created1 || {
      id: 1,
      name: 'متعلم',
      level: 'A1',
      xp: 0,
      streak: 0,
      placement_completed: 0,
      auth_provider: 'guest',
      created_at: new Date().toISOString(),
    }) as User;
  }

  // 2. Local SQLite Mode
  const db = getDb();
  if (token) {
    const existing = db
      .prepare('SELECT * FROM users WHERE session_token = ?')
      .get(token) as User | undefined;
    if (existing) return existing;

    try {
      const res = db
        .prepare(
          `INSERT INTO users (name, level, xp, streak, placement_completed, session_token, auth_provider)
           VALUES ('متعلم', 'A1', 0, 0, 0, ?, 'guest')`
        )
        .run(token);
      return db
        .prepare('SELECT * FROM users WHERE id = ?')
        .get(Number(res.lastInsertRowid)) as User;
    } catch {
      const retry = db
        .prepare('SELECT * FROM users WHERE session_token = ?')
        .get(token) as User | undefined;
      if (retry) return retry;
    }
  }

  const user1 = db.prepare('SELECT * FROM users WHERE id = 1').get() as User | undefined;
  if (user1) return user1;

  db.prepare(
    `INSERT INTO users (id, name, level, xp, streak, placement_completed, auth_provider)
     VALUES (1, 'متعلم', 'A1', 0, 0, 0, 'guest')`
  ).run();
  return db.prepare('SELECT * FROM users WHERE id = 1').get() as User;
}

/** Reads only the unlinked guest user ID matching the current guest cookie, if any. */
export async function getGuestCookieUserId(): Promise<number | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(GUEST_COOKIE_NAME)?.value;
    if (!token || token.startsWith('google:')) return null;

    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('app_users')
        .select('id, session_token')
        .eq('session_token', token)
        .maybeSingle();
      return data?.id ?? null;
    }

    const row = getDb()
      .prepare('SELECT id FROM users WHERE session_token = ?')
      .get(token) as { id: number } | undefined;
    return row?.id ?? null;
  } catch {
    return null;
  }
}

/** Resolves the active session: authenticated Google account first, else Guest account. */
export async function getCurrentSessionInfo(): Promise<SessionContext> {
  const authSession = await getAuthSession();

  if (authSession) {
    let user = await getUser(authSession.userId);

    if (!user && isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('app_users')
        .select('*')
        .eq('session_token', getGoogleSessionToken(authSession.email))
        .maybeSingle();
      if (data) user = data as User;
    }

    if (!user) {
      user = await findOrCreateGoogleUser({
        email: authSession.email,
        name: authSession.name,
        avatarUrl: authSession.avatarUrl,
        googleId: authSession.googleId,
        mode: 'fresh',
      });
    }

    const enrichedUser: User = {
      ...user,
      email: user.email || authSession.email,
      avatar_url: user.avatar_url || authSession.avatarUrl || null,
      google_id: user.google_id || authSession.googleId,
      auth_provider: 'google',
    };

    return {
      user: enrichedUser,
      isGuest: false,
      isAuthenticated: true,
      authSession,
    };
  }

  const guestUser = await getOrCreateGuestOnlyUser();
  return {
    user: {
      ...guestUser,
      auth_provider: guestUser.session_token?.startsWith('google:') ? 'google' : (guestUser.auth_provider || 'guest'),
    },
    isGuest: !guestUser.session_token?.startsWith('google:') && guestUser.auth_provider !== 'google',
    isAuthenticated: Boolean(guestUser.session_token?.startsWith('google:') || guestUser.auth_provider === 'google'),
    authSession: null,
  };
}

/**
 * Retrieves the active user (Google authenticated user if signed in, otherwise Guest User).
 * Maintains full backward compatibility across API routes.
 */
export async function getOrCreateGuestUser(): Promise<User> {
  const { user } = await getCurrentSessionInfo();
  return user;
}

export async function getCurrentUserId(): Promise<number> {
  const { user } = await getCurrentSessionInfo();
  return user.id;
}

export async function getGuestUserId(): Promise<number> {
  return getCurrentUserId();
}
