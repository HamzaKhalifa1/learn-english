import { NextResponse } from 'next/server';
import {
  getRequestOrigin,
  isGoogleOAuthConfigured,
  isSupabaseGoogleAuthEnabled,
} from '@/lib/auth';
import { getCurrentSessionInfo } from '@/lib/session';

export async function GET(req: Request) {
  try {
    const origin = getRequestOrigin(req);
    const googleConfigured = isGoogleOAuthConfigured();
    const supabaseGoogleEnabled = googleConfigured
      ? false
      : await isSupabaseGoogleAuthEnabled();

    const providerMode = googleConfigured
      ? 'direct'
      : supabaseGoogleEnabled
        ? 'supabase'
        : 'unconfigured';

    const session = await getCurrentSessionInfo();

    return NextResponse.json(
      {
        success: true,
        data: {
          googleConfigured,
          supabaseGoogleEnabled,
          providerMode,
          callbackUrl: `${origin}/api/auth/google/callback`,
          supabaseCallbackUrl: `${origin}/auth/callback`,
          isAuthenticated: session.isAuthenticated,
          isGuest: session.isGuest,
          user: session.user,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    );
  } catch (e) {
    return NextResponse.json(
      { success: false, error: String(e) },
      { status: 500 }
    );
  }
}
