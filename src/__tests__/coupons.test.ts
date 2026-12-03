import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { getDb } from '../lib/db';
import { processPurchase } from '../lib/engine/purchase-engine';
import { DatabaseRepository } from '../lib/db/types';

describe('Coupon Validation & Redemption Rules', () => {
  let store: DatabaseRepository;

  beforeEach(async () => {
    store = await getDb();
  });

  test('Active coupon can be redeemed successfully', async () => {
    const code = 'TEST-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const coupon = await store.createCoupon({
      customer_id: 'e0000000-0000-0000-0000-000000000001',
      code,
      title: '₹20 Off on Store Purchases',
      discount_type: 'fixed',
      discount_value: 2000,
      min_purchase_paise: 20000,
      expires_at: new Date(Date.now() + 86400000).toISOString(),
      status: 'active',
      source: 'spin',
    });

    assert.strictEqual(coupon.status, 'active');

    const redeemed = await store.redeemCoupon(code);
    assert.strictEqual(redeemed.status, 'redeemed');
    assert.ok(redeemed.redeemed_at);

    // Double redemption should be rejected
    await assert.rejects(async () => {
      await store.redeemCoupon(code);
    }, /already redeemed/);
  });

  test('Expired coupon cannot be redeemed', async () => {
    const code = 'EXP-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    await store.createCoupon({
      customer_id: 'e0000000-0000-0000-0000-000000000001',
      code,
      title: 'Expired Voucher',
      discount_type: 'fixed',
      discount_value: 1000,
      min_purchase_paise: 0,
      expires_at: new Date(Date.now() - 86400000).toISOString(), // expired yesterday
      status: 'active',
      source: 'spin',
    });

    await assert.rejects(async () => {
      await store.redeemCoupon(code);
    }, /expired/);
  });

  test('Customer cannot use another customer coupon', async () => {
    const cust1 = await store.createCustomer({
      customer_code: 'CUST-A1' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 0,
      available_spins: 0,
      total_spins_used: 0,
      visit_count: 0,
    });

    const cust2 = await store.createCustomer({
      customer_code: 'CUST-B2' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 0,
      available_spins: 0,
      total_spins_used: 0,
      visit_count: 0,
    });

    const code = 'ALICE-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    await store.createCoupon({
      customer_id: cust1.id,
      code,
      title: 'Alice Coupon',
      discount_type: 'fixed',
      discount_value: 5000,
      min_purchase_paise: 50000,
      expires_at: new Date(Date.now() + 86400000).toISOString(),
      status: 'active',
      source: 'spin',
    });

    // Cust2 tries to apply Alice's coupon
    const result = await processPurchase({
      customerIdentifier: cust2.customer_code,
      billNumber: 'BILL-X-' + crypto.randomBytes(2).toString('hex'),
      billAmountPaise: 60000,
      couponCode: code,
      cashierName: 'Cashier Test',
    });

    assert.strictEqual(result.success, false);
    assert.match(result.error || '', /belongs to another customer/);
  });
});
