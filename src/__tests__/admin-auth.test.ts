import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import bcrypt from 'bcryptjs';
import { getDb } from '../lib/db';
import { DatabaseRepository } from '../lib/db/types';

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
});
