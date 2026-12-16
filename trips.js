// على طريقي: المشاوير (طلب الراكب، قبول الكابتن، متابعة، إنهاء) + حساب السعر من المسافة + التنبيهات
import { getVapid, validEndpoint, notifyCaptains } from "./push.js";

const PRICES = { economy: 75, comfort: 100, family: 140 }; // احتياطي لو العميل القديم ما بعتش إحداثيات
const RATES = {
  economy: { base: 15, km: 6, min: 30 },
  comfort: { base: 20, km: 8, min: 40 },
  family: { base: 25, km: 10, min: 50 },
};
const AREA = { latMin: 30.7, latMax: 31.4, lngMin: 29.4, lngMax: 30.2 }; // الإسكندرية والعجمي
const MAX_KM = 60;
const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ACTIVE_RIDER = "('requested','accepted','ongoing')";

const num = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
const inArea = (lat, lng) => lat >= AREA.latMin && lat <= AREA.latMax && lng >= AREA.lngMin && lng <= AREA.lngMax;

function haversineKm(a, b, c, d) {
  const rad = (x) => (x * Math.PI) / 180;
  const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function quote(pl, pg, dl, dg) {
  if (![pl, pg, dl, dg].every(Number.isFinite)) return { error: "حدد مكان الانطلاق والوجهة على الخريطة." };
  if (!inArea(pl, pg) || !inArea(dl, dg)) return { error: "الخدمة متاحة في الإسكندرية والعجمي بس." };
  const straight = haversineKm(pl, pg, dl, dg);
  if (straight < 0.3) return { error: "المسافة قريبة أوي، اختار وجهة أبعد." };
  const km = Math.round(straight * 1.3 * 10) / 10; // تقدير للمسافة الفعلية على الطريق
  if (km > MAX_KM) return { error: "المسافة أكبر من الحد المسموح (60 كم)." };
  const prices = {};
  for (const t of Object.keys(RATES)) {
    const r = RATES[t];
    prices[t] = Math.max(r.min, Math.round((r.base + km * r.km) / 5) * 5);
  }
  return { distance_km: km, minutes: Math.max(5, Math.round(km * 2.4 + 3)), prices };
}

async function tripFor(env, id, uid) {
  const t = await env.DB.prepare(
    "SELECT id, rider_id, captain_id, status, pickup_text, pickup_lat, pickup_lng, dest_text, dest_lat, dest_lng, " +
      "car_type, price_egp, distance_km, rating, created_at, updated_at FROM trips WHERE id = ?"
  ).bind(id).first();
  if (!t || (t.rider_id !== uid && t.captain_id !== uid)) return null;
  const out = {
    id: t.id, status: t.status, pickup_text: t.pickup_text, dest_text: t.dest_text,
    pickup_lat: t.pickup_lat, pickup_lng: t.pickup_lng, dest_lat: t.dest_lat, dest_lng: t.dest_lng,
    car_type: t.car_type, price_egp: t.price_egp, distance_km: t.distance_km, rating: t.rating,
    created_at: t.created_at, updated_at: t.updated_at,
    role: t.rider_id === uid ? "rider" : "captain",
  };
  if (t.captain_id && ["accepted", "ongoing", "completed"].includes(t.status)) {
    if (t.rider_id === uid) {
      out.captain = await env.DB.prepare(
        "SELECT u.full_name, u.phone, cp.car_model, cp.car_plate, " +
          "(SELECT ROUND(AVG(r.rating), 1) FROM trips r WHERE r.captain_id = u.id AND r.rating IS NOT NULL) AS rating_avg, " +
          "(SELECT COUNT(r.rating) FROM trips r WHERE r.captain_id = u.id AND r.rating IS NOT NULL) AS rating_count " +
          "FROM users u LEFT JOIN captain_profiles cp ON cp.user_id = u.id WHERE u.id = ?"
      ).bind(t.captain_id).first();
    } else {
      out.rider = await env.DB.prepare("SELECT full_name, phone FROM users WHERE id = ?").bind(t.rider_id).first();
    }
  }
  return out;
}

export async function handleTrips(request, env, url, h) {
  const { json, fail, readJson, authUserId } = h;
  const { pathname } = url;
  const method = request.method;
  if (!(pathname === "/api/trips" || pathname === "/api/quote" || pathname.startsWith("/api/push/") || pathname.startsWith("/api/trips/") || pathname.startsWith("/api/captain/trips"))) return null;

  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  let m;

  // ===== التنبيهات =====
  if (method === "GET" && pathname === "/api/push/key") {
    return json({ key: (await getVapid(env)).publicKey });
  }
  if (method === "POST" && (pathname === "/api/push/subscribe" || pathname === "/api/push/unsubscribe")) {
    const b = await readJson(request);
    const endpoint = String((b && b.endpoint) || "");
    if (pathname === "/api/push/unsubscribe") {
      await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?").bind(endpoint, uid).run();
      return json({ ok: true });
    }
    if (!validEndpoint(endpoint)) return fail(400, "عنوان التنبيهات غير مدعوم.");
    const cap = await env.DB.prepare("SELECT status FROM captain_profiles WHERE user_id = ?").bind(uid).first();
    if (!cap || cap.status !== "approved") return fail(403, "التنبيهات للكباتن المقبولين بس.");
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

  // ===== تسعيرة تقريبية قبل الطلب =====
  if (method === "GET" && pathname === "/api/quote") {
    const sp = url.searchParams;
    const q = quote(num(sp.get("plat")), num(sp.get("plng")), num(sp.get("dlat")), num(sp.get("dlng")));
    return q.error ? fail(400, q.error) : json(q);
  }

  // ===== الراكب =====
  if (method === "GET" && pathname === "/api/trips/history") {
    const rows = await env.DB.prepare(
      "SELECT t.id, t.status, t.pickup_text, t.dest_text, t.car_type, t.price_egp, t.distance_km, t.created_at, t.updated_at, " +
        "CASE WHEN t.status = 'completed' THEN u.full_name END AS captain_name " +
        "FROM trips t LEFT JOIN users u ON u.id = t.captain_id " +
        "WHERE t.rider_id = ? AND t.status IN ('completed','cancelled') ORDER BY t.created_at DESC LIMIT 30"
    ).bind(uid).all();
    return json({ trips: rows.results || [] });
  }

  if (method === "POST" && pathname === "/api/trips") {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");
    const pickup = String(b.pickup_text || "").trim();
    const dest = String(b.dest_text || "").trim();
    if (pickup.length < 2 || pickup.length > 120 || dest.length < 2 || dest.length > 120) return fail(400, "اكتب مكان الانطلاق والوجهة.");
    if (!Object.prototype.hasOwnProperty.call(PRICES, b.car_type)) return fail(400, "اختار نوع السيارة.");

    let price = PRICES[b.car_type], km = null, pl = null, pg = null, dl = null, dg = null;
    if (["pickup_lat", "pickup_lng", "dest_lat", "dest_lng"].some((k) => b[k] !== undefined && b[k] !== null)) {
      pl = num(b.pickup_lat); pg = num(b.pickup_lng); dl = num(b.dest_lat); dg = num(b.dest_lng);
      const q = quote(pl, pg, dl, dg);
      if (q.error) return fail(400, q.error);
      price = q.prices[b.car_type];
      km = q.distance_km;
    }

    const id = crypto.randomUUID();
    const r = await env.DB.prepare(
      "INSERT INTO trips (id, rider_id, pickup_text, pickup_lat, pickup_lng, dest_text, dest_lat, dest_lng, car_type, price_egp, distance_km) " +
        "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM trips WHERE rider_id = ? AND status IN " + ACTIVE_RIDER + ")"
    ).bind(id, uid, pickup, pl, pg, dest, dl, dg, b.car_type, price, km, uid).run();
    if (!r.meta.changes) return fail(409, "عندك رحلة شغالة بالفعل.");
    try { await notifyCaptains(env, url.origin, uid); } catch (e) { console.error("push", e); }
    return json({ trip: await tripFor(env, id, uid) }, 201);
  }

  if (method === "POST" && (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/rate$")))) {
    const b = await readJson(request);
    const rating = Number(b && b.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(400, "التقييم من 1 لـ 5.");
    const comment = String((b && b.comment) || "").trim().slice(0, 200);
    const r = await env.DB.prepare(
      "UPDATE trips SET rating = ?, rating_comment = ? WHERE id = ? AND rider_id = ? AND status = 'completed' AND rating IS NULL"
    ).bind(rating, comment || null, m[1], uid).run();
    if (!r.meta.changes) return fail(409, "مش ممكن تقيّم الرحلة دي (اتقيّمت قبل كده أو لسه ما خلصتش).");
    return json({ trip: await tripFor(env, m[1], uid) });
  }

  if (method === "GET" && pathname === "/api/trips/active") {
    const row = await env.DB.prepare(
      "SELECT id FROM trips WHERE rider_id = ? AND status IN " + ACTIVE_RIDER + " ORDER BY created_at DESC LIMIT 1"
    ).bind(uid).first();
    return json({ trip: row ? await tripFor(env, row.id, uid) : null });
  }

  if (method === "GET" && (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")$")))) {
    const t = await tripFor(env, m[1], uid);
    return t ? json({ trip: t }) : fail(404, "الرحلة مش موجودة.");
  }

  if (method === "POST" && (m = pathname.match(new RegExp("^/api/trips/(" + ID + ")/cancel$")))) {
    const r = await env.DB.prepare(
      "UPDATE trips SET status = 'cancelled', updated_at = datetime('now') WHERE id = ? AND rider_id = ? AND status IN ('requested','accepted')"
    ).bind(m[1], uid).run();
    if (!r.meta.changes) return fail(409, "مش ممكن تلغي الرحلة دي دلوقتي.");
    return json({ trip: await tripFor(env, m[1], uid) });
  }

  // ===== الكابتن =====
  if (pathname.startsWith("/api/captain/trips")) {
    const cp = await env.DB.prepare("SELECT status, is_online FROM captain_profiles WHERE user_id = ?").bind(uid).first();
    if (!cp || cp.status !== "approved") return fail(403, "حسابك لسه ما اتقبلش ككابتن.");

    if (method === "POST" && pathname === "/api/captain/trips/online") {
      const b = await readJson(request);
      if (!b || typeof b.online !== "boolean") return fail(400, "البيانات مش مفهومة.");
      if (!b.online) {
        const busy = await env.DB.prepare(
          "SELECT id FROM trips WHERE captain_id = ? AND status IN ('accepted','ongoing') LIMIT 1"
        ).bind(uid).first();
        if (busy) return fail(409, "عندك رحلة شغالة، خلّصها الأول.");
      }
      await env.DB.prepare("UPDATE captain_profiles SET is_online = ? WHERE user_id = ?").bind(b.online ? 1 : 0, uid).run();
      return json({ online: b.online });
    }

    if (method === "GET" && pathname === "/api/captain/trips/history") {
      const rows = await env.DB.prepare(
        "SELECT t.id, t.status, t.pickup_text, t.dest_text, t.car_type, t.price_egp, t.distance_km, t.created_at, t.updated_at, " +
          "substr(u.full_name, 1, instr(u.full_name || ' ', ' ') - 1) AS rider_first " +
          "FROM trips t JOIN users u ON u.id = t.rider_id " +
          "WHERE t.captain_id = ? AND t.status = 'completed' ORDER BY t.updated_at DESC LIMIT 30"
      ).bind(uid).all();
      const sum = await env.DB.prepare(
        "SELECT COUNT(*) AS completed, COALESCE(SUM(price_egp), 0) AS earnings, ROUND(AVG(rating), 1) AS rating_avg, COUNT(rating) AS rating_count " +
          "FROM trips WHERE captain_id = ? AND status = 'completed'"
      ).bind(uid).first();
      return json({ trips: rows.results || [], summary: sum });
    }

    if (method === "GET" && pathname === "/api/captain/trips") {
      const act = await env.DB.prepare(
        "SELECT id FROM trips WHERE captain_id = ? AND status IN ('accepted','ongoing') ORDER BY updated_at DESC LIMIT 1"
      ).bind(uid).first();
      const rat = await env.DB.prepare(
        "SELECT ROUND(AVG(rating), 1) AS avg, COUNT(rating) AS count FROM trips WHERE captain_id = ? AND rating IS NOT NULL"
      ).bind(uid).first();
      const online = !!cp.is_online;
      if (act) return json({ active: await tripFor(env, act.id, uid), open: [], online, rating: rat });
      if (!online) return json({ active: null, open: [], online, rating: rat });
      const open = await env.DB.prepare(
        "SELECT t.id, t.pickup_text, t.pickup_lat, t.pickup_lng, t.dest_text, t.dest_lat, t.dest_lng, t.car_type, t.price_egp, t.distance_km, t.created_at, " +
          "substr(u.full_name, 1, instr(u.full_name || ' ', ' ') - 1) AS rider_first " +
          "FROM trips t JOIN users u ON u.id = t.rider_id " +
          "WHERE t.status = 'requested' AND t.rider_id <> ? AND t.created_at > datetime('now', '-30 minutes') " +
          "ORDER BY t.created_at ASC LIMIT 20"
      ).bind(uid).all();
      return json({ active: null, open: open.results || [], online, rating: rat });
    }

    if (method === "POST" && (m = pathname.match(new RegExp("^/api/captain/trips/(" + ID + ")/(accept|start|complete|release)$")))) {
      const id = m[1];
      let r;
      if (m[2] === "accept" && !cp.is_online) return fail(409, "لازم تبقى متاح عشان تقبل رحلات.");
      if (m[2] === "accept") {
        r = await env.DB.prepare(
          "UPDATE trips SET captain_id = ?, status = 'accepted', updated_at = datetime('now') " +
            "WHERE id = ? AND status = 'requested' AND captain_id IS NULL AND rider_id <> ? " +
            "AND created_at > datetime('now', '-30 minutes') " +
            "AND NOT EXISTS (SELECT 1 FROM trips WHERE captain_id = ? AND status IN ('accepted','ongoing'))"
        ).bind(uid, id, uid, uid).run();
      } else if (m[2] === "start") {
        r = await env.DB.prepare(
          "UPDATE trips SET status = 'ongoing', updated_at = datetime('now') WHERE id = ? AND captain_id = ? AND status = 'accepted'"
        ).bind(id, uid).run();
      } else if (m[2] === "complete") {
        r = await env.DB.prepare(
          "UPDATE trips SET status = 'completed', updated_at = datetime('now') WHERE id = ? AND captain_id = ? AND status = 'ongoing'"
        ).bind(id, uid).run();
      } else {
        r = await env.DB.prepare(
          "UPDATE trips SET captain_id = NULL, status = 'requested', updated_at = datetime('now') WHERE id = ? AND captain_id = ? AND status = 'accepted'"
        ).bind(id, uid).run();
      }
      if (!r.meta.changes) {
        return fail(409, m[2] === "accept" ? "الرحلة دي اتاخدت أو عندك رحلة شغالة." : "الإجراء ده مش متاح دلوقتي.");
      }
      return json({ ok: true });
    }
    return fail(404, "المسار ده مش موجود.");
  }

  return null;
}
