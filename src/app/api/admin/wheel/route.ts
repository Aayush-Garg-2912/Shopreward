import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { z } from 'zod';

const rewardSchema = z.object({
  label: z.string().min(1, 'Label is required'),
  reward_type: z.enum(['discount_fixed', 'discount_percent', 'points', 'free_gift', 'no_reward']),
  reward_value: z.number().int().min(0),
  min_bill_paise: z.number().int().min(0).default(0),
  weight: z.number().int().min(0, 'Weight must be >= 0'),
  stock: z.number().int().default(-1),
  color: z.string().default('#EA580C'),
  text_color: z.string().default('#FFFFFF'),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(1),
});

export async function GET() {
  try {
    await requireAdminSession();
    const db = await getDb();

    const wheel = await db.getActiveWheel();
    const rewards = wheel ? await db.getWheelRewards(wheel.id, false) : [];
    const recentSpins = await db.getAllSpins(50);

    return NextResponse.json({
      success: true,
      data: { wheel, rewards, recentSpins },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to fetch wheel configuration' },
      { status: isAuth ? 401 : 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession(['super_admin', 'admin']);
    const body = await req.json();
    const parsed = rewardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const wheel = await db.getActiveWheel();
    if (!wheel) {
      return NextResponse.json({ success: false, error: 'No active wheel found' }, { status: 404 });
    }

    const newReward = await db.createWheelReward({
      ...parsed.data,
      wheel_id: wheel.id,
    });

    await db.logAudit({
      admin_id: admin.id,
      action: 'wheel.reward_add',
      target_type: 'wheel_reward',
      target_id: newReward.id,
      details: { label: newReward.label, weight: newReward.weight },
    });

    return NextResponse.json({
      success: true,
      data: { reward: newReward },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to create reward segment' },
      { status: isAuth ? 401 : 500 }
    );
  }
}
