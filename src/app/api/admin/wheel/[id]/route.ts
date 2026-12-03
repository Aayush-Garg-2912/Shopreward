import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const admin = await requireAdminSession(['super_admin', 'admin']);
    const { id } = await params;
    const body = await req.json();
    const db = await getDb();

    const updated = await db.updateWheelReward(id, body);

    await db.logAudit({
      admin_id: admin.id,
      action: 'wheel.reward_update',
      target_type: 'wheel_reward',
      target_id: id,
      details: { updates: body },
    });

    return NextResponse.json({
      success: true,
      data: { reward: updated },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to update reward' },
      { status: isAuth ? 401 : 400 }
    );
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const admin = await requireAdminSession(['super_admin', 'admin']);
    const { id } = await params;
    const db = await getDb();

    const deleted = await db.deleteWheelReward(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Wheel offer not found' }, { status: 404 });
    }

    await db.logAudit({
      admin_id: admin.id,
      action: 'wheel.reward_delete',
      target_type: 'wheel_reward',
      target_id: id,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to delete reward' },
      { status: isAuth ? 401 : 400 }
    );
  }
}
