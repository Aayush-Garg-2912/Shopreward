import crypto from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { AdminAuthPayload, AdminRole, AdminUser } from '@/types';
import { getDb } from '@/lib/db';

export const ADMIN_COOKIE_NAME = 'shop_reward_admin';
const DEFAULT_SECRET = 'shopreward_dev_admin_secret_key_ensure_at_least_32_bytes_long';

function getAdminSecretString(): string {
  return process.env.ADMIN_JWT_SECRET || DEFAULT_SECRET;
}

function getAdminSecret(): Uint8Array {
  return new TextEncoder().encode(getAdminSecretString());
}

/**
 * Creates a signed JWT token for an admin user
 */
export async function createAdminToken(user: AdminUser): Promise<string> {
  const payload: AdminAuthPayload = {
    id: user.id,
    username: user.username,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
  };

  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(getAdminSecret());
}

/**
 * Verifies an admin JWT token
 */
export async function verifyAdminToken(token: string): Promise<AdminAuthPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAdminSecret());
    return payload as unknown as AdminAuthPayload;
  } catch {
    return null;
  }
}

/**
 * Authenticates admin/cashier credentials
 */
export async function authenticateAdmin(
  emailOrUsername: string,
  plainPassword: string
): Promise<{ user: AdminUser; token: string } | null> {
  const db = await getDb();
  const user = await db.getAdminByEmail(emailOrUsername);

  if (!user || !user.is_active) {
    return null;
  }

  const matches = await bcrypt.compare(plainPassword, user.password_hash);
  if (!matches) {
    return null;
  }

  await db.updateAdminLastLogin(user.id);
  const token = await createAdminToken(user);

  return { user, token };
}

/**
 * Resolves current admin session from cookie
 */
export async function getAdminSession(): Promise<AdminAuthPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (!token) return null;

  return await verifyAdminToken(token);
}

/**
 * Enforces admin authorization with optional role check
 */
export async function requireAdminSession(allowedRoles?: AdminRole[]): Promise<AdminAuthPayload> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error('UNAUTHORIZED');
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const isOwner = session.role === 'owner' || session.role === 'super_admin';
    if (!isOwner && !allowedRoles.includes(session.role)) {
      throw new Error('FORBIDDEN');
    }
  }

  return session;
}

/**
 * Generates a short, unguessable Express Counter Key bound to the Owner's ID and password hash.
 * Rotating the Owner's password automatically invalidates any previous Express Counter Key.
 */
export function createExpressCounterKey(user: AdminUser): string {
  return crypto
    .createHmac('sha256', getAdminSecretString())
    .update(`express-counter-v1:${user.id}:${user.password_hash.slice(0, 16)}`)
    .digest('hex')
    .slice(0, 24);
}

/**
 * Verifies an Express Counter Key against active Store Owners.
 */
export async function verifyExpressCounterKey(key: string): Promise<AdminUser | null> {
  if (!key || !/^[a-f0-9]{24}$/.test(key)) return null;
  const db = await getDb();
  const admins = await db.getAllAdmins();
  const keyBuf = Buffer.from(key, 'utf8');

  for (const admin of admins) {
    if (!admin.is_active) continue;
    const expected = createExpressCounterKey(admin);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (keyBuf.length === expectedBuf.length && crypto.timingSafeEqual(keyBuf, expectedBuf)) {
      return admin;
    }
  }
  return null;
}
