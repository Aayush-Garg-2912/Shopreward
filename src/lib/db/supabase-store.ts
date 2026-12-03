import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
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
import { LocalFileStore } from './local-store';

export class SupabaseStore implements DatabaseRepository {
  private client: SupabaseClient;
  private fallback: LocalFileStore;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false },
    });
    this.fallback = new LocalFileStore();
  }

  async getShopSettings(): Promise<ShopSettings> {
    const { data, error } = await this.client.from('shop_settings').select('*').limit(1).single();
    if (error || !data) return this.fallback.getShopSettings();
    return data as ShopSettings;
  }

  async updateShopSettings(updates: Partial<ShopSettings>): Promise<ShopSettings> {
    const { data, error } = await this.client
      .from('shop_settings')
      .update(updates)
      .eq('id', (await this.getShopSettings()).id)
      .select()
      .single();
    if (error || !data) return this.fallback.updateShopSettings(updates);
    return data as ShopSettings;
  }

  async getAdminByEmail(emailOrUsername: string): Promise<AdminUser | null> {
    const clean = emailOrUsername.trim().toLowerCase();
    const { data, error } = await this.client
      .from('admin_users')
      .select('*')
      .or(`email.ilike.${clean},username.ilike.${clean}`)
      .limit(1)
      .maybeSingle();
    if (error) return this.fallback.getAdminByEmail(emailOrUsername);
    return (data as AdminUser) || null;
  }

  async getAdminById(id: string): Promise<AdminUser | null> {
    const { data, error } = await this.client
      .from('admin_users')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) return this.fallback.getAdminById(id);
    return (data as AdminUser) || null;
  }

  async updateAdminLastLogin(id: string): Promise<void> {
    await this.client
      .from('admin_users')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', id);
  }

  async getAllAdmins(): Promise<AdminUser[]> {
    const { data } = await this.client.from('admin_users').select('*');
    if (!data) return this.fallback.getAllAdmins();
    return data as AdminUser[];
  }

  async createAdmin(admin: Omit<AdminUser, 'id' | 'created_at' | 'updated_at'>): Promise<AdminUser> {
    const { data, error } = await this.client.from('admin_users').insert(admin).select().single();
    if (error || !data) return this.fallback.createAdmin(admin);
    return data as AdminUser;
  }

  async updateAdminCredentials(
    id: string,
    updates: { email?: string; username?: string; full_name?: string; password_hash?: string }
  ): Promise<AdminUser> {
    const cleanUpdates: Record<string, string> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.email) cleanUpdates.email = updates.email.trim().toLowerCase();
    if (updates.username) cleanUpdates.username = updates.username.trim().toLowerCase();
    if (updates.full_name) cleanUpdates.full_name = updates.full_name.trim();
    if (updates.password_hash) cleanUpdates.password_hash = updates.password_hash;

    const { data, error } = await this.client
      .from('admin_users')
      .update(cleanUpdates)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      if (error?.code === '23505') {
        throw new Error('Email or username is already in use');
      }
      return this.fallback.updateAdminCredentials(id, updates);
    }
    return data as AdminUser;
  }

  async createCustomer(
    cust: Omit<Customer, 'id' | 'created_at' | 'updated_at' | 'last_visit_at'> & { notes?: string }
  ): Promise<Customer> {
    const { data, error } = await this.client.from('customers').insert(cust).select().single();
    if (error || !data) return this.fallback.createCustomer(cust);
    return data as Customer;
  }

  async getCustomerById(id: string): Promise<Customer | null> {
    const { data } = await this.client.from('customers').select('*').eq('id', id).single();
    if (!data) return this.fallback.getCustomerById(id);
    return data as Customer;
  }

  async getCustomerByCode(code: string): Promise<Customer | null> {
    const { data } = await this.client
      .from('customers')
      .select('*')
      .ilike('customer_code', code.trim())
      .single();
    if (!data) return this.fallback.getCustomerByCode(code);
    return data as Customer;
  }

  async getCustomerByPhone(phone: string): Promise<Customer | null> {
    const clean = phone.replace(/\D/g, '');
    const { data } = await this.client
      .from('customers')
      .select('*')
      .ilike('phone', `%${clean}%`)
      .limit(1)
      .single();
    if (!data) return this.fallback.getCustomerByPhone(phone);
    return data as Customer;
  }

  async updateCustomer(id: string, updates: Partial<Customer>): Promise<Customer> {
    const { data, error } = await this.client
      .from('customers')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error || !data) return this.fallback.updateCustomer(id, updates);
    return data as Customer;
  }

  async searchCustomers(query: string): Promise<Customer[]> {
    const q = query.trim();
    if (!q) {
      const { data } = await this.client
        .from('customers')
        .select('*')
        .order('last_visit_at', { ascending: false })
        .limit(20);
      return (data as Customer[]) || this.fallback.searchCustomers(query);
    }

    const { data } = await this.client
      .from('customers')
      .select('*')
      .or(`customer_code.ilike.%${q}%,display_name.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(20);
    return (data as Customer[]) || this.fallback.searchCustomers(query);
  }

  async getAllCustomers(limit = 50, offset = 0): Promise<{ customers: Customer[]; total: number }> {
    const { data, count } = await this.client
      .from('customers')
      .select('*', { count: 'exact' })
      .order('last_visit_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (!data) return this.fallback.getAllCustomers(limit, offset);
    return { customers: data as Customer[], total: count || 0 };
  }

  async createSession(
    session: Omit<CustomerSession, 'id' | 'created_at' | 'last_active_at' | 'revoked'>
  ): Promise<CustomerSession> {
    const { data, error } = await this.client
      .from('customer_sessions')
      .insert(session)
      .select()
      .single();
    if (error || !data) return this.fallback.createSession(session);
    return data as CustomerSession;
  }

  async getSessionByTokenHash(tokenHash: string): Promise<CustomerSession | null> {
    const { data } = await this.client
      .from('customer_sessions')
      .select('*')
      .eq('token_hash', tokenHash)
      .single();
    if (!data) return this.fallback.getSessionByTokenHash(tokenHash);
    return data as CustomerSession;
  }

  async touchSession(id: string): Promise<void> {
    await this.client
      .from('customer_sessions')
      .update({ last_active_at: new Date().toISOString() })
      .eq('id', id);
  }

  async revokeSession(id: string): Promise<void> {
    await this.client.from('customer_sessions').update({ revoked: true }).eq('id', id);
  }

  async getCustomerMonthlySummary(
    customerId: string,
    yearMonth: string
  ): Promise<CustomerMonthlySummary> {
    const { data } = await this.client
      .from('customer_monthly_summary')
      .select('*')
      .eq('customer_id', customerId)
      .eq('year_month', yearMonth)
      .single();
    if (!data) return this.fallback.getCustomerMonthlySummary(customerId, yearMonth);
    return data as CustomerMonthlySummary;
  }

  async updateCustomerMonthlySummary(
    customerId: string,
    yearMonth: string,
    spendDeltaPaise: number,
    purchaseDelta: number,
    addMilestone?: string
  ): Promise<CustomerMonthlySummary> {
    return this.fallback.updateCustomerMonthlySummary(
      customerId,
      yearMonth,
      spendDeltaPaise,
      purchaseDelta,
      addMilestone
    );
  }

  async createPurchase(purchase: Omit<Purchase, 'id' | 'created_at'>): Promise<Purchase> {
    const { data, error } = await this.client.from('purchases').insert(purchase).select().single();
    if (error || !data) return this.fallback.createPurchase(purchase);
    return data as Purchase;
  }

  async getPurchasesByCustomerId(customerId: string, limit = 50): Promise<Purchase[]> {
    const { data } = await this.client
      .from('purchases')
      .select('*')
      .eq('customer_id', customerId)
      .order('purchase_date', { ascending: false })
      .limit(limit);
    if (!data) return this.fallback.getPurchasesByCustomerId(customerId, limit);
    return data as Purchase[];
  }

  async getPurchaseByBillNumber(billNumber: string): Promise<Purchase | null> {
    const { data } = await this.client
      .from('purchases')
      .select('*')
      .ilike('bill_number', billNumber.trim())
      .single();
    if (!data) return this.fallback.getPurchaseByBillNumber(billNumber);
    return data as Purchase;
  }

  async getPurchaseById(id: string): Promise<Purchase | null> {
    const { data } = await this.client.from('purchases').select('*').eq('id', id).single();
    if (!data) return this.fallback.getPurchaseById(id);
    return data as Purchase;
  }

  async getAllPurchases(limit = 100, offset = 0): Promise<{ purchases: Purchase[]; total: number }> {
    const { data, count } = await this.client
      .from('purchases')
      .select('*', { count: 'exact' })
      .order('purchase_date', { ascending: false })
      .range(offset, offset + limit - 1);
    if (!data) return this.fallback.getAllPurchases(limit, offset);
    return { purchases: data as Purchase[], total: count || 0 };
  }

  async reversePurchase(
    purchaseId: string,
    reversedBy: string,
    reason: string
  ): Promise<{ purchase: Purchase; reversal: PurchaseReversal }> {
    return this.fallback.reversePurchase(purchaseId, reversedBy, reason);
  }

  async addPointsTransaction(
    tx: Omit<PointsTransaction, 'id' | 'created_at'>
  ): Promise<PointsTransaction> {
    const { data, error } = await this.client
      .from('points_transactions')
      .insert(tx)
      .select()
      .single();
    if (error || !data) return this.fallback.addPointsTransaction(tx);
    return data as PointsTransaction;
  }

  async getPointsTransactionsByCustomer(
    customerId: string,
    limit = 50
  ): Promise<PointsTransaction[]> {
    const { data } = await this.client
      .from('points_transactions')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!data) return this.fallback.getPointsTransactionsByCustomer(customerId, limit);
    return data as PointsTransaction[];
  }

  async getCampaigns(onlyActive = false): Promise<Campaign[]> {
    let query = this.client.from('campaigns').select('*');
    if (onlyActive) query = query.eq('is_active', true);
    const { data } = await query;
    if (!data) return this.fallback.getCampaigns(onlyActive);
    return data as Campaign[];
  }

  async getCampaignById(id: string): Promise<Campaign | null> {
    const { data } = await this.client.from('campaigns').select('*').eq('id', id).single();
    if (!data) return this.fallback.getCampaignById(id);
    return data as Campaign;
  }

  async createCampaign(campaign: Omit<Campaign, 'id' | 'created_at'>): Promise<Campaign> {
    const { data, error } = await this.client.from('campaigns').insert(campaign).select().single();
    if (error || !data) return this.fallback.createCampaign(campaign);
    return data as Campaign;
  }

  async updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign> {
    const { data, error } = await this.client
      .from('campaigns')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error || !data) return this.fallback.updateCampaign(id, updates);
    return data as Campaign;
  }

  async deleteCampaign(id: string): Promise<void> {
    await this.client.from('campaigns').delete().eq('id', id);
    await this.fallback.deleteCampaign(id);
  }

  async getActiveWheel(): Promise<WheelConfiguration | null> {
    const { data } = await this.client
      .from('wheel_configurations')
      .select('*')
      .eq('is_active', true)
      .limit(1)
      .single();
    if (!data) return this.fallback.getActiveWheel();
    return data as WheelConfiguration;
  }

  async getWheelRewards(wheelId?: string, onlyActive = true): Promise<WheelReward[]> {
    let query = this.client.from('wheel_rewards').select('*');
    if (wheelId) query = query.eq('wheel_id', wheelId);
    if (onlyActive) query = query.eq('is_active', true);
    const { data } = await query.order('sort_order', { ascending: true });
    if (!data) return this.fallback.getWheelRewards(wheelId, onlyActive);
    return data as WheelReward[];
  }

  async getWheelRewardById(id: string): Promise<WheelReward | null> {
    const { data } = await this.client.from('wheel_rewards').select('*').eq('id', id).single();
    if (!data) return this.fallback.getWheelRewardById(id);
    return data as WheelReward;
  }

  async createWheelReward(reward: Omit<WheelReward, 'id' | 'created_at'>): Promise<WheelReward> {
    const { data, error } = await this.client
      .from('wheel_rewards')
      .insert(reward)
      .select()
      .single();
    if (error || !data) return this.fallback.createWheelReward(reward);
    return data as WheelReward;
  }

  async updateWheelReward(id: string, updates: Partial<WheelReward>): Promise<WheelReward> {
    const { data, error } = await this.client
      .from('wheel_rewards')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error || !data) return this.fallback.updateWheelReward(id, updates);
    return data as WheelReward;
  }

  async decrementRewardStock(rewardId: string): Promise<boolean> {
    return this.fallback.decrementRewardStock(rewardId);
  }

  async recordSpin(spin: Omit<Spin, 'id' | 'created_at'>): Promise<Spin> {
    const { data, error } = await this.client.from('spins').insert(spin).select().single();
    if (error || !data) return this.fallback.recordSpin(spin);
    return data as Spin;
  }

  async getSpinsByCustomer(customerId: string, limit = 50): Promise<Spin[]> {
    const { data } = await this.client
      .from('spins')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!data) return this.fallback.getSpinsByCustomer(customerId, limit);
    return data as Spin[];
  }

  async getAllSpins(limit = 100): Promise<Spin[]> {
    const { data } = await this.client
      .from('spins')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!data) return this.fallback.getAllSpins(limit);
    return data as Spin[];
  }

  async createCoupon(coupon: Omit<Coupon, 'id' | 'created_at'>): Promise<Coupon> {
    const { data, error } = await this.client.from('coupons').insert(coupon).select().single();
    if (error || !data) return this.fallback.createCoupon(coupon);
    return data as Coupon;
  }

  async getCouponsByCustomer(customerId: string, status?: string): Promise<Coupon[]> {
    let query = this.client
      .from('coupons')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (status) query = query.eq('status', status);
    const { data } = await query;
    if (!data) return this.fallback.getCouponsByCustomer(customerId, status);
    return data as Coupon[];
  }

  async getCouponByCode(code: string): Promise<Coupon | null> {
    const { data } = await this.client
      .from('coupons')
      .select('*')
      .ilike('code', code.trim())
      .single();
    if (!data) return this.fallback.getCouponByCode(code);
    return data as Coupon;
  }

  async getCouponById(id: string): Promise<Coupon | null> {
    const { data } = await this.client.from('coupons').select('*').eq('id', id).single();
    if (!data) return this.fallback.getCouponById(id);
    return data as Coupon;
  }

  async redeemCoupon(code: string, purchaseId?: string): Promise<Coupon> {
    return this.fallback.redeemCoupon(code, purchaseId);
  }

  async cancelCoupon(id: string): Promise<Coupon> {
    const { data, error } = await this.client
      .from('coupons')
      .update({ status: 'cancelled' })
      .eq('id', id)
      .select()
      .single();
    if (error || !data) return this.fallback.cancelCoupon(id);
    return data as Coupon;
  }

  async logAudit(log: Omit<AuditLog, 'id' | 'created_at'>): Promise<AuditLog> {
    const { data, error } = await this.client.from('audit_logs').insert(log).select().single();
    if (error || !data) return this.fallback.logAudit(log);
    return data as AuditLog;
  }

  async getAuditLogs(limit = 100): Promise<AuditLog[]> {
    const { data } = await this.client
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!data) return this.fallback.getAuditLogs(limit);
    return data as AuditLog[];
  }

  async getDashboardAnalytics(): Promise<DashboardAnalytics> {
    return this.fallback.getDashboardAnalytics();
  }

  // Scratch Gifts (Per Wheel Reward)
  async getScratchGiftsByWheelRewardId(wheelRewardId: string, onlyActive = true): Promise<ScratchGift[]> {
    let query = this.client
      .from('scratch_gifts')
      .select('*')
      .eq('wheel_reward_id', wheelRewardId)
      .order('created_at', { ascending: true });
    if (onlyActive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error || !data) return this.fallback.getScratchGiftsByWheelRewardId(wheelRewardId, onlyActive);
    return data as ScratchGift[];
  }

  async getAllScratchGifts(): Promise<ScratchGift[]> {
    const { data, error } = await this.client
      .from('scratch_gifts')
      .select('*')
      .order('created_at', { ascending: true });
    if (error || !data) return this.fallback.getAllScratchGifts();
    return data as ScratchGift[];
  }

  async getScratchGiftById(id: string): Promise<ScratchGift | null> {
    const { data, error } = await this.client.from('scratch_gifts').select('*').eq('id', id).single();
    if (error || !data) return this.fallback.getScratchGiftById(id);
    return data as ScratchGift;
  }

  async createScratchGift(gift: Omit<ScratchGift, 'id' | 'created_at'>): Promise<ScratchGift> {
    const { data, error } = await this.client.from('scratch_gifts').insert(gift).select().single();
    if (error || !data) return this.fallback.createScratchGift(gift);
    return data as ScratchGift;
  }

  async updateScratchGift(id: string, updates: Partial<ScratchGift>): Promise<ScratchGift> {
    const { data, error } = await this.client
      .from('scratch_gifts')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error || !data) return this.fallback.updateScratchGift(id, updates);
    return data as ScratchGift;
  }

  async deleteScratchGift(id: string): Promise<boolean> {
    const { error } = await this.client.from('scratch_gifts').delete().eq('id', id);
    if (error) return this.fallback.deleteScratchGift(id);
    return true;
  }

  async recordScratchClaim(claim: Omit<ScratchClaim, 'id' | 'claimed_at'>): Promise<ScratchClaim> {
    const { data, error } = await this.client.from('scratch_claims').insert(claim).select().single();
    if (error || !data) return this.fallback.recordScratchClaim(claim);
    return data as ScratchClaim;
  }

  async getRecentScratchClaims(limit = 20): Promise<ScratchClaim[]> {
    const { data, error } = await this.client
      .from('scratch_claims')
      .select('*')
      .order('claimed_at', { ascending: false })
      .limit(limit);
    if (error || !data) return this.fallback.getRecentScratchClaims(limit);
    return data as ScratchClaim[];
  }

  async drawScratchGift(wheelRewardId: string): Promise<{ gift: ScratchGift; remainingStock: number } | null> {
    const { data, error } = await this.client
      .from('scratch_gifts')
      .select('*')
      .eq('wheel_reward_id', wheelRewardId)
      .eq('is_active', true);

    if (error || !data) return this.fallback.drawScratchGift(wheelRewardId);

    const allActive = data as ScratchGift[];
    let gifts = allActive.filter((g) => g.stock === -1 || g.stock > 0);
    if (gifts.length === 0) gifts = allActive;
    if (gifts.length === 0) return null;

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

    let remainingStock = selectedGift.stock;
    if (selectedGift.stock > 0) {
      remainingStock = selectedGift.stock - 1;
      await this.client
        .from('scratch_gifts')
        .update({ stock: remainingStock })
        .eq('id', selectedGift.id);
    }

    return { gift: selectedGift, remainingStock };
  }

  async deleteWheelReward(id: string): Promise<boolean> {
    const { error } = await this.client.from('wheel_rewards').delete().eq('id', id);
    if (error) return this.fallback.deleteWheelReward(id);
    return true;
  }

  async createScratchSession(wheelRewardId: string): Promise<ScratchSession> {
    const reward = await this.getWheelRewardById(wheelRewardId);
    if (!reward) throw new Error('Wheel reward not found');

    const token = crypto.randomBytes(12).toString('hex');
    const expiresAt = new Date(Date.now() + 2 * 3600 * 1000).toISOString();

    const { data, error } = await this.client
      .from('scratch_sessions')
      .insert({
        token,
        wheel_reward_id: reward.id,
        wheel_reward_label: reward.label,
        status: 'pending',
        expires_at: expiresAt,
      })
      .select()
      .single();

    if (error || !data) return this.fallback.createScratchSession(wheelRewardId);
    return data as ScratchSession;
  }

  async getScratchSessionByToken(token: string): Promise<ScratchSession | null> {
    const { data, error } = await this.client
      .from('scratch_sessions')
      .select('*')
      .eq('token', token)
      .single();
    if (error || !data) return this.fallback.getScratchSessionByToken(token);
    return data as ScratchSession;
  }

  async scratchSessionReveal(token: string): Promise<{ session: ScratchSession; gift: ScratchGift }> {
    const session = await this.getScratchSessionByToken(token);
    if (!session) throw new Error('Scratch QR session not found or expired');

    if (new Date(session.expires_at).getTime() < Date.now() && session.status !== 'scratched') {
      throw new Error('This Scratch QR code has expired');
    }

    if (session.status === 'scratched' && session.scratch_gift_id && session.gift_title) {
      const existing = await this.getScratchGiftById(session.scratch_gift_id);
      const gift: ScratchGift = existing || {
        id: session.scratch_gift_id,
        wheel_reward_id: session.wheel_reward_id,
        title: session.gift_title,
        description: session.gift_description || null,
        weight: 1,
        stock: -1,
        is_active: true,
        created_at: session.scratched_at || session.created_at,
      };
      return { session, gift };
    }

    const drawResult = await this.drawScratchGift(session.wheel_reward_id);
    if (!drawResult) {
      throw new Error(`No scratch gifts configured for "${session.wheel_reward_label}"`);
    }

    const now = new Date().toISOString();
    const { data, error } = await this.client
      .from('scratch_sessions')
      .update({
        status: 'scratched',
        scratch_gift_id: drawResult.gift.id,
        gift_title: drawResult.gift.title,
        gift_description: drawResult.gift.description || null,
        scratched_at: now,
      })
      .eq('token', token)
      .select()
      .single();

    if (error || !data) {
      return this.fallback.scratchSessionReveal(token);
    }

    await this.recordScratchClaim({
      wheel_reward_id: session.wheel_reward_id,
      wheel_reward_label: session.wheel_reward_label,
      scratch_gift_id: drawResult.gift.id,
      gift_title: drawResult.gift.title,
    });

    return { session: data as ScratchSession, gift: drawResult.gift };
  }
}
