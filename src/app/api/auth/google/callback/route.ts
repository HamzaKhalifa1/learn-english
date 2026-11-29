import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  AUTH_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
  OAuthStatePayload,
  createAuthSessionToken,
  getAuthCookieOptions,
  getRequestOrigin,
  isGoogleOAuthConfigured,
  sanitizeRedirectPath,
  verifyToken,
} from '@/lib/auth';
import { findOrCreateGoogleUser } from '@/lib/db';
import { getGuestCookieUserId } from '@/lib/session';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = getRequestOrigin(req);
  const errorParam = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');

  const clearStateAndRedirect = (destUrl: URL) => {
    const res = NextResponse.redirect(destUrl);
    res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    return res;
  };

  if (errorParam) {
    const errRedirect = new URL('/login', origin);
    errRedirect.searchParams.set('error', errorParam === 'access_denied' ? 'cancelled' : errorParam);
    return clearStateAndRedirect(errRedirect);
  }

  if (!isGoogleOAuthConfigured()) {
    const errRedirect = new URL('/login', origin);
    errRedirect.searchParams.set('error', 'google_not_configured');
    return clearStateAndRedirect(errRedirect);
  }

  const cookieStore = await cookies();
  const savedStateCookie = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;
  const verifiedState = verifyToken<OAuthStatePayload>(returnedState || undefined);

  if (
    !code ||
    !returnedState ||
    !savedStateCookie ||
    returnedState !== savedStateCookie ||
    !verifiedState
  ) {
    const errRedirect = new URL('/login', origin);
    errRedirect.searchParams.set('error', 'invalid_state');
    return clearStateAndRedirect(errRedirect);
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => '');
      console.error('Google token exchange failed:', errText);
      const errRedirect = new URL('/login', origin);
      errRedirect.searchParams.set('error', 'token_exchange_failed');
      return clearStateAndRedirect(errRedirect);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      const errRedirect = new URL('/login', origin);
      errRedirect.searchParams.set('error', 'token_missing');
      return clearStateAndRedirect(errRedirect);
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      const errRedirect = new URL('/login', origin);
      errRedirect.searchParams.set('error', 'profile_fetch_failed');
      return clearStateAndRedirect(errRedirect);
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || profile.email_verified === false) {
      const errRedirect = new URL('/login', origin);
      errRedirect.searchParams.set('error', 'email_unverified');
      return clearStateAndRedirect(errRedirect);
    }

    const currentGuestUserId = await getGuestCookieUserId();
    const user = await findOrCreateGoogleUser({
      email: profile.email,
      name: profile.name || profile.email.split('@')[0],
      avatarUrl: profile.picture || null,
      googleId: profile.sub,
      currentGuestUserId,
      mode: verifiedState.mode,
    });

    const authToken = createAuthSessionToken({
      userId: user.id,
      email: profile.email.trim().toLowerCase(),
      name: user.name,
      avatarUrl: profile.picture || user.avatar_url || null,
      googleId: profile.sub,
      provider: 'google',
    });

    const targetPath = sanitizeRedirectPath(verifiedState.next);
    const successRedirect = new URL(targetPath, origin);
    if (verifiedState.mode === 'link') {
      successRedirect.searchParams.set('linked', '1');
    }

    const response = NextResponse.redirect(successRedirect, { status: 302 });
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    response.cookies.set(AUTH_COOKIE_NAME, authToken, getAuthCookieOptions());
    response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    return response;
  } catch (e) {
    console.error('Google OAuth callback error:', e);
    const errRedirect = new URL('/login', origin);
    errRedirect.searchParams.set('error', 'oauth_callback_error');
    return clearStateAndRedirect(errRedirect);
  }
}
