import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import {
  AdminUser,
  AuditLog,
  Campaign,
  Coupon,
  Customer,
  CustomerMonthlySummary,
  CustomerSession,
  PointsTransaction,
  Purchase,
  PurchaseReversal,
  ShopSettings,
  Spin,
  WheelConfiguration,
  WheelReward,
  ScratchGift,
  ScratchClaim,
  ScratchSession,
} from '@/types';
import { DatabaseRepository, DashboardAnalytics } from './types';
import { getCurrentYearMonth } from '../formatters';

interface DatabaseSchema {
  shop_settings: ShopSettings;
  admin_users: AdminUser[];
  customers: Customer[];
  customer_sessions: CustomerSession[];
  customer_monthly_summary: CustomerMonthlySummary[];
  purchases: Purchase[];
  purchase_reversals: PurchaseReversal[];
  points_transactions: PointsTransaction[];
  campaigns: Campaign[];
  wheel_configurations: WheelConfiguration[];
  wheel_rewards: WheelReward[];
  scratch_gifts: ScratchGift[];
  scratch_claims: ScratchClaim[];
  scratch_sessions: ScratchSession[];
  spins: Spin[];
  coupons: Coupon[];
  audit_logs: AuditLog[];
}

function resolveDataDir(): string {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'shopreward-data');
  }
  const localDir = path.join(process.cwd(), '.data');
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    fs.accessSync(localDir, fs.constants.W_OK);
    return localDir;
  } catch {
    return path.join(os.tmpdir(), 'shopreward-data');
  }
}

const DATA_DIR = resolveDataDir();
const DATA_FILE = path.join(DATA_DIR, 'shopreward_store.json');

function generateUUID(): string {
  return crypto.randomUUID();
}

function getScratchSignSecret(): string {
  return (
    process.env.ADMIN_JWT_SECRET ||
    process.env.SESSION_SECRET ||
    'shopreward_scratch_hmac_fallback_key_32bytes'
  );
}

function signScratchPayload(payload: {
  id: string;
  r: string;
  l: string;
  e: number;
}): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getScratchSignSecret())
    .update(b64)
    .digest('base64url')
    .slice(0, 16);
  return `sr_${b64}.${sig}`;
}

function verifyScratchToken(
  token: string
): { id: string; r: string; l: string; e: number } | null {
  if (!token.startsWith('sr_')) return null;
  const parts = token.slice(3).split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getScratchSignSecret())
    .update(b64)
    .digest('base64url')
    .slice(0, 16);
  if (sig !== expectedSig) return null;
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf-8'));
  } catch {
    return null;
  }
}

