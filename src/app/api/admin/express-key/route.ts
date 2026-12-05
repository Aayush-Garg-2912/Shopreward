import { NextResponse } from 'next/server';
import { requireAdminSession, createExpressCounterKey } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';

export async function GET() {
  try {
    const session = await requireAdminSession();
    const db = await getDb();
    const user = await db.getAdminById(session.id);

    if (!user || !user.is_active) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const expressKey = createExpressCounterKey(user);

    return NextResponse.json({
      success: true,
      data: {
        expressKey,
        expressPath: `/express/${expressKey}`,
      },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to load express counter link' },
      { status: isAuth ? 401 : 500 }
    );
  }
}
