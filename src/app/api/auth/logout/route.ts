import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, GUEST_COOKIE_NAME } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const rotateGuest = body?.rotateGuest !== false;

    const response = NextResponse.json({ success: true });
    response.cookies.delete(AUTH_COOKIE_NAME);
    response.cookies.delete('learn_guest_chosen');

    // Rotate guest token on explicit sign-out so a shared device starts fresh
    if (rotateGuest) {
      const freshGuestToken = `gst_${crypto.randomUUID().replace(/-/g, '')}`;
      response.cookies.set(GUEST_COOKIE_NAME, freshGuestToken, {
        maxAge: 60 * 60 * 24 * 365,
        path: '/',
        sameSite: 'lax',
        httpOnly: false,
      });
    }

    return response;
  } catch (e) {
    return NextResponse.json(
      { success: false, error: String(e) },
      { status: 500 }
    );
  }
}
