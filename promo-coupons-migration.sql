-- على طريقي: جداول إدارة العروض والكوبونات
-- ينفذ مرة واحدة على D1. لا يحذف أو يعدل بيانات موجودة.
CREATE TABLE IF NOT EXISTS promo_coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  title TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent','fixed')),
  discount_value REAL NOT NULL CHECK (discount_value > 0),
  max_discount REAL NOT NULL DEFAULT 0 CHECK (max_discount >= 0),
  min_trip_value REAL NOT NULL DEFAULT 0 CHECK (min_trip_value >= 0),
  usage_limit INTEGER NOT NULL DEFAULT 0 CHECK (usage_limit >= 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at TEXT,
  ends_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_promo_coupons_active_dates
ON promo_coupons(is_active, starts_at, ends_at);
