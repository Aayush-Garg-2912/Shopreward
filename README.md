# ShopReward — Complete Digital Shop Loyalty, Rewards & Spin Wheel Platform

A production-ready, mobile-first digital loyalty, rewards, and spin wheel web platform designed specifically for physical retail shops.

---

## 🌟 Key Highlights & Architectural Pillars

1. **Zero-Friction Anonymous Customer Identity**:
   - Customers scan the store QR code and **instantly enter the rewards experience**.
   - **No account creation, no password, no OTP verification, no lengthy forms**.
   - Uses cryptographically secure random customer tokens with server-side SHA-256 token hashing and `HttpOnly`, `SameSite=Lax` cookies (valid for 180 days).
   - Returning customers automatically see their point balances, lucky spins, coupons, and monthly milestones.
   - Optional profile linking allows customers to add a name or mobile number (explicitly marked `phone_verified: false` so unverified phone numbers are never treated as proof of identity).

2. **Provably Secure, Server-Determined Spin Wheel**:
   - The frontend animation **never** decides the prize.
   - Prizes, odds, and segment selections are calculated server-side using cryptographically secure random integers (`crypto.randomInt`) based on configured integer probability weights.
   - Finite stock limits are enforced atomically.
   - Built-in sliding-window rate limiting and customer concurrency mutex locks prevent rapid multi-click exploits and replay attacks.
   - Includes procedural Web Audio API sound effects (spinning ticks and winning fanfare) and celebration confetti.

3. **Integer Paise Monetary Model (Zero IEEE 754 Floating-Point Errors)**:
   - All currencies and discounts are stored in integer paise (₹1.00 = 100 paise).
   - Formatted using Indian Number System (₹, Lakhs, Crores) and IST timezone (`Asia/Kolkata`).

4. **Immutable Points Ledger & Reversible Purchases**:
   - Points balances are updated strictly through ledger transactions (`earn_purchase`, `spin_reward`, `milestone_bonus`, `purchase_reversal`, `admin_adjustment`).
   - Every purchase can be audited, reviewed, or reversed by authorized admins with mandatory reversal reason logging.

5. **Fast Cashier POS Screen & Customer Counter QR**:
   - Cashiers scan the customer's QR pass or search by Customer Code (e.g. `CUST-8K9N2P4X`) or phone number.
   - One-click checkout calculates points and spins earned, checks single-bill and monthly spending milestone rules, and provides an instant receipt.

6. **Dual-Mode Resilient Database Layer**:
   - **Zero-Setup Local Mode**: Built-in atomic persistent JSON store (`.data/shopreward_store.json`) with pre-seeded demo data. Runs out of the box with zero external configuration!
   - **Supabase Cloud Mode**: Complete production PostgreSQL schema with foreign keys, indexes, Row Level Security (RLS) policies, and migrations (`supabase/migrations/20261123_init_schema.sql`).

7. **Bilingual Customer UI (Hinglish / English)**:
   - Instant language toggle for friendly simple Hindi/Hinglish retail copy ("Scan karo, rewards pao!", "Aapke Points", "Spin Wheel Ghumayein") and English.

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js v18+ (tested on Node v22.19.0)
- npm v9+

### 1. Installation
```bash
# Clone the repository and enter the directory
cd shopReward

# Install dependencies
npm install
```

