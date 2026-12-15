// على طريقي: المشاوير (طلب الراكب، قبول الكابتن، متابعة، إنهاء)
const PRICES = { economy: 75, comfort: 100, family: 140 };
const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ACTIVE_RIDER = "('requested','accepted','ongoing')";

async function tripFor(env, id, uid) {
  const t = await env.DB.prepare(
    "SELECT id, rider_id, captain_id, status, pickup_text, dest_text, car_type, price_egp, created_at, updated_at FROM trips WHERE id = ?"
  ).bind(id).first();
  if (!t || (t.rider_id !== uid && t.captain_id !== uid)) return null;
  const out = {
    id: t.id, status: t.status, pickup_text: t.pickup_text, dest_text: t.dest_text,
    car_type: t.car_type, price_egp: t.price_egp, created_at: t.created_at, updated_at: t.updated_at,
    role: t.rider_id === uid ? "rider" : "captain",
  };
  if (t.captain_id && ["accepted", "ongoing", "completed"].includes(t.status)) {
    if (t.rider_id === uid) {
      out.captain = await env.DB.prepare(
        "SELECT u.full_name, u.phone, cp.car_model, cp.car_plate FROM users u LEFT JOIN captain_profiles cp ON cp.user_id = u.id WHERE u.id = ?"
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
  if (!(pathname === "/api/trips" || pathname.startsWith("/api/trips/") || pathname.startsWith("/api/captain/trips"))) return null;

  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  let m;

  // ===== الراكب =====
  if (method === "POST" && pathname === "/api/trips") {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");
    const pickup = String(b.pickup_text || "").trim();
    const dest = String(b.dest_text || "").trim();
    if (pickup.length < 2 || pickup.length > 120 || dest.length < 2 || dest.length > 120) return fail(400, "اكتب مكان الانطلاق والوجهة.");
    if (!Object.prototype.hasOwnProperty.call(PRICES, b.car_type)) return fail(400, "اختار نوع السيارة.");
    const id = crypto.randomUUID();
    const r = await env.DB.prepare(
      "INSERT INTO trips (id, rider_id, pickup_text, dest_text, car_type, price_egp) " +
        "SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM trips WHERE rider_id = ? AND status IN " + ACTIVE_RIDER + ")"
    ).bind(id, uid, pickup, dest, b.car_type, PRICES[b.car_type], uid).run();
    if (!r.meta.changes) return fail(409, "عندك رحلة شغالة بالفعل.");
    return json({ trip: await tripFor(env, id, uid) }, 201);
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
    const cp = await env.DB.prepare("SELECT status FROM captain_profiles WHERE user_id = ?").bind(uid).first();
    if (!cp || cp.status !== "approved") return fail(403, "حسابك لسه ما اتقبلش ككابتن.");

    if (method === "GET" && pathname === "/api/captain/trips") {
      const act = await env.DB.prepare(
        "SELECT id FROM trips WHERE captain_id = ? AND status IN ('accepted','ongoing') ORDER BY updated_at DESC LIMIT 1"
      ).bind(uid).first();
      if (act) return json({ active: await tripFor(env, act.id, uid), open: [] });
      const open = await env.DB.prepare(
        "SELECT t.id, t.pickup_text, t.dest_text, t.car_type, t.price_egp, t.created_at, " +
          "substr(u.full_name, 1, instr(u.full_name || ' ', ' ') - 1) AS rider_first " +
          "FROM trips t JOIN users u ON u.id = t.rider_id " +
          "WHERE t.status = 'requested' AND t.rider_id <> ? AND t.created_at > datetime('now', '-30 minutes') " +
          "ORDER BY t.created_at ASC LIMIT 20"
      ).bind(uid).all();
      return json({ active: null, open: open.results || [] });
    }

    if (method === "POST" && (m = pathname.match(new RegExp("^/api/captain/trips/(" + ID + ")/(accept|start|complete|release)$")))) {
      const id = m[1];
      let r;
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
