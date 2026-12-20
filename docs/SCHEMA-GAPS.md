# جداول مستخدمة في الكود وغير معرّفة في أي ملف SQL
`app_kv`, `captain_document_expiries`, `notifications`, `push_subscriptions`, `trip_declines`, `wallet_ledger`

كمان أعمدة اتضافت على `captain_profiles` و`trips` و`users` ومش موثقة (مثل captain_no والتقييم والمسافة والكوبون).
بدل التخمين، صدّر الهيكل الحقيقي من قاعدتك:

    npx wrangler d1 export ala-tareeqi-db --remote --no-data --output=schema-real.sql

وحطّ الناتج مكان `migrations/000-base-schema.sql` عشان يبقى هو المرجع الوحيد لأي بيئة جديدة.
