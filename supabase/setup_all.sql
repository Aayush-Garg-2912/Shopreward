-- =====================================================================
-- ShopReward - Complete One-Click Supabase Setup SQL
-- Copy and paste this ENTIRE file into Supabase -> SQL Editor -> Run
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Shop Settings Table
CREATE TABLE IF NOT EXISTS shop_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shop_name VARCHAR(150) NOT NULL DEFAULT 'Apna Supermarket',
    shop_tagline VARCHAR(255) DEFAULT 'Scan, Spin & Win Gifts!',
    shop_phone VARCHAR(20) DEFAULT '+91 98765 43210',
    shop_address TEXT DEFAULT 'Main Market, MG Road, New Delhi, 110001',
    shop_logo_url TEXT,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    points_per_100_inr INTEGER NOT NULL DEFAULT 10,
    min_redeem_points INTEGER NOT NULL DEFAULT 100,
    point_value_paise INTEGER NOT NULL DEFAULT 100,
    spins_per_500_inr INTEGER NOT NULL DEFAULT 1,
    welcome_spins INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Store Owner Users Table
CREATE TABLE IF NOT EXISTS admin_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'super_admin', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Wheel Configurations Table
CREATE TABLE IF NOT EXISTS wheel_configurations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(100) NOT NULL DEFAULT 'Dhamaka Spin & Win Wheel',
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Wheel Rewards / Offers Table
CREATE TABLE IF NOT EXISTS wheel_rewards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wheel_id UUID NOT NULL REFERENCES wheel_configurations(id) ON DELETE CASCADE,
    label VARCHAR(100) NOT NULL,
    reward_type VARCHAR(30) NOT NULL DEFAULT 'free_gift',
    reward_value INTEGER NOT NULL DEFAULT 0,
    min_bill_paise BIGINT NOT NULL DEFAULT 0,
    weight INTEGER NOT NULL CHECK (weight >= 0),
    stock INTEGER NOT NULL DEFAULT -1,
    color VARCHAR(20) NOT NULL DEFAULT '#F59E0B',
    text_color VARCHAR(20) NOT NULL DEFAULT '#FFFFFF',
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Per-Offer Scratch Gifts Table
CREATE TABLE IF NOT EXISTS scratch_gifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wheel_reward_id UUID NOT NULL REFERENCES wheel_rewards(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    image_url TEXT,
    weight INTEGER NOT NULL DEFAULT 10 CHECK (weight >= 1),
    stock INTEGER NOT NULL DEFAULT -1,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scratch_gifts_reward ON scratch_gifts(wheel_reward_id);

-- 6. Scratch Claims Feed
CREATE TABLE IF NOT EXISTS scratch_claims (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wheel_reward_id UUID NOT NULL REFERENCES wheel_rewards(id) ON DELETE CASCADE,
    wheel_reward_label VARCHAR(150) NOT NULL,
    scratch_gift_id UUID NOT NULL,
    gift_title VARCHAR(150) NOT NULL,
    customer_code VARCHAR(50),
    bill_number VARCHAR(50),
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scratch_claims_date ON scratch_claims(claimed_at DESC);

-- 7. Single-Use 2nd QR Scratch Sessions
CREATE TABLE IF NOT EXISTS scratch_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    token VARCHAR(128) UNIQUE NOT NULL,
    wheel_reward_id UUID NOT NULL REFERENCES wheel_rewards(id) ON DELETE CASCADE,
    wheel_reward_label VARCHAR(150) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scratched')),
    scratch_gift_id UUID,
    gift_title VARCHAR(150),
    gift_description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    scratched_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scratch_sessions_token ON scratch_sessions(token);

-- 8. Audit Logs Table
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

-- Enable RLS
ALTER TABLE shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE wheel_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE wheel_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE scratch_gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE scratch_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE scratch_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- =====================================================================
-- SEED INITIAL STORE DATA
-- =====================================================================

INSERT INTO shop_settings (id, shop_name, shop_tagline)
VALUES ('a0000000-0000-0000-0000-000000000001', 'Apna Supermarket', 'Scan, Spin & Win Gifts!')
ON CONFLICT (id) DO NOTHING;

-- Default Store Owner Login: admin@shopreward.local / Admin@123456
INSERT INTO admin_users (id, username, email, password_hash, full_name, role, is_active)
VALUES (
    'a1000000-0000-0000-0000-000000000001',
    'admin',
    'admin@shopreward.local',
    '$2b$10$7Aw5y3GKhwvNDAZv.OoR6eYducZPKrBs6J/XArVgxXO8LPlb3rpeu',
    'Rajesh Kumar (Store Owner)',
    'owner',
    true
) ON CONFLICT (email) DO NOTHING;

INSERT INTO wheel_configurations (id, title, description, is_active)
VALUES (
    'b0000000-0000-0000-0000-000000000001',
    'Dhamaka Spin & Win Wheel',
    'Spin on every visit & win instant store gifts!',
    true
) ON CONFLICT (id) DO NOTHING;

-- 10 Wheel Offers
INSERT INTO wheel_rewards (id, wheel_id, label, reward_type, reward_value, min_bill_paise, weight, stock, color, text_color, is_active, sort_order) VALUES
('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹500+ → Mystery Gift', 'free_gift', 50000, 50000, 20, -1, '#EA580C', '#FFFFFF', true, 1),
('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹1,000+ → Mega Gift', 'free_gift', 100000, 100000, 15, -1, '#7C3AED', '#FFFFFF', true, 2),
('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹300+ → Surprise Gift', 'free_gift', 30000, 30000, 15, -1, '#D97706', '#FFFFFF', true, 3),
('c0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹750+ → Special Gift', 'free_gift', 75000, 75000, 10, -1, '#2563EB', '#FFFFFF', true, 4),
('c0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹2,000+ → Bumper Gift', 'free_gift', 200000, 200000, 5, -1, '#DC2626', '#FFFFFF', true, 5),
('c0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹400+ → Sweet Gift', 'free_gift', 40000, 40000, 12, -1, '#059669', '#FFFFFF', true, 6),
('c0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹1,500+ → VIP Gift', 'free_gift', 150000, 150000, 8, -1, '#DB2777', '#FFFFFF', true, 7),
('c0000000-0000-0000-0000-000000000008', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹600+ → Instant Gift', 'free_gift', 60000, 60000, 10, -1, '#0891B2', '#FFFFFF', true, 8),
('c0000000-0000-0000-0000-000000000009', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹250+ → Lucky Gift', 'free_gift', 25000, 25000, 15, -1, '#CA8A04', '#FFFFFF', true, 9),
('c0000000-0000-0000-0000-000000000010', 'b0000000-0000-0000-0000-000000000001', 'Shop ₹800+ → Festive Gift', 'free_gift', 80000, 80000, 10, -1, '#4F46E5', '#FFFFFF', true, 10)
ON CONFLICT (id) DO NOTHING;

-- Per-Offer Scratch Gifts (Seeded once if table empty)
INSERT INTO scratch_gifts (wheel_reward_id, title, description, weight, stock, is_active)
SELECT * FROM (VALUES
  ('c0000000-0000-0000-0000-000000000001'::uuid, 'Stainless Steel Travel Mug', 'Double wall thermal mug', 30, 50, true),
  ('c0000000-0000-0000-0000-000000000001'::uuid, 'Cadbury Celebrations Gift Pack', 'Rich chocolate assorted box', 30, 40, true),
  ('c0000000-0000-0000-0000-000000000001'::uuid, '₹50 Flat Instant Discount', 'Deducted directly on your bill', 25, -1, true),
  ('c0000000-0000-0000-0000-000000000001'::uuid, 'Executive Parker Pen', 'Smooth rollerball metal pen', 15, 20, true),

  ('c0000000-0000-0000-0000-000000000002'::uuid, 'Smart Fitness Band', 'Heart-rate & step tracker', 15, 10, true),
  ('c0000000-0000-0000-0000-000000000002'::uuid, 'Wireless Bluetooth Earbuds', 'Deep bass wireless pods', 20, 15, true),
  ('c0000000-0000-0000-0000-000000000002'::uuid, 'Insulated Hot & Cold Flask', '750ml stainless vacuum flask', 35, 30, true),
  ('c0000000-0000-0000-0000-000000000002'::uuid, '₹150 Cash Discount Voucher', 'Applicable immediately', 30, -1, true),

  ('c0000000-0000-0000-0000-000000000003'::uuid, 'Cadbury Dairy Milk Silk', 'Classic silk bar 60g', 40, 60, true),
  ('c0000000-0000-0000-0000-000000000003'::uuid, 'Designer Metal Keychain', 'Premium laser finished keychain', 30, 50, true),
  ('c0000000-0000-0000-0000-000000000003'::uuid, '₹30 Instant Cash Discount', 'Instant cash off on bill', 30, -1, true),

  ('c0000000-0000-0000-0000-000000000004'::uuid, 'Ceramic Designer Mug Set', 'Pack of 2 glazed cups', 35, 30, true),
  ('c0000000-0000-0000-0000-000000000004'::uuid, '₹100 Flat Bill Voucher', 'Instant discount at register', 35, -1, true),
  ('c0000000-0000-0000-0000-000000000004'::uuid, 'Compact Pocket Power Bank', '5000mAh mini battery', 30, 15, true),

  ('c0000000-0000-0000-0000-000000000005'::uuid, 'Over-Ear Wireless Headphones', 'High definition audio', 20, 8, true),
  ('c0000000-0000-0000-0000-000000000005'::uuid, '10,000mAh Fast Power Bank', 'Dual USB quick charge', 30, 15, true),
  ('c0000000-0000-0000-0000-000000000005'::uuid, '₹300 Instant Cash Discount', 'Mega shopping reward', 30, -1, true),
  ('c0000000-0000-0000-0000-000000000005'::uuid, 'Smartwatch HD Display', 'Bluetooth calling smartwatch', 20, 5, true),

  ('c0000000-0000-0000-0000-000000000006'::uuid, 'KitKat Dessert Delight', 'Crispy wafer dessert chocolate', 40, 50, true),
  ('c0000000-0000-0000-0000-000000000006'::uuid, '₹40 Bill Discount', 'Direct deduction on purchase', 40, -1, true),
  ('c0000000-0000-0000-0000-000000000006'::uuid, 'Premium Cotton Hand Towel', '100% pure cotton', 20, 30, true),

  ('c0000000-0000-0000-0000-000000000007'::uuid, 'Hardtop Travel Duffle Bag', 'Waterproof gym & travel bag', 25, 10, true),
  ('c0000000-0000-0000-0000-000000000007'::uuid, '₹200 Cash Voucher', 'Instant cash off at counter', 35, -1, true),
  ('c0000000-0000-0000-0000-000000000007'::uuid, 'Portable Bluetooth Speaker', 'Rugged bass speaker with torch', 25, 12, true),
  ('c0000000-0000-0000-0000-000000000007'::uuid, 'Luxury Deo Body Spray', 'Long lasting fragrance', 15, 20, true),

  ('c0000000-0000-0000-0000-000000000008'::uuid, 'Borosilicate Glass Bottle', 'Eco-friendly bamboo cap bottle', 35, 40, true),
  ('c0000000-0000-0000-0000-000000000008'::uuid, '₹60 Discount Voucher', 'Flat deduction on bill', 35, -1, true),
  ('c0000000-0000-0000-0000-000000000008'::uuid, 'Gourmet Cookies Tin', 'Butter cookies box', 30, 25, true),

  ('c0000000-0000-0000-0000-000000000009'::uuid, 'Cadbury 5-Star Chocolate Pack', 'Caramel filled bar', 50, 80, true),
  ('c0000000-0000-0000-0000-000000000009'::uuid, '₹25 Cashback Discount', 'Instant rebate on small shopping', 50, -1, true),

  ('c0000000-0000-0000-0000-000000000010'::uuid, 'Stainless Steel Insulated Lunchbox', 'Leakproof tiffin box', 35, 25, true),
  ('c0000000-0000-0000-0000-000000000010'::uuid, '₹100 Flat Voucher', 'Festival shopping rebate', 35, -1, true),
  ('c0000000-0000-0000-0000-000000000010'::uuid, 'Scented Candle Gift Set', 'Lavender aromatic jar candle', 30, 20, true)
) AS v(wheel_reward_id, title, description, weight, stock, is_active)
WHERE NOT EXISTS (SELECT 1 FROM scratch_gifts LIMIT 1);
