import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  AUTH_COOKIE_NAME,
  GUEST_COOKIE_NAME,
  createAuthSessionToken,
  getAuthCookieOptions,
  getRequestOrigin,
  isGoogleOAuthConfigured,
  isSupabaseGoogleAuthEnabled,
} from '@/lib/auth';
import {
  getAccountExportData,
  getStats,
  updateUserDisplayName,
  deleteAccount,
} from '@/lib/db';
import { getCurrentSessionInfo } from '@/lib/session';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const shouldExport = url.searchParams.get('export') === '1';
    const session = await getCurrentSessionInfo();

    if (shouldExport) {
      const exportData = await getAccountExportData(session.user.id);
      return NextResponse.json(
        { success: true, data: exportData },
        {
          headers: {
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    const stats = await getStats(session.user.id);
    const googleConfigured = isGoogleOAuthConfigured();
    const supabaseGoogleEnabled = googleConfigured
      ? false
      : await isSupabaseGoogleAuthEnabled();
    const origin = getRequestOrigin(req);

    return NextResponse.json(
      {
        success: true,
        data: {
          user: session.user,
          stats,
          isAuthenticated: session.isAuthenticated,
          isGuest: session.isGuest,
          providerMode: googleConfigured
            ? 'direct'
            : supabaseGoogleEnabled
              ? 'supabase'
              : 'unconfigured',
          callbackUrl: `${origin}/api/auth/google/callback`,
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

export async function DELETE() {
  try {
    const session = await getCurrentSessionInfo();

    // Only authenticated (non-guest) users can permanently delete their account
    if (session.isGuest || !session.isAuthenticated) {
      return NextResponse.json(
        { success: false, error: 'لا يمكن حذف حساب ضيف.' },
        { status: 403 }
      );
    }

    await deleteAccount(session.user.id);

    // Clear auth cookies and rotate guest token atomically so no stale session remains
    const freshGuestToken = `gst_${crypto.randomUUID().replace(/-/g, '')}`;
    const response = NextResponse.json(
      { success: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    response.cookies.delete(AUTH_COOKIE_NAME);
    response.cookies.delete('learn_guest_chosen');
    response.cookies.set(GUEST_COOKIE_NAME, freshGuestToken, {
      maxAge: 60 * 60 * 24 * 365,
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
    });
    return response;
  } catch (e) {
    return NextResponse.json(
      { success: false, error: String(e) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';

    if (rawName.length < 2 || rawName.length > 50) {
      return NextResponse.json(
        { success: false, error: 'يجب أن يكون الاسم بين حرفين و 50 حرفاً.' },
        { status: 400 }
      );
    }

    const session = await getCurrentSessionInfo();
    const updatedUser = await updateUserDisplayName(session.user.id, rawName);

    const response = NextResponse.json({
      success: true,
      data: {
        ...updatedUser,
        email: updatedUser?.email || session.user.email || null,
        avatar_url: updatedUser?.avatar_url || session.user.avatar_url || null,
        auth_provider: session.isAuthenticated ? 'google' : 'guest',
      },
    });

    // Keep signed auth cookie synced with updated display name
    if (session.authSession && updatedUser) {
      const refreshedToken = createAuthSessionToken({
        userId: session.authSession.userId,
        email: session.authSession.email,
        name: updatedUser.name,
        avatarUrl: session.authSession.avatarUrl,
        googleId: session.authSession.googleId,
        provider: 'google',
      });
      response.cookies.set(AUTH_COOKIE_NAME, refreshedToken, getAuthCookieOptions());
    }

    return response;
  } catch (e) {
    return NextResponse.json(
      { success: false, error: String(e) },
      { status: 500 }
    );
  }
}
