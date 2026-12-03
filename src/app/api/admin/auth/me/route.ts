import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json({
    success: true,
    data: { user: session },
  });
}
