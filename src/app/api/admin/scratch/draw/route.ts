import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { z } from 'zod';

const drawSchema = z.object({
  wheelRewardId: z.string().min(1, 'Wheel reward ID is required'),
  customerCode: z.string().optional().nullable(),
  billNumber: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession();
    const body = await req.json();
    const parsed = drawSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const wheelReward = await db.getWheelRewardById(parsed.data.wheelRewardId);

    if (!wheelReward) {
      return NextResponse.json(
        { success: false, error: 'Wheel reward not found' },
        { status: 404 }
      );
    }

    const drawResult = await db.drawScratchGift(wheelReward.id);

    if (!drawResult) {
      return NextResponse.json(
        {
          success: false,
          error: `No scratch gifts configured for "${wheelReward.label}". Please add gifts in the Wheel & Scratch Configurator.`,
        },
        { status: 400 }
      );
    }

    // Record the scratch claim
    const claim = await db.recordScratchClaim({
      wheel_reward_id: wheelReward.id,
      wheel_reward_label: wheelReward.label,
      scratch_gift_id: drawResult.gift.id,
      gift_title: drawResult.gift.title,
      customer_code: parsed.data.customerCode || null,
      bill_number: parsed.data.billNumber || null,
    });

    await db.logAudit({
      admin_id: admin.id,
      action: 'scratch.draw_and_claimed',
      target_type: 'scratch_gift',
      target_id: drawResult.gift.id,
      details: {
        wheel_reward: wheelReward.label,
        gift_title: drawResult.gift.title,
        customer_code: parsed.data.customerCode,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        reward: wheelReward,
        gift: drawResult.gift,
        remainingStock: drawResult.remainingStock,
        claim,
      },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to draw scratch card' },
      { status: isAuth ? 401 : 500 }
    );
  }
}
