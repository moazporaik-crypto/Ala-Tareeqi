-- على طريقي: طلبات سحب أرباح الكباتن
-- شغّل هذا الملف مرة واحدة على قاعدة D1 الاختبارية أولاً.
CREATE TABLE IF NOT EXISTS wallet_withdrawals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  amount REAL NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  note TEXT,
  reviewed_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_wallet_withdrawals_user_status ON wallet_withdrawals(user_id, status);
CREATE INDEX IF NOT EXISTS idx_wallet_withdrawals_status_created ON wallet_withdrawals(status, created_at);
