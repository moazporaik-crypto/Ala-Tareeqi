
// على طريقي: المشاوير (طلب الراكب، قبول الكابتن، متابعة، إنهاء) + حساب السعر من المسافة + التنبيهات
import { getVapid, validEndpoint } from "./push.js";
import { CLASSES, getPricing, getCommission, notify } from "./settings.js";
import { handleManage } from "./manage.js";
import { handleRiderFeatures } from "./rider-features.js";

const AREA = { latMin: 30.7, latMax: 31.4, lngMin: 29.4, lngMax: 30.2 };
const MAX_KM = 60;
const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ACTIVE_RIDER = "('requested','accepted','ongoing')";

const num = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const inArea = (lat, lng) => lat >= AREA.latMin && lat <= AREA.latMax && lng >= AREA.lngMin && lng <= AREA.lngMax;

async function chargeRiderWallet(env, tripId, userId, amount) {
  const prefix = "دفع رحلة #" + tripId;
  const charges = await env.DB.prepare("SELECT id,note FROM wallet_ledger WHERE user_id=? AND type='trip_payment' AND (note=? OR note LIKE ? ) ORDER BY id DESC LIMIT 20").bind(userId,prefix,prefix + " محاولة %").all();
  if ((charges.results || []).length) {
    const latest = charges.results[0];
    const refunded = await env.DB.prepare("SELECT id FROM wallet_ledger WHERE user_id=? AND type='trip_refund' AND note=?").bind(userId,"استرداد رحلة #" + tripId + " عن الحركة #" + latest.id).first();
    if (!refunded) return true;
  }
  const balance = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS balance FROM wallet_ledger WHERE user_id = ?").bind(userId).first();
  if (Number(balance?.balance || 0) < Number(amount || 0)) return false;
  const attempt = (charges.results || []).length + 1;
  const note = prefix + (attempt > 1 ? " محاولة " + attempt : "");
  const result = await env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note) SELECT ?, ?, 'trip_payment', ? WHERE (SELECT COALESCE(SUM(amount),0) FROM wallet_ledger WHERE user_id = ?) >= ? AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE user_id = ? AND type = 'trip_payment' AND note = ?)").bind(userId, -round2(amount), note, userId, round2(amount), userId, note).run();
  return !!result.meta?.changes;
}

async function refundRiderWallet(env, tripId, userId, amount) {
  const charges = await env.DB.prepare("SELECT id,amount FROM wallet_ledger WHERE user_id=? AND type='trip_payment' AND (note=? OR note LIKE ?)").bind(userId,"دفع رحلة #"+tripId,"دفع رحلة #"+tripId+" محاولة %").all();
  for (const charge of (charges.results || [])) {
    const note = "استرداد رحلة #" + tripId + " عن الحركة #" + charge.id;
    await env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note) SELECT ?, ?, 'trip_refund', ? WHERE NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE user_id=? AND type='trip_refund' AND note=?)").bind(userId,Math.abs(Number(charge.amount)),note,userId,note).run();
  }
}