function getInitialState(): DatabaseSchema {
  const now = new Date().toISOString();
  const currentMonth = getCurrentYearMonth();

  const settings: ShopSettings = {
    id: 'a0000000-0000-0000-0000-000000000001',
    shop_name: 'Apna Supermarket',
    shop_tagline: 'Aapki Apni Dukan - Har Kharid Par Rewards & Bachat!',
    shop_phone: '+91 98765 43210',
    shop_address: 'Shop No. 12, Main Market, MG Road, New Delhi, 110001',
    shop_logo_url: null,
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    points_per_100_inr: 10,
    min_redeem_points: 100,
    point_value_paise: 100, // 100 points = ₹1 (100 paise)
    spins_per_500_inr: 1,
    welcome_spins: 1,
    created_at: now,
    updated_at: now,
  };

  const adminUsers: AdminUser[] = [
    {
      id: 'a1000000-0000-0000-0000-000000000001',
      username: 'admin',
      email: 'admin@shopreward.local',
      password_hash: '$2b$10$7Aw5y3GKhwvNDAZv.OoR6eYducZPKrBs6J/XArVgxXO8LPlb3rpeu', // Admin@123456
      full_name: 'Rajesh Kumar (Store Owner)',
      role: 'owner',
      is_active: true,
      last_login_at: now,
      created_at: now,
      updated_at: now,
    },
  ];

  const wheelConfig: WheelConfiguration = {
    id: 'b0000000-0000-0000-0000-000000000001',
    title: 'Dhamaka Spin & Win Wheel',
    description: 'Spin on every visit & win instant store discounts and bonus points!',
    is_active: true,
    created_at: now,
  };

  const wheelRewards: WheelReward[] = [
    {
      id: 'c0000000-0000-0000-0000-000000000001',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹500+ → Mystery Gift',
      reward_type: 'free_gift',
      reward_value: 50000,
      min_bill_paise: 50000, // min bill ₹500
      weight: 20,
      stock: -1,
      color: '#EA580C', // Orange
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 1,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000002',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹1,000+ → Mega Gift',
      reward_type: 'free_gift',
      reward_value: 100000,
      min_bill_paise: 100000, // min bill ₹1000
      weight: 15,
      stock: -1,
      color: '#7C3AED', // Purple
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 2,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000003',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹300+ → Surprise Gift',
      reward_type: 'free_gift',
      reward_value: 30000,
      min_bill_paise: 30000, // min bill ₹300
      weight: 15,
      stock: -1,
      color: '#D97706', // Amber
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 3,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000004',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹750+ → Special Gift',
      reward_type: 'free_gift',
      reward_value: 75000,
      min_bill_paise: 75000, // min bill ₹750
      weight: 10,
      stock: -1,
      color: '#2563EB', // Blue
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 4,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000005',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹2,000+ → Bumper Gift',
      reward_type: 'free_gift',
      reward_value: 200000,
      min_bill_paise: 200000, // min bill ₹2000
      weight: 5,
      stock: -1,
      color: '#DC2626', // Red
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 5,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000006',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹400+ → Sweet Gift',
      reward_type: 'free_gift',
      reward_value: 40000,
      min_bill_paise: 40000, // min bill ₹400
      weight: 12,
      stock: -1,
      color: '#059669', // Emerald
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 6,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000007',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹1,500+ → VIP Gift',
      reward_type: 'free_gift',
      reward_value: 150000,
      min_bill_paise: 150000, // min bill ₹1500
      weight: 8,
      stock: -1,
      color: '#DB2777', // Pink
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 7,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000008',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹600+ → Instant Gift',
      reward_type: 'free_gift',
      reward_value: 60000,
      min_bill_paise: 60000, // min bill ₹600
      weight: 10,
      stock: -1,
      color: '#0891B2', // Cyan
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 8,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000009',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹250+ → Lucky Gift',
      reward_type: 'free_gift',
      reward_value: 25000,
      min_bill_paise: 25000, // min bill ₹250
      weight: 15,
      stock: -1,
      color: '#CA8A04', // Yellow/Gold
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 9,
      created_at: now,
    },
    {
      id: 'c0000000-0000-0000-0000-000000000010',
      wheel_id: wheelConfig.id,
      label: 'Shop ₹800+ → Festive Gift',
      reward_type: 'free_gift',
      reward_value: 80000,
      min_bill_paise: 80000, // min bill ₹800
      weight: 10,
      stock: -1,
      color: '#4F46E5', // Indigo
      text_color: '#FFFFFF',
      is_active: true,
      sort_order: 10,
      created_at: now,
    },
  ];

  const scratchGifts: ScratchGift[] = [
    // Reward 1: Shop ₹500+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000001', title: 'Stainless Steel Travel Mug', description: 'Double wall thermal mug', weight: 30, stock: 50, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000001', title: 'Cadbury Celebrations Gift Pack', description: 'Rich chocolate assorted box', weight: 30, stock: 40, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000001', title: '₹50 Flat Instant Discount', description: 'Deducted directly on your bill', weight: 25, stock: -1, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000001', title: 'Executive Parker Pen', description: 'Smooth rollerball metal pen', weight: 15, stock: 20, is_active: true, created_at: now },

    // Reward 2: Shop ₹1,000+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000002', title: 'Smart Fitness Band', description: 'Heart-rate & step tracker', weight: 15, stock: 10, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000002', title: 'Wireless Bluetooth Earbuds', description: 'Deep bass wireless pods', weight: 20, stock: 15, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000002', title: 'Insulated Hot & Cold Flask', description: '750ml stainless vacuum flask', weight: 35, stock: 30, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000002', title: '₹150 Cash Discount Voucher', description: 'Applicable immediately', weight: 30, stock: -1, is_active: true, created_at: now },

    // Reward 3: Shop ₹300+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000003', title: 'Cadbury Dairy Milk Silk', description: 'Classic silk bar 60g', weight: 40, stock: 60, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000003', title: 'Designer Metal Keychain', description: 'Premium laser finished keychain', weight: 30, stock: 50, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000003', title: '₹30 Instant Cash Discount', description: 'Instant cash off on bill', weight: 30, stock: -1, is_active: true, created_at: now },

    // Reward 4: Shop ₹750+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000004', title: 'Ceramic Designer Mug Set', description: 'Pack of 2 glazed cups', weight: 35, stock: 30, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000004', title: '₹100 Flat Bill Voucher', description: 'Instant discount at register', weight: 35, stock: -1, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000004', title: 'Compact Pocket Power Bank', description: '5000mAh mini battery', weight: 30, stock: 15, is_active: true, created_at: now },

    // Reward 5: Shop ₹2,000+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000005', title: 'Over-Ear Wireless Headphones', description: 'High definition audio', weight: 20, stock: 8, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000005', title: '10,000mAh Fast Power Bank', description: 'Dual USB quick charge', weight: 30, stock: 15, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000005', title: '₹300 Instant Cash Discount', description: 'Mega shopping reward', weight: 30, stock: -1, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000005', title: 'Smartwatch HD Display', description: 'Bluetooth calling smartwatch', weight: 20, stock: 5, is_active: true, created_at: now },

    // Reward 6: Shop ₹400+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000006', title: 'KitKat Dessert Delight', description: 'Crispy wafer dessert chocolate', weight: 40, stock: 50, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000006', title: '₹40 Bill Discount', description: 'Direct deduction on purchase', weight: 40, stock: -1, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000006', title: 'Premium Cotton Hand Towel', description: '100% pure cotton', weight: 20, stock: 30, is_active: true, created_at: now },

    // Reward 7: Shop ₹1,500+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000007', title: 'Hardtop Travel Duffle Bag', description: 'Waterproof gym & travel bag', weight: 25, stock: 10, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000007', title: '₹200 Cash Voucher', description: 'Instant cash off at counter', weight: 35, stock: -1, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000007', title: 'Portable Bluetooth Speaker', description: 'Rugged bass speaker with torch', weight: 25, stock: 12, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000007', title: 'Luxury Deo Body Spray', description: 'Long lasting masculine fragrance', weight: 15, stock: 20, is_active: true, created_at: now },

    // Reward 8: Shop ₹600+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000008', title: 'Borosilicate Glass Bottle', description: 'Eco-friendly bamboo cap bottle', weight: 35, stock: 40, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000008', title: '₹60 Discount Voucher', description: 'Flat deduction on bill', weight: 35, stock: -1, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000008', title: 'Gourmet Cookies Tin', description: 'Butter butter cookies box', weight: 30, stock: 25, is_active: true, created_at: now },

    // Reward 9: Shop ₹250+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000009', title: 'Cadbury 5-Star Chocolate Pack', description: 'Caramel filled bar', weight: 50, stock: 80, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000009', title: '₹25 Cashback Discount', description: 'Instant rebate on small shopping', weight: 50, stock: -1, is_active: true, created_at: now },

    // Reward 10: Shop ₹800+
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000010', title: 'Stainless Steel Insulated Lunchbox', description: 'Leakproof tiffin box', weight: 35, stock: 25, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000010', title: '₹100 Flat Voucher', description: 'Festival shopping rebate', weight: 35, stock: -1, is_active: true, created_at: now },
    { id: generateUUID(), wheel_reward_id: 'c0000000-0000-0000-0000-000000000010', title: 'Scented Candle Gift Set', description: 'Lavender aromatic jar candle', weight: 30, stock: 20, is_active: true, created_at: now },
  ];

  const campaigns: Campaign[] = [
    {
      id: 'd0000000-0000-0000-0000-000000000001',
      title: 'Monthly Shopper Bronze',
      description: 'Spend ₹2,000 in a calendar month to get 50 bonus points!',
      campaign_type: 'monthly_cumulative',
      min_spend_paise: 200000, // ₹2,000
      reward_type: 'points',
      reward_value: 50,
      is_active: true,
      created_at: now,
    },
    {
      id: 'd0000000-0000-0000-0000-000000000002',
      title: 'Monthly Shopper Silver',
      description: 'Spend ₹5,000 in a calendar month and unlock a ₹100 Shopping Voucher!',
      campaign_type: 'monthly_cumulative',
      min_spend_paise: 500000, // ₹5,000
      reward_type: 'coupon',
      reward_value: 10000, // ₹100
      coupon_details: {
        discount_type: 'fixed',
        discount_value: 10000,
        min_purchase_paise: 50000,
        validity_days: 30,
      },
      is_active: true,
      created_at: now,
    },
    {
      id: 'd0000000-0000-0000-0000-000000000003',
      title: 'Monthly Shopper Gold Super Saver',
      description: 'Spend ₹10,000 in a calendar month to receive an Exclusive Premium Gift + 200 Points!',
      campaign_type: 'monthly_cumulative',
      min_spend_paise: 1000000, // ₹10,000
      reward_type: 'gift',
      reward_value: 200,
      is_active: true,
      created_at: now,
    },
    {
      id: 'd0000000-0000-0000-0000-000000000004',
      title: 'Big Basket Bill Bonanza',
      description: 'Single bill above ₹1,000 gets 2 bonus lucky spins!',
      campaign_type: 'single_bill',
      min_spend_paise: 100000, // ₹1,000
      reward_type: 'spins',
      reward_value: 2,
      is_active: true,
      created_at: now,
    },
  ];

  // Sample realistic customers
  const sampleCustomer1: Customer = {
    id: 'e0000000-0000-0000-0000-000000000001',
    customer_code: 'CUST-8K9N2P4X',
    display_name: 'Pooja Verma',
    phone: '9876543211',
    phone_verified: false,
    status: 'active',
    lifetime_spend_paise: 485000, // ₹4,850
    current_points: 240,
    available_spins: 2,
    total_spins_used: 3,
    visit_count: 4,
    notes: 'Regular weekend shopper',
    last_visit_at: now,
    created_at: new Date(Date.now() - 25 * 86400000).toISOString(),
    updated_at: now,
  };

  const sampleCustomer2: Customer = {
    id: 'e0000000-0000-0000-0000-000000000002',
    customer_code: 'CUST-3M7F9Q1L',
    display_name: 'Vikram Singh',
    phone: '9812345678',
    phone_verified: false,
    status: 'active',
    lifetime_spend_paise: 220000, // ₹2,200
    current_points: 110,
    available_spins: 1,
    total_spins_used: 1,
    visit_count: 2,
    notes: null,
    last_visit_at: now,
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
    updated_at: now,
  };

  const samplePurchases: Purchase[] = [
    {
      id: generateUUID(),
      customer_id: sampleCustomer1.id,
      bill_number: 'BILL-10021',
      bill_amount_paise: 185000, // ₹1,850
      discount_applied_paise: 0,
      final_amount_paise: 185000,
      points_earned: 185,
      spins_earned: 3,
      cashier_id: adminUsers[0].id,
      cashier_name: adminUsers[0].full_name,
      status: 'completed',
      purchase_date: new Date(Date.now() - 3 * 86400000).toISOString(),
      created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: generateUUID(),
      customer_id: sampleCustomer1.id,
      bill_number: 'BILL-10045',
      bill_amount_paise: 300000, // ₹3,000
      discount_applied_paise: 1000, // ₹10 coupon applied
      final_amount_paise: 299000,
      points_earned: 299,
      spins_earned: 5,
      cashier_id: adminUsers[0].id,
      cashier_name: adminUsers[0].full_name,
      status: 'completed',
      purchase_date: new Date(Date.now() - 1 * 86400000).toISOString(),
      created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
    {
      id: generateUUID(),
      customer_id: sampleCustomer2.id,
      bill_number: 'BILL-10078',
      bill_amount_paise: 220000, // ₹2,200
      discount_applied_paise: 0,
      final_amount_paise: 220000,
      points_earned: 220,
      spins_earned: 4,
      cashier_id: adminUsers[0].id,
      cashier_name: adminUsers[0].full_name,
      status: 'completed',
      purchase_date: new Date(Date.now() - 6 * 3600000).toISOString(),
      created_at: new Date(Date.now() - 6 * 3600000).toISOString(),
    },
  ];

  const sampleMonthlySummary: CustomerMonthlySummary[] = [
    {
      id: generateUUID(),
      customer_id: sampleCustomer1.id,
      year_month: currentMonth,
      total_spend_paise: 485000,
      purchase_count: 2,
      claimed_milestones: ['d0000000-0000-0000-0000-000000000001'],
      updated_at: now,
    },
    {
      id: generateUUID(),
      customer_id: sampleCustomer2.id,
      year_month: currentMonth,
      total_spend_paise: 220000,
      purchase_count: 1,
      claimed_milestones: ['d0000000-0000-0000-0000-000000000001'],
      updated_at: now,
    },
  ];

  const sampleCoupons: Coupon[] = [
    {
      id: generateUUID(),
      customer_id: sampleCustomer1.id,
      code: 'DHAMAKA-10OFF',
      title: '₹10 Off on ₹100+',
      discount_type: 'fixed',
      discount_value: 1000,
      min_purchase_paise: 10000,
      expires_at: new Date(Date.now() + 14 * 86400000).toISOString(),
      status: 'active',
      source: 'spin',
      created_at: now,
    },
    {
      id: generateUUID(),
      customer_id: sampleCustomer1.id,
      code: 'SILVER-100OFF',
      title: '₹100 Off Monthly Milestone Reward',
      discount_type: 'fixed',
      discount_value: 10000,
      min_purchase_paise: 50000,
      expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
      status: 'active',
      source: 'milestone',
      created_at: now,
    },
  ];

  return {
    shop_settings: settings,
    admin_users: adminUsers,
    customers: [sampleCustomer1, sampleCustomer2],
    customer_sessions: [],
    customer_monthly_summary: sampleMonthlySummary,
    purchases: samplePurchases,
    purchase_reversals: [],
    points_transactions: [
      {
        id: generateUUID(),
        customer_id: sampleCustomer1.id,
        type: 'earn_purchase',
        points_delta: 185,
        balance_after: 185,
        description: 'Earned on Bill BILL-10021',
        created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
      },
      {
        id: generateUUID(),
        customer_id: sampleCustomer1.id,
        type: 'earn_purchase',
        points_delta: 299,
        balance_after: 484,
        description: 'Earned on Bill BILL-10045',
        created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
      },
      {
        id: generateUUID(),
        customer_id: sampleCustomer2.id,
        type: 'earn_purchase',
        points_delta: 220,
        balance_after: 220,
        description: 'Earned on Bill BILL-10078',
        created_at: new Date(Date.now() - 6 * 3600000).toISOString(),
      },
    ],
    campaigns,
    wheel_configurations: [wheelConfig],
    wheel_rewards: wheelRewards,
    scratch_gifts: scratchGifts,
    scratch_claims: [],
    scratch_sessions: [],
    spins: [],
    coupons: sampleCoupons,
    audit_logs: [
      {
        id: generateUUID(),
        admin_id: adminUsers[0].id,
        action: 'system.init',
        target_type: 'system',
        target_id: 'initial',
        details: { message: 'ShopReward system initialized with seed data' },
        created_at: now,
      },
    ],
  };
}

