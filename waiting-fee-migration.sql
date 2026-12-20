-- نفّذ مرة واحدة فقط على قاعدة D1 الحالية بعد أخذ نسخة احتياطية.
-- يضيف حقول تسوية الانتظار دون حذف أو تعديل بيانات الرحلات الحالية.
ALTER TABLE trips ADD COLUMN waiting_fee_egp REAL NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN waiting_settled_at TEXT;
