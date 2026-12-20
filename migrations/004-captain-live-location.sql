-- نفّذ هذا الملف مرة واحدة فقط بعد التأكد من الأعمدة الموجودة عبر:
-- PRAGMA table_info(captain_profiles);
-- إذا كان أي عمود من الأعمدة أدناه موجودًا بالفعل، احذف سطر ALTER الخاص به قبل التنفيذ.
-- لا يحذف هذا الملف أي بيانات أو جداول.

ALTER TABLE captain_profiles ADD COLUMN is_online INTEGER NOT NULL DEFAULT 0;
ALTER TABLE captain_profiles ADD COLUMN car_class TEXT NOT NULL DEFAULT 'economy';
ALTER TABLE captain_profiles ADD COLUMN captain_lat REAL;
ALTER TABLE captain_profiles ADD COLUMN captain_lng REAL;
ALTER TABLE captain_profiles ADD COLUMN location_updated_at TEXT;

CREATE INDEX IF NOT EXISTS idx_captain_live_locations
ON captain_profiles(status, is_online, location_updated_at);
