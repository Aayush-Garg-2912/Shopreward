-- Supabase PostgreSQL Schema for ShopReward Loyalty Platform
-- Safe Monetary Type: All monetary amounts are in integer paise (1 INR = 100 paise)

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Shop Settings Table
CREATE TABLE IF NOT EXISTS shop_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shop_name VARCHAR(150) NOT NULL DEFAULT 'Apna Supermarket',
    shop_tagline VARCHAR(255) DEFAULT 'Aapki Apni Dukan - Har Kharid Par Rewards',
    shop_phone VARCHAR(20) DEFAULT '+91 98765 43210',
    shop_address TEXT DEFAULT 'Main Market, MG Road, New Delhi, 110001',
    shop_logo_url TEXT,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    points_per_100_inr INTEGER NOT NULL DEFAULT 10,
    min_redeem_points INTEGER NOT NULL DEFAULT 100,
    point_value_paise INTEGER NOT NULL DEFAULT 100, -- 100 points = 100 paise (₹1)
    spins_per_500_inr INTEGER NOT NULL DEFAULT 1,
    welcome_spins INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin', 'cashier')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Customers Table
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_code VARCHAR(20) UNIQUE NOT NULL,
    display_name VARCHAR(100),
    phone VARCHAR(20),
    phone_verified BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
    lifetime_spend_paise BIGINT NOT NULL DEFAULT 0,
    current_points INTEGER NOT NULL DEFAULT 0,
    available_spins INTEGER NOT NULL DEFAULT 0,
    total_spins_used INTEGER NOT NULL DEFAULT 0,
    visit_count INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    last_visit_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_code ON customers(customer_code);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);

-- 4. Customer Sessions Table
CREATE TABLE IF NOT EXISTS customer_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL,
    user_agent TEXT,
    ip_address VARCHAR(45),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT false,
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON customer_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_customer_id ON customer_sessions(customer_id);

-- 5. Customer Monthly Spending Summary Table
CREATE TABLE IF NOT EXISTS customer_monthly_summary (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    year_month VARCHAR(7) NOT NULL, -- Format: YYYY-MM
    total_spend_paise BIGINT NOT NULL DEFAULT 0,
    purchase_count INTEGER NOT NULL DEFAULT 0,
    claimed_milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(customer_id, year_month)
);

CREATE INDEX IF NOT EXISTS idx_cust_monthly ON customer_monthly_summary(customer_id, year_month);

-- 6. Purchases Table
CREATE TABLE IF NOT EXISTS purchases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    bill_number VARCHAR(100) UNIQUE NOT NULL,
    bill_amount_paise BIGINT NOT NULL CHECK (bill_amount_paise >= 0),
    discount_applied_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_applied_paise >= 0),
    final_amount_paise BIGINT NOT NULL CHECK (final_amount_paise >= 0),
    points_earned INTEGER NOT NULL DEFAULT 0,
    spins_earned INTEGER NOT NULL DEFAULT 0,
    coupon_id_used UUID,
    cashier_id UUID REFERENCES admin_users(id),
    cashier_name VARCHAR(100) NOT NULL DEFAULT 'Cashier',
    notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed', 'edited')),
    purchase_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_purchases_customer ON purchases(customer_id);
CREATE INDEX IF NOT EXISTS idx_purchases_bill ON purchases(bill_number);
CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchase_date);

-- 7. Purchase Reversals Table
CREATE TABLE IF NOT EXISTS purchase_reversals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    purchase_id UUID NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    reversed_by UUID REFERENCES admin_users(id),
    reason TEXT NOT NULL,
    points_deducted INTEGER NOT NULL DEFAULT 0,
    spins_deducted INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Points Transactions (IMMUTABLE LEDGER)
CREATE TABLE IF NOT EXISTS points_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN (
        'earn_purchase',
        'redeem_purchase',
        'spin_reward',
        'milestone_bonus',
        'welcome_bonus',
        'admin_adjustment',
        'purchase_reversal'
    )),
    points_delta INTEGER NOT NULL, -- can be positive (credit) or negative (debit)
    balance_after INTEGER NOT NULL,
    reference_id VARCHAR(100),
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_points_cust ON points_transactions(customer_id);

