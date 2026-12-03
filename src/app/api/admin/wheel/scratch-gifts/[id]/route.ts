import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { z } from 'zod';

const updateScratchGiftSchema = z.object({
  title: z.string().min(1, 'Gift title is required').optional(),
  description: z.string().optional().nullable(),
  image_url: z.string().optional().nullable(),
  weight: z.number().int().min(1, 'Weight must be at least 1').optional(),
  stock: z.number().int().optional(),
  is_active: z.boolean().optional(),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminSession();
    const { id } = await params;
    const body = await req.json();
    const parsed = updateScratchGiftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const updated = await db.updateScratchGift(id, parsed.data);

    await db.logAudit({
      admin_id: admin.id,
      action: 'scratch_gift.updated',
      target_type: 'scratch_gift',
      target_id: id,
      details: { updates: parsed.data },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to update scratch gift' },
      { status: isAuth ? 401 : 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminSession();
    const { id } = await params;

    const db = await getDb();
    const deleted = await db.deleteScratchGift(id);

    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Gift not found' }, { status: 404 });
    }

    await db.logAudit({
      admin_id: admin.id,
      action: 'scratch_gift.deleted',
      target_type: 'scratch_gift',
      target_id: id,
    });

    return NextResponse.json({ success: true, message: 'Gift deleted successfully' });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to delete scratch gift' },
      { status: isAuth ? 401 : 500 }
    );
  }
}
