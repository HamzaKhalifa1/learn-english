import { NextResponse } from 'next/server';
import {
  OAUTH_STATE_COOKIE_NAME,
  OAuthMode,
  createOAuthStateToken,
  getRequestOrigin,
  isGoogleOAuthConfigured,
  isSupabaseGoogleAuthEnabled,
  sanitizeRedirectPath,
} from '@/lib/auth';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawMode = url.searchParams.get('mode');
  const mode: OAuthMode =
    rawMode === 'link' || rawMode === 'fresh' ? rawMode : 'login';
  const next = sanitizeRedirectPath(url.searchParams.get('next'));
  const origin = getRequestOrigin(req);

  if (isGoogleOAuthConfigured()) {
    const clientId = process.env.GOOGLE_CLIENT_ID!.trim();
    const redirectUri = `${origin}/api/auth/google/callback`;
    const state = createOAuthStateToken(mode, next);

    const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    googleAuthUrl.searchParams.set('client_id', clientId);
    googleAuthUrl.searchParams.set('redirect_uri', redirectUri);
    googleAuthUrl.searchParams.set('response_type', 'code');
    googleAuthUrl.searchParams.set('scope', 'openid email profile');
    googleAuthUrl.searchParams.set('access_type', 'online');
    googleAuthUrl.searchParams.set('prompt', 'select_account');
    googleAuthUrl.searchParams.set('state', state);

    const response = NextResponse.redirect(googleAuthUrl);
    response.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 600,
    });
    return response;
  }

  const supabaseGoogleEnabled = await isSupabaseGoogleAuthEnabled();
  if (supabaseGoogleEnabled) {
    // Browser-initiated Supabase PKCE flow avoids server/client verifier mismatch
    const clientRedirect = new URL('/login', origin);
    clientRedirect.searchParams.set('trigger', 'supabase-google');
    clientRedirect.searchParams.set('mode', mode);
    clientRedirect.searchParams.set('next', next);
    return NextResponse.redirect(clientRedirect);
  }

  const setupRedirect = new URL('/login', origin);
  setupRedirect.searchParams.set('error', 'google_not_configured');
  setupRedirect.searchParams.set('mode', mode);
  setupRedirect.searchParams.set('next', next);
  return NextResponse.redirect(setupRedirect);
}
