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

export interface DashboardAnalytics {
  totalCustomers: number;
  newCustomersThisMonth: number;
  activeCustomersThisMonth: number;
  totalPurchasesToday: number;
  totalRevenueTodayPaise: number;
  totalPurchasesThisMonth: number;
  totalRevenueThisMonthPaise: number;
  totalRevenueAllTimePaise: number;
  totalRewardsIssued: number;
  totalCouponsRedeemed: number;
  totalSpinsUsed: number;
  repeatCustomerPercentage: number;
  dailyPurchases: Array<{ date: string; count: number; revenuePaise: number }>;
  monthlyRevenue: Array<{ month: string; revenuePaise: number }>;
  popularRewards: Array<{ label: string; count: number }>;
}

export interface DatabaseRepository {
  // Settings
  getShopSettings(): Promise<ShopSettings>;
  updateShopSettings(updates: Partial<ShopSettings>): Promise<ShopSettings>;

  // Admins
  getAdminByEmail(emailOrUsername: string): Promise<AdminUser | null>;
  getAdminById(id: string): Promise<AdminUser | null>;
  updateAdminLastLogin(id: string): Promise<void>;
  getAllAdmins(): Promise<AdminUser[]>;
  createAdmin(admin: Omit<AdminUser, 'id' | 'created_at' | 'updated_at'>): Promise<AdminUser>;
  updateAdminCredentials(
    id: string,
    updates: { email?: string; username?: string; full_name?: string; password_hash?: string }
  ): Promise<AdminUser>;

  // Customers
  createCustomer(
    cust: Omit<Customer, 'id' | 'created_at' | 'updated_at' | 'last_visit_at'> & { notes?: string }
  ): Promise<Customer>;
  getCustomerById(id: string): Promise<Customer | null>;
  getCustomerByCode(code: string): Promise<Customer | null>;
  getCustomerByPhone(phone: string): Promise<Customer | null>;
  updateCustomer(id: string, updates: Partial<Customer>): Promise<Customer>;
  searchCustomers(query: string): Promise<Customer[]>;
  getAllCustomers(limit?: number, offset?: number): Promise<{ customers: Customer[]; total: number }>;

  // Customer Sessions
  createSession(
    session: Omit<CustomerSession, 'id' | 'created_at' | 'last_active_at' | 'revoked'>
  ): Promise<CustomerSession>;
  getSessionByTokenHash(tokenHash: string): Promise<CustomerSession | null>;
  touchSession(id: string): Promise<void>;
  revokeSession(id: string): Promise<void>;

  // Monthly Summary
  getCustomerMonthlySummary(customerId: string, yearMonth: string): Promise<CustomerMonthlySummary>;
  updateCustomerMonthlySummary(
    customerId: string,
    yearMonth: string,
    spendDeltaPaise: number,
    purchaseDelta: number,
    addMilestone?: string
  ): Promise<CustomerMonthlySummary>;

  // Purchases
  createPurchase(purchase: Omit<Purchase, 'id' | 'created_at'>): Promise<Purchase>;
  getPurchasesByCustomerId(customerId: string, limit?: number): Promise<Purchase[]>;
  getPurchaseByBillNumber(billNumber: string): Promise<Purchase | null>;
  getPurchaseById(id: string): Promise<Purchase | null>;
  getAllPurchases(limit?: number, offset?: number): Promise<{ purchases: Purchase[]; total: number }>;
  reversePurchase(
    purchaseId: string,
    reversedBy: string,
    reason: string
  ): Promise<{ purchase: Purchase; reversal: PurchaseReversal }>;

  // Points Ledger
  addPointsTransaction(tx: Omit<PointsTransaction, 'id' | 'created_at'>): Promise<PointsTransaction>;
  getPointsTransactionsByCustomer(customerId: string, limit?: number): Promise<PointsTransaction[]>;

  // Campaigns
  getCampaigns(onlyActive?: boolean): Promise<Campaign[]>;
  getCampaignById(id: string): Promise<Campaign | null>;
  createCampaign(campaign: Omit<Campaign, 'id' | 'created_at'>): Promise<Campaign>;
  updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign>;
  deleteCampaign(id: string): Promise<void>;

  // Wheel & Rewards
  getActiveWheel(): Promise<WheelConfiguration | null>;
  getWheelRewards(wheelId?: string, onlyActive?: boolean): Promise<WheelReward[]>;
  getWheelRewardById(id: string): Promise<WheelReward | null>;
  createWheelReward(reward: Omit<WheelReward, 'id' | 'created_at'>): Promise<WheelReward>;
  updateWheelReward(id: string, updates: Partial<WheelReward>): Promise<WheelReward>;
  deleteWheelReward(id: string): Promise<boolean>;
  decrementRewardStock(rewardId: string): Promise<boolean>;

  // Scratch Gifts (Per Wheel Reward) & 2nd QR Scratch Sessions
  getScratchGiftsByWheelRewardId(wheelRewardId: string, onlyActive?: boolean): Promise<ScratchGift[]>;
  getAllScratchGifts(): Promise<ScratchGift[]>;
  getScratchGiftById(id: string): Promise<ScratchGift | null>;
  createScratchGift(gift: Omit<ScratchGift, 'id' | 'created_at'>): Promise<ScratchGift>;
  updateScratchGift(id: string, updates: Partial<ScratchGift>): Promise<ScratchGift>;
  deleteScratchGift(id: string): Promise<boolean>;
  recordScratchClaim(claim: Omit<ScratchClaim, 'id' | 'claimed_at'>): Promise<ScratchClaim>;
  getRecentScratchClaims(limit?: number): Promise<ScratchClaim[]>;
  drawScratchGift(wheelRewardId: string): Promise<{ gift: ScratchGift; remainingStock: number } | null>;
  createScratchSession(wheelRewardId: string): Promise<ScratchSession>;
  getScratchSessionByToken(token: string): Promise<ScratchSession | null>;
  scratchSessionReveal(token: string): Promise<{ session: ScratchSession; gift: ScratchGift }>;

  // Spins
  recordSpin(spin: Omit<Spin, 'id' | 'created_at'>): Promise<Spin>;
  getSpinsByCustomer(customerId: string, limit?: number): Promise<Spin[]>;
  getAllSpins(limit?: number): Promise<Spin[]>;

  // Coupons
  createCoupon(coupon: Omit<Coupon, 'id' | 'created_at'>): Promise<Coupon>;
  getCouponsByCustomer(customerId: string, status?: string): Promise<Coupon[]>;
  getCouponByCode(code: string): Promise<Coupon | null>;
  getCouponById(id: string): Promise<Coupon | null>;
  redeemCoupon(code: string, purchaseId?: string): Promise<Coupon>;
  cancelCoupon(id: string): Promise<Coupon>;

  // Audit Logs
  logAudit(log: Omit<AuditLog, 'id' | 'created_at'>): Promise<AuditLog>;
  getAuditLogs(limit?: number): Promise<AuditLog[]>;

  // Analytics
  getDashboardAnalytics(): Promise<DashboardAnalytics>;
}
