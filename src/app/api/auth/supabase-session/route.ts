import { NextResponse } from 'next/server';
import {
  AUTH_COOKIE_NAME,
  OAuthMode,
  createAuthSessionToken,
  getAuthCookieOptions,
  sanitizeRedirectPath,
} from '@/lib/auth';
import { findOrCreateGoogleUser } from '@/lib/db';
import { getGuestCookieUserId } from '@/lib/session';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function POST(req: Request) {
  try {
    if (!isSupabaseConfigured || !supabase) {
      return NextResponse.json(
        { success: false, error: 'Supabase is not configured' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const accessToken = body.accessToken as string | undefined;
    const rawMode = body.mode as string | undefined;
    const mode: OAuthMode =
      rawMode === 'link' || rawMode === 'fresh' ? rawMode : 'login';
    const next = sanitizeRedirectPath(body.next);

    if (!accessToken) {
      return NextResponse.json(
        { success: false, error: 'Missing Supabase access token' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data?.user?.email) {
      return NextResponse.json(
        { success: false, error: error?.message || 'Invalid Supabase user session' },
        { status: 401 }
      );
    }

    const supaUser = data.user;
    const email = supaUser.email!.trim().toLowerCase();
    const meta = (supaUser.user_metadata || {}) as Record<string, any>;
    const displayName =
      meta.full_name || meta.name || email.split('@')[0] || 'متعلم';
    const avatarUrl = meta.avatar_url || meta.picture || null;
    const googleId = meta.provider_id || meta.sub || supaUser.id;

    const currentGuestUserId = await getGuestCookieUserId();
    const appUser = await findOrCreateGoogleUser({
      email,
      name: displayName,
      avatarUrl,
      googleId: String(googleId),
      currentGuestUserId,
      mode,
    });

    const authToken = createAuthSessionToken({
      userId: appUser.id,
      email,
      name: appUser.name,
      avatarUrl: avatarUrl || appUser.avatar_url || null,
      googleId: String(googleId),
      provider: 'google',
    });

    const response = NextResponse.json({
      success: true,
      data: {
        user: appUser,
        redirectTo: next,
      },
    });
    response.cookies.set(AUTH_COOKIE_NAME, authToken, getAuthCookieOptions());
    return response;
  } catch (e) {
    return NextResponse.json(
      { success: false, error: String(e) },
      { status: 500 }
    );
  }
}
