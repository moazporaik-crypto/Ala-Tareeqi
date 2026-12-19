// على طريقي: إعدادات المنصة (فئات السيارات، التسعير، العمولة) + الإشعارات الداخلية
export const CLASSES = {
  economy: { label: "اقتصادي", seats: 4 },
  vip: { label: "VIP", seats: 4 },
  family: { label: "عائلي", seats: 6 },
  scooter: { label: "سكوتر", seats: 1 },
};
export const DEFAULT_PRICING = {
  economy: { base: 15, km: 6, min: 30 },
  vip: { base: 25, km: 9, min: 50 },
  family: { base: 25, km: 10, min: 50 },
  scooter: { base: 8, km: 3.5, min: 15 },
};
export const DEFAULT_COMMISSION = 15;

const numOr = (v, d) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export async function getSetting(env, key) {
  const r = await env.DB.prepare("SELECT value FROM app_kv WHERE key = ?").bind(key).first();
  return r ? r.value : null;
}

export async function setSetting(env, key, value) {
  await env.DB.prepare(
    "INSERT INTO app_kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).bind(key, String(value)).run();
}

export async function getPricing(env) {
  let saved = {};
  try { saved = JSON.parse((await getSetting(env, "pricing")) || "{}") || {}; } catch { saved = {}; }
  const out = {};
  for (const k of Object.keys(CLASSES)) {
    const d = DEFAULT_PRICING[k], s = saved[k] || {};
    out[k] = { base: numOr(s.base, d.base), km: numOr(s.km, d.km), min: numOr(s.min, d.min) };
  }
  return out;
}

export async function getCommission(env) {
  const raw = await getSetting(env, "commission_pct");
  if (raw === null) return DEFAULT_COMMISSION;
  const v = Number(raw);
  return Number.isFinite(v) && v >= 0 && v <= 50 ? v : DEFAULT_COMMISSION;
}

// إشعار داخل التطبيق (بيظهر للمستخدم في مركز الإشعارات). الفشل هنا ما بيوقفش أي عملية.
export async function notify(env, userId, title, body) {
  try {
    await env.DB.prepare("INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)").bind(userId, title, body || null).run();
  } catch (e) {
    console.error("notify", e);
  }
  // نسخة مخصصة لمركز إشعارات الراكب؛ عدم وجود جدول الترحيل لا يعطل الإجراء الأساسي.
  try {
    await env.DB.prepare("INSERT INTO rider_notifications (user_id, title, message, kind) VALUES (?, ?, ?, ?)")
      .bind(userId, String(title || "إشعار"), String(body || ""), "trip").run();
  } catch (e) {
    // قد لا يكون ترحيل ميزات الراكب قد نُفذ بعد.
    console.warn("rider notification mirror", e);
  }
}
