-- على طريقي: طلبات شحن محفظة الراكب
-- نفّذ هذا الملف مرة واحدة على قاعدة D1 قبل نشر التحديث.
CREATE TABLE IF NOT EXISTS rider_wallet_topups (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  amount REAL NOT NULL CHECK (amount >= 20 AND amount <= 10000),
  channel TEXT NOT NULL CHECK (channel IN ('cash','transfer','wallet')),
  reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  review_note TEXT,
  reviewed_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_rider_wallet_topups_user ON rider_wallet_topups(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_rider_wallet_topups_status ON rider_wallet_topups(status, created_at);

-- إضافة وسيلة الدفع لكل رحلة (نفّذ هذا الملف مرة واحدة فقط).
ALTER TABLE trips ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash','wallet'));