### 2. Environment Variables
The repository comes configured with working development defaults in `.env.local`. You can review or copy `.env.example`:
```bash
cp .env.example .env.local
```

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser:
- **Customer Mobile Portal**: [http://localhost:3000](http://localhost:3000)
- **Customer Counter QR Pass**: [http://localhost:3000/qr](http://localhost:3000/qr)
- **Admin & Cashier Portal**: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)
- **Cashier Quick POS Terminal**: [http://localhost:3000/admin/pos](http://localhost:3000/admin/pos)

---

## 🔐 Default Access Credentials

Pre-seeded admin and cashier accounts are ready for testing:

| Role | Username / Email | Password | Access Area |
|---|---|---|---|
| **Store Owner (Super Admin)** | `admin@shopreward.local` | `Admin@123456` | Full Dashboard, Settings, Wheel Config, Reversals |
| **Store Cashier** | `cashier@shopreward.local` | `Cashier@123456` | Cashier Quick POS Billing, Coupon Verification |

*(Quick demo autofill buttons are available on the login page for 1-click sign in!)*

---

## 📱 Customer Pages & Routes

- `/` — **Customer Home**: Store branding, points balance, available spins badge, active coupons preview, monthly spending progress bar, recent purchases, and shop contact info.
- `/spin` — **Interactive Spin Wheel**: High-performance SVG wheel, real-time spins countdown, sound effects, confetti celebration, and reward claim dialog.
- `/rewards` — **Rewards & Coupons Wallet**: Filter active, redeemed, and expired vouchers with one-tap copy button and minimum purchase conditions.
- `/points` — **Points Ledger**: Points balance, rupee cash equivalent, total earned/redeemed, and immutable transaction audit trail.
- `/history` — **Purchase History**: Complete itemized history of past purchases, bill numbers, discounts applied, and loyalty points earned.
- `/progress` — **Monthly Spending Roadmap**: Tracks cumulative spending toward Bronze (₹2,000), Silver (₹5,000), and Gold (₹10,000) tiers with auto-unlocked rewards.
- `/qr` — **Customer Counter QR Pass**: High-resolution QR code and customer code for cashier counter scanning, plus optional name/phone editor.

---

## 🛡️ Admin Dashboard & Cashier Features

- `/admin` — **Analytics Overview**: Real-time KPI cards (Total Revenue tracked, Total Shoppers, Today's Billing, Repeat Customer %, Active Coupons, Spins Used) and 7-day purchase volume charts.
- `/admin/pos` — **Cashier Fast POS Billing Terminal**:
  1. Scan or type Customer Code (e.g. `CUST-8K9N2P4X`)
  2. Customer profile loads with available spins, points, and active coupons
  3. Enter Bill Number and Bill Amount (₹)
  4. Instant calculation of points and spins, coupon discount application, and milestone checks
  5. 1-click confirmation with celebratory reward breakdown.
- `/admin/customers` — **Customer Directory**: Search by code, name, or phone; view lifetime spend; block/unblock customers.
- `/admin/customers/[id]` — **Customer 360° Profile**: Full ledger history, purchases, coupons, spins, and audited points adjustment with mandatory reason.
- `/admin/purchases` — **Purchases Management**: Filter by status, export full ledger to CSV, and perform secure purchase reversals with audit logs.
- `/admin/wheel` — **Spin Wheel Configurator**: Edit slice colors, labels, weights (win odds), finite stock limits (-1 for infinite), and add new reward segments.
- `/admin/coupons` — **Coupons & Vouchers**: Verify validity, check ownership and minimum bill, and perform manual redemptions or cancellations.
- `/admin/offers` — **Offers & Campaign Engine**: Configure single bill thresholds (e.g. bills > ₹1,000 get 2 spins) and monthly cumulative milestones.
- `/admin/qr` — **Shop QR & Printable Standee Generator**: Generates high-resolution shop QR poster with customizable slogan ("Scan karo, rewards pao!"), download PNG button, and print layout.
- `/admin/settings` — **Store Settings**: Configure shop name, phone, address, points conversion ratio (e.g. ₹100 = 10 pts), and welcome spins.
- `/admin/audit` — **Security Audit Trail**: Real-time log of administrative events, purchase reversals, and point corrections.

---

## 🧪 Automated Test Suite

The platform includes an automated unit and integration test suite covering identity, cryptographic spin mechanics, purchase calculation, coupon rules, and role authorization.

Run all tests:
```bash
npm test
```

### Verified Test Matrix:
- ✅ **Customer Anonymous Identity**:
  - Automatic creation of customer with unique `CUST-XXXXXXXX` code.
  - SHA-256 token hashing and persistent session verification.
  - Revoked session rejection.
- ✅ **Spin Wheel Engine**:
  - Rejection of customers with 0 available spins.
  - Server-side cryptographic reward selection based on integer weights.
  - Atomic stock decrements on finite prizes.
- ✅ **Purchase Engine & Ledger**:
  - Accurate points calculation (₹100 = 10 pts) and spins allocation.
  - Duplicate bill number detection and rejection.
  - Full purchase reversal rolling back points, spins, and recalculating monthly stats.
- ✅ **Coupon Rules**:
  - Active coupon redemption.
  - Expired coupon rejection.
  - Prevention of coupon theft (customers cannot use other customers' coupons).
- ✅ **Admin Security & Audit**:
  - Bcrypt password hash verification.
  - Role enforcement (Super Admin vs Cashier).
  - Audit logging of critical operations.

---

## ☁️ Supabase PostgreSQL Setup & Production Deployment

### Option A: Local Storage (Default)
No external database is required. The system stores all state in `.data/shopreward_store.json`.

### Option B: Cloud Supabase PostgreSQL Database

1. Create a project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** in your Supabase Dashboard.
3. Paste and run the migration script:
   [`supabase/migrations/20261123_init_schema.sql`](supabase/migrations/20261123_init_schema.sql)
4. Paste and run the seed script:
   [`supabase/seed.sql`](supabase/seed.sql)
5. Add your Supabase credentials to `.env.local` or Vercel Environment Variables:
   ```env
   NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
   ```

### Deploy to Vercel
1. Push repository to GitHub/GitLab.
2. Import project in [Vercel](https://vercel.com).
3. Set environment variables:
   - `NEXT_PUBLIC_APP_URL`: Your production domain (e.g. `https://shopreward.yourdomain.com`)
   - `SESSION_SECRET`: 32+ character random string
   - `ADMIN_JWT_SECRET`: 32+ character random string
   - `NEXT_PUBLIC_SUPABASE_URL`: (Your Supabase URL)
   - `SUPABASE_SERVICE_ROLE_KEY`: (Your Supabase Service Key)
4. Click **Deploy**.

---

## 🔒 Security Best Practices Implemented

- **No Secrets in Client Bundle**: Supabase service role keys and JWT secrets are strictly accessed in Next.js Server Components and Route Handlers.
- **HttpOnly Cookies**: Session tokens cannot be accessed or manipulated via client-side JavaScript (mitigating XSS session theft).
- **Rate Limiting**: Sliding-window rate limiters protect the spin endpoint, login endpoint, and checkout endpoints.
- **Anti-Race Mutex Locks**: Concurrency locks on customer IDs prevent simultaneous spin requests or duplicate prize allocations.
- **Integer Currency**: Elimination of floating-point rounding exploits.

---

## 📄 License
MIT License. Built for modern retail shops.
