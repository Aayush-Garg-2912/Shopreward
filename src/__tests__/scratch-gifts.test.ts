import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import { getDb } from '../lib/db';
import { DatabaseRepository } from '../lib/db/types';

describe('Scratch Gifts & Per-Reward Pool Engine', () => {
  let store: DatabaseRepository;

  beforeEach(async () => {
    store = await getDb();
  });

  test('Fetches seeded scratch gifts for Wheel Reward 1 (Shop ₹500+)', async () => {
    const reward1Id = 'c0000000-0000-0000-0000-000000000001';
    const gifts = await store.getScratchGiftsByWheelRewardId(reward1Id);

    assert.ok(gifts.length > 0, 'Reward 1 should have scratch gifts');
    assert.ok(gifts.some((g) => g.title.includes('Stainless Steel') || g.title.includes('Cadbury')));
  });

  test('Ensures Wheel Reward 1 and Reward 2 have distinct scratch gift pools', async () => {
    const reward1Id = 'c0000000-0000-0000-0000-000000000001';
    const reward2Id = 'c0000000-0000-0000-0000-000000000002';

    const gifts1 = await store.getScratchGiftsByWheelRewardId(reward1Id);
    const gifts2 = await store.getScratchGiftsByWheelRewardId(reward2Id);

    assert.ok(gifts1.length > 0);
    assert.ok(gifts2.length > 0);

    const titles1 = gifts1.map((g) => g.title);
    const titles2 = gifts2.map((g) => g.title);

    // Reward 2 Mega Gift should have Smart Band / Earbuds
    assert.ok(titles2.some((t) => t.includes('Smart') || t.includes('Earbuds')));
    // Ensure no overlap between pools
    assert.strictEqual(titles1.includes('Smart Fitness Band'), false);
  });

  test('Draws a random scratch gift from the specific reward pool', async () => {
    const reward1Id = 'c0000000-0000-0000-0000-000000000001';
    const draw = await store.drawScratchGift(reward1Id);

    assert.ok(draw);
    assert.ok(draw.gift);
    assert.strictEqual(draw.gift.wheel_reward_id, reward1Id);
    assert.ok(draw.gift.title.length > 0);
  });

  test('Allows Store Owner to add a custom surprise gift to a wheel reward', async () => {
    const reward3Id = 'c0000000-0000-0000-0000-000000000003';
    const customGift = await store.createScratchGift({
      wheel_reward_id: reward3Id,
      title: 'Custom Gold Coin Token',
      description: 'Exclusive counter prize',
      weight: 50,
      stock: 5,
      is_active: true,
    });

    assert.ok(customGift.id);
    assert.strictEqual(customGift.title, 'Custom Gold Coin Token');

    const giftsAfter = await store.getScratchGiftsByWheelRewardId(reward3Id);
    assert.ok(giftsAfter.some((g) => g.id === customGift.id));
  });

  test('Records scratch claim and retrieves in recent claims log', async () => {
    const claim = await store.recordScratchClaim({
      wheel_reward_id: 'c0000000-0000-0000-0000-000000000001',
      wheel_reward_label: 'Shop ₹500+ → Mystery Gift',
      scratch_gift_id: 'test-gift-id',
      gift_title: 'Cadbury Celebrations Gift Pack',
      customer_code: 'CUST-TEST123',
    });

    assert.ok(claim.id);
    assert.ok(claim.claimed_at);

    const recent = await store.getRecentScratchClaims(5);
    assert.ok(recent.some((c) => c.id === claim.id));
  });

  test('Creates a 2nd QR scratch session for an offer and reveals idempotently', async () => {
    const reward2Id = 'c0000000-0000-0000-0000-000000000002';
    const session = await store.createScratchSession(reward2Id);

    assert.ok(session.token);
    assert.strictEqual(session.status, 'pending');
    assert.strictEqual(session.wheel_reward_id, reward2Id);

    const firstReveal = await store.scratchSessionReveal(session.token);
    assert.strictEqual(firstReveal.session.status, 'scratched');
    assert.strictEqual(firstReveal.gift.wheel_reward_id, reward2Id);

    // Repeat call returns exact same gift (no re-roll exploit)
    const secondReveal = await store.scratchSessionReveal(session.token);
    assert.strictEqual(secondReveal.gift.id, firstReveal.gift.id);
    assert.strictEqual(secondReveal.session.gift_title, firstReveal.gift.title);
  });
});
