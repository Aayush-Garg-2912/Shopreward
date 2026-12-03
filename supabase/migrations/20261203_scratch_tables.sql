-- ==========================================
-- ShopReward - Per-Offer Scratch Gifts & 2nd QR Sessions
-- ==========================================

-- 1. Scratch Gifts Table (Linked to a specific Wheel Reward)
CREATE TABLE IF NOT EXISTS scratch_gifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wheel_reward_id UUID NOT NULL REFERENCES wheel_rewards(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    image_url TEXT,
    weight INTEGER NOT NULL DEFAULT 10 CHECK (weight >= 1),
    stock INTEGER NOT NULL DEFAULT -1, -- -1 = unlimited
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scratch_gifts_reward ON scratch_gifts(wheel_reward_id);

-- 2. Scratch Claims History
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

-- 3. Single-Use 2nd QR Scratch Sessions
CREATE TABLE IF NOT EXISTS scratch_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    token VARCHAR(64) UNIQUE NOT NULL,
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

-- Enable RLS
ALTER TABLE scratch_gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE scratch_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE scratch_sessions ENABLE ROW LEVEL SECURITY;
