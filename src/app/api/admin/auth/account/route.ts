import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import {
  requireAdminSession,
  createAdminToken,
  ADMIN_COOKIE_NAME,
} from '@/lib/auth/admin';
import { getDb } from '@/lib/db';
import { z } from 'zod';

const updateAccountSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required to save changes'),
  newEmail: z.string().email('Please enter a valid email address').optional().or(z.literal('')),
  newUsername: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(40, 'Username is too long')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, ., _, -')
    .optional()
    .or(z.literal('')),
  newFullName: z.string().min(2, 'Name must be at least 2 characters').optional().or(z.literal('')),
  newPassword: z
    .string()
    .min(6, 'New password must be at least 6 characters')
    .optional()
    .or(z.literal('')),
});

export async function GET() {
  try {
    const session = await requireAdminSession();
    const db = await getDb();
    const user = await db.getAdminById(session.id);

    if (!user) {
      return NextResponse.json({ success: false, error: 'Admin user not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
        },
      },
    });
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    return NextResponse.json(
      { success: false, error: isAuth ? 'Unauthorized' : 'Failed to load account' },
      { status: isAuth ? 401 : 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    const body = await req.json();
    const parsed = updateAccountSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const currentUser = await db.getAdminById(session.id);

    if (!currentUser) {
      return NextResponse.json({ success: false, error: 'Account not found' }, { status: 404 });
    }

    // Verify current password before modifying credentials
    const passwordMatches = await bcrypt.compare(
      parsed.data.currentPassword,
      currentUser.password_hash
    );
    if (!passwordMatches) {
      return NextResponse.json(
        { success: false, error: 'Current password is incorrect' },
        { status: 400 }
      );
    }

    const updates: {
      email?: string;
      username?: string;
      full_name?: string;
      password_hash?: string;
    } = {};

    if (parsed.data.newEmail && parsed.data.newEmail.trim().toLowerCase() !== currentUser.email.toLowerCase()) {
      updates.email = parsed.data.newEmail.trim().toLowerCase();
    }
    if (
      parsed.data.newUsername &&
      parsed.data.newUsername.trim().toLowerCase() !== currentUser.username.toLowerCase()
    ) {
      updates.username = parsed.data.newUsername.trim().toLowerCase();
    }
    if (parsed.data.newFullName && parsed.data.newFullName.trim() !== currentUser.full_name) {
      updates.full_name = parsed.data.newFullName.trim();
    }
    if (parsed.data.newPassword && parsed.data.newPassword.length >= 6) {
      updates.password_hash = await bcrypt.hash(parsed.data.newPassword, 10);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { success: false, error: 'No changes detected. Update email, username, name, or password.' },
        { status: 400 }
      );
    }

    const updatedUser = await db.updateAdminCredentials(currentUser.id, updates);

    await db.logAudit({
      admin_id: currentUser.id,
      action: 'admin.credentials_updated',
      target_type: 'admin_user',
      target_id: currentUser.id,
      details: {
        updatedFields: Object.keys(updates).map((k) => (k === 'password_hash' ? 'password' : k)),
      },
    });

    // Issue refreshed session token so owner stays logged in seamlessly
    const newToken = await createAdminToken(updatedUser);

    const res = NextResponse.json({
      success: true,
      data: {
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          email: updatedUser.email,
          full_name: updatedUser.full_name,
          role: updatedUser.role,
        },
      },
    });

    res.cookies.set(ADMIN_COOKIE_NAME, newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });

    return res;
  } catch (err: unknown) {
    const isAuth = err instanceof Error && (err.message === 'UNAUTHORIZED' || err.message === 'FORBIDDEN');
    const message =
      isAuth
        ? 'Unauthorized'
        : err instanceof Error
        ? err.message
        : 'Failed to update admin credentials';
    return NextResponse.json({ success: false, error: message }, { status: isAuth ? 401 : 400 });
  }
}
