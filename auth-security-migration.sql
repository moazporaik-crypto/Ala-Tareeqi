-- على طريقي: جلسات قابلة للإبطال وتسجيل محاولات الدخول الفاشلة
-- يجب تنفيذ هذا الملف مرة واحدة على D1 قبل نشر worker.js المعدل.
CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiry ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS login_failures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_login_failures_lookup ON login_failures(username, ip, created_at);

-- فهارس لتسريع حدود محاولات الدخول حسب اسم المستخدم وعنوان IP.
CREATE INDEX IF NOT EXISTS idx_login_failures_username_time ON login_failures(username, created_at);
CREATE INDEX IF NOT EXISTS idx_login_failures_ip_time ON login_failures(ip, created_at);
