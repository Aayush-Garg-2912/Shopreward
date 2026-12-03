import crypto from 'crypto';
import { cookies } from 'next/headers';
import { Customer, CustomerSession } from '@/types';
import { getDb } from '@/lib/db';

export const CUSTOMER_COOKIE_NAME = 'shop_reward_session';
export const SESSION_MAX_AGE_SECONDS = 180 * 24 * 60 * 60; // 180 days

/**
 * Generate a friendly human-readable customer code: e.g. CUST-7K9M2P4X
 * Uses unambiguous characters (no 0/O, 1/I).
 */
export function generateCustomerCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let result = 'CUST-';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

/**
 * Generate a cryptographically random 256-bit token string
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hashes raw token using SHA-256 for secure database storage
 */
export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export interface CustomerAuthResult {
  customer: Customer;
  session: CustomerSession;
  isNew: boolean;
  rawToken?: string;
}

/**
 * Resolves the current customer from the HttpOnly session cookie,
 * or automatically creates a new anonymous customer identity.
 * NO login, NO password, NO OTP required.
 */
export async function getOrCreateCustomerSession(
  userAgent?: string,
  ipAddress?: string
): Promise<CustomerAuthResult> {
  const db = await getDb();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    const existingSession = await db.getSessionByTokenHash(tokenHash);

    if (existingSession && !existingSession.revoked) {
      const now = new Date();
      const expiresAt = new Date(existingSession.expires_at);

      if (expiresAt > now) {
        const customer = await db.getCustomerById(existingSession.customer_id);
        if (customer && customer.status === 'active') {
          // Touch session activity asynchronously
          await db.touchSession(existingSession.id);
          return {
            customer,
            session: existingSession,
            isNew: false,
          };
        }
      }
    }
  }

  // Create new anonymous customer record
  const settings = await db.getShopSettings();
  const customerCode = generateCustomerCode();
  const welcomeSpins = settings.welcome_spins || 1;

  const newCustomer = await db.createCustomer({
    customer_code: customerCode,
    display_name: null,
    phone: null,
    phone_verified: false,
    status: 'active',
    lifetime_spend_paise: 0,
    current_points: 0,
    available_spins: welcomeSpins,
    total_spins_used: 0,
    visit_count: 1,
    notes: 'Auto-created via shop QR / welcome scan',
  });

  // Log welcome spin if granted
  if (welcomeSpins > 0) {
    await db.addPointsTransaction({
      customer_id: newCustomer.id,
      type: 'welcome_bonus',
      points_delta: 0,
      balance_after: 0,
      description: `Welcome bonus: ${welcomeSpins} free spin unlocked!`,
    });
  }

  // Create persistent session
  const newToken = generateSessionToken();
  const newTokenHash = hashSessionToken(newToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

  const session = await db.createSession({
    customer_id: newCustomer.id,
    token_hash: newTokenHash,
    user_agent: userAgent || null,
    ip_address: ipAddress || null,
    expires_at: expiresAt,
  });

  // Set HttpOnly persistent cookie
  try {
    cookieStore.set(CUSTOMER_COOKIE_NAME, newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  } catch {
    // In Server Components rendering, cookies may only be modified in Server Actions or Route Handlers
  }

  return {
    customer: newCustomer,
    session,
    isNew: true,
    rawToken: newToken,
  };
}

/**
 * Gets currently authenticated customer if a valid session exists.
 * Returns null if not authenticated (does not create a new one).
 */
export async function getCustomerFromSession(): Promise<Customer | null> {
  const db = await getDb();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;

  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await db.getSessionByTokenHash(tokenHash);

  if (!session || session.revoked) return null;

  const now = new Date();
  if (new Date(session.expires_at) <= now) return null;

  return await db.getCustomerById(session.customer_id);
}
