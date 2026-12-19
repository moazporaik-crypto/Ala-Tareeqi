// على طريقي: أدوات الإدارة (العمولة والتسعير، البحث عن الكباتن، المحافظ، القبول والرفض)
import { CLASSES, getPricing, getCommission, setSetting, notify } from "./settings.js";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const round2 = (x) => Math.round(x * 100) / 100;

const CAPTAIN_FIELDS =
  "cp.user_id, cp.captain_no, u.full_name, u.username, u.phone, cp.car_model, cp.car_plate, cp.car_class, cp.status, " +
  "cp.reject_reason, cp.pledge_signed, cp.criminal_record_deadline, cp.submitted_at, cp.reviewed_at, cp.is_online, " +
  "(SELECT COALESCE(SUM(w.amount), 0) FROM wallet_ledger w WHERE w.user_id = cp.user_id) AS balance";

export async function handleManage(request, env, url, h, uid) {
  const { json, fail, readJson } = h;
  const adm = await env.DB.prepare("SELECT is_admin FROM users WHERE id = ?").bind(uid).first();
  if (!adm || !adm.is_admin) return fail(403, "الصفحة دي للإدارة بس.");
  const { pathname } = url;
  const method = request.method;
  let m;

  // ===== بيانات الدعم التي تظهر للكباتن =====
  if (method === "GET" && pathname === "/api/manage/support") {
    const rows = await env.DB.prepare(
      "SELECT key, value FROM app_kv WHERE key IN ('support_phone','support_whatsapp','support_email','support_message')"
    ).all();
    const cfg = Object.fromEntries((rows.results || []).map((x) => [x.key, x.value]));
    return json({ phone: cfg.support_phone || "", whatsapp: cfg.support_whatsapp || "", email: cfg.support_email || "", message: cfg.support_message || "" });
  }
  if (method === "POST" && pathname === "/api/manage/support") {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");
    const phone = String(b.phone || "").trim().slice(0, 30);
    const whatsapp = String(b.whatsapp || "").replace(/[^0-9+]/g, "").slice(0, 20);
    const email = String(b.email || "").trim().slice(0, 120);
    const message = String(b.message || "").trim().slice(0, 240);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, "البريد الإلكتروني غير صحيح.");
    for (const [key, value] of Object.entries({ support_phone: phone, support_whatsapp: whatsapp, support_email: email, support_message: message })) {
      await env.DB.prepare("INSERT INTO app_kv (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key, value).run();
    }
    return json({ ok: true });
  }

  // ===== العمولة والتسعير =====
  if (method === "GET" && pathname === "/api/manage/settings") {
    return json({ commission_pct: await getCommission(env), pricing: await getPricing(env), classes: CLASSES });
  }
  if (method === "POST" && pathname === "/api/manage/settings") {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");
    let commission = null, pricing = null;
    if (b.commission_pct !== undefined) {
      const c = Number(b.commission_pct);
      if (!Number.isFinite(c) || c < 0 || c > 50) return fail(400, "العمولة لازم تكون من 0 لـ 50%.");
      commission = round2(c);
    }
    if (b.pricing !== undefined) {
      const cur = await getPricing(env);
      pricing = {};
      for (const k of Object.keys(CLASSES)) {
        const p = (b.pricing && b.pricing[k]) || cur[k];
        const base = Number(p.base), km = Number(p.km), min = Number(p.min);
        if (![base, km, min].every(Number.isFinite) || base < 0 || base > 500 || km < 0 || km > 100 || min < 0 || min > 1000) {
          return fail(400, "أسعار فئة " + CLASSES[k].label + " غير صحيحة.");
        }
        pricing[k] = { base: round2(base), km: round2(km), min: round2(min) };
      }
    }
    if (commission !== null) await setSetting(env, "commission_pct", commission);
    if (pricing !== null) await setSetting(env, "pricing", JSON.stringify(pricing));
    return json({ ok: true, commission_pct: await getCommission(env), pricing: await getPricing(env) });
  }

  // ===== البحث عن الكباتن / القوايم =====
  if (method === "GET" && pathname === "/api/manage/captains") {
    const sp = url.searchParams;
    const q = (sp.get("q") || "").trim().slice(0, 40);
    const status = sp.get("status");
    const where = [], binds = [];
    if (q) {
      if (/^#?\d{1,6}$/.test(q)) {
        where.push("(cp.captain_no = ? OR u.phone LIKE ?)");
        binds.push(Number(q.replace("#", "")), "%" + q.replace("#", "") + "%");
      } else {
        const like = "%" + q.replace(/[\\%_]/g, "\\$&") + "%";
        where.push("(u.full_name LIKE ? ESCAPE '\\' OR u.username LIKE ? ESCAPE '\\' OR u.phone LIKE ? ESCAPE '\\')");
        binds.push(like, like, like);
      }
    }
    if (status) {
      if (!["pending", "approved", "rejected"].includes(status)) return fail(400, "حالة غير معروفة.");
      where.push("cp.status = ?");
      binds.push(status);
      if (status === "pending") where.push("cp.submitted_at IS NOT NULL");
    }
    const rows = await env.DB.prepare(
      "SELECT " + CAPTAIN_FIELDS + " FROM captain_profiles cp JOIN users u ON u.id = cp.user_id " +
        (where.length ? "WHERE " + where.join(" AND ") + " " : "") +
        "ORDER BY COALESCE(cp.submitted_at, cp.created_at) DESC LIMIT 50"
    ).bind(...binds).all();
    return json({ captains: rows.results || [] });
  }

  if (method === "GET" && (m = pathname.match(new RegExp("^/api/manage/captain/(" + UUID + ")$")))) {
    const cap = await env.DB.prepare(
      "SELECT " + CAPTAIN_FIELDS + " FROM captain_profiles cp JOIN users u ON u.id = cp.user_id WHERE cp.user_id = ?"
    ).bind(m[1]).first();
    if (!cap) return fail(404, "الكابتن مش موجود.");
    const docs = await env.DB.prepare("SELECT id, doc_type, size FROM captain_documents WHERE user_id = ?").bind(m[1]).all();
    const ledger = await env.DB.prepare(
      "SELECT id, amount, type, note, created_at FROM wallet_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 50"
    ).bind(m[1]).all();
    const stats = await env.DB.prepare(
      "SELECT COUNT(*) AS trips, COALESCE(SUM(price_egp), 0) AS fares, ROUND(AVG(rating), 1) AS rating_avg, COUNT(rating) AS rating_count " +
        "FROM trips WHERE captain_id = ? AND status = 'completed'"
    ).bind(m[1]).first();
    return json({ captain: cap, documents: docs.results || [], ledger: ledger.results || [], stats });
  }

  // ===== إدارة طلبات سحب المحافظ =====
  if (method === "GET" && pathname === "/api/manage/withdrawals") {
    const rows = await env.DB.prepare("SELECT w.id, w.user_id, w.amount, w.status, w.note, w.created_at, u.full_name, u.phone, cp.captain_no FROM wallet_withdrawals w JOIN users u ON u.id = w.user_id LEFT JOIN captain_profiles cp ON cp.user_id = w.user_id ORDER BY CASE w.status WHEN 'pending' THEN 0 ELSE 1 END, w.created_at DESC LIMIT 100").all();
    return json({ withdrawals: rows.results || [] });
  }
  if (method === "POST" && (m = pathname.match(/^\/api\/manage\/withdrawals\/([0-9a-f-]{36})\/(approve|reject)$/))) {
    const id = m[1], action = m[2], b = await readJson(request);
    const req = await env.DB.prepare("SELECT id,user_id,amount,status FROM wallet_withdrawals WHERE id = ?").bind(id).first();
    if (!req) return fail(404, "طلب السحب مش موجود.");
    if (req.status !== "pending") return fail(409, "الطلب اتراجع فيه قبل كده.");
    if (action === "reject") {
      const reason = String(b?.reason || "").trim().slice(0,200);
      const r = await env.DB.prepare("UPDATE wallet_withdrawals SET status='rejected', note=COALESCE(?,note), reviewed_by=?, reviewed_at=datetime('now') WHERE id=? AND status='pending'").bind(reason || null, uid, id).run();
      if (!r.meta?.changes) return fail(409, "الطلب اتعالج بالفعل.");
      await notify(env, req.user_id, "تم رفض طلب السحب", reason || "يمكنك مراجعة الإدارة لمعرفة السبب.");
      return json({ ok: true, status: "rejected" });
    }
    const batch = await env.DB.batch([
      env.DB.prepare(
        "UPDATE wallet_withdrawals SET status='approved', reviewed_by=?, reviewed_at=datetime('now') " +
        "WHERE id=? AND status='pending' AND " +
        "(SELECT COALESCE(SUM(amount),0) FROM wallet_ledger WHERE user_id = wallet_withdrawals.user_id) >= " +
        "(SELECT COALESCE(SUM(amount),0) FROM wallet_withdrawals WHERE user_id = wallet_withdrawals.user_id AND status='pending')"
      ).bind(uid, id),
      env.DB.prepare(
        "INSERT INTO wallet_ledger (user_id,amount,type,note,created_by) " +
        "SELECT user_id, -amount, 'withdrawal', 'سحب أرباح معتمد #' || id, ? " +
        "FROM wallet_withdrawals WHERE id=? AND status='approved' AND reviewed_by=? " +
        "AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE type='withdrawal' AND user_id=wallet_withdrawals.user_id AND note='سحب أرباح معتمد #' || wallet_withdrawals.id)"
      ).bind(uid, id, uid)
    ]);
    if (!batch?.[0]?.meta?.changes) return fail(409, "الرصيد لم يعد كافيًا لتغطية طلبات السحب المعلقة، أو أن الطلب اتعالج بالفعل.");
    if (!batch?.[1]?.meta?.changes) return fail(409, "تعذر تسجيل خصم السحب؛ راجع حالة الطلب قبل إعادة المحاولة.");
    await notify(env, req.user_id, "تمت الموافقة على طلب السحب", "تم اعتماد سحب " + req.amount + " جنيه.");
    return json({ ok: true, status: "approved" });
  }

  // ===== مراجعة طلبات شحن محافظ الركاب =====
  if (method === "GET" && pathname === "/api/manage/rider-topups") {
    const rows = await env.DB.prepare("SELECT t.id,t.user_id,t.amount,t.channel,t.reference,t.status,t.created_at,u.full_name,u.phone FROM rider_wallet_topups t JOIN users u ON u.id=t.user_id ORDER BY CASE t.status WHEN 'pending' THEN 0 ELSE 1 END,t.created_at DESC LIMIT 100").all();
    return json({ topups: rows.results || [] });
  }
  if (method === "POST" && (m = pathname.match(/^\/api\/manage\/rider-topups\/([0-9a-f-]{36})\/(approve|reject)$/))) {
    const id=m[1], action=m[2], b=await readJson(request);
    const req=await env.DB.prepare("SELECT id,user_id,amount,status FROM rider_wallet_topups WHERE id=?").bind(id).first();
    if(!req) return fail(404,"طلب الشحن غير موجود.");
    if(req.status!=="pending") return fail(409,"تمت مراجعة الطلب من قبل.");
    if(action==="reject") {
      const reason=String(b?.reason||"تم رفض طلب الشحن بعد المراجعة.").trim().slice(0,200);
      const r=await env.DB.prepare("UPDATE rider_wallet_topups SET status='rejected',reviewed_by=?,reviewed_at=datetime('now'),review_note=? WHERE id=? AND status='pending'").bind(uid,reason,id).run();
      if(!r.meta?.changes) return fail(409,"تمت مراجعة الطلب من قبل.");
      await notify(env,req.user_id,"تم رفض طلب شحن المحفظة",reason);
      return json({ok:true,status:"rejected"});
    }
    const batch=await env.DB.batch([
      env.DB.prepare("UPDATE rider_wallet_topups SET status='approved',reviewed_by=?,reviewed_at=datetime('now') WHERE id=? AND status='pending'").bind(uid,id),
      env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note,created_by) SELECT user_id,amount,'rider_topup','شحن محفظة راكب #'||id,? FROM rider_wallet_topups WHERE id=? AND status='approved' AND reviewed_by=? AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE type='rider_topup' AND note='شحن محفظة راكب #'||?)").bind(uid,id,uid,id)
    ]);
    if(!batch?.[0]?.meta?.changes || !batch?.[1]?.meta?.changes) return fail(409,"تعذر اعتماد الشحن أو تم تسجيله بالفعل.");
    await notify(env,req.user_id,"تم شحن محفظتك بنجاح","تم إضافة "+req.amount+" جنيه إلى محفظتك.");
    return json({ok:true,status:"approved"});
  }

  // ===== قبول / رفض / تغيير الفئة =====
  if (method === "POST" && (m = pathname.match(new RegExp("^/api/manage/captain/(" + UUID + ")/(approve|reject|class)$")))) {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");
    const prof = await env.DB.prepare(
      "SELECT status, submitted_at, captain_no FROM captain_profiles WHERE user_id = ?"
    ).bind(m[1]).first();
    if (!prof) return fail(404, "الكابتن مش موجود.");

    if (m[2] === "reject") {
      const reason = String(b.reason || "").trim();
      if (reason.length < 3 || reason.length > 200) return fail(400, "اكتب سبب الرفض (من 3 لـ 200 حرف).");
      await env.DB.prepare(
        "UPDATE captain_profiles SET status = 'rejected', reject_reason = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE user_id = ?"
      ).bind(reason, uid, m[1]).run();
      await notify(env, m[1], "تم رفض طلبك", reason + " — عدّل البيانات أو المستندات وابعت الطلب تاني.");
      return json({ ok: true, status: "rejected" });
    }

    const cls = String(b.car_class || "");
    if (!Object.prototype.hasOwnProperty.call(CLASSES, cls)) return fail(400, "اختار فئة السيارة.");
    if (m[2] === "class") {
      await env.DB.prepare("UPDATE captain_profiles SET car_class = ? WHERE user_id = ?").bind(cls, m[1]).run();
      await notify(env, m[1], "اتغيرت فئة سيارتك", "فئتك دلوقتي: " + CLASSES[cls].label);
      return json({ ok: true, car_class: cls });
    }
    if (!prof.submitted_at && prof.status !== "approved") return fail(409, "الكابتن لسه ما بعتش طلبه للمراجعة.");
    await env.DB.prepare(
      "UPDATE captain_profiles SET status = 'approved', car_class = ?, reject_reason = NULL, reviewed_by = ?, reviewed_at = datetime('now') WHERE user_id = ?"
    ).bind(cls, uid, m[1]).run();
    await notify(env, m[1], "تم قبولك ككابتن 🎉",
      "رقمك #" + prof.captain_no + " · فئة سيارتك: " + CLASSES[cls].label + ". فعّل \"متاح\" عشان تستقبل الطلبات.");
    return json({ ok: true, status: "approved", car_class: cls });
  }

  // ===== المحفظة: دفعة مستلمة / تعديل يدوي / مكافأة =====
  if (method === "POST" && (m = pathname.match(new RegExp("^/api/manage/captain/(" + UUID + ")/wallet$")))) {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");
    const kind = String(b.kind || "");
    let amount = Number(b.amount);
    const note = String(b.note || "").trim().slice(0, 120);
    if (!["payment", "adjustment", "bonus"].includes(kind)) return fail(400, "نوع الحركة غير معروف.");
    if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 100000) return fail(400, "المبلغ غير صحيح.");
    if (kind !== "adjustment" && amount < 0) return fail(400, "المبلغ لازم يكون بالموجب.");
    amount = round2(amount);
    const cap = await env.DB.prepare("SELECT user_id FROM captain_profiles WHERE user_id = ?").bind(m[1]).first();
    if (!cap) return fail(404, "الكابتن مش موجود.");
    await env.DB.prepare(
      "INSERT INTO wallet_ledger (user_id, amount, type, note, created_by) VALUES (?, ?, ?, ?, ?)"
    ).bind(m[1], amount, kind, note || null, uid).run();
    const bal = await env.DB.prepare("SELECT COALESCE(SUM(amount), 0) AS balance FROM wallet_ledger WHERE user_id = ?").bind(m[1]).first();
    const title = kind === "payment" ? "تم تسجيل دفعة في محفظتك" : kind === "bonus" ? "مكافأة في محفظتك 🎁" : "تعديل على محفظتك";
    await notify(env, m[1], title, (amount > 0 ? "+" : "") + amount + " جنيه" + (note ? " — " + note : ""));
    return json({ ok: true, balance: round2(bal.balance) });
  }

  return fail(404, "المسار ده مش موجود.");
}
