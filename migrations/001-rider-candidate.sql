-- شغّل هذا الملف مرة واحدة على قاعدة D1 الحالية قبل نشر التحديث
ALTER TABLE trips ADD COLUMN rider_approved INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN captain_arrived_at TEXT;
ALTER TABLE trips ADD COLUMN duration_minutes INTEGER;
