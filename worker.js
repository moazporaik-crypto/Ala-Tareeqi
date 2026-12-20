// على طريقي: API للتسجيل وتسجيل الدخول وتسجيل الكابتن ولوحة الإدارة والمشاوير (Cloudflare Worker + D1)

const enc = new TextEncoder();
const TOKEN_DAYS = 7;
const LOGIN_WINDOW_MINUTES = 15;
const LOGIN_MAX_FAILURES = 8;
const LOGIN_IP_MAX_FAILURES = 30;
const LOGIN_CLEANUP_DAYS = 2;
const SESSION_COOKIE = "__Host-ala_session";
const PBKDF2_ITERATIONS = 100000; // أقصى قيمة بتسمح بها Workers

const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders,
    },
  });
}
const fail = (status, message) => json({ error: message }, status);

// تحويل الأرقام العربية والفارسية إلى أرقام إنجليزية قبل التحقق والتخزين.
function normalizeDigits(value) {
  return String(value || "").replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06F0 ? code - 0x06F0 : code - 0x0660);
  });
}

async function hashPassword(password, saltBytes) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return new Uint8Array(bits);
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hmacKey(secret, usages) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, usages);
}

async function signToken(payload, secret) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret, ["sign"]), enc.encode(body));
  return `${body}.${b64u(sig)}`;
}

async function verifyToken(token, secret) {
  const [body, sig] = (token || "").split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret, ["verify"]), fromB64u(sig), enc.encode(body));
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromB64u(body)));
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}

function sessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${TOKEN_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}
function withSession(data, token, status = 200) {
  return json(data, status, { "set-cookie": sessionCookie(token) });
}

async function createSession(env, userId) {
  const sid = crypto.randomUUID();
  const exp = Math.floor(Date.now() / 1000) + TOKEN_DAYS * 86400;
  await env.DB.prepare("INSERT INTO auth_sessions (id,user_id,expires_at) VALUES (?,?,datetime('now', ?))")
    .bind(sid, userId, "+" + TOKEN_DAYS + " days").run();
  const token = await signToken({ sub: userId, sid, exp }, env.JWT_SECRET);
  return token;
}

async function sessionPayload(request, env) {
  const cookie = request.headers.get("cookie") || "";
  const sessionPair = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(SESSION_COOKIE + "="));
  const payload = await verifyToken(sessionPair ? sessionPair.slice(SESSION_COOKIE.length + 1) : "", env.JWT_SECRET);
  if (!payload || !payload.sid) return null;
  const session = await env.DB.prepare(
    "SELECT id FROM auth_sessions WHERE id=? AND user_id=? AND revoked_at IS NULL AND expires_at > datetime('now')"
  ).bind(payload.sid, payload.sub).first();
  return session ? payload : null;
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function register(request, env) {
  const b = await readJson(request);
  if (!b) return fail(400, "البيانات مش مفهومة.");
  const username = String(b.username || "").trim().toLowerCase();
  const password = String(b.password || "");
  const confirmPassword = String(b.confirm_password || "");
  const fullName = String(b.full_name || "").trim().replace(/\s+/g, " ");
  const phone = normalizeDigits(b.phone).replace(/[\s()-]/g, "");

  if (!/^[a-z0-9_]{3,30}$/.test(username)) return fail(400, "اليوزر لازم يكون من 3 لـ 30 حرف إنجليزي أو أرقام أو _");
  if (password.length < 8 || password.length > 128) return fail(400, "الباسورد لازم يكون من 8 إلى 128 حرفًا.");
  if (password !== confirmPassword) return fail(400, "تأكيد كلمة المرور غير مطابق.");
  if (fullName.length < 2 || fullName.length > 80) return fail(400, "اكتب الاسم بالكامل.");
  if (!/^01[0-9]{9}$/.test(phone)) return fail(400, "رقم الموبايل لازم يكون مصري من 11 رقم.");

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(password, salt);
  const id = crypto.randomUUID();

  try {
    await env.DB.prepare(
      "INSERT INTO users (id, username, password_hash, password_salt, full_name, phone) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, username, b64u(hash), b64u(salt), fullName, phone).run();
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "اسم المستخدم أو رقم الهاتف مستخدم بالفعل.");
    throw e;
  }

  const token = await createSession(env, id);
  return withSession({ user: { id, username, full_name: fullName, phone } }, token, 201);
}

