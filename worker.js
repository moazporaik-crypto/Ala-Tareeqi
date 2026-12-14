// على طريقي: API للتسجيل وتسجيل الدخول (Cloudflare Worker + D1)
// المسارات: POST /api/register · POST /api/login · GET /api/me

const enc = new TextEncoder();
const TOKEN_DAYS = 7;
const PBKDF2_ITERATIONS = 100000; // أقصى قيمة بتسمح بها Workers

const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
const fail = (status, message) => json({ error: message }, status);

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
  const fullName = String(b.full_name || "").trim();
  const phone = String(b.phone || "").trim();

  if (!/^[a-z0-9_]{3,30}$/.test(username)) return fail(400, "اليوزر لازم يكون من 3 لـ 30 حرف إنجليزي أو أرقام أو _");
  if (password.length < 8 || password.length > 128) return fail(400, "الباسورد لازم يكون 8 حروف على الأقل.");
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
    if (String(e).includes("UNIQUE")) return fail(409, "اليوزر أو رقم الموبايل مستخدم قبل كده.");
    throw e;
  }

  const token = await signToken({ sub: id, exp: Math.floor(Date.now() / 1000) + TOKEN_DAYS * 86400 }, env.JWT_SECRET);
  return json({ token, user: { id, username, full_name: fullName, phone } }, 201);
}

async function login(request, env) {
  const b = await readJson(request);
  if (!b) return fail(400, "البيانات مش مفهومة.");
  const username = String(b.username || "").trim().toLowerCase();
  const password = String(b.password || "");

  const row = await env.DB.prepare(
    "SELECT id, username, password_hash, password_salt, full_name, phone, is_admin FROM users WHERE username = ?"
  ).bind(username).first();

  // بنحسب الهاش حتى لو اليوزر مش موجود عشان زمن الرد ما يكشفش وجوده
  const salt = row ? fromB64u(row.password_salt) : new Uint8Array(16);
  const hash = await hashPassword(password, salt);
  if (!row || !safeEqual(hash, fromB64u(row.password_hash))) return fail(401, "اليوزر أو الباسورد غلط.");

  const token = await signToken({ sub: row.id, exp: Math.floor(Date.now() / 1000) + TOKEN_DAYS * 86400 }, env.JWT_SECRET);
  return json({
    token,
    user: { id: row.id, username: row.username, full_name: row.full_name, phone: row.phone, is_admin: !!row.is_admin },
  });
}

async function me(request, env) {
  const auth = request.headers.get("authorization") || "";
  const payload = await verifyToken(auth.replace(/^Bearer\s+/i, ""), env.JWT_SECRET);
  if (!payload) return fail(401, "سجّل دخول الأول.");

  const user = await env.DB.prepare(
    "SELECT id, username, full_name, phone, is_admin FROM users WHERE id = ?"
  ).bind(payload.sub).first();
  if (!user) return fail(401, "الحساب مش موجود.");

  const captain = await env.DB.prepare(
    "SELECT status, reject_reason FROM captain_profiles WHERE user_id = ?"
  ).bind(user.id).first();

  return json({ user: { ...user, is_admin: !!user.is_admin }, captain: captain || null });
}

export default {
  async fetch(request, env) {
    if (!env.JWT_SECRET) return fail(500, "السيرفر مش متظبط (JWT_SECRET ناقص).");
    const { pathname } = new URL(request.url);
    const route = `${request.method} ${pathname}`;
    try {
      if (route === "POST /api/register") return await register(request, env);
      if (route === "POST /api/login") return await login(request, env);
      if (route === "GET /api/me") return await me(request, env);
      return fail(404, "المسار ده مش موجود.");
    } catch (e) {
      console.error(e);
      return fail(500, "حصل خطأ في السيرفر.");
    }
  },
};
