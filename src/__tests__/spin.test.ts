import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { getDb } from '../lib/db';
import { executeSpin } from '../lib/engine/spin-engine';
import { DatabaseRepository } from '../lib/db/types';

describe('Spin Wheel Engine & Cryptographic Validation', () => {
  let store: DatabaseRepository;

  beforeEach(async () => {
    store = await getDb();
  });

  test('Customer with 0 spins cannot spin', async () => {
    const customer = await store.createCustomer({
      customer_code: 'CUST-ZERO' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 0,
      available_spins: 0,
      total_spins_used: 1,
      visit_count: 1,
    });

    const result = await executeSpin(customer);
    assert.strictEqual(result.success, false);
    assert.match(result.error || '', /No spins left/);
  });

  test('Eligible customer spins and receives server-selected reward', async () => {
    const customer = await store.createCustomer({
      customer_code: 'CUST-SPIN' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 10,
      available_spins: 2,
      total_spins_used: 0,
      visit_count: 1,
    });

    const result = await executeSpin(customer);
    assert.strictEqual(result.success, true);
    assert.ok(result.reward);
    assert.strictEqual(typeof result.segmentIndex, 'number');
    assert.strictEqual(result.remainingSpins, 1);

    // Verify customer available spins decremented in database
    const freshCust = await store.getCustomerById(customer.id);
    assert.ok(freshCust);
    assert.strictEqual(freshCust.available_spins, 1);
    assert.strictEqual(freshCust.total_spins_used, 1);
  });

  test('Reward with finite stock decrements correctly', async () => {
    const rewards = await store.getWheelRewards();
    const finiteReward = rewards.find((r) => r.stock > 0);

    if (finiteReward) {
      const initialStock = finiteReward.stock;
      const success = await store.decrementRewardStock(finiteReward.id);
      assert.strictEqual(success, true);

      const updated = await store.getWheelRewardById(finiteReward.id);
      assert.ok(updated);
      assert.strictEqual(updated.stock, initialStock - 1);
    }
  });
});
