import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { AUTH_COOKIE_NAME, GUEST_COOKIE_NAME } from '@/lib/auth';
import { getOrCreateGuestOnlyUser } from '@/lib/session';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const fresh = Boolean(body?.fresh);

    const cookieStore = await cookies();
    let guestToken = cookieStore.get(GUEST_COOKIE_NAME)?.value;
    const needsNewToken = fresh || !guestToken;

    if (needsNewToken) {
      guestToken = `gst_${crypto.randomUUID().replace(/-/g, '')}`;
    }

    const response = NextResponse.json({ success: true });
    response.cookies.delete(AUTH_COOKIE_NAME);

    if (needsNewToken && guestToken) {
      response.cookies.set(GUEST_COOKIE_NAME, guestToken, {
        maxAge: 60 * 60 * 24 * 365,
        path: '/',
        sameSite: 'lax',
        httpOnly: false,
      });
    }

    response.cookies.set('learn_guest_chosen', '1', {
      maxAge: 60 * 60 * 24 * 365,
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
    });

    // Warm/ensure guest DB row if not starting fresh asynchronously after cookie is set
    if (!fresh) {
      await getOrCreateGuestOnlyUser().catch(() => {});
    }

    return response;
  } catch (e) {
    return NextResponse.json(
      { success: false, error: String(e) },
      { status: 500 }
    );
  }
}
