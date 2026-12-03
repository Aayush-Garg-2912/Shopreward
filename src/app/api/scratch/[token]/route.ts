import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const db = await getDb();
    const [settings, session] = await Promise.all([
      db.getShopSettings(),
      db.getScratchSessionByToken(token),
    ]);

    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired Scratch QR code.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        shopName: settings.shop_name,
        session,
      },
    });
  } catch (err) {
    console.error('Error in GET /api/scratch/[token]:', err);
    return NextResponse.json({ success: false, error: 'Failed to load scratch card' }, { status: 500 });
  }
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const db = await getDb();
    const { session, gift } = await db.scratchSessionReveal(token);

    return NextResponse.json({
      success: true,
      data: {
        session,
        gift,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reveal scratch gift';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