async function login(request, env) {
  const b = await readJson(request);
  if (!b) return fail(400, "البيانات مش مفهومة.");
  const username = String(b.username || "").trim().toLowerCase();
  const password = String(b.password || "");
  const ip = String(request.headers.get("CF-Connecting-IP") || "unknown").slice(0, 64);
  // تنظيف السجلات القديمة حتى لا يتضخم الجدول مع الوقت.
  await env.DB.prepare("DELETE FROM login_failures WHERE created_at < datetime('now', ?)").bind("-" + LOGIN_CLEANUP_DAYS + " days").run();
  const attempts = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM login_failures WHERE username=? AND created_at >= datetime('now', ?)"
  ).bind(username, "-" + LOGIN_WINDOW_MINUTES + " minutes").first();
  const ipAttempts = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM login_failures WHERE ip=? AND created_at >= datetime('now', ?)"
  ).bind(ip, "-" + LOGIN_WINDOW_MINUTES + " minutes").first();
  if (Number(attempts?.n || 0) >= LOGIN_MAX_FAILURES || Number(ipAttempts?.n || 0) >= LOGIN_IP_MAX_FAILURES) {
    return fail(429, "محاولات دخول كتير. استنى 15 دقيقة وجرب تاني.");
  }

  const row = await env.DB.prepare(
    "SELECT id, username, password_hash, password_salt, full_name, phone, is_admin FROM users WHERE username = ?"
  ).bind(username).first();

  // بنحسب الهاش حتى لو اليوزر مش موجود عشان زمن الرد ما يكشفش وجوده
  const salt = row ? fromB64u(row.password_salt) : new Uint8Array(16);
  const hash = await hashPassword(password, salt);
  if (!row || !safeEqual(hash, fromB64u(row.password_hash))) {
    await env.DB.prepare("INSERT INTO login_failures (username,ip) VALUES (?,?)").bind(username, ip).run();
    return fail(401, "اليوزر أو الباسورد غلط.");
  }
  await env.DB.prepare("DELETE FROM login_failures WHERE username=? AND ip=?").bind(username, ip).run();
  const token = await createSession(env, row.id);
  return withSession({
    user: { id: row.id, username: row.username, full_name: row.full_name, phone: row.phone, is_admin: !!row.is_admin },
  }, token);
}

async function me(request, env) {
  const payload = await sessionPayload(request, env);
  if (!payload) return fail(401, "سجّل دخول الأول.");

  const user = await env.DB.prepare(
    "SELECT id, username, full_name, phone, is_admin FROM users WHERE id = ?"
  ).bind(payload.sub).first();
  if (!user) return fail(401, "الحساب مش موجود.");

  const captain = await env.DB.prepare(
    "SELECT status, reject_reason, car_model, car_plate, car_class, captain_no, pledge_signed, criminal_record_deadline, submitted_at, reviewed_at FROM captain_profiles WHERE user_id = ?"
  ).bind(user.id).first();

  return json({ user: { ...user, is_admin: !!user.is_admin }, captain: captain || null });
}

// ===== تسجيل الكابتن =====
const DOC_TYPES = ["photo", "id_card", "driver_license", "car_license", "car_front", "car_back", "car_interior", "criminal_record"];
const MAX_DOC_BYTES = 600 * 1024;

async function authUserId(request, env) {
  const payload = await sessionPayload(request, env);
  if (!payload) return null;
  const u = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(payload.sub).first();
  return u ? u.id : null;
}

function imageMime(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function requiredDocs(p) {
  return DOC_TYPES.filter((t) => t !== "criminal_record" || (p && !p.pledge_signed));
}

async function captainProfile(request, env) {
  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  const b = await readJson(request);
  if (!b) return fail(400, "البيانات مش مفهومة.");
  const carModel = String(b.car_model || "").trim();
  const carPlate = String(b.car_plate || "").trim();
  if (carModel.length < 2 || carModel.length > 60) return fail(400, "اكتب موديل العربية.");
  if (carPlate.length < 3 || carPlate.length > 20) return fail(400, "اكتب رقم لوحة العربية.");
  if (b.criminal_record !== "have" && b.criminal_record !== "pledge") return fail(400, "اختار وضع الفيش الجنائي.");

  const existing = await env.DB.prepare("SELECT status FROM captain_profiles WHERE user_id = ?").bind(uid).first();
  if (existing && existing.status === "approved") return fail(409, "حسابك متقبل بالفعل.");

  const pledge = b.criminal_record === "pledge" ? 1 : 0;
  const deadline = pledge ? new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10) : null;
  await env.DB.prepare(
    "INSERT INTO captain_profiles (user_id, car_model, car_plate, pledge_signed, criminal_record_deadline) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(user_id) DO UPDATE SET car_model = excluded.car_model, car_plate = excluded.car_plate, " +
      "pledge_signed = excluded.pledge_signed, " +
      "criminal_record_deadline = CASE WHEN excluded.pledge_signed = 1 THEN COALESCE(captain_profiles.criminal_record_deadline, excluded.criminal_record_deadline) ELSE NULL END, " +
      "status = 'pending', reject_reason = NULL, submitted_at = NULL"
  ).bind(uid, carModel, carPlate, pledge, deadline).run();
  return json({ ok: true });
}

