-- ميزات صفحة الراكب الستة: الأماكن المفضلة، الإشعارات، ومركز الأمان
CREATE TABLE IF NOT EXISTS rider_favorites (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 label TEXT NOT NULL, address TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rider_favorites_user ON rider_favorites(user_id, created_at);
CREATE TABLE IF NOT EXISTS rider_notifications (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL, message TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'general',
 created_at TEXT NOT NULL DEFAULT (datetime('now')), read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_rider_notifications_user ON rider_notifications(user_id, id);
CREATE TABLE IF NOT EXISTS rider_safety_alerts (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), trip_id TEXT NOT NULL REFERENCES trips(id),
 message TEXT NOT NULL, lat REAL, lng REAL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
