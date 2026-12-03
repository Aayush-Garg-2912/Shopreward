// ==========================================
// ShopReward - Core TypeScript Type Definitions
// ==========================================

export type Currency = 'INR';

export interface ShopSettings {
  id: string;
  shop_name: string;
  shop_tagline: string;
  shop_phone: string;
  shop_address: string;
  shop_logo_url?: string | null;
  currency: Currency;
  timezone: string;
  points_per_100_inr: number; // e.g. 10
  min_redeem_points: number; // e.g. 100
  point_value_paise: number; // e.g. 100 (100 pts = 100 paise = ₹1)
  spins_per_500_inr: number; // e.g. 1
  welcome_spins: number; // e.g. 1
  created_at: string;
  updated_at: string;
}

export type AdminRole = 'owner' | 'super_admin' | 'admin';

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminAuthPayload {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: AdminRole;
}

export interface Customer {
  id: string;
  customer_code: string; // e.g. "CUST-7K9M2P4X"
  display_name?: string | null;
  phone?: string | null;
  phone_verified: boolean;
  status: 'active' | 'blocked';
  lifetime_spend_paise: number;
  current_points: number;
  available_spins: number;
  total_spins_used: number;
  visit_count: number;
  notes?: string | null;
  last_visit_at: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerSession {
  id: string;
  customer_id: string;
  token_hash: string;
  user_agent?: string | null;
  ip_address?: string | null;
  expires_at: string;
  revoked: boolean;
  last_active_at: string;
  created_at: string;
}

export interface CustomerMonthlySummary {
  id: string;
  customer_id: string;
  year_month: string; // "2026-11"
  total_spend_paise: number;
  purchase_count: number;
  claimed_milestones: string[]; // campaign IDs already claimed
  updated_at: string;
}

export type PurchaseStatus = 'completed' | 'reversed' | 'edited';

export interface Purchase {
  id: string;
  customer_id: string;
  bill_number: string;
  bill_amount_paise: number;
  discount_applied_paise: number;
  final_amount_paise: number;
  points_earned: number;
  spins_earned: number;
  coupon_id_used?: string | null;
  cashier_id?: string | null;
  cashier_name: string;
  notes?: string | null;
  status: PurchaseStatus;
  purchase_date: string;
  created_at: string;
}

export interface PurchaseReversal {
  id: string;
  purchase_id: string;
  reversed_by?: string | null;
  reason: string;
  points_deducted: number;
  spins_deducted: number;
  created_at: string;
}

export type PointsTransactionType =
  | 'earn_purchase'
  | 'redeem_purchase'
  | 'spin_reward'
  | 'milestone_bonus'
  | 'welcome_bonus'
  | 'admin_adjustment'
  | 'purchase_reversal';

export interface PointsTransaction {
  id: string;
  customer_id: string;
  type: PointsTransactionType;
  points_delta: number; // + or -
  balance_after: number;
  reference_id?: string | null;
  description: string;
  created_at: string;
}

export type CampaignType =
  | 'single_bill'
  | 'monthly_cumulative'
  | 'lifetime_tier'
  | 'visit_milestone';

export type RewardType = 'spins' | 'points' | 'coupon' | 'gift';

export interface Campaign {
  id: string;
  title: string;
  description?: string | null;
  campaign_type: CampaignType;
  min_spend_paise: number;
  reward_type: RewardType;
  reward_value: number;
  coupon_details?: {
    discount_type: 'fixed' | 'percent';
    discount_value: number;
    min_purchase_paise: number;
    validity_days: number;
  } | null;
  start_date?: string | null;
  end_date?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface WheelConfiguration {
  id: string;
  title: string;
  description?: string | null;
  is_active: boolean;
  created_at: string;
}

export type WheelRewardType =
  | 'discount_fixed'
  | 'discount_percent'
  | 'points'
  | 'free_gift'
  | 'no_reward';

export interface WheelReward {
  id: string;
  wheel_id: string;
  label: string;
  reward_type: WheelRewardType;
  reward_value: number; // paise for discount_fixed, % for discount_percent, count for points
  min_bill_paise: number;
  weight: number; // Integer probability weight
  stock: number; // -1 for unlimited, 0+ for finite stock
  color: string;
  text_color: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface ScratchGift {
  id: string;
  wheel_reward_id: string; // Links this scratch gift to a specific wheel reward
  title: string;           // Name of gift (e.g. "Cadbury Dairy Milk Silk", "Stainless Steel Mug")
  description?: string | null;
  image_url?: string | null;
  weight: number;          // Probability weight within this wheel reward's scratch card pool
  stock: number;           // -1 for unlimited, 0+ for remaining
  is_active: boolean;
  created_at: string;
}

export interface ScratchClaim {
  id: string;
  wheel_reward_id: string;
  wheel_reward_label: string;
  scratch_gift_id: string;
  gift_title: string;
  customer_code?: string | null;
  bill_number?: string | null;
  claimed_at: string;
}

export interface ScratchSession {
  id: string;
  token: string;
  wheel_reward_id: string;
  wheel_reward_label: string;
  status: 'pending' | 'scratched';
  scratch_gift_id?: string | null;
  gift_title?: string | null;
  gift_description?: string | null;
  created_at: string;
  scratched_at?: string | null;
  expires_at: string;
}

export type CouponStatus = 'active' | 'redeemed' | 'expired' | 'cancelled';
export type CouponDiscountType = 'fixed' | 'percent' | 'free_item';

export interface Coupon {
  id: string;
  customer_id: string;
  code: string;
  title: string;
  discount_type: CouponDiscountType;
  discount_value: number; // paise or percent
  min_purchase_paise: number;
  max_discount_paise?: number | null;
  expires_at: string;
  status: CouponStatus;
  source: 'spin' | 'milestone' | 'campaign' | 'admin';
  redeemed_at?: string | null;
  redeemed_in_purchase_id?: string | null;
  created_at: string;
}

export interface Spin {
  id: string;
  customer_id: string;
  wheel_reward_id: string;
  reward_type: WheelRewardType;
  reward_label: string;
  reward_value: number;
  coupon_id?: string | null;
  points_awarded: number;
  ip_address?: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  admin_id?: string | null;
  action: string;
  target_type: string;
  target_id?: string | null;
  details?: Record<string, unknown> | null;
  ip_address?: string | null;
  created_at: string;
}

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

export interface CustomerHomeData {
  customer: Customer;
  shop: ShopSettings;
  monthlySummary: CustomerMonthlySummary;
  recentPurchases: Purchase[];
  activeCoupons: Coupon[];
  recentSpins: Spin[];
  campaigns: Campaign[];
}