async function captainDoc(request, env, type) {
  if (!DOC_TYPES.includes(type)) return fail(404, "نوع المستند مش معروف.");
  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  const prof = await env.DB.prepare("SELECT status FROM captain_profiles WHERE user_id = ?").bind(uid).first();
  if (!prof) return fail(400, "اكمل بيانات العربية الأول.");
  if (prof.status === "approved") return fail(409, "حسابك متقبل بالفعل.");

  if (Number(request.headers.get("content-length") || 0) > MAX_DOC_BYTES) return fail(413, "الصورة كبيرة، جرّب صورة أصغر.");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) return fail(400, "مفيش صورة مرفوعة.");
  if (bytes.length > MAX_DOC_BYTES) return fail(413, "الصورة كبيرة، جرّب صورة أصغر.");
  const mime = imageMime(bytes);
  if (!mime) return fail(400, "الملف لازم يكون صورة (JPG أو PNG أو WebP).");

  const id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM captain_documents WHERE user_id = ? AND doc_type = ?").bind(uid, type),
    env.DB.prepare("INSERT INTO captain_documents (id, user_id, doc_type, file_key, mime, size, data) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(id, uid, type, "d1:" + id, mime, bytes.length, toB64(bytes)),
    env.DB.prepare("UPDATE captain_profiles SET submitted_at = NULL WHERE user_id = ?").bind(uid),
  ]);
  return json({ ok: true, doc_type: type, size: bytes.length });
}

