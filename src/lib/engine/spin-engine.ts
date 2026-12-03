import crypto from 'crypto';
import { Customer, WheelReward, Coupon, Spin } from '@/types';
import { getDb } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';

// Concurrency mutex lock per customer to prevent rapid multi-click exploits
const activeSpinLocks = new Set<string>();

export interface SpinOutcome {
  success: boolean;
  error?: string;
  segmentIndex?: number;
  reward?: WheelReward;
  spinRecord?: Spin;
  coupon?: Coupon | null;
  pointsAwarded?: number;
  remainingSpins?: number;
}

/**
 * Executes a provably secure, server-determined spin.
 * The client animation NEVER determines the prize.
 */
export async function executeSpin(
  customer: Customer,
  ipAddress?: string
): Promise<SpinOutcome> {
  const customerId = customer.id;

  // 1. Rate limiting: Max 1 spin per 3 seconds per customer
  const rateLimit = checkRateLimit(`spin:${customerId}`, 1, 3000);
  if (!rateLimit.allowed) {
    return {
      success: false,
      error: 'Please wait a moment before spinning again.',
    };
  }

  // 2. Concurrency lock: Prevent simultaneous spins
  if (activeSpinLocks.has(customerId)) {
    return {
      success: false,
      error: 'Spin is currently processing, please wait.',
    };
  }

  activeSpinLocks.add(customerId);

  try {
    const db = await getDb();

    // Re-fetch latest customer state to ensure spins are available
    const freshCustomer = await db.getCustomerById(customerId);
    if (!freshCustomer || freshCustomer.status !== 'active') {
      return { success: false, error: 'Customer account is not active.' };
    }

    if (freshCustomer.available_spins <= 0) {
      return {
        success: false,
        error: 'No spins left! Shop for ₹500 or more to earn additional spins.',
      };
    }

    // 3. Get active wheel configuration & rewards
    const activeWheel = await db.getActiveWheel();
    if (!activeWheel) {
      return { success: false, error: 'Spin wheel is temporarily unavailable.' };
    }

    const allRewards = await db.getWheelRewards(activeWheel.id, true);
    if (!allRewards || allRewards.length === 0) {
      return { success: false, error: 'No wheel rewards are currently active.' };
    }

    // Filter rewards that have stock available (stock === -1 is unlimited)
    const eligibleRewards = allRewards.filter((r) => r.stock === -1 || r.stock > 0);
    if (eligibleRewards.length === 0) {
      return { success: false, error: 'Wheel rewards are currently out of stock.' };
    }

    // 4. Cryptographically secure weighted probability selection
    const totalWeight = eligibleRewards.reduce((sum, r) => sum + Math.max(0, r.weight), 0);
    if (totalWeight <= 0) {
      return { success: false, error: 'Invalid reward configuration weights.' };
    }

    // Random integer from 0 to totalWeight - 1
    const randomVal = crypto.randomInt(0, totalWeight);
    let cumulative = 0;
    let selectedReward: WheelReward = eligibleRewards[0];

    for (const reward of eligibleRewards) {
      cumulative += Math.max(0, reward.weight);
      if (randomVal < cumulative) {
        selectedReward = reward;
        break;
      }
    }

    // Find the segment index in the full list of rewards (for frontend alignment)
    const segmentIndex = allRewards.findIndex((r) => r.id === selectedReward.id);

    // 5. Decrement stock if finite
    if (selectedReward.stock > 0) {
      await db.decrementRewardStock(selectedReward.id);
    }

    // 6. Decrement customer available spins & increment used
    const remainingSpins = freshCustomer.available_spins - 1;
    await db.updateCustomer(customerId, {
      available_spins: remainingSpins,
      total_spins_used: freshCustomer.total_spins_used + 1,
    });

    let generatedCoupon: Coupon | null = null;
    let pointsAwarded = 0;

    // 7. Process reward fulfillment
    if (selectedReward.reward_type === 'points') {
      pointsAwarded = selectedReward.reward_value;
      const newPoints = freshCustomer.current_points + pointsAwarded;

      await db.updateCustomer(customerId, { current_points: newPoints });
      await db.addPointsTransaction({
        customer_id: customerId,
        type: 'spin_reward',
        points_delta: pointsAwarded,
        balance_after: newPoints,
        description: `Won ${pointsAwarded} points on Spin Wheel!`,
      });
    } else if (
      selectedReward.reward_type === 'discount_fixed' ||
      selectedReward.reward_type === 'discount_percent' ||
      selectedReward.reward_type === 'free_gift'
    ) {
      const codeSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const prefix = selectedReward.reward_type === 'free_gift' ? 'GIFT' : 'SPIN';
      const couponCode = `${prefix}-${codeSuffix}`;
      const expiresAt = new Date(Date.now() + 14 * 86400000).toISOString(); // 14 days validity

      generatedCoupon = await db.createCoupon({
        customer_id: customerId,
        code: couponCode,
        title: selectedReward.label,
        discount_type:
          selectedReward.reward_type === 'discount_percent'
            ? 'percent'
            : selectedReward.reward_type === 'free_gift'
              ? 'free_item'
              : 'fixed',
        discount_value: selectedReward.reward_value,
        min_purchase_paise: selectedReward.min_bill_paise || 0,
        expires_at: expiresAt,
        status: 'active',
        source: 'spin',
      });
    }

    // 8. Record spin history
    const spinRecord = await db.recordSpin({
      customer_id: customerId,
      wheel_reward_id: selectedReward.id,
      reward_type: selectedReward.reward_type,
      reward_label: selectedReward.label,
      reward_value: selectedReward.reward_value,
      coupon_id: generatedCoupon?.id || null,
      points_awarded: pointsAwarded,
      ip_address: ipAddress || null,
    });

    return {
      success: true,
      segmentIndex: segmentIndex >= 0 ? segmentIndex : 0,
      reward: selectedReward,
      spinRecord,
      coupon: generatedCoupon,
      pointsAwarded,
      remainingSpins,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to execute spin';
    return { success: false, error: errorMsg };
  } finally {
    activeSpinLocks.delete(customerId);
  }
}
