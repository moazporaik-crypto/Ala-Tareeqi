#!/usr/bin/env bash
# نشر كامل بأمر واحد: bash deploy.sh https://your-site.workers.dev
set -euo pipefail
SITE="${1:-}"
DB="ala-tareeqi-db"
cd "$(dirname "$0")"

echo "1/5 فحص صياغة الملفات"
for f in *.js public/*.js; do node --check "$f"; done

echo "2/5 نسخة احتياطية من قاعدة البيانات"
mkdir -p backups
npx wrangler d1 export "$DB" --remote --output="backups/backup-$(date +%Y%m%d-%H%M%S).sql"

echo "3/5 التأكد من وجود JWT_SECRET"
if ! npx wrangler secret list 2>/dev/null | grep -q JWT_SECRET; then
  echo "JWT_SECRET مش موجود. اكتب قيمة عشوائية طويلة:"
  npx wrangler secret put JWT_SECRET
fi

echo "4/5 النشر"
npx wrangler deploy

echo "5/5 فحص سريع"
if [ -n "$SITE" ]; then
  code=$(curl -s -o /dev/null -w '%{http_code}' "$SITE/api/me")
  echo "GET /api/me => $code (المتوقع 401 لو مش مسجل دخول)"
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Origin: https://evil.example' "$SITE/api/login")
  echo "POST بمصدر غريب => $code (المتوقع 403)"
else
  echo "لتفعيل الفحص: bash deploy.sh https://موقعك"
fi
echo "تم. لا تشغّل أي ملف من migrations/ على القاعدة الحالية."
