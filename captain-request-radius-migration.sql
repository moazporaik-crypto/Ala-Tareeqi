-- نطاق استقبال الطلبات لكل كابتن.
-- نفّذ مرة واحدة فقط إذا لم يكن request_radius_km موجودًا بالفعل في captain_profiles.
ALTER TABLE captain_profiles ADD COLUMN request_radius_km INTEGER NOT NULL DEFAULT 5;

-- القيم: 2 و3 و5 و10 و60 و0.
-- 60 = أقصى مدى حتى 60 كم، و0 = بدون حد للمسافة.
