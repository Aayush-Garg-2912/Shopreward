import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    await requireAdminSession();
    const { token } = await params;
    const db = await getDb();
    const session = await db.getScratchSessionByToken(token);

    if (!session) {
      return NextResponse.json({ success: false, error: 'Session not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: session });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to fetch scratch session' },
      { status: isAuth ? 401 : 500 }
    );
  }
}
