import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { getDb } from '../lib/db';
import { DatabaseRepository } from '../lib/db/types';

describe('Customer Anonymous Identity System', () => {
  let store: DatabaseRepository;

  beforeEach(async () => {
    store = await getDb();
  });

  test('Creates new anonymous customer with unique customer code', async () => {
    const customerCode = 'CUST-TEST' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const customer = await store.createCustomer({
      customer_code: customerCode,
      display_name: null,
      phone: null,
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 0,
      available_spins: 1,
      total_spins_used: 0,
      visit_count: 1,
      notes: 'Test shopper',
    });

    assert.ok(customer.id);
    assert.strictEqual(customer.customer_code, customerCode);
    assert.strictEqual(customer.available_spins, 1);
    assert.strictEqual(customer.status, 'active');
  });

  test('Hashes session token and verifies session resolution', async () => {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const customer = await store.createCustomer({
      customer_code: 'CUST-SESS' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 50,
      available_spins: 2,
      total_spins_used: 0,
      visit_count: 1,
    });

    const expiresAt = new Date(Date.now() + 180 * 86400000).toISOString();
    const session = await store.createSession({
      customer_id: customer.id,
      token_hash: tokenHash,
      user_agent: 'NodeTestAgent',
      ip_address: '127.0.0.1',
      expires_at: expiresAt,
    });

    assert.ok(session.id);
    assert.strictEqual(session.token_hash, tokenHash);
    assert.strictEqual(session.revoked, false);

    // Lookup session by hash
    const foundSession = await store.getSessionByTokenHash(tokenHash);
    assert.ok(foundSession);
    assert.strictEqual(foundSession.customer_id, customer.id);

    // Verify raw token is NOT stored in the database
    assert.notStrictEqual(foundSession.token_hash, rawToken);
  });

  test('Revoked session fails verification', async () => {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const session = await store.createSession({
      customer_id: 'e0000000-0000-0000-0000-000000000001',
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + 86400000).toISOString(),
    });

    await store.revokeSession(session.id);
    const updated = await store.getSessionByTokenHash(tokenHash);
    assert.ok(updated);
    assert.strictEqual(updated.revoked, true);
  });
});