-- 9. Campaigns & Spending Offers Table
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(150) NOT NULL,
    description TEXT,
    campaign_type VARCHAR(50) NOT NULL CHECK (campaign_type IN ('single_bill', 'monthly_cumulative', 'lifetime_tier', 'visit_milestone')),
    min_spend_paise BIGINT NOT NULL DEFAULT 0,
    reward_type VARCHAR(30) NOT NULL CHECK (reward_type IN ('spins', 'points', 'coupon', 'gift')),
    reward_value INTEGER NOT NULL DEFAULT 0,
    coupon_details JSONB,
    start_date TIMESTAMPTZ,
    end_date TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Wheel Configurations Table
CREATE TABLE IF NOT EXISTS wheel_configurations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(100) NOT NULL DEFAULT 'Main Rewards Wheel',
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Wheel Rewards / Segments Table
CREATE TABLE IF NOT EXISTS wheel_rewards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wheel_id UUID NOT NULL REFERENCES wheel_configurations(id) ON DELETE CASCADE,
    label VARCHAR(100) NOT NULL,
    reward_type VARCHAR(30) NOT NULL CHECK (reward_type IN ('discount_fixed', 'discount_percent', 'points', 'free_gift', 'no_reward')),
    reward_value INTEGER NOT NULL DEFAULT 0, -- paise for discount_fixed, % for discount_percent, points for points
    min_bill_paise BIGINT NOT NULL DEFAULT 0,
    weight INTEGER NOT NULL CHECK (weight >= 0),
    stock INTEGER NOT NULL DEFAULT -1, -- -1 means unlimited
    color VARCHAR(20) NOT NULL DEFAULT '#F59E0B',
    text_color VARCHAR(20) NOT NULL DEFAULT '#FFFFFF',
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Coupons Table
CREATE TABLE IF NOT EXISTS coupons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    code VARCHAR(30) UNIQUE NOT NULL,
    title VARCHAR(150) NOT NULL,
    discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('fixed', 'percent', 'free_item')),
    discount_value INTEGER NOT NULL DEFAULT 0,
    min_purchase_paise BIGINT NOT NULL DEFAULT 0,
    max_discount_paise BIGINT DEFAULT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'redeemed', 'expired', 'cancelled')),
    source VARCHAR(50) NOT NULL DEFAULT 'spin',
    redeemed_at TIMESTAMPTZ,
    redeemed_in_purchase_id UUID REFERENCES purchases(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupons_cust ON coupons(customer_id);
CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
CREATE INDEX IF NOT EXISTS idx_coupons_status ON coupons(status);

-- 13. Spins Table
CREATE TABLE IF NOT EXISTS spins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    wheel_reward_id UUID NOT NULL REFERENCES wheel_rewards(id),
    reward_type VARCHAR(30) NOT NULL,
    reward_label VARCHAR(100) NOT NULL,
    reward_value INTEGER NOT NULL DEFAULT 0,
    coupon_id UUID REFERENCES coupons(id),
    points_awarded INTEGER NOT NULL DEFAULT 0,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spins_customer ON spins(customer_id);

-- 14. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id UUID REFERENCES admin_users(id),
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(50) NOT NULL,
    target_id VARCHAR(100),
    details JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

-- ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_monthly_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE wheel_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE wheel_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE spins ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Allow public read of active shop settings and active wheel configurations for the customer front
CREATE POLICY "Public read shop_settings" ON shop_settings FOR SELECT USING (true);
CREATE POLICY "Public read active wheels" ON wheel_configurations FOR SELECT USING (is_active = true);
CREATE POLICY "Public read active wheel rewards" ON wheel_rewards FOR SELECT USING (is_active = true);
CREATE POLICY "Public read active campaigns" ON campaigns FOR SELECT USING (is_active = true);
