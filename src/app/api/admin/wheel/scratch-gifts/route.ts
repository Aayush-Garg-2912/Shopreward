import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { z } from 'zod';

const createScratchGiftSchema = z.object({
  wheel_reward_id: z.string().min(1, 'Wheel reward ID is required'),
  title: z.string().min(1, 'Gift title is required'),
  description: z.string().optional().nullable(),
  image_url: z.string().optional().nullable(),
  weight: z.number().int().min(1, 'Weight must be at least 1').default(10),
  stock: z.number().int().default(-1),
  is_active: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession();
    const { searchParams } = new URL(req.url);
    const wheelRewardId = searchParams.get('wheelRewardId');

    const db = await getDb();

    if (wheelRewardId) {
      const gifts = await db.getScratchGiftsByWheelRewardId(wheelRewardId, false);
      return NextResponse.json({ success: true, data: gifts });
    }

    const allGifts = await db.getAllScratchGifts();
    return NextResponse.json({ success: true, data: allGifts });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to fetch scratch gifts' },
      { status: isAuth ? 401 : 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession();
    const body = await req.json();
    const parsed = createScratchGiftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const newGift = await db.createScratchGift({
      wheel_reward_id: parsed.data.wheel_reward_id,
      title: parsed.data.title.trim(),
      description: parsed.data.description?.trim() || null,
      image_url: parsed.data.image_url?.trim() || null,
      weight: parsed.data.weight,
      stock: parsed.data.stock,
      is_active: parsed.data.is_active,
    });

    await db.logAudit({
      admin_id: admin.id,
      action: 'scratch_gift.created',
      target_type: 'scratch_gift',
      target_id: newGift.id,
      details: { title: newGift.title, wheel_reward_id: newGift.wheel_reward_id },
    });

    return NextResponse.json({ success: true, data: newGift });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to create scratch gift' },
      { status: isAuth ? 401 : 500 }
    );
  }
}
