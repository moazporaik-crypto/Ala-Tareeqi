-- أضف أعمدة مشاركة موقع الكابتن المباشر مرة واحدة على قاعدة D1 الحالية.
ALTER TABLE captain_profiles ADD COLUMN captain_lat REAL;
ALTER TABLE captain_profiles ADD COLUMN captain_lng REAL;
ALTER TABLE captain_profiles ADD COLUMN location_updated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_captain_live_locations ON captain_profiles(status, is_online, location_updated_at);