function haversineKm(a, b, c, d) {
  const rad = (x) => (x * Math.PI) / 180;
  const h = Math.sin(rad(c - a) / 2) ** 2 +
    Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function quote(pl, pg, dl, dg, pricing) {
  if (![pl, pg, dl, dg].every(Number.isFinite)) {
    return { error: "حدد مكان الانطلاق والوجهة على الخريطة." };
  }
  if (!inArea(pl, pg) || !inArea(dl, dg)) {
    return { error: "الخدمة متاحة في الإسكندرية والعجمي بس." };
  }

  const straight = haversineKm(pl, pg, dl, dg);
  if (straight < 0.3) return { error: "المسافة قريبة أوي، اختار وجهة أبعد." };

  let km = Math.round(straight * 1.3 * 10) / 10;
  let routeMinutes = null;
  try {
    const routeUrl = "https://router.project-osrm.org/route/v1/driving/" + pg + "," + pl + ";" + dg + "," + dl + "?overview=false";
    const routeRes = await fetch(routeUrl, { headers: { "User-Agent": "AlaTareeqi/1.0" } });
    if (routeRes.ok) {
      const routeData = await routeRes.json();
      if (routeData && routeData.code === "Ok" && routeData.routes && routeData.routes[0]) {
        km = Math.round((routeData.routes[0].distance / 1000) * 10) / 10;
        routeMinutes = Math.max(1, Math.round(routeData.routes[0].duration / 60));
      }
    }
  } catch (_) { /* fallback to estimated road distance when the public router is unavailable */ }
  if (km > MAX_KM) return { error: "المسافة أكبر من الحد المسموح (60 كم)." };

  const prices = {};
  for (const t of Object.keys(CLASSES)) {
    const r = pricing[t];
    prices[t] = Math.max(Math.round(r.min), Math.round((r.base + km * r.km) / 5) * 5);
  }

  return {
    distance_km: km,
    minutes: routeMinutes || Math.max(5, Math.round(km * 2.4 + 3)),
    prices
  };
}


// يعيد قائمة الكباتن المتاحين للراكب ليختار بنفسه قبل إرسال الطلب.
async function listTripCandidates(env, tripId) {
  const trip = await env.DB.prepare(
    "SELECT id, pickup_lat, pickup_lng, distance_km, status, car_type FROM trips WHERE id = ?"
  ).bind(tripId).first();
  if (!trip || trip.status !== "requested") return [];
  const pl = Number(trip.pickup_lat), pg = Number(trip.pickup_lng);
  if (!Number.isFinite(pl) || !Number.isFinite(pg)) return [];
  const rows = await env.DB.prepare(
    "SELECT u.id AS user_id, u.full_name, cp.car_class, cp.car_model, cp.car_plate, cp.captain_lat, cp.captain_lng, " +
    "COALESCE(cp.request_radius_km, 5) AS request_radius_km, " +
    "(SELECT ROUND(AVG(r.rating),1) FROM trips r WHERE r.captain_id = u.id AND r.rating IS NOT NULL) AS rating_avg " +
    "FROM captain_profiles cp JOIN users u ON u.id = cp.user_id " +
    "WHERE cp.status = 'approved' AND cp.is_online = 1 AND cp.captain_lat IS NOT NULL AND cp.captain_lng IS NOT NULL " +
    "AND cp.location_updated_at >= datetime('now', '-2 minutes') " +
    "AND cp.car_class IN ('economy','vip','family','scooter') AND cp.car_class = ? " +
    "AND NOT EXISTS (SELECT 1 FROM trips busy WHERE busy.captain_id = cp.user_id AND busy.status IN ('accepted','ongoing')) " +
    "AND NOT EXISTS (SELECT 1 FROM trip_declines d WHERE d.trip_id = ? AND d.captain_id = cp.user_id)"
  ).bind(trip.car_type || "economy", tripId).all();
  const pricing = await getPricing(env);
  const commissionPct = await getCommission(env);
  return (rows.results || []).map(c => {
    const distance = haversineKm(Number(c.captain_lat), Number(c.captain_lng), pl, pg);
    const radius = Number(c.request_radius_km);
    const rate = pricing[c.car_class];
    if (!Number.isFinite(distance) || !(radius === 0 || distance <= radius) || !rate) return null;
    const km = Number(trip.distance_km || 0);
    const price = Math.max(Math.round(rate.min), Math.round((rate.base + km * rate.km) / 5) * 5);
    return {
      id: c.user_id, full_name: c.full_name || "كابتن على طريقي",
      car_class: c.car_class, car_model: c.car_model || "", car_plate: c.car_plate || "غير متاح",
      rating_avg: c.rating_avg, pickup_distance_km: Math.round(distance * 10) / 10,
      eta_minutes: Math.max(1, Math.round(distance * 3)), price_egp: price,
      commission_pct: commissionPct
    };
  }).filter(Boolean).sort((a,b) => a.pickup_distance_km - b.pickup_distance_km);
}

// يوجه الطلب إلى أقرب كابتن متاح، مع احترام نطاق الاستقبال الذي حدده الكابتن.
async function dispatchNext(env, tripId) {
  const trip = await env.DB.prepare(
    "SELECT id, rider_id, pickup_lat, pickup_lng, distance_km, car_type, status, dispatch_captain_id, dispatch_expires_at " +
    "FROM trips WHERE id = ?"
  ).bind(tripId).first();
  if (!trip || trip.status !== "requested") return null;

  if (trip.dispatch_captain_id && trip.dispatch_expires_at) {
    const live = await env.DB.prepare(
      "SELECT CASE WHEN ? > datetime('now') THEN 1 ELSE 0 END AS live"
    ).bind(trip.dispatch_expires_at).first();
    if (live && live.live) return trip.dispatch_captain_id;
    await env.DB.prepare(
      "INSERT OR IGNORE INTO trip_declines (trip_id, captain_id) " +
      "SELECT id, dispatch_captain_id FROM trips WHERE id = ? AND dispatch_captain_id IS NOT NULL " +
      "AND dispatch_expires_at <= datetime('now')"
    ).bind(tripId).run();
    await env.DB.prepare(
      "UPDATE trips SET dispatch_captain_id = NULL, dispatch_expires_at = NULL " +
      "WHERE id = ? AND status = 'requested' AND dispatch_expires_at <= datetime('now')"
    ).bind(tripId).run();
  }

  const rows = await env.DB.prepare(
    "SELECT cp.user_id, cp.car_class, cp.captain_lat, cp.captain_lng, " +
    "COALESCE(cp.request_radius_km, 5) AS request_radius_km " +
    "FROM captain_profiles cp WHERE cp.status = 'approved' AND cp.is_online = 1 " +
    "AND cp.captain_lat IS NOT NULL AND cp.captain_lng IS NOT NULL " +
    "AND cp.location_updated_at >= datetime('now', '-2 minutes') " +
    "AND cp.car_class IN ('economy','vip','family','scooter') AND cp.car_class = ? " +
    "AND NOT EXISTS (SELECT 1 FROM trips busy WHERE busy.captain_id = cp.user_id AND busy.status IN ('accepted','ongoing')) " +
    "AND NOT EXISTS (SELECT 1 FROM trip_declines d WHERE d.trip_id = ? AND d.captain_id = cp.user_id)"
  ).bind(trip.car_type || "economy", tripId).all();

  const pl = Number(trip.pickup_lat), pg = Number(trip.pickup_lng);
  if (!Number.isFinite(pl) || !Number.isFinite(pg)) return null;
  const candidates = (rows.results || []).map(c => {
    const distance = haversineKm(Number(c.captain_lat), Number(c.captain_lng), pl, pg);
    const radius = Number(c.request_radius_km);
    return { ...c, distance, radius };
  }).filter(c => Number.isFinite(c.distance) && (c.radius === 0 || c.distance <= c.radius))
    .sort((a,b) => a.distance - b.distance);

  if (!candidates.length) return null;
  const pricing = await getPricing(env);
  for (const c of candidates) {
    if (!Object.prototype.hasOwnProperty.call(CLASSES, c.car_class)) continue;
    const rate = pricing[c.car_class];
    const km = Number(trip.distance_km || 0);
    const price = Math.max(Math.round(rate.min), Math.round((rate.base + km * rate.km) / 5) * 5);
    const result = await env.DB.prepare(
      "UPDATE trips SET dispatch_captain_id = ?, dispatch_expires_at = datetime('now', '+30 seconds'), rider_approved = 0, " +
      "car_type = ?, price_egp = ?, updated_at = datetime('now') " +
      "WHERE id = ? AND status = 'requested' AND (dispatch_captain_id IS NULL OR dispatch_expires_at <= datetime('now'))"
    ).bind(c.user_id, c.car_class, price, tripId).run();
    if (result.meta && result.meta.changes) {
      return c.user_id;
    }
  }
  return null;
}

async function dispatchPending(env) {
  const rows = await env.DB.prepare(
    "SELECT id FROM trips WHERE status = 'requested' AND created_at > datetime('now', '-30 minutes') " +
    "AND (dispatch_captain_id IS NULL OR dispatch_expires_at <= datetime('now')) ORDER BY created_at ASC LIMIT 20"
  ).all();
  for (const row of (rows.results || [])) await dispatchNext(env, row.id);
}

async function tripFor(env, id, uid) {
  const t = await env.DB.prepare(
    "SELECT id, rider_id, captain_id, status, pickup_text, pickup_lat, pickup_lng, dest_text, dest_lat, dest_lng, " +
    "car_type, price_egp, distance_km, duration_minutes, rating, commission_pct, commission_egp, payment_method, dispatch_captain_id, dispatch_expires_at, rider_approved, captain_arrived_at, waiting_fee_egp, waiting_settled_at, created_at, updated_at FROM trips WHERE id = ?"
  ).bind(id).first();

  if (!t || (t.rider_id !== uid && t.captain_id !== uid)) return null;

  const out = {
    id: t.id,
    status: t.status,
    pickup_text: t.pickup_text,
    dest_text: t.dest_text,
    pickup_lat: t.pickup_lat,
    pickup_lng: t.pickup_lng,
    dest_lat: t.dest_lat,
    dest_lng: t.dest_lng,
    car_type: t.car_type,
    price_egp: t.price_egp,
    payment_method: t.payment_method || "cash",
    dispatching: t.status === "requested" && !!t.dispatch_captain_id,
    rider_approved: !!t.rider_approved,
    captain_arrived: !!t.captain_arrived_at,
    captain_arrived_at: t.captain_arrived_at,
    waiting_fee_egp: Number(t.waiting_fee_egp || 0),
    total_price_egp: Math.round((Number(t.price_egp || 0) + Number(t.waiting_fee_egp || 0)) * 100) / 100,
    waiting_settled: !!t.waiting_settled_at,
    waiting_settled_at: t.waiting_settled_at,
    distance_km: t.distance_km,
    rating: t.rating,
    minutes: t.duration_minutes || (t.distance_km ? Math.max(5, Math.round(t.distance_km * 2.4 + 3)) : null),
    created_at: t.created_at,
    updated_at: t.updated_at,
    role: t.rider_id === uid ? "rider" : "captain",
  };
  if (t.captain_id === uid) {
    const gross = Number(t.price_egp || 0);
    const commission = Number(t.commission_egp || 0);
    out.gross_price_egp = gross;
    out.commission_egp = commission;
    out.net_price_egp = Math.max(0, Math.round((gross - commission + Number(t.waiting_fee_egp || 0)) * 100) / 100);
    out.total_price_egp = Math.round((gross + Number(t.waiting_fee_egp || 0)) * 100) / 100;
  }

  if (t.rider_id === uid && t.status === "requested" && t.dispatch_captain_id) {
    const candidate = await env.DB.prepare(
      "SELECT u.full_name, cp.car_model, cp.car_plate, cp.car_class, " +
      "(SELECT ROUND(AVG(r.rating),1) FROM trips r WHERE r.captain_id = u.id AND r.rating IS NOT NULL) AS rating_avg, " +
      "cp.captain_lat, cp.captain_lng FROM users u JOIN captain_profiles cp ON cp.user_id = u.id WHERE u.id = ?"
    ).bind(t.dispatch_captain_id).first();
    if (candidate) out.candidate = candidate;
  }

  if (t.captain_id && ["accepted", "ongoing", "completed"].includes(t.status)) {
    const loc = await env.DB.prepare(
      "SELECT captain_lat, captain_lng, location_updated_at FROM captain_profiles WHERE user_id = ?"
    ).bind(t.captain_id).first();
    if (loc) out.captain_location = loc;

    if (t.rider_id === uid) {
      out.captain = await env.DB.prepare(
        "SELECT u.full_name, u.phone, cp.car_model, cp.car_plate, " +
        "(SELECT ROUND(AVG(r.rating), 1) FROM trips r WHERE r.captain_id = u.id AND r.rating IS NOT NULL) AS rating_avg, " +
        "(SELECT COUNT(r.rating) FROM trips r WHERE r.captain_id = u.id AND r.rating IS NOT NULL) AS rating_count " +
        "FROM users u LEFT JOIN captain_profiles cp ON cp.user_id = u.id WHERE u.id = ?"
      ).bind(t.captain_id).first();
    } else {
      out.rider = await env.DB.prepare(
        "SELECT full_name, phone FROM users WHERE id = ?"
      ).bind(t.rider_id).first();
    }
  }

  return out;
}

export async function handleTrips(request, env, url, h) {
  const { json, fail, readJson, authUserId } = h;
  const { pathname } = url;
  const method = request.method;

  if (!(pathname === "/api/trips" ||
    pathname === "/api/quote" ||
    pathname === "/api/nearby-captains" ||
    pathname === "/api/captain/location" ||
    pathname === "/api/captain/wallet" ||
    pathname === "/api/rider/wallet" || pathname === "/api/rider/wallet/topups" || pathname.startsWith("/api/rider/") ||
    pathname === "/api/captain/notifications" || pathname === "/api/captain/support" || pathname === "/api/captain/documents" || pathname === "/api/captain/insights" || pathname === "/api/captain/sos" || pathname === "/api/captain/hotspots" || pathname === "/api/captain/document-expiry" ||
    pathname.startsWith("/api/captain/withdrawals") ||
    pathname.startsWith("/api/push/") ||
    pathname.startsWith("/api/manage/") ||
    pathname.startsWith("/api/trips/") ||
    pathname.startsWith("/api/captain/trips"))) return null;

  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");

  let m;

  if (pathname.startsWith("/api/rider/")) {
    const riderFeature = await handleRiderFeatures(request, env, url, h, uid);
    if (riderFeature) return riderFeature;
  }

  if (pathname.startsWith("/api/manage/")) {
    return handleManage(request, env, url, h, uid);
  }


  // ===== محفظة الراكب: الرصيد وسجل العمليات وطلبات الشحن =====
  if (pathname === "/api/rider/wallet") {
    const rider = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(uid).first();
    if (!rider) return fail(404, "الحساب غير موجود.");
    if (method === "GET") {
      const balance = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS balance FROM wallet_ledger WHERE user_id = ?").bind(uid).first();
      const totals = await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END),0) AS credits, COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END),0) AS debits FROM wallet_ledger WHERE user_id = ?").bind(uid).first();
      const rows = await env.DB.prepare("SELECT id, amount, type, note, created_at FROM wallet_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 100").bind(uid).all();
      const pending = await env.DB.prepare("SELECT id, amount, channel, reference, status, review_note, created_at FROM rider_wallet_topups WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").bind(uid).all();
      return json({ balance: round2(balance?.balance || 0), credits: round2(totals?.credits || 0), debits: round2(totals?.debits || 0), movements: rows.results || [], topup_requests: pending.results || [], pending_topups: (pending.results || []).filter(x => x.status === "pending") });
    }
    return fail(405, "طريقة الطلب غير مدعومة.");
  }
  if (method === "POST" && pathname === "/api/rider/wallet/topups") {
    const b = await readJson(request);
    const amount = round2(Number(b?.amount));
    const channel = String(b?.channel || "cash");
    const reference = String(b?.reference || "").trim().slice(0, 80);
    if (!Number.isFinite(amount) || amount < 20 || amount > 10000) return fail(400, "مبلغ الشحن لازم يكون من 20 إلى 10000 جنيه.");
    if (!["cash", "transfer", "wallet"].includes(channel)) return fail(400, "وسيلة الشحن غير معروفة.");
    if (channel !== "cash" && reference.length < 4) return fail(400, "اكتب الرقم المرجعي أو تفاصيل التحويل.");
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO rider_wallet_topups (id,user_id,amount,channel,reference,status) VALUES (?,?,?,?,?,'pending')").bind(id, uid, amount, channel, reference || null).run();
    const admins = await env.DB.prepare("SELECT id FROM users WHERE is_admin = 1").all();
    for (const a of (admins.results || [])) await notify(env, a.id, "طلب شحن محفظة راكب", "طلب شحن " + amount + " جنيه. رقم الطلب: " + id);
    return json({ ok: true, id, status: "pending", message: "تم تسجيل طلب الشحن، وسيظهر الرصيد بعد مراجعة الإدارة واستلام المبلغ." }, 201);
  }

  // ===== بيانات الكابتن المساندة: الإشعارات والدعم والمستندات =====
  if (method === "GET" && pathname === "/api/captain/notifications") {
    const rows = await env.DB.prepare(
      "SELECT id, title, body, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50"
    ).bind(uid).all();
    return json({ notifications: rows.results || [] });
  }

  if (method === "GET" && pathname === "/api/captain/documents") {
    const rows = await env.DB.prepare(
      "SELECT doc_type, created_at FROM captain_documents WHERE user_id = ? ORDER BY created_at DESC"
    ).bind(uid).all();
    return json({ documents: rows.results || [] });
  }

  if (method === "GET" && pathname === "/api/captain/support") {
    const rows = await env.DB.prepare(
      "SELECT key, value FROM app_kv WHERE key IN ('support_phone','support_whatsapp','support_email','support_message')"
    ).all();
    const cfg = Object.fromEntries((rows.results || []).map((x) => [x.key, x.value]));
    return json({
      phone: cfg.support_phone || "",
      whatsapp: cfg.support_whatsapp || "",
      email: cfg.support_email || "",
      message: cfg.support_message || "فريق دعم على طريقي جاهز لمساعدتك."
    });
  }

  // ===== استغاثة الكابتن: حفظ موقع البلاغ وإشعار جميع حسابات الإدارة =====
  if (method === "POST" && pathname === "/api/captain/sos") {
    const b = await readJson(request);
    const lat = num(b && b.lat), lng = num(b && b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inArea(lat, lng)) return fail(400, "تعذر تحديد موقعك داخل نطاق الخدمة.");
    const captain = await env.DB.prepare("SELECT full_name, phone FROM users WHERE id = ?").bind(uid).first();
    const profile = await env.DB.prepare("SELECT car_plate, captain_no FROM captain_profiles WHERE user_id = ? AND status = 'approved'").bind(uid).first();
    if (!profile) return fail(403, "خدمة الاستغاثة متاحة للكباتن المعتمدين فقط.");
    const mapUrl = "https://www.google.com/maps?q=" + lat + "," + lng;
    const body = "بلاغ استغاثة عاجل من " + (captain?.full_name || "كابتن") + " · رقم " + (profile.captain_no || "—") + " · هاتف " + (captain?.phone || "—") + " · السيارة " + (profile.car_plate || "—") + " · الموقع: " + mapUrl;
    const admins = await env.DB.prepare("SELECT id FROM users WHERE is_admin = 1").all();
    if (!(admins.results || []).length) return fail(503, "تعذر الوصول إلى حسابات الإدارة. اتصل بالطوارئ مباشرة إذا كان هناك خطر فوري.");
    for (const admin of (admins.results || [])) {
      await env.DB.prepare("INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)").bind(admin.id, "🚨 استغاثة عاجلة من كابتن", body).run();
    }
    await notify(env, uid, "تم إرسال بلاغ الاستغاثة", "تم تسجيل البلاغ وإرسال موقعك إلى حسابات الإدارة. اتصل بالطوارئ مباشرة إذا كان هناك خطر فوري.");
    return json({ ok: true, admins_notified: (admins.results || []).length });
  }

  // ===== مناطق الطلب على مستوى الخدمة: بيانات مجمعة ومخفية الهوية =====
  if (method === "GET" && pathname === "/api/captain/hotspots") {
    const rows = await env.DB.prepare(
      "SELECT ROUND(pickup_lat, 2) AS lat, ROUND(pickup_lng, 2) AS lng, COUNT(*) AS count " +
      "FROM trips WHERE pickup_lat BETWEEN 30.7 AND 31.4 AND pickup_lng BETWEEN 29.4 AND 30.2 " +
      "AND datetime(created_at) >= datetime('now','-30 days') GROUP BY ROUND(pickup_lat,2), ROUND(pickup_lng,2) " +
      "HAVING COUNT(*) >= 3 ORDER BY count DESC LIMIT 20"
    ).all();
    return json({ zones: (rows.results || []).map(x => ({ lat: Number(x.lat), lng: Number(x.lng), count: Number(x.count) })) });
  }

  // ===== تواريخ انتهاء مستندات المركبة والكابتن =====
  if (pathname === "/api/captain/document-expiry") {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS captain_document_expiries (user_id TEXT NOT NULL, doc_type TEXT NOT NULL, expires_on TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, doc_type))").run();
    if (method === "GET") {
      const rows = await env.DB.prepare("SELECT doc_type, expires_on FROM captain_document_expiries WHERE user_id = ? ORDER BY expires_on").bind(uid).all();
      return json({ expiries: rows.results || [] });
    }
    if (method === "POST") {
      const b = await readJson(request);
      const allowed = new Set(["id_card", "driver_license", "car_license", "criminal_record"]);
      const type = String(b && b.doc_type || ""), date = String(b && b.expires_on || "");
      if (!allowed.has(type) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date + "T00:00:00Z"))) return fail(400, "اختر مستندًا وتاريخ انتهاء صحيحًا.");
      await env.DB.prepare("INSERT INTO captain_document_expiries (user_id, doc_type, expires_on, updated_at) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(user_id, doc_type) DO UPDATE SET expires_on = excluded.expires_on, updated_at = datetime('now')").bind(uid, type, date).run();
      return json({ ok: true });
    }
  }

  // ===== بيانات مركز أداء الكابتن والتقارير والمناطق النشطة =====
  if (method === "GET" && pathname === "/api/captain/insights") {
    const profile = await env.DB.prepare(
      "SELECT criminal_record_deadline, car_model, car_plate, car_class FROM captain_profiles WHERE user_id = ?"
    ).bind(uid).first();
    const docs = await env.DB.prepare(
      "SELECT doc_type, created_at FROM captain_documents WHERE user_id = ? ORDER BY created_at DESC"
    ).bind(uid).all();
    const trips = await env.DB.prepare(
      "SELECT id, status, pickup_text, pickup_lat, pickup_lng, dest_text, price_egp, commission_egp, rating, distance_km, created_at, updated_at " +
      "FROM trips WHERE captain_id = ? AND datetime(COALESCE(updated_at, created_at)) >= datetime('now','-90 days') " +
      "ORDER BY updated_at DESC LIMIT 500"
    ).bind(uid).all();
    return json({ profile: profile || {}, documents: docs.results || [], trips: trips.results || [] });
  }

  // ===== محفظة الكابتن =====

  if (method === "GET" && pathname === "/api/captain/wallet") {
    const cp = await env.DB.prepare(
      "SELECT status FROM captain_profiles WHERE user_id = ?"
    ).bind(uid).first();

    if (!cp || cp.status !== "approved") {
      return fail(403, "حسابك لسه ما اتقبلش ككابتن.");
    }

    const balanceRow = await env.DB.prepare(
      "SELECT COALESCE(SUM(amount), 0) AS balance FROM wallet_ledger WHERE user_id = ?"
    ).bind(uid).first();

    const summary = await env.DB.prepare(
      "SELECT COUNT(*) AS completed_trips, " +
      "COALESCE(SUM(price_egp - COALESCE(commission_egp, 0)), 0) AS net_earnings, " +
      "COALESCE(SUM(CASE WHEN date(updated_at) = date('now','localtime') THEN price_egp - COALESCE(commission_egp,0) ELSE 0 END),0) AS today_earnings, " +
      "COALESCE(SUM(CASE WHEN date(updated_at) >= date('now','localtime','-6 days') THEN price_egp - COALESCE(commission_egp,0) ELSE 0 END),0) AS week_earnings " +
      "FROM trips WHERE captain_id = ? AND status = 'completed'"
    ).bind(uid).first();
    const rewards = await env.DB.prepare(
      "SELECT COALESCE(SUM(amount),0) AS total FROM wallet_ledger WHERE user_id = ? " +
      "AND (LOWER(COALESCE(type,'')) LIKE '%cashback%' OR LOWER(COALESCE(type,'')) LIKE '%reward%' OR LOWER(COALESCE(type,'')) LIKE '%bonus%' OR LOWER(COALESCE(type,'')) LIKE '%مكافأة%' OR LOWER(COALESCE(type,'')) LIKE '%كاش باك%')"
    ).bind(uid).first();

    const rows = await env.DB.prepare(
      "SELECT id, amount, type, note, created_at FROM wallet_ledger " +
      "WHERE user_id = ? ORDER BY id DESC LIMIT 50"
    ).bind(uid).all();

    const movements = (rows.results || []).map((item) => ({
      id: item.id,
      amount: item.amount,
      type: item.type,
      description: item.note || item.type,
      created_at: item.created_at
    }));

    return json({
      balance: Number(balanceRow?.balance || 0),
      summary: {
        net_earnings: Number(summary?.net_earnings || 0),
        today_earnings: Number(summary?.today_earnings || 0),
        week_earnings: Number(summary?.week_earnings || 0),
        cashback_rewards: Number(rewards?.total || 0),
        completed_trips: Number(summary?.completed_trips || 0)
      },
      movements
    });
  }

  // ===== طلبات سحب أرباح الكابتن =====
  if (pathname.startsWith("/api/captain/withdrawals")) {
    const cp = await env.DB.prepare("SELECT status FROM captain_profiles WHERE user_id = ?").bind(uid).first();
    if (!cp || cp.status !== "approved") return fail(403, "حسابك لسه ما اتقبلش ككابتن.");
    if (method === "GET" && pathname === "/api/captain/withdrawals") {
      const rows = await env.DB.prepare("SELECT id, amount, status, note, created_at, reviewed_at FROM wallet_withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 30").bind(uid).all();
      const held = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS total FROM wallet_withdrawals WHERE user_id = ? AND status = 'pending'").bind(uid).first();
      const bal = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS balance FROM wallet_ledger WHERE user_id = ?").bind(uid).first();
      return json({ withdrawals: rows.results || [], reserved: Number(held?.total || 0), available: Math.max(0, Number(bal?.balance || 0) - Number(held?.total || 0)) });
    }
    if (method === "POST" && pathname === "/api/captain/withdrawals") {
      const b = await readJson(request); const amount = round2(Number(b?.amount));
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) return fail(400, "اكتب مبلغ سحب صحيح.");
      const id = crypto.randomUUID(); const note = String(b?.note || "").trim().slice(0,120);
      const result = await env.DB.prepare("INSERT INTO wallet_withdrawals (id,user_id,amount,status,note) SELECT ?, ?, ?, 'pending', ? WHERE (SELECT COALESCE(SUM(amount),0) FROM wallet_ledger WHERE user_id = ?) - (SELECT COALESCE(SUM(amount),0) FROM wallet_withdrawals WHERE user_id = ? AND status = 'pending') >= ?")
        .bind(id, uid, amount, note || null, uid, uid, amount).run();
      if (!result.meta?.changes) return fail(409, "الرصيد المتاح غير كافٍ أو توجد طلبات سحب حجزت الرصيد.");
      return json({ ok: true, id, status: "pending" });
    }
    return fail(404, "المسار ده مش موجود.");
  }

  // ===== التنبيهات =====

  if (method === "GET" && pathname === "/api/push/key") {
    return json({ key: (await getVapid(env)).publicKey });
  }

  if (method === "POST" &&
    (pathname === "/api/push/subscribe" || pathname === "/api/push/unsubscribe")) {
    const b = await readJson(request);
    const endpoint = String((b && b.endpoint) || "");

    if (pathname === "/api/push/unsubscribe") {
      await env.DB.prepare(
        "DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?"
      ).bind(endpoint, uid).run();
      return json({ ok: true });
    }

    if (!validEndpoint(endpoint)) return fail(400, "عنوان التنبيهات غير مدعوم.");

    const cap = await env.DB.prepare(
      "SELECT status FROM captain_profiles WHERE user_id = ?"
    ).bind(uid).first();

    if (!cap || cap.status !== "approved") {
      return fail(403, "التنبيهات للكباتن المقبولين بس.");
    }

    await env.DB.prepare(
      "INSERT INTO push_subscriptions (endpoint, user_id) VALUES (?, ?) " +
      "ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, created_at = datetime('now')"
    ).bind(endpoint, uid).run();

    await env.DB.prepare(
      "DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint NOT IN " +
      "(SELECT endpoint FROM push_subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 5)"
    ).bind(uid, uid).run();

    return json({ ok: true });
  }

  // ===== مواقع الكباتن المتصلين للراكب =====
  if (method === "GET" && pathname === "/api/nearby-captains") {
    const lat = num(url.searchParams.get("lat"));
    const lng = num(url.searchParams.get("lng"));
    const hasOrigin = Number.isFinite(lat) && Number.isFinite(lng) && inArea(lat, lng);
    const rows = await env.DB.prepare(
      "SELECT cp.user_id AS id, cp.car_class, cp.car_model, cp.captain_lat AS lat, cp.captain_lng AS lng, " +
      "COALESCE(cp.request_radius_km, 5) AS request_radius_km " +
      "FROM captain_profiles cp WHERE cp.status = 'approved' AND cp.is_online = 1 " +
      "AND cp.captain_lat IS NOT NULL AND cp.captain_lng IS NOT NULL " +
      "AND cp.location_updated_at >= datetime('now', '-2 minutes') " +
      "AND cp.car_class IN ('economy','vip','family','scooter') " +
      "AND NOT EXISTS (SELECT 1 FROM trips busy WHERE busy.captain_id = cp.user_id AND busy.status IN ('accepted','ongoing')) LIMIT 100"
    ).all();
    const list = (rows.results || []).map(x => {
      const distance = hasOrigin ? haversineKm(lat,lng,Number(x.lat),Number(x.lng)) : null;
      const radius = Number(x.request_radius_km);
      return {
        ...x,
        distance_km: distance === null ? null : Math.round(distance*10)/10,
        _withinRadius: !hasOrigin || radius === 0 || (Number.isFinite(radius) && distance <= radius)
      };
    }).filter(x => x._withinRadius).map(({_withinRadius, ...x}) => x);
    return json({ captains: list });
  }

  if (method === "POST" && pathname === "/api/captain/location") {
    const b = await readJson(request);
    const lat = num(b && b.lat), lng = num(b && b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inArea(lat,lng)) return fail(400, "الموقع خارج نطاق الإسكندرية والعجمي.");
    const cp = await env.DB.prepare("SELECT status,is_online FROM captain_profiles WHERE user_id = ?").bind(uid).first();
    if (!cp || cp.status !== "approved") return fail(403, "حساب الكابتن غير معتمد.");
    if (!cp.is_online) return fail(409, "حوّل حالتك إلى متصل أولاً.");
    await env.DB.prepare("UPDATE captain_profiles SET captain_lat = ?, captain_lng = ?, location_updated_at = datetime('now') WHERE user_id = ?").bind(lat,lng,uid).run();
    return json({ ok: true });
  }

  // ===== التسعيرة =====

  if (method === "GET" && pathname === "/api/quote") {
    const sp = url.searchParams;
    const q = await quote(
      num(sp.get("plat")),
      num(sp.get("plng")),
      num(sp.get("dlat")),
      num(sp.get("dlng")),
      await getPricing(env)
    );

    return q.error ? fail(400, q.error) : json(q);
  }

  // ===== الراكب =====

  // إيصال الرحلة المكتملة — لا يعرض إلا لمالك الرحلة أو الكابتن المرتبط بها.
  if (method === "GET" && (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/receipt$")))) {
    const row = await env.DB.prepare(
      "SELECT t.id,t.status,t.pickup_text,t.dest_text,t.car_type,t.price_egp,t.distance_km,t.duration_minutes,t.payment_method,t.commission_egp,t.created_at,t.updated_at,t.rider_id,t.captain_id,u.full_name AS captain_name " +
      "FROM trips t LEFT JOIN users u ON u.id=t.captain_id WHERE t.id=? AND (t.rider_id=? OR t.captain_id=?)"
    ).bind(m[1],uid,uid).first();
    if (!row) return fail(404,"الإيصال غير موجود في حسابك.");
    if (row.status !== "completed") return fail(409,"الإيصال متاح بعد اكتمال الرحلة.");
    return json({receipt:{trip_id:row.id,status:row.status,pickup:row.pickup_text,destination:row.dest_text,car_type:row.car_type,amount_egp:Number(row.price_egp||0),discount_egp:0,distance_km:row.distance_km,duration_minutes:row.duration_minutes,payment_method:row.payment_method||"cash",captain_name:row.captain_name||"—",completed_at:row.updated_at,created_at:row.created_at}});
  }

  if (method === "GET" && pathname === "/api/trips/history") {
    const rows = await env.DB.prepare(
      "SELECT t.id, t.status, t.pickup_text, t.pickup_lat, t.pickup_lng, t.dest_text, t.dest_lat, t.dest_lng, t.car_type, t.price_egp, t.distance_km, t.rating, t.created_at, t.updated_at, " +
      "CASE WHEN t.status = 'completed' THEN u.full_name END AS captain_name " +
      "FROM trips t LEFT JOIN users u ON u.id = t.captain_id " +
      "WHERE t.rider_id = ? AND t.status IN ('requested','accepted','ongoing','completed','cancelled') " +
      "ORDER BY t.created_at DESC LIMIT 30"
    ).bind(uid).all();

    return json({ trips: rows.results || [] });
  }

  if (method === "POST" && pathname === "/api/trips") {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");

    const pickup = String(b.pickup_text || "").trim();
    const dest = String(b.dest_text || "").trim();
    const paymentMethod = String(b.payment_method || "cash");
    const requestedCarType = String(b.car_type || "economy");
    if (!Object.prototype.hasOwnProperty.call(CLASSES, requestedCarType)) return fail(400, "فئة السيارة المختارة غير صحيحة.");
    if (!["cash", "wallet"].includes(paymentMethod)) return fail(400, "وسيلة الدفع غير مدعومة.");

    if (pickup.length < 2 || pickup.length > 120 ||
      dest.length < 2 || dest.length > 120) {
      return fail(400, "اكتب مكان الانطلاق والوجهة.");
    }

    const pl = num(b.pickup_lat);
    const pg = num(b.pickup_lng);
    const dl = num(b.dest_lat);
    const dg = num(b.dest_lng);

    const q = await quote(pl, pg, dl, dg, await getPricing(env));
    if (q.error) return fail(400, q.error);

    const km = q.distance_km;
    const id = crypto.randomUUID();
    // تثبيت الفئة التي اختارها الراكب، ويعاد حساب السعر النهائي من بيانات السيرفر عند اختيار الكابتن.
    const initialPrice = q.prices[requestedCarType];
    const r = await env.DB.prepare(
      "INSERT INTO trips (id, rider_id, pickup_text, pickup_lat, pickup_lng, dest_text, dest_lat, dest_lng, car_type, price_egp, distance_km, duration_minutes, payment_method) " +
      "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? " +
      "WHERE NOT EXISTS (SELECT 1 FROM trips WHERE rider_id = ? AND status IN " + ACTIVE_RIDER + ")"
    ).bind(id, uid, pickup, pl, pg, dest, dl, dg, requestedCarType, initialPrice, km, q.minutes, paymentMethod, uid).run();

    if (!r.meta.changes) return fail(409, "عندك رحلة شغالة بالفعل.");
    return json({ trip: await tripFor(env, id, uid) }, 201);
  }

  if (method === "GET" &&
    (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/options$")))) {
    const trip = await env.DB.prepare("SELECT id, rider_id, status FROM trips WHERE id = ?").bind(m[1]).first();
    if (!trip || trip.rider_id !== uid) return fail(404, "الرحلة غير موجودة.");
    if (trip.status !== "requested") return json({ options: [] });
    return json({ options: await listTripCandidates(env, m[1]) });
  }

  if (method === "POST" &&
    (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/select$")))) {
    const b = await readJson(request);
    const captainId = String(b && b.captain_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(captainId)) return fail(400, "اختار كابتن من القائمة.");
    const trip = await env.DB.prepare("SELECT id, rider_id, status FROM trips WHERE id = ?").bind(m[1]).first();
    if (!trip || trip.rider_id !== uid) return fail(404, "الرحلة غير موجودة.");
    if (trip.status !== "requested") return fail(409, "الرحلة لم تعد متاحة للاختيار.");
    const options = await listTripCandidates(env, m[1]);
    const chosen = options.find(c => c.id === captainId);
    if (!chosen) return fail(409, "الكابتن لم يعد متاحًا. حدّث القائمة واختار كابتن آخر.");
    const updated = await env.DB.prepare(
      "UPDATE trips SET dispatch_captain_id = ?, dispatch_expires_at = datetime('now', '+30 minutes'), " +
      "rider_approved = 1, car_type = ?, price_egp = ?, updated_at = datetime('now') " +
      "WHERE id = ? AND rider_id = ? AND status = 'requested' AND captain_id IS NULL"
    ).bind(chosen.id, chosen.car_class, chosen.price_egp, m[1], uid).run();
    if (!updated.meta || !updated.meta.changes) {
      return fail(409, "تعذر تثبيت اختيارك. حدّث الصفحة وجرب تاني.");
    }
    await notify(env, chosen.id, "طلب رحلة جديد", "راكب اختارك لرحلة. افتح لوحة الكابتن لمراجعة الطلب وقبوله.");
    return json({ trip: await tripFor(env, m[1], uid) });
  }

  if (method === "POST" &&
    (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/candidate$")))) {
    const b = await readJson(request);
    const decision = String(b && b.decision || "");
    const trip = await env.DB.prepare(
      "SELECT id, rider_id, status, dispatch_captain_id, dispatch_expires_at FROM trips WHERE id = ?"
    ).bind(m[1]).first();
    if (!trip || trip.rider_id !== uid) return fail(404, "الطلب غير موجود.");
    if (trip.status !== "requested" || !trip.dispatch_captain_id) return fail(409, "مفيش كابتن معروض للموافقة حاليًا.");
    if (decision === "approve") {
      const r = await env.DB.prepare(
        "UPDATE trips SET rider_approved = 1, updated_at = datetime('now') WHERE id = ? AND rider_id = ? AND status = 'requested' AND dispatch_captain_id = ? AND dispatch_expires_at > datetime('now')"
      ).bind(m[1], uid, trip.dispatch_captain_id).run();
      if (!r.meta.changes) {
        return fail(409, "انتهت مهلة عرض الكابتن، بندور على غيره.");
      }
      await notify(env, trip.dispatch_captain_id, "الراكب وافق على طلبك", "الراكب وافق على عرض الرحلة. افتح لوحة الكابتن لقبولها.");
      return json({ trip: await tripFor(env, m[1], uid) });
    }
    if (decision === "reject") {
      await env.DB.prepare("INSERT OR IGNORE INTO trip_declines (trip_id, captain_id) VALUES (?, ?)").bind(m[1], trip.dispatch_captain_id).run();
      await env.DB.prepare("UPDATE trips SET dispatch_captain_id = NULL, dispatch_expires_at = NULL, rider_approved = 0 WHERE id = ? AND rider_id = ? AND status = 'requested'").bind(m[1], uid).run();
      await dispatchNext(env, m[1]);
      return json({ trip: await tripFor(env, m[1], uid) });
    }
    return fail(400, "اختار موافقة أو رفض.");
  }

  if (method === "POST" &&
    (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/rate$")))) {
    const b = await readJson(request);
    const rating = Number(b && b.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return fail(400, "التقييم من 1 لـ 5.");
    }

    const comment = String((b && b.comment) || "").trim().slice(0, 200);

    const r = await env.DB.prepare(
      "UPDATE trips SET rating = ?, rating_comment = ? " +
      "WHERE id = ? AND rider_id = ? AND status = 'completed' AND rating IS NULL"
    ).bind(rating, comment || null, m[1], uid).run();

    if (!r.meta.changes) {
      return fail(409, "مش ممكن تقيّم الرحلة دي (اتقيّمت قبل كده أو لسه ما خلصتش).");
    }

    const rated = await env.DB.prepare(
      "SELECT captain_id FROM trips WHERE id = ?"
    ).bind(m[1]).first();

    if (rated && rated.captain_id) {
      await notify(env, rated.captain_id, "تقييم جديد ⭐" + rating, comment || "الراكب قيّم رحلتك.");
    }

    return json({ trip: await tripFor(env, m[1], uid) });
  }

  if (method === "GET" && pathname === "/api/trips/active") {
    const row = await env.DB.prepare(
      "SELECT id FROM trips WHERE rider_id = ? AND status IN " + ACTIVE_RIDER +
      " ORDER BY created_at DESC LIMIT 1"
    ).bind(uid).first();

    return json({ trip: row ? await tripFor(env, row.id, uid) : null });
  }

  if (method === "GET" &&
    (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/captain-photo$")))) {
    const trip = await env.DB.prepare(
      "SELECT captain_id FROM trips WHERE id = ? AND rider_id = ? AND status IN ('accepted','ongoing','completed')"
    ).bind(m[1], uid).first();
    if (!trip || !trip.captain_id) return fail(404, "صورة الكابتن غير متاحة لهذه الرحلة.");
    const doc = await env.DB.prepare(
      "SELECT mime, data FROM captain_documents WHERE user_id = ? AND doc_type = 'photo' LIMIT 1"
    ).bind(trip.captain_id).first();
    if (!doc || !doc.data || !["image/jpeg","image/png","image/webp"].includes(doc.mime)) {
      return fail(404, "الكابتن لم يرفع صورة شخصية.");
    }
    const bytes = Uint8Array.from(atob(doc.data), (c) => c.charCodeAt(0));
    return new Response(bytes, {headers: {
      "content-type": doc.mime,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff"
    }});
  }

  if (method === "GET" &&
    (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")$")))) {
    const t = await tripFor(env, m[1], uid);
    return t ? json({ trip: t }) : fail(404, "الرحلة مش موجودة.");
  }

  // ===== إلغاء الرحلة بواسطة الراكب =====

  if (method === "POST" &&
    (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/cancel$")))) {
    const id = m[1];

    const before = await env.DB.prepare(
      "SELECT captain_id, payment_method, price_egp, commission_egp FROM trips WHERE id = ? AND rider_id = ? " +
      "AND status IN ('requested','accepted')"
    ).bind(id, uid).first();

    if (!before) {
      return fail(409, "الرحلة مش متاحة للإلغاء أو تم تغيير حالتها.");
    }

    const r = await env.DB.prepare(
      "UPDATE trips SET status = 'cancelled', updated_at = datetime('now') " +
      "WHERE id = ? AND rider_id = ? AND status IN ('requested','accepted')"
    ).bind(id, uid).run();

    if (!r.meta.changes) {
      return fail(409, "تعذر إلغاء الرحلة، حدّث الصفحة وحاول مرة أخرى.");
    }

    if (before.payment_method === "wallet") await refundRiderWallet(env, id, uid, before.price_egp);
    if (before.captain_id && Number(before.commission_egp || 0) > 0) {
      await env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note,trip_id) SELECT ?, ?, 'commission_refund','استرداد عمولة بسبب إلغاء الراكب',? WHERE EXISTS (SELECT 1 FROM wallet_ledger WHERE user_id=? AND trip_id=? AND type='commission') AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE user_id=? AND trip_id=? AND type='commission_refund')").bind(before.captain_id,Number(before.commission_egp),id,before.captain_id,id,before.captain_id,id).run();
    }

    if (before.captain_id) {
      try {
        await notify(
          env,
          before.captain_id,
          "الراكب لغى الرحلة",
          "تم إلغاء الرحلة بواسطة الراكب."
        );
      } catch (e) {
        console.error("cancel notification:", e);
      }
    }

    return json({ trip: await tripFor(env, id, uid) });
  }

  // ===== الكابتن =====

  if (pathname.startsWith("/api/captain/trips")) {
    const cp = await env.DB.prepare(
      "SELECT status, is_online, car_class, request_radius_km, captain_lat, captain_lng, location_updated_at " +
      "FROM captain_profiles WHERE user_id = ?"
    ).bind(uid).first();

    if (!cp || cp.status !== "approved") {
      return fail(403, "حسابك لسه ما اتقبلش ككابتن.");
    }

    if (method === "POST" && pathname === "/api/captain/trips/radius") {
      const b = await readJson(request);
      const radius = Number(b && b.radius_km);
      const allowed = [2, 3, 5, 10, 60, 0];
      if (!allowed.includes(radius)) {
        return fail(400, "اختار نطاقًا صحيحًا لاستقبال الطلبات.");
      }
      await env.DB.prepare(
        "UPDATE captain_profiles SET request_radius_km = ? WHERE user_id = ?"
      ).bind(radius, uid).run();
      return json({ radius_km: radius });
    }

    if (method === "POST" && pathname === "/api/captain/trips/online") {
      const b = await readJson(request);
      if (!b || typeof b.online !== "boolean") {
        return fail(400, "البيانات مش مفهومة.");
      }

      if (!b.online) {
        const busy = await env.DB.prepare(
          "SELECT id FROM trips WHERE captain_id = ? AND status IN ('accepted','ongoing') LIMIT 1"
        ).bind(uid).first();

        if (busy) return fail(409, "عندك رحلة شغالة، خلّصها الأول.");
      }

      await env.DB.prepare(
        "UPDATE captain_profiles SET is_online = ? WHERE user_id = ?"
      ).bind(b.online ? 1 : 0, uid).run();

      return json({ online: b.online });
    }

    if (method === "GET" && pathname === "/api/captain/trips/history") {
      const rows = await env.DB.prepare(
        "SELECT t.id, t.status, t.pickup_text, t.pickup_lat, t.pickup_lng, t.dest_text, t.dest_lat, t.dest_lng, t.car_type, t.price_egp, t.distance_km, t.created_at, t.updated_at, " +
        "substr(u.full_name, 1, instr(u.full_name || ' ', ' ') - 1) AS rider_first " +
        "FROM trips t JOIN users u ON u.id = t.rider_id " +
        "WHERE t.captain_id = ? AND t.status = 'completed' " +
        "ORDER BY t.updated_at DESC LIMIT 30"
      ).bind(uid).all();

      const sum = await env.DB.prepare(
        "SELECT COUNT(*) AS completed, COALESCE(SUM(price_egp - COALESCE(commission_egp, 0)), 0) AS earnings, " +
        "ROUND(AVG(rating), 1) AS rating_avg, COUNT(rating) AS rating_count " +
        "FROM trips WHERE captain_id = ? AND status = 'completed'"
      ).bind(uid).first();

      return json({ trips: rows.results || [], summary: sum });
    }

    if (method === "GET" && pathname === "/api/captain/trips") {
      if (cp.is_online) await dispatchPending(env);
      const act = await env.DB.prepare(
        "SELECT id FROM trips WHERE captain_id = ? AND status IN ('accepted','ongoing') " +
        "ORDER BY updated_at DESC LIMIT 1"
      ).bind(uid).first();

      const rat = await env.DB.prepare(
        "SELECT ROUND(AVG(rating), 1) AS avg, COUNT(rating) AS count " +
        "FROM trips WHERE captain_id = ? AND rating IS NOT NULL"
      ).bind(uid).first();

      const online = !!cp.is_online;

      if (act) {
        return json({
          active: await tripFor(env, act.id, uid),
          open: [],
          online,
          rating: rat,
          request_radius_km: Number.isFinite(Number(cp.request_radius_km)) ? Number(cp.request_radius_km) : 5
        });
      }

      if (!online) {
        return json({ active: null, open: [], online, rating: rat, request_radius_km: Number.isFinite(Number(cp.request_radius_km)) ? Number(cp.request_radius_km) : 5 });
      }

      const open = await env.DB.prepare(
        "SELECT t.id, t.pickup_text, t.pickup_lat, t.pickup_lng, t.dest_text, t.dest_lat, t.dest_lng, " +
        "t.car_type, t.price_egp, t.distance_km, t.duration_minutes, t.created_at, " +
        "substr(u.full_name, 1, instr(u.full_name || ' ', ' ') - 1) AS rider_first " +
        "FROM trips t JOIN users u ON u.id = t.rider_id " +
        "WHERE t.status = 'requested' AND t.rider_id <> ? " +
        "AND t.dispatch_captain_id = ? AND t.dispatch_expires_at > datetime('now') AND t.rider_approved = 1 " +
        "ORDER BY t.created_at ASC LIMIT 20"
      ).bind(uid, uid).all();

      const radius = Number.isFinite(Number(cp.request_radius_km)) ? Number(cp.request_radius_km) : 5;
      const hasFreshLocation = cp.captain_lat !== null && cp.captain_lng !== null &&
        cp.location_updated_at && await env.DB.prepare(
          "SELECT CASE WHEN ? >= datetime('now', '-2 minutes') THEN 1 ELSE 0 END AS fresh"
        ).bind(cp.location_updated_at).first().then(x => !!(x && x.fresh));
      const commissionPct = await getCommission(env);
      const list = (open.results || []).map((o) => {
        const grossPrice = Number(o.price_egp || 0);
        const commissionAmount = Math.round(grossPrice * commissionPct) / 100;
        const pickupDistance = hasFreshLocation && Number.isFinite(Number(o.pickup_lat)) && Number.isFinite(Number(o.pickup_lng))
          ? Math.round(haversineKm(Number(cp.captain_lat), Number(cp.captain_lng), Number(o.pickup_lat), Number(o.pickup_lng)) * 10) / 10
          : null;
        return {
          ...o,
          gross_price_egp: grossPrice,
          commission_pct: commissionPct,
          commission_egp: commissionAmount,
          net_price_egp: Math.max(0, Math.round((grossPrice - commissionAmount) * 100) / 100),
          payment_method: "cash",
          pickup_distance_km: pickupDistance,
          minutes: o.duration_minutes || (o.distance_km ? Math.max(5, Math.round(o.distance_km * 2.4 + 3)) : null),
        };
      }).filter(o => radius === 0 || (o.pickup_distance_km !== null && o.pickup_distance_km <= radius));

      return json({
        active: null,
        open: list,
        online,
        rating: rat,
        car_class: cp.car_class,
        request_radius_km: radius,
        needs_location: !hasFreshLocation
      });
    }

    if (method === "POST" &&
      (m = pathname.match(new RegExp("^/api/captain/trips/(" + ID + ")/(accept|arrive|start|complete|wait-settle|release|decline)$")))) {
      const id = m[1];
      let r;

      if (m[2] === "decline") {
        const declinedTrip = await env.DB.prepare("SELECT rider_id,payment_method FROM trips WHERE id=? AND status='requested'").bind(id).first();
        if (declinedTrip?.payment_method === "wallet") await refundRiderWallet(env,id,declinedTrip.rider_id,0);
        await env.DB.prepare(
          "INSERT OR IGNORE INTO trip_declines (trip_id, captain_id) VALUES (?, ?)"
        ).bind(id, uid).run();
        await env.DB.prepare(
          "UPDATE trips SET dispatch_captain_id = NULL, dispatch_expires_at = NULL " +
          "WHERE id = ? AND status = 'requested' AND dispatch_captain_id = ?"
        ).bind(id, uid).run();
        await dispatchNext(env, id);
        return json({ ok: true });
      }

      if (m[2] === "accept" && !cp.is_online) {
        return fail(409, "لازم تبقى متاح عشان تقبل رحلات.");
      }

      // ===== قبول الرحلة وخصم العمولة =====

      if (m[2] === "accept") {
        const pct = await getCommission(env);

        const res = await env.DB.batch([
          env.DB.prepare(
            "UPDATE trips SET captain_id = ?, status = 'accepted', dispatch_captain_id = NULL, dispatch_expires_at = NULL, " +
            "commission_pct = ?, commission_egp = ROUND(price_egp * ? / 100.0, 2), " +
            "updated_at = datetime('now') " +
            "WHERE id = ? AND status = 'requested' AND captain_id IS NULL " +
            "AND dispatch_captain_id = ? AND dispatch_expires_at > datetime('now') AND rider_approved = 1 " +
            "AND rider_id <> ? " +
            "AND NOT EXISTS (SELECT 1 FROM trips WHERE captain_id = ? AND status IN ('accepted','ongoing'))"
          ).bind(uid, pct, pct, id, uid, uid, uid),

          env.DB.prepare(
            "INSERT INTO wallet_ledger (user_id, amount, type, note, trip_id) " +
            "SELECT ?, -t.commission_egp, 'commission', 'عمولة المنصة عند قبول الرحلة', t.id " +
            "FROM trips t WHERE t.id = ? AND t.captain_id = ? AND t.status = 'accepted' " +
            "AND t.commission_egp IS NOT NULL AND changes() = 1 " +
            "AND (SELECT COUNT(*) FROM wallet_ledger w WHERE w.trip_id = t.id AND w.user_id = ? AND w.type = 'commission') " +
            "<= (SELECT COUNT(*) FROM wallet_ledger w WHERE w.trip_id = t.id AND w.user_id = ? AND w.type = 'commission_refund')"
          ).bind(uid, id, uid, uid, uid),
        ]);

        r = res[0];

      // ===== تأكيد وصول الكابتن للراكب =====

      } else if (m[2] === "arrive") {
        r = await env.DB.prepare(
          "UPDATE trips SET captain_arrived_at = datetime('now'), updated_at = datetime('now') WHERE id = ? AND captain_id = ? AND status = 'accepted' AND captain_arrived_at IS NULL"
        ).bind(id, uid).run();
        if (r.meta.changes) {
          const rider = await env.DB.prepare("SELECT rider_id FROM trips WHERE id = ?").bind(id).first();
          if (rider) await notify(env, rider.rider_id, "الكابتن وصل لمكانك", "الكابتن وصل لنقطة الانطلاق. اتجه لمقابلته.");
        }

      // ===== تسوية رسوم الانتظار عند إنهاء الطلب قبل بدء الرحلة =====

      } else if (m[2] === "wait-settle") {
        const trip = await env.DB.prepare(
          "SELECT id,rider_id,captain_id,status,captain_arrived_at,waiting_settled_at,commission_egp FROM trips WHERE id=? AND captain_id=?"
        ).bind(id, uid).first();
        if (!trip || trip.status !== "accepted" || !trip.captain_arrived_at) return fail(409, "لا توجد فترة انتظار قابلة للتسوية.");
        if (trip.waiting_settled_at) return fail(409, "تمت تسوية رسوم الانتظار لهذه الرحلة بالفعل.");
        const elapsed = await env.DB.prepare(
          "SELECT MAX(0, CAST((julianday('now') - julianday(?)) * 86400 AS INTEGER)) AS seconds"
        ).bind(trip.captain_arrived_at).first();
        const paidMinutes = Math.max(0, Math.ceil((Number(elapsed?.seconds || 0) - 300) / 60));
        let fee = 0;
        for (let minute = 1; minute <= paidMinutes; minute++) fee += Math.ceil(minute / 5);
        fee = Math.round(fee * 100) / 100;
        if (paidMinutes <= 0) return fail(400, "لم تنتهِ فترة الانتظار المجانية بعد.");
        const stamp = "رسوم انتظار الرحلة #" + id;
        const batch = await env.DB.batch([
          env.DB.prepare("UPDATE trips SET status='cancelled', waiting_fee_egp=?, waiting_settled_at=datetime('now'), updated_at=datetime('now') WHERE id=? AND captain_id=? AND status='accepted' AND waiting_settled_at IS NULL AND CAST((julianday('now')-julianday(captain_arrived_at))*86400 AS INTEGER)>=600").bind(fee,id,uid),
          env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note,trip_id) SELECT ?, ?, 'waiting_fee_credit', ?, ? WHERE EXISTS (SELECT 1 FROM trips WHERE id=? AND captain_id=? AND status='cancelled' AND waiting_settled_at IS NOT NULL AND waiting_fee_egp=? ) AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE trip_id=? AND type='waiting_fee_credit')").bind(uid,fee,stamp,id,id,uid,fee,id),
          env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note,trip_id) SELECT ?, ?, 'waiting_fee_debit', ?, ? WHERE EXISTS (SELECT 1 FROM trips WHERE id=? AND captain_id=? AND status='cancelled' AND waiting_settled_at IS NOT NULL AND waiting_fee_egp=? ) AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE trip_id=? AND type='waiting_fee_debit')").bind(trip.rider_id,-fee,stamp,id,id,uid,fee,id),
          env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note,trip_id) SELECT ?, ?, 'commission_refund', 'رد عمولة بسبب إنهاء الطلب بعد الانتظار', ? WHERE EXISTS (SELECT 1 FROM trips WHERE id=? AND captain_id=? AND status='cancelled' AND waiting_settled_at IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE trip_id=? AND user_id=? AND type='commission_refund')").bind(uid,Number(trip.commission_egp||0),id,id,uid,id,uid)
        ]);
        if (!batch[0]?.meta?.changes) return fail(409, "تعذر تسوية الانتظار؛ حدّث الرحلة وحاول مرة أخرى.");
        await notify(env, trip.rider_id, "تم إنهاء طلب الرحلة", "تم إنهاء الطلب وتسوية رسوم الانتظار بقيمة " + fee.toFixed(2) + " جنيه.");
        return json({ settled: true, fee_egp: fee, paid_minutes: paidMinutes, status: "cancelled" });

      // ===== بدء الرحلة =====

      } else if (m[2] === "start") {
        // احسب الانتظار على الخادم لحظة بدء الرحلة، ثم سوّه مرة واحدة.
        const waitingTrip = await env.DB.prepare(
          "SELECT rider_id, captain_id, status, captain_arrived_at, waiting_settled_at " +
          "FROM trips WHERE id = ? AND captain_id = ?"
        ).bind(id, uid).first();
        if (!waitingTrip || waitingTrip.status !== "accepted" || !waitingTrip.captain_arrived_at) {
          return fail(409, "لا يمكن بدء الرحلة قبل تسجيل وصول الكابتن.");
        }
        if (waitingTrip.waiting_settled_at) {
          return fail(409, "تمت تسوية الانتظار بالفعل لهذا الطلب.");
        }
        const elapsedRow = await env.DB.prepare(
          "SELECT MAX(0, CAST((julianday('now') - julianday(?)) * 86400 AS INTEGER)) AS seconds"
        ).bind(waitingTrip.captain_arrived_at).first();
        const elapsedSeconds = Number(elapsedRow?.seconds || 0);
        const paidMinutes = Math.max(0, Math.ceil((elapsedSeconds - 300) / 60));
        let waitingFee = 0;
        for (let minute = 1; minute <= paidMinutes; minute++) waitingFee += Math.ceil(minute / 5);
        waitingFee = Math.round(waitingFee * 100) / 100;

        r = await env.DB.prepare(
          "UPDATE trips SET status='ongoing', waiting_fee_egp=?, updated_at=datetime('now') " +
          "WHERE id=? AND captain_id=? AND status='accepted' AND captain_arrived_at IS NOT NULL AND waiting_settled_at IS NULL"
        ).bind(waitingFee, id, uid).run();

      // ===== إنهاء الرحلة دون خصم جديد =====

      } else if (m[2] === "complete") {
        // تحصيل الرحلة والانتظار عند الإنهاء فقط في حالة المحفظة.
        const completionBatch = await env.DB.batch([
          env.DB.prepare(
            "UPDATE trips SET status='completed', waiting_settled_at=CASE WHEN captain_arrived_at IS NOT NULL THEN datetime('now') ELSE waiting_settled_at END, updated_at=datetime('now') " +
            "WHERE id=? AND captain_id=? AND status='ongoing' AND (captain_arrived_at IS NULL OR waiting_settled_at IS NULL)"
          ).bind(id, uid),
          env.DB.prepare(
            "INSERT INTO wallet_ledger (user_id,amount,type,note,trip_id) " +
            "SELECT rider_id, -(price_egp + COALESCE(waiting_fee_egp,0)), 'trip_payment', 'دفع إجمالي الرحلة شامل الانتظار #' || id, id " +
            "FROM trips WHERE id=? AND captain_id=? AND status='completed' AND payment_method='wallet' " +
            "AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE trip_id=? AND type='trip_payment' AND user_id=(SELECT rider_id FROM trips WHERE id=?))"
          ).bind(id, uid, id, id),
          env.DB.prepare(
            "INSERT INTO wallet_ledger (user_id,amount,type,note,trip_id) " +
            "SELECT captain_id, price_egp + COALESCE(waiting_fee_egp,0), 'rider_wallet_trip_credit', 'تحصيل إجمالي الرحلة شامل الانتظار من محفظة الراكب', id " +
            "FROM trips WHERE id=? AND captain_id=? AND status='completed' AND payment_method='wallet' " +
            "AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE trip_id=? AND user_id=(SELECT captain_id FROM trips WHERE id=?) AND type='rider_wallet_trip_credit')"
          ).bind(id, uid, id, id)
        ]);
        r = completionBatch[0];
        if (r.meta.changes) {
          const receipt = await env.DB.prepare(
            "SELECT rider_id, price_egp, commission_egp, waiting_fee_egp, payment_method FROM trips WHERE id = ? AND captain_id = ?"
          ).bind(id, uid).first();
          if (receipt) {
            const baseFare = Number(receipt.price_egp || 0);
            const waitFare = Number(receipt.waiting_fee_egp || 0);
            const totalFare = baseFare + waitFare;
            const paymentText = receipt.payment_method === "wallet"
              ? " تم خصم الإجمالي من محفظتك عند انتهاء الرحلة."
              : " الإجمالي مستحق نقدًا للكابتن.";
            await notify(env, receipt.rider_id, "وصلت إلى وجهتك",
              "انتهت الرحلة بنجاح. أجرة الرحلة: " + baseFare.toFixed(2) +
              " جنيه، رسوم الانتظار: " + waitFare.toFixed(2) +
              " جنيه، الإجمالي: " + totalFare.toFixed(2) + " جنيه." + paymentText);
          }
        }
      }

      // ===== التراجع ورد العمولة =====

      } else {
        const releasedTrip = await env.DB.prepare("SELECT rider_id,payment_method,price_egp FROM trips WHERE id=? AND captain_id=? AND status='accepted'").bind(id,uid).first();
        if (releasedTrip?.payment_method === "wallet") await refundRiderWallet(env,id,releasedTrip.rider_id,releasedTrip.price_egp);
        const res = await env.DB.batch([
          env.DB.prepare(
            "UPDATE trips SET captain_id = NULL, status = 'requested', dispatch_captain_id = NULL, dispatch_expires_at = NULL, " +
            "updated_at = datetime('now') " +
            "WHERE id = ? AND captain_id = ? AND status = 'accepted'"
          ).bind(id, uid),

          env.DB.prepare(
            "INSERT INTO wallet_ledger (user_id, amount, type, note, trip_id) " +
            "SELECT ?, -c.amount, 'commission_refund', " +
            "'استرداد عمولة بسبب تراجع الكابتن', t.id " +
            "FROM trips t JOIN wallet_ledger c ON c.id = (" +
              "SELECT id FROM wallet_ledger WHERE trip_id = t.id " +
              "AND user_id = ? AND type = 'commission' ORDER BY id DESC LIMIT 1" +
            ") " +
            "WHERE t.id = ? AND t.status = 'requested' " +
            "AND t.captain_id IS NULL AND c.amount < 0 AND changes() = 1 " +
            "AND (SELECT COUNT(*) FROM wallet_ledger w WHERE w.trip_id = t.id AND w.user_id = ? AND w.type = 'commission') " +
            "> (SELECT COUNT(*) FROM wallet_ledger w WHERE w.trip_id = t.id AND w.user_id = ? AND w.type = 'commission_refund')"
          ).bind(uid, uid, id, uid, uid),
        ]);

        r = res[0];
      }

      if (!r.meta.changes) {
        return fail(
          409,
          m[2] === "accept"
            ? "الرحلة دي اتاخدت أو عندك رحلة شغالة."
            : "الإجراء ده مش متاح دلوقتي."
        );
      }

      if (m[2] === "release") {
        await env.DB.prepare("INSERT OR IGNORE INTO trip_declines (trip_id, captain_id) VALUES (?, ?)").bind(id, uid).run();
        await dispatchNext(env, id);
      }
      return json({ ok: true });
    }

    return fail(404, "المسار ده مش موجود.");
  }

  return null;
}
