import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import bcrypt from 'bcryptjs';
import { getDb } from '../lib/db';
import { DatabaseRepository } from '../lib/db/types';
import { createExpressCounterKey, verifyExpressCounterKey } from '../lib/auth/admin';

describe('Admin Authentication & Security Audit', () => {
  let store: DatabaseRepository;

  beforeEach(async () => {
    store = await getDb();
  });

  test('Validates seeded store owner credentials with bcrypt', async () => {
    const admin = await store.getAdminByEmail('admin@shopreward.local');
    assert.ok(admin);
    assert.strictEqual(admin.role, 'owner');

    const matches = await bcrypt.compare('Admin@123456', admin.password_hash);
    assert.strictEqual(matches, true);

    const wrongPass = await bcrypt.compare('WrongPassword', admin.password_hash);
    assert.strictEqual(wrongPass, false);
  });

  test('Validates only store owner account exists and non-existent user is rejected', async () => {
    const nonexistent = await store.getAdminByEmail('cashier@shopreward.local');
    assert.strictEqual(nonexistent, null);
  });

  test('Records immutable audit log events', async () => {
    const log = await store.logAudit({
      admin_id: 'a1000000-0000-0000-0000-000000000001',
      action: 'test.security_check',
      target_type: 'system',
      target_id: 'test-1',
      details: { ip: '127.0.0.1', outcome: 'passed' },
    });

    assert.ok(log.id);
    assert.strictEqual(log.action, 'test.security_check');

    const logs = await store.getAuditLogs(10);
    const found = logs.find((l) => l.id === log.id);
    assert.ok(found);
  });

  test('Updates admin login email, username, and password cleanly', async () => {
    const suffix = Date.now().toString().slice(-6);
    const initialHash = await bcrypt.hash('OldPass@123', 10);
    const created = await store.createAdmin({
      username: `owner_${suffix}`,
      email: `owner_${suffix}@test.local`,
      password_hash: initialHash,
      full_name: 'Temp Owner',
      role: 'owner',
      is_active: true,
    });

    const newHash = await bcrypt.hash('NewPass@999', 10);
    const updated = await store.updateAdminCredentials(created.id, {
      email: `updated_${suffix}@test.local`,
      username: `updated_${suffix}`,
      full_name: 'Updated Owner',
      password_hash: newHash,
    });

    assert.strictEqual(updated.email, `updated_${suffix}@test.local`);
    assert.strictEqual(updated.username, `updated_${suffix}`);
    assert.strictEqual(updated.full_name, 'Updated Owner');

    // Old email no longer resolves; new email resolves and verifies new password
    assert.strictEqual(await store.getAdminByEmail(`owner_${suffix}@test.local`), null);
    const resolved = await store.getAdminByEmail(`updated_${suffix}@test.local`);
    assert.ok(resolved);
    assert.strictEqual(await bcrypt.compare('NewPass@999', resolved.password_hash), true);
    assert.strictEqual(await bcrypt.compare('OldPass@123', resolved.password_hash), false);
  });

  test('Generates Express Counter Key and invalidates it when password changes', async () => {
    const suffix = Date.now().toString().slice(-6);
    const hash1 = await bcrypt.hash('ExpressPass1!', 10);
    const owner = await store.createAdmin({
      username: `exp_${suffix}`,
      email: `exp_${suffix}@test.local`,
      password_hash: hash1,
      full_name: 'Express Owner',
      role: 'owner',
      is_active: true,
    });

    const key1 = createExpressCounterKey(owner);
    assert.strictEqual(key1.length, 24);
    const verified1 = await verifyExpressCounterKey(key1);
    assert.ok(verified1);
    assert.strictEqual(verified1.id, owner.id);

    // Changing password invalidates old Express Counter Key
    const hash2 = await bcrypt.hash('ExpressPass2!', 10);
    const updated = await store.updateAdminCredentials(owner.id, { password_hash: hash2 });

    assert.strictEqual(await verifyExpressCounterKey(key1), null);
    const key2 = createExpressCounterKey(updated);
    assert.notStrictEqual(key1, key2);
    const verified2 = await verifyExpressCounterKey(key2);
    assert.ok(verified2);
    assert.strictEqual(verified2.id, owner.id);
  });
});
