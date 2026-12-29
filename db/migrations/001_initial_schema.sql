-- CHAR — Smart QR Menu, Offers & AI Reputation Platform
-- Initial PostgreSQL Schema (Single-Client, PgBouncer-Compatible)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Migration ledger
CREATE TABLE IF NOT EXISTS schema_migrations (
  filename TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. Users (Staff & Admin only; guests never use password/OTP login)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
  password_hash TEXT,
  pin_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Seating Zones & Table QR Codes
CREATE TABLE IF NOT EXISTS qr_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  zone TEXT NOT NULL CHECK (zone IN ('Beach Cushions', 'Dining Tables', 'Truck Counter')),
  label TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Digital Menu Categories
CREATE TABLE IF NOT EXISTS menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 4. Digital Menu Items
CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price_inr NUMERIC(10, 2) NOT NULL,
  image_url TEXT,
  dietary_tag TEXT CHECK (dietary_tag IN ('veg', 'non_veg', 'vegan', 'egg')),
  is_special BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Loyalty / Offers Configuration (singleton row id = 1)
CREATE TABLE IF NOT EXISTS loyalty_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  program_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  visits_required INT NOT NULL DEFAULT 5 CHECK (visits_required >= 1),
  min_bill_amount NUMERIC(10, 2) NOT NULL DEFAULT 300.00 CHECK (min_bill_amount >= 0),
  cooldown_hours INT NOT NULL DEFAULT 6 CHECK (cooldown_hours >= 0),
  reward_type TEXT NOT NULL CHECK (reward_type IN ('free_item', 'percent_off', 'flat_off')) DEFAULT 'free_item',
  reward_label TEXT NOT NULL DEFAULT 'Free Sunset Mocktail',
  reward_cap_amount NUMERIC(10, 2),
  voucher_expiry_days INT NOT NULL DEFAULT 30 CHECK (voucher_expiry_days >= 1),
  valid_days TEXT[] NOT NULL DEFAULT ARRAY['mon','tue','wed','thu','fri','sat','sun'],
  review_highlight_chips TEXT[] NOT NULL DEFAULT ARRAY['Food','Sea View','Service','Ambience','Drinks'],
  auto_reply_positive BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Loyalty Members & Opaque Member QR
CREATE TABLE IF NOT EXISTS loyalty_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_code TEXT UNIQUE NOT NULL,
  phone_normalized TEXT UNIQUE NOT NULL,
  name TEXT,
  birth_day INT CHECK (birth_day IS NULL OR (birth_day BETWEEN 1 AND 31)),
  birth_month INT CHECK (birth_month IS NULL OR (birth_month BETWEEN 1 AND 12)),
  current_visits INT NOT NULL DEFAULT 0,
  total_visits INT NOT NULL DEFAULT 0,
  total_vouchers_earned INT NOT NULL DEFAULT 0,
  total_vouchers_redeemed INT NOT NULL DEFAULT 0,
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  opt_in_at TIMESTAMPTZ,
  last_visit_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Vouchers
CREATE TABLE IF NOT EXISTS vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES loyalty_members(id) ON DELETE CASCADE,
  voucher_code TEXT UNIQUE NOT NULL,
  reward_label TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'redeemed', 'expired')) DEFAULT 'active',
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  redeemed_by UUID REFERENCES users(id),
  bill_no TEXT
);

-- 8. Loyalty Audit Log
CREATE TABLE IF NOT EXISTS loyalty_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES loyalty_members(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('visit_added', 'voucher_issued', 'voucher_redeemed')),
  qr_code_id UUID REFERENCES qr_codes(id),
  staff_user_id UUID REFERENCES users(id),
  bill_no TEXT,
  bill_amount NUMERIC(10, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Google Reviews & AI Reply Drafts
CREATE TABLE IF NOT EXISTS google_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gbp_review_id TEXT UNIQUE NOT NULL,
  reviewer_name TEXT,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  sentiment TEXT CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  topics TEXT[],
  ai_reply_draft TEXT,
  reply_status TEXT NOT NULL CHECK (reply_status IN ('pending', 'approved', 'posted', 'skipped')) DEFAULT 'pending',
  posted_reply TEXT,
  review_created_at TIMESTAMPTZ NOT NULL,
  replied_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Private Feedback Inbox
CREATE TABLE IF NOT EXISTS private_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_code_id UUID REFERENCES qr_codes(id),
  guest_name TEXT,
  phone_normalized TEXT,
  category TEXT,
  comments TEXT NOT NULL,
  rating_label TEXT,
  status TEXT NOT NULL CHECK (status IN ('open', 'in_progress', 'resolved')) DEFAULT 'open',
  manager_notes TEXT,
  alert_sent_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Append-Only Analytics Events (batch-flushed from Redis)
CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  qr_code_id UUID REFERENCES qr_codes(id),
  session_id TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Daily IST Analytics Rollup Summary
CREATE TABLE IF NOT EXISTS analytics_daily_rollups (
  rollup_date DATE NOT NULL,
  zone TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_count INT NOT NULL DEFAULT 0,
  unique_sessions INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (rollup_date, zone, event_type)
);

-- 13. Phase 2 WhatsApp Promo Dispatch Log (idempotency guard per campaign day)
CREATE TABLE IF NOT EXISTS promo_dispatch_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES loyalty_members(id) ON DELETE CASCADE,
  campaign_type TEXT NOT NULL CHECK (campaign_type IN ('expiring_voucher_5d', 'win_back_30d', 'birthday_perk')),
  dispatch_date DATE NOT NULL,
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (member_id, campaign_type, dispatch_date)
);

-- Recommended Indexes
CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON analytics_events (event_type);
CREATE INDEX IF NOT EXISTS idx_loyalty_events_member_created ON loyalty_events (member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_members_opt_in ON loyalty_members (whatsapp_opt_in, last_visit_at);
CREATE INDEX IF NOT EXISTS idx_vouchers_member_status ON vouchers (member_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items (category_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_private_feedback_status ON private_feedback (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_google_reviews_status ON google_reviews (reply_status, review_created_at DESC);
