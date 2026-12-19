-- ترقية التوزيع التلقائي لأقرب كابتن.
-- نفّذ هذا الملف مرة واحدة فقط على قاعدة D1 بعد التأكد أن العمودين غير موجودين.
-- لا يحذف أو يعدّل بيانات الرحلات الحالية.

ALTER TABLE trips ADD COLUMN dispatch_captain_id TEXT;
ALTER TABLE trips ADD COLUMN dispatch_expires_at TEXT;

CREATE INDEX IF NOT EXISTS idx_trips_dispatch_queue
ON trips(status, dispatch_captain_id, dispatch_expires_at, created_at);
