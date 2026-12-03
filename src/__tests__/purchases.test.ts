import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { getDb } from '../lib/db';
import { processPurchase } from '../lib/engine/purchase-engine';
import { DatabaseRepository } from '../lib/db/types';

describe('Purchase Engine & Points Ledger', () => {
  let store: DatabaseRepository;

  beforeEach(async () => {
    store = await getDb();
  });

  test('Records purchase and awards points and spins correctly', async () => {
    const customer = await store.createCustomer({
      customer_code: 'CUST-PUR' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 0,
      available_spins: 0,
      total_spins_used: 0,
      visit_count: 0,
    });

    const billNumber = 'BILL-TEST-' + crypto.randomBytes(3).toString('hex').toUpperCase();

    // Bill of ₹1,000 (100,000 paise)
    // 10 points per ₹100 = 100 points
    // 1 spin per ₹500 = 2 spins
    const result = await processPurchase({
      customerIdentifier: customer.customer_code,
      billNumber,
      billAmountPaise: 100000,
      cashierName: 'Cashier Test',
    });

    if (!result.success) {
      console.error('Process purchase error:', result.error);
    }
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.pointsEarned, 100);
    assert.ok((result.spinsEarned ?? 0) >= 2);
    assert.ok(result.customer);
    assert.strictEqual(result.customer.current_points, 100);

    // Verify points ledger has immutable transaction
    const transactions = await store.getPointsTransactionsByCustomer(customer.id);
    assert.ok(transactions.length >= 1);
    assert.strictEqual(transactions[0].points_delta, 100);
    assert.strictEqual(transactions[0].type, 'earn_purchase');
  });

  test('Rejects duplicate bill number', async () => {
    const customer = await store.createCustomer({
      customer_code: 'CUST-DUP' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 0,
      available_spins: 0,
      total_spins_used: 0,
      visit_count: 0,
    });

    const billNumber = 'BILL-DUP-' + crypto.randomBytes(3).toString('hex').toUpperCase();

    const first = await processPurchase({
      customerIdentifier: customer.customer_code,
      billNumber,
      billAmountPaise: 50000,
      cashierName: 'Cashier Test',
    });
    assert.strictEqual(first.success, true);

    // Try same bill again
    const second = await processPurchase({
      customerIdentifier: customer.customer_code,
      billNumber,
      billAmountPaise: 50000,
      cashierName: 'Cashier Test',
    });
    assert.strictEqual(second.success, false);
    assert.match(second.error || '', /already been recorded/);
  });

  test('Purchase reversal properly rolls back points and spins', async () => {
    const customer = await store.createCustomer({
      customer_code: 'CUST-REV' + crypto.randomBytes(2).toString('hex').toUpperCase(),
      phone_verified: false,
      status: 'active',
      lifetime_spend_paise: 0,
      current_points: 0,
      available_spins: 0,
      total_spins_used: 0,
      visit_count: 0,
    });

    const billNumber = 'BILL-REV-' + crypto.randomBytes(3).toString('hex').toUpperCase();

    const result = await processPurchase({
      customerIdentifier: customer.customer_code,
      billNumber,
      billAmountPaise: 100000, // ₹1,000 -> 100 points
      cashierName: 'Cashier Test',
    });

    assert.strictEqual(result.success, true);
    assert.ok(result.purchase);
    const purchaseId = result.purchase.id;

    // Reverse purchase
    const rev = await store.reversePurchase(purchaseId, 'admin-id', 'Customer returned all items');
    assert.strictEqual(rev.purchase.status, 'reversed');

    // Customer balance should be rolled back to 0
    const freshCust = await store.getCustomerById(customer.id);
    assert.ok(freshCust);
    assert.strictEqual(freshCust.current_points, 0);

    // Double reversal should be rejected
    await assert.rejects(async () => {
      await store.reversePurchase(purchaseId, 'admin-id', 'Duplicate attempt');
    }, /already reversed/);
  });
});
