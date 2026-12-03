import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';

export async function GET() {
  try {
    await requireAdminSession();
    const db = await getDb();
    const settings = await db.getShopSettings();

    return NextResponse.json({
      success: true,
      data: { settings },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to fetch settings' },
      { status: isAuth ? 401 : 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(['super_admin', 'admin']);
    const body = await req.json();
    const db = await getDb();

    const updated = await db.updateShopSettings(body);

    await db.logAudit({
      admin_id: admin.id,
      action: 'settings.update',
      target_type: 'settings',
      target_id: updated.id,
      details: { updates: body, updatedBy: admin.full_name },
    });

    return NextResponse.json({
      success: true,
      data: { settings: updated },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to update settings' },
      { status: isAuth ? 401 : 400 }
    );
  }
}
