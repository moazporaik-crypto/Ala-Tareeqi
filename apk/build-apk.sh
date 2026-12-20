#!/usr/bin/env bash
# بناء APK للكابتن: bash apk/build-apk.sh https://موقعك
# المتطلبات: Node 20+ وJDK 17 وAndroid SDK.
set -euo pipefail
SITE="${1:?اكتب رابط الموقع}"
cd "$(dirname "$0")"
mkdir -p www && echo '<!doctype html><meta charset=utf-8><title>على طريقي</title>' > www/index.html
sed "s#__SITE_URL__#${SITE}#" capacitor.config.json > capacitor.config.final.json && mv capacitor.config.final.json capacitor.config.json
[ -f package.json ] || npm init -y >/dev/null
npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/geolocation @capacitor-community/background-geolocation
[ -d android ] || npx cap add android
npx cap sync android
MAN=android/app/src/main/AndroidManifest.xml
for P in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACCESS_BACKGROUND_LOCATION FOREGROUND_SERVICE FOREGROUND_SERVICE_LOCATION POST_NOTIFICATIONS; do
  grep -q "android.permission.$P" "$MAN" || sed -i "s#<application#<uses-permission android:name=\"android.permission.$P\" />\n    <application#" "$MAN"
done
cd android && ./gradlew assembleDebug
echo "الـ APK في: apk/android/app/build/outputs/apk/debug/app-debug.apk"
