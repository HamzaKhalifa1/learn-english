import { NextResponse } from 'next/server';
import { addXP, updateUserLevel, resetPlacement } from '@/lib/db';
import { getCurrentSessionInfo, getGuestUserId } from '@/lib/session';

export async function GET() {
  try {
    const { user, isAuthenticated, isGuest } = await getCurrentSessionInfo();
    return NextResponse.json(
      {
        success: true,
        data: user,
        auth: {
          isAuthenticated,
          isGuest,
          provider: user.auth_provider || (isGuest ? 'guest' : 'google'),
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    );
  } catch (e) {
    return NextResponse.json({ success: false, error: String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = await getGuestUserId();
    const body = await req.json();

    // Add XP
    if (body.xp) await addXP(body.xp, userId);

    // Update user level upon graduation
    if (body.action === 'update-level' && body.level) {
      await updateUserLevel(body.level, userId);
      return NextResponse.json({ success: true, level: body.level });
    }

    // Reset placement test — allows re-taking the test
    if (body.action === 'reset-placement') {
      await resetPlacement(userId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ success: false, error: String(e) }, { status: 500 });
  }
}
