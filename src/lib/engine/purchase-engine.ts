import crypto from 'crypto';
import { Customer, Purchase, Coupon } from '@/types';
import { getDb } from '@/lib/db';
import { getCurrentYearMonth, formatINR } from '@/lib/formatters';

export interface ProcessPurchaseInput {
  customerIdentifier: string; // Customer Code (CUST-...), Phone, or ID
  billNumber: string;
  billAmountPaise: number;
  couponCode?: string | null;
  notes?: string | null;
  cashierId?: string | null;
  cashierName: string;
}

export interface UnlockedMilestone {
  campaignId: string;
  title: string;
  rewardType: string;
  rewardValue: number;
  rewardDescription: string;
}

export interface ProcessPurchaseResult {
  success: boolean;
  error?: string;
  purchase?: Purchase;
  customer?: Customer;
  discountAppliedPaise?: number;
  pointsEarned?: number;
  spinsEarned?: number;
  unlockedMilestones?: UnlockedMilestone[];
  appliedCoupon?: Coupon | null;
}

/**
 * Handles purchase recording, reward calculation, coupon redemption,
 * points ledgering, and milestone unlocking with complete data integrity.
 */
export async function processPurchase(
  input: ProcessPurchaseInput
): Promise<ProcessPurchaseResult> {
  const db = await getDb();

  // 1. Validate inputs
  const cleanBillNumber = input.billNumber.trim();
  if (!cleanBillNumber) {
    return { success: false, error: 'Bill number is required.' };
  }

  if (input.billAmountPaise <= 0) {
    return { success: false, error: 'Bill amount must be greater than zero.' };
  }

  // Check duplicate bill
  const existingBill = await db.getPurchaseByBillNumber(cleanBillNumber);
  if (existingBill) {
    return {
      success: false,
      error: `Bill #${cleanBillNumber} has already been recorded in the system.`,
    };
  }

  // 2. Identify customer
  let customer: Customer | null = null;
  const ident = input.customerIdentifier.trim();

  if (ident.startsWith('CUST-')) {
    customer = await db.getCustomerByCode(ident);
  } else if (/^\d{10}$/.test(ident.replace(/\D/g, ''))) {
    customer = await db.getCustomerByPhone(ident);
  } else {
    customer = (await db.getCustomerById(ident)) || (await db.getCustomerByCode(ident));
  }

  if (!customer) {
    return { success: false, error: `Customer '${ident}' could not be found.` };
  }

  if (customer.status === 'blocked') {
    return { success: false, error: 'This customer account has been blocked by store admin.' };
  }

  // 3. Coupon validation & discount calculation
  let appliedCoupon: Coupon | null = null;
  let discountAppliedPaise = 0;

  if (input.couponCode && input.couponCode.trim()) {
    const couponCode = input.couponCode.trim().toUpperCase();
    const coupon = await db.getCouponByCode(couponCode);

    if (!coupon) {
      return { success: false, error: `Coupon code '${couponCode}' is invalid.` };
    }

    if (coupon.customer_id !== customer.id) {
      return { success: false, error: `This coupon code belongs to another customer.` };
    }

    if (coupon.status !== 'active') {
      return { success: false, error: `Coupon is already ${coupon.status}.` };
    }

    if (new Date(coupon.expires_at) < new Date()) {
      return { success: false, error: 'This coupon has expired.' };
    }

    if (input.billAmountPaise < coupon.min_purchase_paise) {
      return {
        success: false,
        error: `Bill amount ${formatINR(input.billAmountPaise)} does not meet coupon minimum of ${formatINR(coupon.min_purchase_paise)}.`,
      };
    }

    // Calculate discount
    if (coupon.discount_type === 'fixed') {
      discountAppliedPaise = Math.min(coupon.discount_value, input.billAmountPaise);
    } else if (coupon.discount_type === 'percent') {
      const calculated = Math.round(input.billAmountPaise * (coupon.discount_value / 100));
      discountAppliedPaise = coupon.max_discount_paise
        ? Math.min(calculated, coupon.max_discount_paise)
        : calculated;
    } else if (coupon.discount_type === 'free_item') {
      discountAppliedPaise = 0; // Free physical gift handed out at counter
    }

    appliedCoupon = coupon;
  }

  const finalAmountPaise = Math.max(0, input.billAmountPaise - discountAppliedPaise);

  // 4. Calculate points earned
  const settings = await db.getShopSettings();
  // E.g. points_per_100_inr: 10 points for every 10,000 paise (₹100)
  const pointsRatio = (settings.points_per_100_inr || 10) / 10000;
  const pointsEarned = Math.floor(finalAmountPaise * pointsRatio);

  // 5. Calculate spins earned
  // Standard: 1 spin per ₹500
  const spinsPer500 = settings.spins_per_500_inr || 1;
  let spinsEarned = Math.floor((finalAmountPaise / 50000) * spinsPer500);

  // Single-bill campaign rules
  const activeCampaigns = await db.getCampaigns(true);
  for (const camp of activeCampaigns) {
    if (camp.campaign_type === 'single_bill' && finalAmountPaise >= camp.min_spend_paise) {
      if (camp.reward_type === 'spins') {
        spinsEarned += camp.reward_value;
      }
    }
  }

  // 6. Record purchase
  const now = new Date().toISOString();
  const purchase = await db.createPurchase({
    customer_id: customer.id,
    bill_number: cleanBillNumber,
    bill_amount_paise: input.billAmountPaise,
    discount_applied_paise: discountAppliedPaise,
    final_amount_paise: finalAmountPaise,
    points_earned: pointsEarned,
    spins_earned: spinsEarned,
    coupon_id_used: appliedCoupon?.id || null,
    cashier_id: input.cashierId || null,
    cashier_name: input.cashierName || 'Store Cashier',
    notes: input.notes || null,
    status: 'completed',
    purchase_date: now,
  });

  // 7. Update customer balances
  const updatedPoints = customer.current_points + pointsEarned;
  const updatedSpins = customer.available_spins + spinsEarned;
  const updatedLifetimeSpend = customer.lifetime_spend_paise + finalAmountPaise;

  const updatedCustomer = await db.updateCustomer(customer.id, {
    lifetime_spend_paise: updatedLifetimeSpend,
    current_points: updatedPoints,
    available_spins: updatedSpins,
    visit_count: customer.visit_count + 1,
    last_visit_at: now,
  });

  // 8. Add immutable points transaction
  if (pointsEarned > 0) {
    await db.addPointsTransaction({
      customer_id: customer.id,
      type: 'earn_purchase',
      points_delta: pointsEarned,
      balance_after: updatedPoints,
      reference_id: purchase.id,
      description: `Points earned on Bill #${cleanBillNumber}`,
    });
  }

  // 9. If coupon applied, redeem it
  if (appliedCoupon) {
    await db.redeemCoupon(appliedCoupon.code, purchase.id);
  }

  // 10. Update Monthly Summary & Check Milestones
  const currentMonth = getCurrentYearMonth();
  const summary = await db.updateCustomerMonthlySummary(
    customer.id,
    currentMonth,
    finalAmountPaise,
    1
  );

  const unlockedMilestones: UnlockedMilestone[] = [];

  for (const camp of activeCampaigns) {
    if (camp.campaign_type === 'monthly_cumulative') {
      const alreadyClaimed = summary.claimed_milestones.includes(camp.id);
      if (!alreadyClaimed && summary.total_spend_paise >= camp.min_spend_paise) {
        // Unlock milestone!
        let rewardDesc = '';

        if (camp.reward_type === 'points') {
          const bonusPoints = camp.reward_value;
          const newPtBalance = updatedCustomer.current_points + bonusPoints;
          await db.updateCustomer(customer.id, { current_points: newPtBalance });
          await db.addPointsTransaction({
            customer_id: customer.id,
            type: 'milestone_bonus',
            points_delta: bonusPoints,
            balance_after: newPtBalance,
            description: `Monthly milestone unlocked: ${camp.title}`,
          });
          rewardDesc = `${bonusPoints} bonus points added to wallet`;
        } else if (camp.reward_type === 'coupon' || camp.reward_type === 'gift') {
          const codeSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
          const couponCode = `BONUS-${codeSuffix}`;
          const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString(); // 30 days

          await db.createCoupon({
            customer_id: customer.id,
            code: couponCode,
            title: camp.title,
            discount_type: camp.reward_type === 'gift' ? 'free_item' : 'fixed',
            discount_value: camp.reward_value,
            min_purchase_paise: camp.coupon_details?.min_purchase_paise || 0,
            expires_at: expiresAt,
            status: 'active',
            source: 'milestone',
          });
          rewardDesc = `Coupon ${couponCode} unlocked!`;
        }

        await db.updateCustomerMonthlySummary(customer.id, currentMonth, 0, 0, camp.id);

        unlockedMilestones.push({
          campaignId: camp.id,
          title: camp.title,
          rewardType: camp.reward_type,
          rewardValue: camp.reward_value,
          rewardDescription: rewardDesc,
        });
      }
    }
  }

  // 11. Audit log
  await db.logAudit({
    admin_id: input.cashierId || null,
    action: 'purchase.create',
    target_type: 'purchase',
    target_id: purchase.id,
    details: {
      billNumber: cleanBillNumber,
      amountPaise: input.billAmountPaise,
      discountPaise: discountAppliedPaise,
      finalPaise: finalAmountPaise,
      pointsEarned,
      spinsEarned,
      customerId: customer.id,
    },
  });

  return {
    success: true,
    purchase,
    customer: updatedCustomer,
    discountAppliedPaise,
    pointsEarned,
    spinsEarned,
    unlockedMilestones,
    appliedCoupon,
  };
}