export class LocalFileStore implements DatabaseRepository {
  private inMemoryData: DatabaseSchema | null = null;

  private async load(): Promise<DatabaseSchema> {
    if (this.inMemoryData) return this.inMemoryData;

    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DATA_FILE)) {
        const fileContent = fs.readFileSync(DATA_FILE, 'utf-8');
        this.inMemoryData = JSON.parse(fileContent);
        if (!this.inMemoryData!.scratch_gifts || this.inMemoryData!.scratch_gifts.length === 0) {
          const fresh = getInitialState();
          this.inMemoryData!.scratch_gifts = fresh.scratch_gifts;
          this.inMemoryData!.wheel_rewards = fresh.wheel_rewards;
        }
        if (!this.inMemoryData!.scratch_claims) {
          this.inMemoryData!.scratch_claims = [];
        }
        if (!this.inMemoryData!.scratch_sessions) {
          this.inMemoryData!.scratch_sessions = [];
        }
        return this.inMemoryData!;
      }
    } catch (err) {
      console.warn('Could not load persistent JSON store, falling back to initial state:', err);
    }

    this.inMemoryData = getInitialState();
    await this.save();
    return this.inMemoryData;
  }

  private async save(): Promise<void> {
    if (!this.inMemoryData) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tempFile = path.join(DATA_DIR, `temp_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
      fs.writeFileSync(tempFile, JSON.stringify(this.inMemoryData, null, 2), 'utf-8');
      try {
        fs.renameSync(tempFile, DATA_FILE);
      } catch {
        // Fallback for Windows file locks
        fs.copyFileSync(tempFile, DATA_FILE);
        try { fs.unlinkSync(tempFile); } catch {}
      }
    } catch (err) {
      console.error('Error saving database to file:', err);
    }
  }

  // Shop Settings
  async getShopSettings(): Promise<ShopSettings> {
    const data = await this.load();
    return data.shop_settings;
  }

  async updateShopSettings(updates: Partial<ShopSettings>): Promise<ShopSettings> {
    const data = await this.load();
    data.shop_settings = {
      ...data.shop_settings,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    await this.save();
    return data.shop_settings;
  }

  // Admin Users
  async getAdminByEmail(emailOrUsername: string): Promise<AdminUser | null> {
    const data = await this.load();
    const clean = emailOrUsername.trim().toLowerCase();
    return (
      data.admin_users.find(
        (u) => u.email.toLowerCase() === clean || u.username.toLowerCase() === clean
      ) || null
    );
  }

  async getAdminById(id: string): Promise<AdminUser | null> {
    const data = await this.load();
    return data.admin_users.find((u) => u.id === id) || null;
  }

  async updateAdminLastLogin(id: string): Promise<void> {
    const data = await this.load();
    const admin = data.admin_users.find((u) => u.id === id);
    if (admin) {
      admin.last_login_at = new Date().toISOString();
      await this.save();
    }
  }

  async getAllAdmins(): Promise<AdminUser[]> {
    const data = await this.load();
    return data.admin_users;
  }

  async createAdmin(admin: Omit<AdminUser, 'id' | 'created_at' | 'updated_at'>): Promise<AdminUser> {
    const data = await this.load();
    const now = new Date().toISOString();
    const newAdmin: AdminUser = {
      ...admin,
      id: generateUUID(),
      created_at: now,
      updated_at: now,
    };
    data.admin_users.push(newAdmin);
    await this.save();
    return newAdmin;
  }

  async updateAdminCredentials(
    id: string,
    updates: { email?: string; username?: string; full_name?: string; password_hash?: string }
  ): Promise<AdminUser> {
    const data = await this.load();
    const idx = data.admin_users.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('Admin user not found');

    if (updates.email) {
      const cleanEmail = updates.email.trim().toLowerCase();
      const conflict = data.admin_users.find(
        (u) => u.id !== id && u.email.toLowerCase() === cleanEmail
      );
      if (conflict) throw new Error('This email is already in use');
    }

    if (updates.username) {
      const cleanUser = updates.username.trim().toLowerCase();
      const conflict = data.admin_users.find(
        (u) => u.id !== id && u.username.toLowerCase() === cleanUser
      );
      if (conflict) throw new Error('This username is already taken');
    }

    data.admin_users[idx] = {
      ...data.admin_users[idx],
      ...(updates.email ? { email: updates.email.trim().toLowerCase() } : {}),
      ...(updates.username ? { username: updates.username.trim().toLowerCase() } : {}),
      ...(updates.full_name ? { full_name: updates.full_name.trim() } : {}),
      ...(updates.password_hash ? { password_hash: updates.password_hash } : {}),
      updated_at: new Date().toISOString(),
    };
    await this.save();
    return data.admin_users[idx];
  }

  // Customers
  async createCustomer(
    cust: Omit<Customer, 'id' | 'created_at' | 'updated_at' | 'last_visit_at'> & { notes?: string }
  ): Promise<Customer> {
    const data = await this.load();
    const now = new Date().toISOString();
    const newCust: Customer = {
      ...cust,
      id: generateUUID(),
      last_visit_at: now,
      created_at: now,
      updated_at: now,
    };
    data.customers.push(newCust);
    await this.save();
    return newCust;
  }

  async getCustomerById(id: string): Promise<Customer | null> {
    const data = await this.load();
    return data.customers.find((c) => c.id === id) || null;
  }

  async getCustomerByCode(code: string): Promise<Customer | null> {
    const data = await this.load();
    const clean = code.trim().toUpperCase();
    return data.customers.find((c) => c.customer_code.toUpperCase() === clean) || null;
  }

  async getCustomerByPhone(phone: string): Promise<Customer | null> {
    const data = await this.load();
    const clean = phone.replace(/\D/g, '');
    return data.customers.find((c) => (c.phone ? c.phone.replace(/\D/g, '') === clean : false)) || null;
  }

  async updateCustomer(id: string, updates: Partial<Customer>): Promise<Customer> {
    const data = await this.load();
    const index = data.customers.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Customer not found');

    data.customers[index] = {
      ...data.customers[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    await this.save();
    return data.customers[index];
  }

  async searchCustomers(query: string): Promise<Customer[]> {
    const data = await this.load();
    const q = query.trim().toLowerCase();
    if (!q) return data.customers.slice(0, 20);

    return data.customers.filter((c) => {
      const codeMatch = c.customer_code.toLowerCase().includes(q);
      const nameMatch = c.display_name?.toLowerCase().includes(q);
      const phoneMatch = c.phone?.toLowerCase().includes(q);
      return codeMatch || nameMatch || phoneMatch;
    });
  }

  async getAllCustomers(limit = 50, offset = 0): Promise<{ customers: Customer[]; total: number }> {
    const data = await this.load();
    const total = data.customers.length;
    // Sort by recent visit
    const sorted = [...data.customers].sort(
      (a, b) => new Date(b.last_visit_at).getTime() - new Date(a.last_visit_at).getTime()
    );
    const customers = sorted.slice(offset, offset + limit);
    return { customers, total };
  }

  // Sessions
  async createSession(
    session: Omit<CustomerSession, 'id' | 'created_at' | 'last_active_at' | 'revoked'>
  ): Promise<CustomerSession> {
    const data = await this.load();
    const now = new Date().toISOString();
    const newSession: CustomerSession = {
      ...session,
      id: generateUUID(),
      revoked: false,
      last_active_at: now,
      created_at: now,
    };
    data.customer_sessions.push(newSession);
    await this.save();
    return newSession;
  }

  async getSessionByTokenHash(tokenHash: string): Promise<CustomerSession | null> {
    const data = await this.load();
    return data.customer_sessions.find((s) => s.token_hash === tokenHash) || null;
  }

  async touchSession(id: string): Promise<void> {
    const data = await this.load();
    const s = data.customer_sessions.find((x) => x.id === id);
    if (s) {
      s.last_active_at = new Date().toISOString();
      await this.save();
    }
  }

  async revokeSession(id: string): Promise<void> {
    const data = await this.load();
    const s = data.customer_sessions.find((x) => x.id === id);
    if (s) {
      s.revoked = true;
      await this.save();
    }
  }

  // Monthly Summary
  async getCustomerMonthlySummary(
    customerId: string,
    yearMonth: string
  ): Promise<CustomerMonthlySummary> {
    const data = await this.load();
    let summary = data.customer_monthly_summary.find(
      (m) => m.customer_id === customerId && m.year_month === yearMonth
    );

    if (!summary) {
      summary = {
        id: generateUUID(),
        customer_id: customerId,
        year_month: yearMonth,
        total_spend_paise: 0,
        purchase_count: 0,
        claimed_milestones: [],
        updated_at: new Date().toISOString(),
      };
      data.customer_monthly_summary.push(summary);
      await this.save();
    }

    return summary;
  }

  async updateCustomerMonthlySummary(
    customerId: string,
    yearMonth: string,
    spendDeltaPaise: number,
    purchaseDelta: number,
    addMilestone?: string
  ): Promise<CustomerMonthlySummary> {
    const data = await this.load();
    let summary = data.customer_monthly_summary.find(
      (m) => m.customer_id === customerId && m.year_month === yearMonth
    );

    const now = new Date().toISOString();
    if (!summary) {
      summary = {
        id: generateUUID(),
        customer_id: customerId,
        year_month: yearMonth,
        total_spend_paise: Math.max(0, spendDeltaPaise),
        purchase_count: Math.max(0, purchaseDelta),
        claimed_milestones: addMilestone ? [addMilestone] : [],
        updated_at: now,
      };
      data.customer_monthly_summary.push(summary);
    } else {
      summary.total_spend_paise = Math.max(0, summary.total_spend_paise + spendDeltaPaise);
      summary.purchase_count = Math.max(0, summary.purchase_count + purchaseDelta);
      if (addMilestone && !summary.claimed_milestones.includes(addMilestone)) {
        summary.claimed_milestones.push(addMilestone);
      }
      summary.updated_at = now;
    }

    await this.save();
    return summary;
  }

  // Purchases
  async createPurchase(purchase: Omit<Purchase, 'id' | 'created_at'>): Promise<Purchase> {
    const data = await this.load();
    const now = new Date().toISOString();

    // Check duplicate bill number
    const existingBill = data.purchases.find(
      (p) => p.bill_number.toLowerCase() === purchase.bill_number.toLowerCase()
    );
    if (existingBill) {
      throw new Error(`Bill number '${purchase.bill_number}' already exists in the system.`);
    }

    const newPurchase: Purchase = {
      ...purchase,
      id: generateUUID(),
      created_at: now,
    };

    data.purchases.push(newPurchase);
    await this.save();
    return newPurchase;
  }

  async getPurchasesByCustomerId(customerId: string, limit = 50): Promise<Purchase[]> {
    const data = await this.load();
    return data.purchases
      .filter((p) => p.customer_id === customerId)
      .sort((a, b) => new Date(b.purchase_date).getTime() - new Date(a.purchase_date).getTime())
      .slice(0, limit);
  }

  async getPurchaseByBillNumber(billNumber: string): Promise<Purchase | null> {
    const data = await this.load();
    return (
      data.purchases.find(
        (p) => p.bill_number.toLowerCase() === billNumber.trim().toLowerCase()
      ) || null
    );
  }

  async getPurchaseById(id: string): Promise<Purchase | null> {
    const data = await this.load();
    return data.purchases.find((p) => p.id === id) || null;
  }

  async getAllPurchases(limit = 100, offset = 0): Promise<{ purchases: Purchase[]; total: number }> {
    const data = await this.load();
    const sorted = [...data.purchases].sort(
      (a, b) => new Date(b.purchase_date).getTime() - new Date(a.purchase_date).getTime()
    );
    const total = sorted.length;
    const purchases = sorted.slice(offset, offset + limit);
    return { purchases, total };
  }

  async reversePurchase(
    purchaseId: string,
    reversedBy: string,
    reason: string
  ): Promise<{ purchase: Purchase; reversal: PurchaseReversal }> {
    const data = await this.load();
    const purchase = data.purchases.find((p) => p.id === purchaseId);
    if (!purchase) throw new Error('Purchase not found');
    if (purchase.status === 'reversed') throw new Error('Purchase is already reversed');

    purchase.status = 'reversed';

    const reversal: PurchaseReversal = {
      id: generateUUID(),
      purchase_id: purchase.id,
      reversed_by: reversedBy,
      reason,
      points_deducted: purchase.points_earned,
      spins_deducted: purchase.spins_earned,
      created_at: new Date().toISOString(),
    };

    data.purchase_reversals.push(reversal);

    // Update customer stats
    const customer = data.customers.find((c) => c.id === purchase.customer_id);
    if (customer) {
      customer.lifetime_spend_paise = Math.max(
        0,
        customer.lifetime_spend_paise - purchase.final_amount_paise
      );
      customer.current_points = Math.max(0, customer.current_points - purchase.points_earned);
      customer.available_spins = Math.max(0, customer.available_spins - purchase.spins_earned);
      customer.updated_at = new Date().toISOString();

      // Deduct in points ledger
      if (purchase.points_earned > 0) {
        data.points_transactions.push({
          id: generateUUID(),
          customer_id: customer.id,
          type: 'purchase_reversal',
          points_delta: -purchase.points_earned,
          balance_after: customer.current_points,
          reference_id: purchase.id,
          description: `Purchase reversed (Bill #${purchase.bill_number}): ${reason}`,
          created_at: new Date().toISOString(),
        });
      }
    }

    // Recalculate monthly summary
    const purchaseYearMonth = purchase.purchase_date.slice(0, 7);
    const summary = data.customer_monthly_summary.find(
      (m) => m.customer_id === purchase.customer_id && m.year_month === purchaseYearMonth
    );
    if (summary) {
      summary.total_spend_paise = Math.max(0, summary.total_spend_paise - purchase.final_amount_paise);
      summary.purchase_count = Math.max(0, summary.purchase_count - 1);
      summary.updated_at = new Date().toISOString();
    }

    await this.save();
    return { purchase, reversal };
  }

  // Points Ledger
  async addPointsTransaction(
    tx: Omit<PointsTransaction, 'id' | 'created_at'>
  ): Promise<PointsTransaction> {
    const data = await this.load();
    const newTx: PointsTransaction = {
      ...tx,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    data.points_transactions.push(newTx);
    await this.save();
    return newTx;
  }

  async getPointsTransactionsByCustomer(
    customerId: string,
    limit = 50
  ): Promise<PointsTransaction[]> {
    const data = await this.load();
    return data.points_transactions
      .filter((t) => t.customer_id === customerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
  }

  // Campaigns
  async getCampaigns(onlyActive = false): Promise<Campaign[]> {
    const data = await this.load();
    if (onlyActive) {
      return data.campaigns.filter((c) => c.is_active);
    }
    return data.campaigns;
  }

  async getCampaignById(id: string): Promise<Campaign | null> {
    const data = await this.load();
    return data.campaigns.find((c) => c.id === id) || null;
  }

  async createCampaign(campaign: Omit<Campaign, 'id' | 'created_at'>): Promise<Campaign> {
    const data = await this.load();
    const newCamp: Campaign = {
      ...campaign,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    data.campaigns.push(newCamp);
    await this.save();
    return newCamp;
  }

  async updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign> {
    const data = await this.load();
    const index = data.campaigns.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Campaign not found');

    data.campaigns[index] = {
      ...data.campaigns[index],
      ...updates,
    };
    await this.save();
    return data.campaigns[index];
  }

  async deleteCampaign(id: string): Promise<void> {
    const data = await this.load();
    data.campaigns = data.campaigns.filter((c) => c.id !== id);
    await this.save();
  }

  // Wheel & Rewards
  async getActiveWheel(): Promise<WheelConfiguration | null> {
    const data = await this.load();
    return data.wheel_configurations.find((w) => w.is_active) || null;
  }

  async getWheelRewards(wheelId?: string, onlyActive = true): Promise<WheelReward[]> {
    const data = await this.load();
    return data.wheel_rewards
      .filter((r) => {
        const matchesWheel = wheelId ? r.wheel_id === wheelId : true;
        const matchesActive = onlyActive ? r.is_active : true;
        return matchesWheel && matchesActive;
      })
      .sort((a, b) => a.sort_order - b.sort_order);
  }

  async getWheelRewardById(id: string): Promise<WheelReward | null> {
    const data = await this.load();
    return data.wheel_rewards.find((r) => r.id === id) || null;
  }

  async createWheelReward(reward: Omit<WheelReward, 'id' | 'created_at'>): Promise<WheelReward> {
    const data = await this.load();
    const newReward: WheelReward = {
      ...reward,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    data.wheel_rewards.push(newReward);
    await this.save();
    return newReward;
  }

  async updateWheelReward(id: string, updates: Partial<WheelReward>): Promise<WheelReward> {
    const data = await this.load();
    const idx = data.wheel_rewards.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Wheel reward not found');

    data.wheel_rewards[idx] = {
      ...data.wheel_rewards[idx],
      ...updates,
    };
    await this.save();
    return data.wheel_rewards[idx];
  }

  async deleteWheelReward(id: string): Promise<boolean> {
    const data = await this.load();
    const initialLen = data.wheel_rewards.length;
    data.wheel_rewards = data.wheel_rewards.filter((r) => r.id !== id);
    if (data.wheel_rewards.length !== initialLen) {
      if (data.scratch_gifts) {
        data.scratch_gifts = data.scratch_gifts.filter((g) => g.wheel_reward_id !== id);
      }
      await this.save();
      return true;
    }
    return false;
  }

  async decrementRewardStock(rewardId: string): Promise<boolean> {
    const data = await this.load();
    const reward = data.wheel_rewards.find((r) => r.id === rewardId);
    if (!reward) return false;

    if (reward.stock === -1) return true; // unlimited
    if (reward.stock <= 0) return false; // out of stock

    reward.stock -= 1;
    await this.save();
    return true;
  }

  // Scratch Gifts (Per Wheel Reward)
  async getScratchGiftsByWheelRewardId(wheelRewardId: string, onlyActive = true): Promise<ScratchGift[]> {
    const data = await this.load();
    return (data.scratch_gifts || []).filter(
      (g) => g.wheel_reward_id === wheelRewardId && (!onlyActive || g.is_active)
    );
  }

  async getAllScratchGifts(): Promise<ScratchGift[]> {
    const data = await this.load();
    return data.scratch_gifts || [];
  }

  async getScratchGiftById(id: string): Promise<ScratchGift | null> {
    const data = await this.load();
    return (data.scratch_gifts || []).find((g) => g.id === id) || null;
  }

  async createScratchGift(gift: Omit<ScratchGift, 'id' | 'created_at'>): Promise<ScratchGift> {
    const data = await this.load();
    if (!data.scratch_gifts) data.scratch_gifts = [];
    const newGift: ScratchGift = {
      ...gift,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    data.scratch_gifts.push(newGift);
    await this.save();
    return newGift;
  }

  async updateScratchGift(id: string, updates: Partial<ScratchGift>): Promise<ScratchGift> {
    const data = await this.load();
    if (!data.scratch_gifts) data.scratch_gifts = [];
    const idx = data.scratch_gifts.findIndex((g) => g.id === id);
    if (idx === -1) throw new Error('Scratch gift not found');
    data.scratch_gifts[idx] = { ...data.scratch_gifts[idx], ...updates };
    await this.save();
    return data.scratch_gifts[idx];
  }

  async deleteScratchGift(id: string): Promise<boolean> {
    const data = await this.load();
    if (!data.scratch_gifts) return false;
    const initialLen = data.scratch_gifts.length;
    data.scratch_gifts = data.scratch_gifts.filter((g) => g.id !== id);
    if (data.scratch_gifts.length !== initialLen) {
      await this.save();
      return true;
    }
    return false;
  }

  async recordScratchClaim(claim: Omit<ScratchClaim, 'id' | 'claimed_at'>): Promise<ScratchClaim> {
    const data = await this.load();
    if (!data.scratch_claims) data.scratch_claims = [];
    const newClaim: ScratchClaim = {
      ...claim,
      id: generateUUID(),
      claimed_at: new Date().toISOString(),
    };
    data.scratch_claims.unshift(newClaim);
    if (data.scratch_claims.length > 500) {
      data.scratch_claims = data.scratch_claims.slice(0, 500);
    }
    await this.save();
    return newClaim;
  }

  async getRecentScratchClaims(limit = 20): Promise<ScratchClaim[]> {
    const data = await this.load();
    return (data.scratch_claims || []).slice(0, limit);
  }

  async drawScratchGift(wheelRewardId: string): Promise<{ gift: ScratchGift; remainingStock: number } | null> {
    const data = await this.load();
    if (!data.scratch_gifts) data.scratch_gifts = [];

    // Find active gifts for this reward with available stock
    let gifts = data.scratch_gifts.filter(
      (g) => g.wheel_reward_id === wheelRewardId && g.is_active && (g.stock === -1 || g.stock > 0)
    );

    if (gifts.length === 0) {
      // Fallback: any active gift for this reward
      gifts = data.scratch_gifts.filter((g) => g.wheel_reward_id === wheelRewardId && g.is_active);
    }

    if (gifts.length === 0) {
      return null;
    }

    // Weighted random selection
    const totalWeight = gifts.reduce((acc, g) => acc + Math.max(1, g.weight), 0);
    const randInt = crypto.randomInt(0, totalWeight);
    let cumulative = 0;
    let selectedGift = gifts[0];

    for (const g of gifts) {
      cumulative += Math.max(1, g.weight);
      if (randInt < cumulative) {
        selectedGift = g;
        break;
      }
    }

    // Decrement stock if finite
    let remainingStock = selectedGift.stock;
    if (selectedGift.stock > 0) {
      selectedGift.stock -= 1;
      remainingStock = selectedGift.stock;
      await this.save();
    }

    return { gift: selectedGift, remainingStock };
  }

  async createScratchSession(wheelRewardId: string): Promise<ScratchSession> {
    const data = await this.load();
    if (!data.scratch_sessions) data.scratch_sessions = [];
    const reward = data.wheel_rewards.find((r) => r.id === wheelRewardId);
    if (!reward) throw new Error('Wheel reward not found');

    const now = Date.now();
    const expMs = now + 2 * 3600 * 1000;
    const sessionId = generateUUID();
    const token = signScratchPayload({
      id: sessionId.slice(0, 8),
      r: reward.id,
      l: reward.label,
      e: expMs,
    });
    const session: ScratchSession = {
      id: sessionId,
      token,
      wheel_reward_id: reward.id,
      wheel_reward_label: reward.label,
      status: 'pending',
      scratch_gift_id: null,
      gift_title: null,
      gift_description: null,
      created_at: new Date(now).toISOString(),
      scratched_at: null,
      expires_at: new Date(expMs).toISOString(),
    };

    data.scratch_sessions.unshift(session);
    if (data.scratch_sessions.length > 500) {
      data.scratch_sessions = data.scratch_sessions.slice(0, 500);
    }
    await this.save();
    return session;
  }

  async getScratchSessionByToken(token: string): Promise<ScratchSession | null> {
    const data = await this.load();
    if (!data.scratch_sessions) data.scratch_sessions = [];
    const found = data.scratch_sessions.find((s) => s.token === token);
    if (found) return found;

    // Cross-instance fallback (e.g. Vercel serverless lambdas without Supabase)
    const verified = verifyScratchToken(token);
    if (!verified) return null;

    const recreated: ScratchSession = {
      id: generateUUID(),
      token,
      wheel_reward_id: verified.r,
      wheel_reward_label: verified.l,
      status: 'pending',
      scratch_gift_id: null,
      gift_title: null,
      gift_description: null,
      created_at: new Date().toISOString(),
      scratched_at: null,
      expires_at: new Date(verified.e).toISOString(),
    };
    data.scratch_sessions.unshift(recreated);
    await this.save();
    return recreated;
  }

  async scratchSessionReveal(token: string): Promise<{ session: ScratchSession; gift: ScratchGift }> {
    const data = await this.load();
    if (!data.scratch_sessions) data.scratch_sessions = [];
    let session = data.scratch_sessions.find((s) => s.token === token);
    if (!session) {
      const verified = verifyScratchToken(token);
      if (verified) {
        session = {
          id: generateUUID(),
          token,
          wheel_reward_id: verified.r,
          wheel_reward_label: verified.l,
          status: 'pending',
          scratch_gift_id: null,
          gift_title: null,
          gift_description: null,
          created_at: new Date().toISOString(),
          scratched_at: null,
          expires_at: new Date(verified.e).toISOString(),
        };
        data.scratch_sessions.unshift(session);
      }
    }
    if (!session) throw new Error('Scratch QR session not found or expired');

    if (new Date(session.expires_at).getTime() < Date.now() && session.status !== 'scratched') {
      throw new Error('This Scratch QR code has expired');
    }

    // Idempotent return if already scratched
    if (session.status === 'scratched' && session.scratch_gift_id && session.gift_title) {
      const existingGift: ScratchGift = (data.scratch_gifts || []).find(
        (g) => g.id === session!.scratch_gift_id
      ) || {
        id: session.scratch_gift_id,
        wheel_reward_id: session.wheel_reward_id,
        title: session.gift_title,
        description: session.gift_description || null,
        weight: 1,
        stock: -1,
        is_active: true,
        created_at: session.scratched_at || session.created_at,
      };
      return { session, gift: existingGift };
    }

    const drawResult = await this.drawScratchGift(session.wheel_reward_id);
    if (!drawResult) {
      throw new Error(`No scratch gifts configured for "${session.wheel_reward_label}"`);
    }

    const now = new Date().toISOString();
    session.status = 'scratched';
    session.scratch_gift_id = drawResult.gift.id;
    session.gift_title = drawResult.gift.title;
    session.gift_description = drawResult.gift.description || null;
    session.scratched_at = now;

    await this.recordScratchClaim({
      wheel_reward_id: session.wheel_reward_id,
      wheel_reward_label: session.wheel_reward_label,
      scratch_gift_id: drawResult.gift.id,
      gift_title: drawResult.gift.title,
    });

    await this.save();
    return { session, gift: drawResult.gift };
  }

  // Spins
  async recordSpin(spin: Omit<Spin, 'id' | 'created_at'>): Promise<Spin> {
    const data = await this.load();
    const newSpin: Spin = {
      ...spin,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    data.spins.push(newSpin);
    await this.save();
    return newSpin;
  }

  async getSpinsByCustomer(customerId: string, limit = 50): Promise<Spin[]> {
    const data = await this.load();
    return data.spins
      .filter((s) => s.customer_id === customerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
  }

  async getAllSpins(limit = 100): Promise<Spin[]> {
    const data = await this.load();
    return [...data.spins]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
  }

  // Coupons
  async createCoupon(coupon: Omit<Coupon, 'id' | 'created_at'>): Promise<Coupon> {
    const data = await this.load();
    const newCoupon: Coupon = {
      ...coupon,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    data.coupons.push(newCoupon);
    await this.save();
    return newCoupon;
  }

  async getCouponsByCustomer(customerId: string, status?: string): Promise<Coupon[]> {
    const data = await this.load();
    const now = new Date();
    return data.coupons
      .filter((c) => {
        if (c.customer_id !== customerId) return false;
        if (status) return c.status === status;
        return true;
      })
      .map((c) => {
        // Mark as expired if date passed
        if (c.status === 'active' && new Date(c.expires_at) < now) {
          c.status = 'expired';
        }
        return c;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async getCouponByCode(code: string): Promise<Coupon | null> {
    const data = await this.load();
    const clean = code.trim().toUpperCase();
    const now = new Date();
    const coupon = data.coupons.find((c) => c.code.toUpperCase() === clean);
    if (coupon && coupon.status === 'active' && new Date(coupon.expires_at) < now) {
      coupon.status = 'expired';
      await this.save();
    }
    return coupon || null;
  }

  async getCouponById(id: string): Promise<Coupon | null> {
    const data = await this.load();
    return data.coupons.find((c) => c.id === id) || null;
  }

  async redeemCoupon(code: string, purchaseId?: string): Promise<Coupon> {
    const data = await this.load();
    const clean = code.trim().toUpperCase();
    const coupon = data.coupons.find((c) => c.code.toUpperCase() === clean);
    if (!coupon) throw new Error('Coupon not found');
    if (coupon.status !== 'active') throw new Error(`Coupon is already ${coupon.status}`);

    if (new Date(coupon.expires_at) < new Date()) {
      coupon.status = 'expired';
      await this.save();
      throw new Error('Coupon has expired');
    }

    coupon.status = 'redeemed';
    coupon.redeemed_at = new Date().toISOString();
    coupon.redeemed_in_purchase_id = purchaseId || null;
    await this.save();
    return coupon;
  }

  async cancelCoupon(id: string): Promise<Coupon> {
    const data = await this.load();
    const coupon = data.coupons.find((c) => c.id === id);
    if (!coupon) throw new Error('Coupon not found');
    coupon.status = 'cancelled';
    await this.save();
    return coupon;
  }

  // Audit Logs
  async logAudit(log: Omit<AuditLog, 'id' | 'created_at'>): Promise<AuditLog> {
    const data = await this.load();
    const newLog: AuditLog = {
      ...log,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    data.audit_logs.push(newLog);
    await this.save();
    return newLog;
  }

  async getAuditLogs(limit = 100): Promise<AuditLog[]> {
    const data = await this.load();
    return [...data.audit_logs]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
  }

  // Analytics Engine
  async getDashboardAnalytics(): Promise<DashboardAnalytics> {
    const data = await this.load();
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const currentMonth = getCurrentYearMonth();

    const totalCustomers = data.customers.length;
    const newCustomersThisMonth = data.customers.filter((c) =>
      c.created_at.startsWith(currentMonth)
    ).length;

    const repeatCustomers = data.customers.filter((c) => c.visit_count > 1).length;
    const repeatCustomerPercentage =
      totalCustomers > 0 ? Math.round((repeatCustomers / totalCustomers) * 100) : 0;

    const activeCustomersThisMonth = data.customers.filter((c) =>
      c.last_visit_at.startsWith(currentMonth)
    ).length;

    // Filter valid purchases (completed)
    const validPurchases = data.purchases.filter((p) => p.status === 'completed');

    const todayPurchases = validPurchases.filter((p) => p.purchase_date.startsWith(todayStr));
    const totalPurchasesToday = todayPurchases.length;
    const totalRevenueTodayPaise = todayPurchases.reduce((acc, p) => acc + p.final_amount_paise, 0);

    const monthPurchases = validPurchases.filter((p) => p.purchase_date.startsWith(currentMonth));
    const totalPurchasesThisMonth = monthPurchases.length;
    const totalRevenueThisMonthPaise = monthPurchases.reduce(
      (acc, p) => acc + p.final_amount_paise,
      0
    );

    const totalRevenueAllTimePaise = validPurchases.reduce(
      (acc, p) => acc + p.final_amount_paise,
      0
    );

    const totalRewardsIssued = data.coupons.length;
    const totalCouponsRedeemed = data.coupons.filter((c) => c.status === 'redeemed').length;
    const totalSpinsUsed = data.spins.length;

    // Group daily purchases for the past 7 days
    const dailyMap = new Map<string, { count: number; revenuePaise: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const dateKey = d.toISOString().slice(0, 10);
      dailyMap.set(dateKey, { count: 0, revenuePaise: 0 });
    }

    validPurchases.forEach((p) => {
      const dateKey = p.purchase_date.slice(0, 10);
      if (dailyMap.has(dateKey)) {
        const item = dailyMap.get(dateKey)!;
        item.count += 1;
        item.revenuePaise += p.final_amount_paise;
      }
    });

    const dailyPurchases = Array.from(dailyMap.entries()).map(([date, val]) => ({
      date,
      count: val.count,
      revenuePaise: val.revenuePaise,
    }));

    // Group monthly revenue
    const monthMap = new Map<string, number>();
    validPurchases.forEach((p) => {
      const mKey = p.purchase_date.slice(0, 7);
      monthMap.set(mKey, (monthMap.get(mKey) || 0) + p.final_amount_paise);
    });

    const monthlyRevenue = Array.from(monthMap.entries()).map(([month, revenuePaise]) => ({
      month,
      revenuePaise,
    }));

    // Popular rewards
    const rewardCountMap = new Map<string, number>();
    data.spins.forEach((s) => {
      rewardCountMap.set(s.reward_label, (rewardCountMap.get(s.reward_label) || 0) + 1);
    });

    const popularRewards = Array.from(rewardCountMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      totalCustomers,
      newCustomersThisMonth,
      activeCustomersThisMonth,
      totalPurchasesToday,
      totalRevenueTodayPaise,
      totalPurchasesThisMonth,
      totalRevenueThisMonthPaise,
      totalRevenueAllTimePaise,
      totalRewardsIssued,
      totalCouponsRedeemed,
      totalSpinsUsed,
      repeatCustomerPercentage,
      dailyPurchases,
      monthlyRevenue,
      popularRewards,
    };
  }
}
