-- Seed Data for ShopReward Loyalty Platform

-- 1. Shop Settings
INSERT INTO shop_settings (
    id, shop_name, shop_tagline, shop_phone, shop_address, currency, timezone,
    points_per_100_inr, min_redeem_points, point_value_paise, spins_per_500_inr, welcome_spins
) VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'Apna Supermarket',
    'Aapki Apni Dukan - Har Kharid Par Rewards & Bachat!',
    '+91 98765 43210',
    'Shop No. 12, Main Market, MG Road, New Delhi, 110001',
    'INR',
    'Asia/Kolkata',
    10, -- 10 points per 100 INR spent
    100, -- minimum 100 points to redeem
    100, -- 100 points = 100 paise = ₹1 discount
    1, -- 1 spin earned per ₹500 bill
    1  -- 1 free spin on first scan
) ON CONFLICT (id) DO NOTHING;

-- 2. Default Admin and Cashier Users
-- Passwords:
-- admin@shopreward.local -> Admin@123456
-- cashier@shopreward.local -> Cashier@123456
INSERT INTO admin_users (
    id, username, email, password_hash, full_name, role, is_active
) VALUES 
(
    'a1000000-0000-0000-0000-000000000001',
    'admin',
    'admin@shopreward.local',
    '$2b$10$7Aw5y3GKhwvNDAZv.OoR6eYducZPKrBs6J/XArVgxXO8LPlb3rpeu',
    'Shop Owner (Rajesh Kumar)',
    'super_admin',
    true
),
(
    'a1000000-0000-0000-0000-000000000002',
    'cashier',
    'cashier@shopreward.local',
    '$2b$10$i72xge/Q5XRPBaDE8gbVfe9z9lscwdtg.Jk8wrzbtA6ohAyEbDaeC',
    'Counter Cashier (Amit Sharma)',
    'cashier',
    true
) ON CONFLICT (email) DO NOTHING;

-- 3. Default Wheel Configuration
INSERT INTO wheel_configurations (
    id, title, description, is_active
) VALUES (
    'b0000000-0000-0000-0000-000000000001',
    'Dhamaka Spin & Win Wheel',
    'Spin on every visit & win instant store discounts and bonus points!',
    true
) ON CONFLICT (id) DO NOTHING;

-- 4. Default Wheel Segments (Rewards)
-- Total 8 segments with varied weights
INSERT INTO wheel_rewards (
    id, wheel_id, label, reward_type, reward_value, min_bill_paise, weight, stock, color, text_color, is_active, sort_order
) VALUES 
(
    'c0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001',
    '₹10 Off',
    'discount_fixed',
    1000, -- 1000 paise = ₹10
    10000, -- min bill ₹100
    25, -- 25% chance
    -1, -- unlimited
    '#EA580C', -- Vibrant Orange
    '#FFFFFF',
    true,
    1
),
(
    'c0000000-0000-0000-0000-000000000002',
    'b0000000-0000-0000-0000-000000000001',
    '25 Points',
    'points',
    25,
    0,
    20,
    -1,
    '#059669', -- Emerald Green
    '#FFFFFF',
    true,
    2
),
(
    'c0000000-0000-0000-0000-000000000003',
    'b0000000-0000-0000-0000-000000000001',
    '₹20 Off',
    'discount_fixed',
    2000, -- 2000 paise = ₹20
    20000, -- min bill ₹200
    15,
    100, -- 100 available
    '#D97706', -- Amber
    '#FFFFFF',
    true,
    3
),
(
    'c0000000-0000-0000-0000-000000000004',
    'b0000000-0000-0000-0000-000000000001',
    '5% Off',
    'discount_percent',
    5, -- 5%
    30000, -- min bill ₹300
    10,
    50,
    '#2563EB', -- Blue
    '#FFFFFF',
    true,
    4
),
(
    'c0000000-0000-0000-0000-000000000005',
    'b0000000-0000-0000-0000-000000000001',
    '50 Points',
    'points',
    50,
    0,
    12,
    -1,
    '#10B981', -- Light Emerald
    '#FFFFFF',
    true,
    5
),
(
    'c0000000-0000-0000-0000-000000000006',
    'b0000000-0000-0000-0000-000000000001',
    '₹50 Off',
    'discount_fixed',
    5000, -- 5000 paise = ₹50
    50000, -- min bill ₹500
    5, -- 5% rare
    25,
    '#7C3AED', -- Purple
    '#FFFFFF',
    true,
    6
),
(
    'c0000000-0000-0000-0000-000000000007',
    'b0000000-0000-0000-0000-000000000001',
    'Free Gift Pack',
    'free_gift',
    1,
    50000, -- min bill ₹500
    3, -- 3% super rare
    10,
    '#DB2777', -- Pink
    '#FFFFFF',
    true,
    7
),
(
    'c0000000-0000-0000-0000-000000000008',
    'b0000000-0000-0000-0000-000000000001',
    'Try Again',
    'no_reward',
    0,
    0,
    10,
    -1,
    '#64748B', -- Slate
    '#FFFFFF',
    true,
    8
) ON CONFLICT (id) DO NOTHING;

-- 5. Default Campaigns & Milestone Offers
INSERT INTO campaigns (
    id, title, description, campaign_type, min_spend_paise, reward_type, reward_value, is_active
) VALUES 
(
    'd0000000-0000-0000-0000-000000000001',
    'Monthly Shopper Bronze',
    'Spend ₹2,000 in a calendar month to get 50 bonus points!',
    'monthly_cumulative',
    200000, -- ₹2,000 in paise
    'points',
    50,
    true
),
(
    'd0000000-0000-0000-0000-000000000002',
    'Monthly Shopper Silver',
    'Spend ₹5,000 in a calendar month and unlock a ₹100 Shopping Voucher!',
    'monthly_cumulative',
    500000, -- ₹5,000 in paise
    'coupon',
    10000, -- ₹100 coupon
    true
),
(
    'd0000000-0000-0000-0000-000000000003',
    'Monthly Shopper Gold Super Saver',
    'Spend ₹10,000 in a calendar month to receive an Exclusive Premium Gift + 200 Points!',
    'monthly_cumulative',
    1000000, -- ₹10,000 in paise
    'gift',
    200,
    true
),
(
    'd0000000-0000-0000-0000-000000000004',
    'Big Basket Bill Bonanza',
    'Single bill above ₹1,000 gets 2 bonus lucky spins!',
    'single_bill',
    100000, -- ₹1,000 in paise
    'spins',
    2,
    true
) ON CONFLICT (id) DO NOTHING;
