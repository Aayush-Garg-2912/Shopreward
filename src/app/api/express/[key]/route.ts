import { NextRequest, NextResponse } from 'next/server';
import { verifyExpressCounterKey } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { z } from 'zod';

const createQrSchema = z.object({
  wheelRewardId: z.string().min(1, 'Wheel reward ID is required'),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const owner = await verifyExpressCounterKey(key);
    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired Express Counter link.' },
        { status: 401 }
      );
    }

    const db = await getDb();
    const [settings, activeWheel] = await Promise.all([
      db.getShopSettings(),
      db.getActiveWheel(),
    ]);

    const rewards = activeWheel ? await db.getWheelRewards(activeWheel.id, true) : [];

    return NextResponse.json({
      success: true,
      data: {
        shopName: settings.shop_name,
        ownerName: owner.full_name,
        rewards,
      },
    });
  } catch (err) {
    console.error('Error in GET /api/express/[key]:', err);
    return NextResponse.json({ success: false, error: 'Failed to load counter' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const owner = await verifyExpressCounterKey(key);
    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired Express Counter link.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = createQrSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const gifts = await db.getScratchGiftsByWheelRewardId(parsed.data.wheelRewardId, true);
    if (gifts.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'No active scratch gifts configured for this offer yet.',
        },
        { status: 400 }
      );
    }

    const session = await db.createScratchSession(parsed.data.wheelRewardId);

    return NextResponse.json({
      success: true,
      data: {
        session,
        scratchPath: `/scratch/${session.token}`,
      },
    });
  } catch (err) {
    console.error('Error in POST /api/express/[key]:', err);
    return NextResponse.json({ success: false, error: 'Failed to generate 2nd QR' }, { status: 500 });
  }
}
