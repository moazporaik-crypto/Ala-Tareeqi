// على طريقي: التنبيهات (Web Push بدون محتوى + توقيع VAPID)
const enc = new TextEncoder();
const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

let cached = null;

// مفتاح VAPID بيتعمل مرة واحدة وبيتحفظ في القاعدة، وماحدش بيحتاج يدخله بإيده
export async function getVapid(env) {
  if (cached) return cached;
  let row = await env.DB.prepare("SELECT value FROM app_kv WHERE key = 'vapid_jwk'").first();
  if (!row) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    await env.DB.prepare("INSERT OR IGNORE INTO app_kv (key, value) VALUES ('vapid_jwk', ?)").bind(JSON.stringify(jwk)).run();
    row = await env.DB.prepare("SELECT value FROM app_kv WHERE key = 'vapid_jwk'").first();
  }
  const jwk = JSON.parse(row.value);
  const pub = new Uint8Array(65);
  pub[0] = 4;
  pub.set(fromB64u(jwk.x), 1);
  pub.set(fromB64u(jwk.y), 33);
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  cached = { key, publicKey: b64u(pub) };
  return cached;
}

// بنقبل عناوين خدمات التنبيهات المعروفة بس (حماية من إدخال عناوين عشوائية)
export function validEndpoint(s) {
  try {
    const u = new URL(String(s));
    if (u.protocol !== "https:" || String(s).length > 700) return false;
    const h = u.hostname;
    return (
      h === "fcm.googleapis.com" ||
      h === "updates.push.services.mozilla.com" ||
      h === "push.apple.com" || h.endsWith(".push.apple.com") ||
      h.endsWith(".notify.windows.com")
    );
  } catch {
    return false;
  }
}

async function vapidHeader(env, endpoint, origin) {
  const { key, publicKey } = await getVapid(env);
  const header = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: origin,
  })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(header + "." + payload));
  return `vapid t=${header}.${payload}.${b64u(sig)}, k=${publicKey}`;
}

// بيبعت تنبيه فاضي، والـ service worker هو اللي بيظهر الإشعار للكابتن
export async function notifyCaptains(env, origin, exceptUserId) {
  const subs = await env.DB.prepare(
    "SELECT ps.endpoint FROM push_subscriptions ps JOIN captain_profiles cp ON cp.user_id = ps.user_id " +
      "WHERE cp.status = 'approved' AND cp.is_online = 1 AND ps.user_id <> ? LIMIT 30"
  ).bind(exceptUserId).all();
  const list = subs.results || [];
  const gone = [];
  await Promise.allSettled(list.map(async (s) => {
    const res = await fetch(s.endpoint, {
      method: "POST",
      headers: { Authorization: await vapidHeader(env, s.endpoint, origin), TTL: "120", Urgency: "high" },
      signal: AbortSignal.timeout(2500),
    });
    if (res.status === 404 || res.status === 410) gone.push(s.endpoint);
  }));
  for (const e of gone) await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(e).run();
  return list.length;
}
