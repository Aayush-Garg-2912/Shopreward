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

    if (session.status !== 'pending') {
      return NextResponse.json(
        {
          success: false,
          error: 'This Scratch QR code has already been scanned and cannot be opened again.',
          alreadyUsed: true,
        },
        { status: 410 }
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
    const [settings, { session, gift }] = await Promise.all([
      db.getShopSettings(),
      db.scratchSessionReveal(token),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        shopName: settings.shop_name,
        session,
        gift,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reveal scratch gift';
    const isUsed = message.toLowerCase().includes('already been scanned');
    return NextResponse.json(
      { success: false, error: message, alreadyUsed: isUsed },
      { status: isUsed ? 410 : 400 }
    );
  }
}
