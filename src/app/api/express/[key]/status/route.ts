import { NextRequest, NextResponse } from 'next/server';
import { verifyExpressCounterKey } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const owner = await verifyExpressCounterKey(key);
    if (!owner) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token')?.trim();
    if (!token) {
      return NextResponse.json({ success: false, error: 'Token required' }, { status: 400 });
    }

    const db = await getDb();
    const session = await db.getScratchSessionByToken(token);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Session not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: session });
  } catch (err) {
    console.error('Error in GET /api/express/[key]/status:', err);
    return NextResponse.json({ success: false, error: 'Failed to check status' }, { status: 500 });
  }
}
