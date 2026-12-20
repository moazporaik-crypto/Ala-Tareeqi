// على طريقي: أدوات الإدارة (العمولة والتسعير، البحث عن الكباتن، المحافظ، القبول والرفض)
import { CLASSES, getPricing, getCommission, setSetting, notify } from "./settings.js";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const round2 = (x) => Math.round(x * 100) / 100;
async function audit(env, uid, action, targetType, targetId, details) {
  try {
    await env.DB.prepare("INSERT INTO admin_audit_log (admin_id,action,target_type,target_id,details) VALUES (?,?,?,?,?)")
      .bind(uid, action, targetType || null, targetId == null ? null : String(targetId), details ? JSON.stringify(details) : null).run();
  } catch (e) { /* audit migration is installed separately */ }
}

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
    await audit(env,uid,"pricing_update","settings","pricing",{commission_pct:commission,pricing:!!pricing});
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
      await audit(env,uid,"withdrawal_rejected","withdrawal",id,{amount:req.amount,reason});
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
    await audit(env,uid,"withdrawal_approved","withdrawal",id,{amount:req.amount});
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
      await audit(env,uid,"topup_rejected","rider_topup",id,{amount:req.amount,reason});
      return json({ok:true,status:"rejected"});
    }
    const batch=await env.DB.batch([
      env.DB.prepare("UPDATE rider_wallet_topups SET status='approved',reviewed_by=?,reviewed_at=datetime('now') WHERE id=? AND status='pending'").bind(uid,id),
      env.DB.prepare("INSERT INTO wallet_ledger (user_id,amount,type,note,created_by) SELECT user_id,amount,'rider_topup','شحن محفظة راكب #'||id,? FROM rider_wallet_topups WHERE id=? AND status='approved' AND reviewed_by=? AND NOT EXISTS (SELECT 1 FROM wallet_ledger WHERE type='rider_topup' AND note='شحن محفظة راكب #'||?)").bind(uid,id,uid,id)
    ]);
    if(!batch?.[0]?.meta?.changes || !batch?.[1]?.meta?.changes) return fail(409,"تعذر اعتماد الشحن أو تم تسجيله بالفعل.");
    await notify(env,req.user_id,"تم شحن محفظتك بنجاح","تم إضافة "+req.amount+" جنيه إلى محفظتك.");
    await audit(env,uid,"topup_approved","rider_topup",id,{amount:req.amount});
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
      await audit(env,uid,"captain_rejected","captain",m[1],{reason});
      return json({ ok: true, status: "rejected" });
    }

    const cls = String(b.car_class || "");
    if (!Object.prototype.hasOwnProperty.call(CLASSES, cls)) return fail(400, "اختار فئة السيارة.");
    if (m[2] === "class") {
      await env.DB.prepare("UPDATE captain_profiles SET car_class = ? WHERE user_id = ?").bind(cls, m[1]).run();
      await notify(env, m[1], "اتغيرت فئة سيارتك", "فئتك دلوقتي: " + CLASSES[cls].label);
      await audit(env,uid,"captain_class_changed","captain",m[1],{car_class:cls});
      return json({ ok: true, car_class: cls });
    }
    if (!prof.submitted_at && prof.status !== "approved") return fail(409, "الكابتن لسه ما بعتش طلبه للمراجعة.");
    await env.DB.prepare(
      "UPDATE captain_profiles SET status = 'approved', car_class = ?, reject_reason = NULL, reviewed_by = ?, reviewed_at = datetime('now') WHERE user_id = ?"
    ).bind(cls, uid, m[1]).run();
    await audit(env,uid,"captain_approved","captain",m[1],{car_class:cls});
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
    await audit(env,uid,"captain_wallet_entry","captain",m[1],{kind,amount,note});
    return json({ ok: true, balance: round2(bal.balance) });
  }


  // ===== مركز التحكم الإداري: مؤشرات التشغيل =====
  if (method === "GET" && pathname === "/api/manage/dashboard") {
    const [trips, captains, riders, finance, queues] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status='requested' THEN 1 ELSE 0 END) AS requested, SUM(CASE WHEN status='accepted' THEN 1 ELSE 0 END) AS accepted, SUM(CASE WHEN status='ongoing' THEN 1 ELSE 0 END) AS ongoing, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed, SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled FROM trips WHERE date(created_at)=date('now')").first(),
      env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) AS approved, SUM(CASE WHEN status='approved' AND is_online=1 THEN 1 ELSE 0 END) AS online, SUM(CASE WHEN status='pending' AND submitted_at IS NOT NULL THEN 1 ELSE 0 END) AS pending FROM captain_profiles").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM users u WHERE NOT EXISTS (SELECT 1 FROM captain_profiles cp WHERE cp.user_id=u.id) AND COALESCE(u.is_admin,0)=0").first(),
      env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN status='completed' AND date(updated_at)=date('now') THEN price_egp ELSE 0 END),0) AS fares_today, COALESCE(SUM(CASE WHEN status='completed' AND date(updated_at)=date('now') THEN price_egp ELSE 0 END),0) AS gross_today FROM trips").first(),
      env.DB.prepare("SELECT (SELECT COUNT(*) FROM rider_wallet_topups WHERE status='pending') AS topups, (SELECT COUNT(*) FROM wallet_withdrawals WHERE status='pending') AS withdrawals, (SELECT COUNT(*) FROM rider_support_tickets WHERE status IN ('open','in_progress')) AS rider_tickets").first()
    ]);
    return json({
      trips: trips || {}, captains: captains || {}, riders: riders || {},
      finance: finance || {}, queues: queues || {},
      generated_at: new Date().toISOString()
    });
  }

  // ===== متابعة الرحلات والعمليات النشطة =====
  if (method === "GET" && pathname === "/api/manage/trips") {
    const sp=url.searchParams, status=sp.get("status")||"", q=String(sp.get("q")||"").trim().slice(0,80);
    const where=[], binds=[];
    if(status){ if(!["requested","accepted","ongoing","completed","cancelled"].includes(status)) return fail(400,"حالة الرحلة غير صحيحة."); where.push("t.status=?"); binds.push(status); }
    if(q){ const like="%"+q.replace(/[\\%_]/g,"\\$&")+"%"; where.push("(t.id LIKE ? ESCAPE '\\' OR r.full_name LIKE ? ESCAPE '\\' OR r.phone LIKE ? ESCAPE '\\' OR c.full_name LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\')"); binds.push(like,like,like,like,like); }
    const rows=await env.DB.prepare("SELECT t.id,t.status,t.pickup_text,t.dest_text,t.car_type,t.price_egp,t.payment_method,t.created_at,t.updated_at,t.pickup_lat,t.pickup_lng,t.dest_lat,t.dest_lng,r.full_name AS rider_name,r.phone AS rider_phone,c.full_name AS captain_name,c.phone AS captain_phone FROM trips t JOIN users r ON r.id=t.rider_id LEFT JOIN users c ON c.id=t.captain_id "+(where.length?"WHERE "+where.join(" AND "):"")+" ORDER BY CASE t.status WHEN 'ongoing' THEN 0 WHEN 'accepted' THEN 1 WHEN 'requested' THEN 2 ELSE 3 END,t.created_at DESC LIMIT 150").bind(...binds).all();
    return json({trips:rows.results||[]});
  }


  // ===== ملخص مالي قابل للتصفية =====
  if (method === "GET" && pathname === "/api/manage/finance") {
    const from=String(url.searchParams.get("from")||"").slice(0,10), to=String(url.searchParams.get("to")||"").slice(0,10);
    const validDate=x=>!x||/^\d{4}-\d{2}-\d{2}$/.test(x);
    if(!validDate(from)||!validDate(to)) return fail(400,"صيغة التاريخ غير صحيحة.");
    const where=[],binds=[];
    if(from){where.push("date(updated_at)>=date(?)");binds.push(from)}
    if(to){where.push("date(updated_at)<=date(?)");binds.push(to)}
    const tripWhere=["status='completed'",...where].join(" AND ");
    const fares=await env.DB.prepare("SELECT COUNT(*) AS trips,COALESCE(SUM(price_egp),0) AS fares FROM trips WHERE "+tripWhere).bind(...binds).first();
    const ledger=await env.DB.prepare("SELECT type,COALESCE(SUM(amount),0) AS total,COUNT(*) AS count FROM wallet_ledger WHERE (?='' OR date(created_at)>=date(?)) AND (?='' OR date(created_at)<=date(?)) GROUP BY type ORDER BY type").bind(from,from,to,to).all();
    const topups=await env.DB.prepare("SELECT status,COALESCE(SUM(amount),0) AS total,COUNT(*) AS count FROM rider_wallet_topups WHERE (?='' OR date(created_at)>=date(?)) AND (?='' OR date(created_at)<=date(?)) GROUP BY status").bind(from,from,to,to).all();
    const withdrawals=await env.DB.prepare("SELECT status,COALESCE(SUM(amount),0) AS total,COUNT(*) AS count FROM wallet_withdrawals WHERE (?='' OR date(created_at)>=date(?)) AND (?='' OR date(created_at)<=date(?)) GROUP BY status").bind(from,from,to,to).all();
    return json({fares:fares||{},ledger:ledger.results||[],topups:topups.results||[],withdrawals:withdrawals.results||[]});
  }

  // ===== إدارة الركاب =====
  if (method === "GET" && pathname === "/api/manage/riders") {
    const q=String(url.searchParams.get("q")||"").trim().slice(0,80), like="%"+q.replace(/[\\%_]/g,"\\$&")+"%";
    const rows=await env.DB.prepare("SELECT u.id,u.full_name,u.username,u.phone,u.created_at,(SELECT COUNT(*) FROM trips t WHERE t.rider_id=u.id) AS trips,(SELECT COALESCE(SUM(amount),0) FROM wallet_ledger w WHERE w.user_id=u.id) AS balance FROM users u WHERE COALESCE(u.is_admin,0)=0 AND NOT EXISTS(SELECT 1 FROM captain_profiles cp WHERE cp.user_id=u.id) AND (?='' OR u.full_name LIKE ? ESCAPE '\\' OR u.phone LIKE ? ESCAPE '\\' OR u.username LIKE ? ESCAPE '\\') ORDER BY u.created_at DESC LIMIT 150").bind(q,like,like,like).all();
    return json({riders:rows.results||[]});
  }
  if (method === "GET" && (m=pathname.match(new RegExp("^/api/manage/rider/("+UUID+")$")))) {
    const rider=await env.DB.prepare("SELECT id,full_name,username,phone,created_at FROM users WHERE id=? AND COALESCE(is_admin,0)=0 AND NOT EXISTS(SELECT 1 FROM captain_profiles WHERE user_id=users.id)").bind(m[1]).first();
    if(!rider) return fail(404,"الراكب غير موجود.");
    const [trips,ledger,tickets]=await Promise.all([
      env.DB.prepare("SELECT id,status,pickup_text,dest_text,price_egp,payment_method,created_at,updated_at FROM trips WHERE rider_id=? ORDER BY created_at DESC LIMIT 30").bind(m[1]).all(),
      env.DB.prepare("SELECT id,amount,type,note,created_at FROM wallet_ledger WHERE user_id=? ORDER BY id DESC LIMIT 30").bind(m[1]).all(),
      env.DB.prepare("SELECT id,subject,status,admin_reply,created_at,updated_at FROM rider_support_tickets WHERE user_id=? ORDER BY created_at DESC LIMIT 20").bind(m[1]).all()
    ]);
    return json({rider,trips:trips.results||[],ledger:ledger.results||[],tickets:tickets.results||[]});
  }

  // ===== صندوق شكاوى الركاب والرد عليها =====
  if (method === "GET" && pathname === "/api/manage/rider-support") {
    const status=url.searchParams.get("status")||"";
    if(status && !["open","in_progress","resolved","closed"].includes(status)) return fail(400,"حالة الشكوى غير صحيحة.");
    const rows=await env.DB.prepare("SELECT s.id,s.user_id,s.trip_id,s.subject,s.message,s.status,s.admin_reply,s.created_at,s.updated_at,u.full_name,u.phone FROM rider_support_tickets s JOIN users u ON u.id=s.user_id "+(status?"WHERE s.status=? ":"")+"ORDER BY CASE s.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,s.updated_at DESC LIMIT 150").bind(...(status?[status]:[])).all();
    return json({tickets:rows.results||[]});
  }
  if (method === "POST" && (m=pathname.match(new RegExp("^/api/manage/rider-support/([0-9a-f-]{36})/reply$")))) {
    const b=await readJson(request), reply=String(b?.reply||"").trim().slice(0,2000), status=String(b?.status||"in_progress");
    if(reply.length<2) return fail(400,"اكتب ردًا واضحًا.");
    if(!["in_progress","resolved","closed"].includes(status)) return fail(400,"حالة الشكوى غير صحيحة.");
    const ticket=await env.DB.prepare("SELECT user_id FROM rider_support_tickets WHERE id=?").bind(m[1]).first();
    if(!ticket) return fail(404,"الشكوى غير موجودة.");
    const upd=await env.DB.prepare("UPDATE rider_support_tickets SET admin_reply=?,status=?,updated_at=datetime('now') WHERE id=?").bind(reply,status,m[1]).run();
    if(!upd.meta?.changes) return fail(409,"تعذر تحديث الشكوى.");
    await notify(env,ticket.user_id,"رد جديد من دعم على طريقي",reply);
    try { await env.DB.prepare("INSERT INTO admin_audit_log (admin_id,action,target_type,target_id,details) VALUES (?,?,?,?,?)").bind(uid,"support_reply","rider_ticket",m[1],JSON.stringify({status})).run(); } catch(e) {}
    return json({ok:true,status});
  }

  // ===== إرسال إشعارات جماعية =====
  if (method === "POST" && pathname === "/api/manage/broadcast") {
    const b=await readJson(request), title=String(b?.title||"").trim().slice(0,100), message=String(b?.message||"").trim().slice(0,1000), audience=String(b?.audience||"riders");
    if(title.length<2||message.length<2) return fail(400,"اكتب عنوان ورسالة الإشعار.");
    if(!["riders","captains","all"].includes(audience)) return fail(400,"الفئة المستهدفة غير صحيحة.");
    let sql="SELECT u.id FROM users u";
    if(audience==="riders") sql+=" WHERE COALESCE(u.is_admin,0)=0 AND NOT EXISTS(SELECT 1 FROM captain_profiles cp WHERE cp.user_id=u.id)";
    if(audience==="captains") sql+=" JOIN captain_profiles cp ON cp.user_id=u.id WHERE cp.status='approved'";
    const users=await env.DB.prepare(sql+" LIMIT 5000").all();
    const list=users.results||[];
    for (const recipient of list) await notify(env, recipient.id, title, message);
    try { await env.DB.prepare("INSERT INTO admin_audit_log (admin_id,action,target_type,target_id,details) VALUES (?,?,?,?,?)").bind(uid,"broadcast",audience,"all",JSON.stringify({title,count:list.length})).run(); } catch(e) {}
    return json({ok:true,sent:list.length});
  }


  // ===== خريطة التشغيل: مواقع الكباتن والرحلات الجارية =====
  if (method === "GET" && pathname === "/api/manage/live-map") {
    const [captains, trips] = await Promise.all([
      env.DB.prepare("SELECT cp.user_id,cp.captain_no,cp.is_online,cp.captain_lat,cp.captain_lng,cp.location_updated_at,cp.car_class,u.full_name,u.phone FROM captain_profiles cp JOIN users u ON u.id=cp.user_id WHERE cp.status='approved' AND cp.is_online=1 AND cp.captain_lat IS NOT NULL AND cp.captain_lng IS NOT NULL ORDER BY cp.location_updated_at DESC LIMIT 500").all(),
      env.DB.prepare("SELECT t.id,t.status,t.pickup_text,t.dest_text,t.pickup_lat,t.pickup_lng,t.dest_lat,t.dest_lng,t.price_egp,r.full_name AS rider_name,c.full_name AS captain_name FROM trips t JOIN users r ON r.id=t.rider_id LEFT JOIN users c ON c.id=t.captain_id WHERE t.status IN ('accepted','ongoing') ORDER BY t.updated_at DESC LIMIT 300").all()
    ]);
    return json({captains:captains.results||[],trips:trips.results||[]});
  }

  // ===== إدارة العروض والكوبونات =====
  if (method === "GET" && pathname === "/api/manage/coupons") {
    const rows = await env.DB.prepare("SELECT id,code,title,discount_type,discount_value,max_discount,min_trip_value,usage_limit,used_count,starts_at,ends_at,is_active,created_at FROM promo_coupons ORDER BY created_at DESC LIMIT 200").all();
    return json({coupons:rows.results||[]});
  }
  if (method === "POST" && pathname === "/api/manage/coupons") {
    const b=await readJson(request), code=String(b?.code||"").trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"").slice(0,24);
    const title=String(b?.title||"").trim().slice(0,80), type=String(b?.discount_type||"percent");
    const value=Number(b?.discount_value), max=Number(b?.max_discount||0), min=Number(b?.min_trip_value||0), limit=Number(b?.usage_limit||0);
    if(code.length<3||title.length<2) return fail(400,"اكتب كودًا من 3 أحرف على الأقل واسمًا للعرض.");
    if(!["percent","fixed"].includes(type)||!Number.isFinite(value)||value<=0||(type==="percent"&&value>100)||(type==="fixed"&&value>10000)) return fail(400,"قيمة الخصم غير صحيحة.");
    if(![max,min,limit].every(Number.isFinite)||max<0||min<0||limit<0) return fail(400,"حدود العرض غير صحيحة.");
    const starts=String(b?.starts_at||"").trim()||null, ends=String(b?.ends_at||"").trim()||null;
    if(starts&&ends&&starts>=ends) return fail(400,"تاريخ نهاية العرض يجب أن يكون بعد بدايته.");
    const id=crypto.randomUUID();
    try {
      await env.DB.prepare("INSERT INTO promo_coupons (id,code,title,discount_type,discount_value,max_discount,min_trip_value,usage_limit,starts_at,ends_at,is_active,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id,code,title,type,value,max,min,limit,starts,ends,b?.is_active===false?0:1,uid).run();
    } catch(e) { if(String(e).includes("UNIQUE")) return fail(409,"كود العرض مستخدم بالفعل."); throw e; }
    await audit(env,uid,"coupon_created","coupon",id,{code,title});
    return json({ok:true,id});
  }
  if (method === "POST" && (m=pathname.match(new RegExp("^/api/manage/coupons/("+UUID+")/(toggle|delete)$")))) {
    const id=m[1], action=m[2];
    const row=await env.DB.prepare("SELECT id,code FROM promo_coupons WHERE id=?").bind(id).first();
    if(!row) return fail(404,"العرض غير موجود.");
    if(action==="toggle") await env.DB.prepare("UPDATE promo_coupons SET is_active=CASE WHEN is_active=1 THEN 0 ELSE 1 END WHERE id=?").bind(id).run();
    else await env.DB.prepare("DELETE FROM promo_coupons WHERE id=?").bind(id).run();
    await audit(env,uid,action==="toggle"?"coupon_toggled":"coupon_deleted","coupon",id,{code:row.code});
    return json({ok:true});
  }

  if (method === "GET" && pathname === "/api/manage/audit") {
    try {
      const rows=await env.DB.prepare("SELECT a.id,a.action,a.target_type,a.target_id,a.details,a.created_at,u.full_name AS admin_name FROM admin_audit_log a LEFT JOIN users u ON u.id=a.admin_id ORDER BY a.id DESC LIMIT 100").all();
      return json({logs:rows.results||[]});
    } catch(e) { return json({logs:[],migration_required:true}); }
  }

  return fail(404, "المسار ده مش موجود.");
}
