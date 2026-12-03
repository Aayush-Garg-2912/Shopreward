import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { z } from 'zod';

const createSessionSchema = z.object({
  wheelRewardId: z.string().min(1, 'Wheel reward ID is required'),
});

export async function POST(req: NextRequest) {
  try {
    await requireAdminSession();
    const body = await req.json();
    const parsed = createSessionSchema.safeParse(body);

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
          error: 'No active scratch gifts configured for this wheel offer. Please add gifts first.',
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
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to generate scratch QR session' },
      { status: isAuth ? 401 : 500 }
    );
  }
}