async function captainPhoto(request, env) {
  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  const doc = await env.DB.prepare(
    "SELECT mime, data FROM captain_documents WHERE user_id = ? AND doc_type = 'photo' LIMIT 1"
  ).bind(uid).first();
  if (!doc || !doc.data || !doc.mime) return fail(404, "الصورة الشخصية غير مرفوعة.");
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(doc.mime)) return fail(415, "صيغة الصورة غير مدعومة.");
  const bytes = Uint8Array.from(atob(doc.data), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    headers: {
      "content-type": doc.mime,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

async function captainStatus(request, env) {
  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  const profile = await env.DB.prepare(
    "SELECT status, reject_reason, car_model, car_plate, pledge_signed, criminal_record_deadline, submitted_at FROM captain_profiles WHERE user_id = ?"
  ).bind(uid).first();
  const docs = await env.DB.prepare("SELECT doc_type, size FROM captain_documents WHERE user_id = ?").bind(uid).all();
  return json({ profile: profile || null, documents: docs.results || [], required: requiredDocs(profile) });
}

async function captainSubmit(request, env) {
  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  const prof = await env.DB.prepare("SELECT status, pledge_signed FROM captain_profiles WHERE user_id = ?").bind(uid).first();
  if (!prof) return fail(400, "اكمل بيانات العربية الأول.");
  if (prof.status === "approved") return fail(409, "حسابك متقبل بالفعل.");
  const docs = await env.DB.prepare("SELECT doc_type FROM captain_documents WHERE user_id = ?").bind(uid).all();
  const have = new Set((docs.results || []).map((d) => d.doc_type));
  const missing = requiredDocs(prof).filter((t) => !have.has(t));
  if (missing.length) return json({ error: "لسه ناقص مستندات.", missing }, 400);
  await env.DB.prepare("UPDATE captain_profiles SET submitted_at = datetime('now'), status = 'pending', reject_reason = NULL WHERE user_id = ?").bind(uid).run();
  return json({ ok: true });
}

// ===== لوحة الإدارة =====
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

async function adminRoute(request, env, url) {
  const uid = await authUserId(request, env);
  if (!uid) return fail(401, "سجّل دخول الأول.");
  const adm = await env.DB.prepare("SELECT is_admin FROM users WHERE id = ?").bind(uid).first();
  if (!adm || !adm.is_admin) return fail(403, "الصفحة دي للإدارة بس.");
  const { pathname } = url;
  const method = request.method;
  let m;

  if (method === "GET" && pathname === "/api/admin/captains") {
    const status = url.searchParams.get("status") || "pending";
    if (!["pending", "approved", "rejected"].includes(status)) return fail(400, "حالة غير معروفة.");
    const rows = await env.DB.prepare(
      "SELECT cp.user_id, u.full_name, u.phone, cp.car_model, cp.car_plate, cp.status, cp.submitted_at, " +
        "(SELECT COUNT(*) FROM captain_documents d WHERE d.user_id = cp.user_id) AS doc_count " +
        "FROM captain_profiles cp JOIN users u ON u.id = cp.user_id " +
        "WHERE cp.status = ? AND (? <> 'pending' OR cp.submitted_at IS NOT NULL) " +
        "ORDER BY COALESCE(cp.submitted_at, cp.created_at) DESC LIMIT 200"
    ).bind(status, status).all();
    return json({ captains: rows.results || [] });
  }

  if (method === "GET" && (m = pathname.match(new RegExp("^/api/admin/captain/(" + UUID + ")$")))) {
    const prof = await env.DB.prepare(
      "SELECT cp.user_id, u.full_name, u.username, u.phone, cp.car_model, cp.car_plate, cp.status, cp.reject_reason, " +
        "cp.pledge_signed, cp.criminal_record_deadline, cp.submitted_at, cp.reviewed_at " +
        "FROM captain_profiles cp JOIN users u ON u.id = cp.user_id WHERE cp.user_id = ?"
    ).bind(m[1]).first();
    if (!prof) return fail(404, "الكابتن مش موجود.");
    const docs = await env.DB.prepare("SELECT id, doc_type, size FROM captain_documents WHERE user_id = ?").bind(m[1]).all();
    return json({ captain: prof, documents: docs.results || [] });
  }

  if (method === "GET" && (m = pathname.match(new RegExp("^/api/admin/doc/(" + UUID + ")$")))) {
    const d = await env.DB.prepare("SELECT mime, data FROM captain_documents WHERE id = ?").bind(m[1]).first();
    if (!d) return fail(404, "المستند مش موجود.");
    const bytes = Uint8Array.from(atob(d.data), (c) => c.charCodeAt(0));
    return new Response(bytes, {
      headers: { "content-type": d.mime, "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
    });
  }

  if (method === "POST" && (m = pathname.match(new RegExp("^/api/admin/captain/(" + UUID + ")/review$")))) {
    const b = await readJson(request);
    if (!b) return fail(400, "البيانات مش مفهومة.");
    const prof = await env.DB.prepare("SELECT status, submitted_at FROM captain_profiles WHERE user_id = ?").bind(m[1]).first();
    if (!prof) return fail(404, "الكابتن مش موجود.");
    if (b.action === "approve") {
      if (!prof.submitted_at) return fail(409, "الكابتن لسه ما بعتش طلبه للمراجعة.");
      await env.DB.prepare(
        "UPDATE captain_profiles SET status = 'approved', reject_reason = NULL, reviewed_by = ?, reviewed_at = datetime('now') WHERE user_id = ?"
      ).bind(uid, m[1]).run();
      return json({ ok: true, status: "approved" });
    }
    if (b.action === "reject") {
      const reason = String(b.reason || "").trim();
      if (reason.length < 3 || reason.length > 200) return fail(400, "اكتب سبب الرفض (من 3 لـ 200 حرف).");
      await env.DB.prepare(
        "UPDATE captain_profiles SET status = 'rejected', reject_reason = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE user_id = ?"
      ).bind(reason, uid, m[1]).run();
      return json({ ok: true, status: "rejected" });
    }
    return fail(400, "إجراء غير معروف.");
  }

  return fail(404, "المسار ده مش موجود.");
}

export default {
  async fetch(request, env) {
    if (!env.JWT_SECRET) return fail(500, "السيرفر مش متظبط (JWT_SECRET ناقص).");
    const url = new URL(request.url);
    const { pathname } = url;
    const route = `${request.method} ${pathname}`;
    if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin) return fail(403, "طلب مرفوض: مصدر غير مسموح.");
    }
    try {
      if (route === "POST /api/register") return await register(request, env);
      if (route === "POST /api/login") return await login(request, env);
      if (route === "POST /api/logout") {
        const payload = await sessionPayload(request, env);
        if (payload) await env.DB.prepare("UPDATE auth_sessions SET revoked_at=datetime('now') WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(payload.sid, payload.sub).run();
        return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
      }
      if (route === "GET /api/me") return await me(request, env);
      if (route === "POST /api/captain/profile") return await captainProfile(request, env);
      if (route === "GET /api/captain/photo") return await captainPhoto(request, env);
      if (route === "GET /api/captain/status") return await captainStatus(request, env);
      if (route === "POST /api/captain/submit") return await captainSubmit(request, env);
      const dm = pathname.match(/^\/api\/captain\/doc\/([a-z_]+)$/);
      if (dm && request.method === "PUT") return await captainDoc(request, env, dm[1]);
      if (pathname.startsWith("/api/admin/")) return await adminRoute(request, env, url);
      const trips = await (await import("./trips.js")).handleTrips(request, env, url, { json, fail, readJson, authUserId }); if (trips) return trips;
      return fail(404, "المسار ده مش موجود.");
    } catch (e) {
      console.error(e);
      return fail(500, "حصل خطأ في السيرفر.");
    }
  },
};
