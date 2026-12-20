-- طلبات دعم وشكاوى الراكب
CREATE TABLE IF NOT EXISTS rider_support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id TEXT REFERENCES trips(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  admin_reply TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rider_support_user_created
ON rider_support_tickets(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_rider_support_status_created
ON rider_support_tickets(status, created_at);
