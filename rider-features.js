// Rider features: favorites, profile, notifications, SOS
export async function handleRiderFeatures(request, env, url, h, uid) {
  const { pathname } = url, method = request.method;
  const json = h.json, fail = h.fail, readJson = h.readJson;
  if (pathname === "/api/rider/favorites") {
    if (method === "GET") {
      const r = await env.DB.prepare("SELECT id,label,address,lat,lng,created_at FROM rider_favorites WHERE user_id=? ORDER BY id DESC LIMIT 50").bind(uid).all();
      return json({ favorites: r.results || [] });
    }
    if (method === "POST") {
      const b = await readJson(request); if (!b) return fail(400,"بيانات غير صحيحة.");
      const label=String(b.label||"").trim().slice(0,40), address=String(b.address||"").trim().slice(0,200), lat=Number(b.lat), lng=Number(b.lng);
      if(label.length<2 || address.length<2 || !Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180) return fail(400,"أدخل اسم المكان وعنوانه وحدد موقعه.");
      const id=crypto.randomUUID();
      await env.DB.prepare("INSERT INTO rider_favorites(id,user_id,label,address,lat,lng) VALUES(?,?,?,?,?,?)").bind(id,uid,label,address,lat,lng).run();
      return json({ok:true,id},201);
    }
  }
  let m=pathname.match(/^\/api\/rider\/favorites\/([0-9a-f-]{36})$/i);
  if (m && method==="DELETE") {
    await env.DB.prepare("DELETE FROM rider_favorites WHERE id=? AND user_id=?").bind(m[1],uid).run();
    return json({ok:true});
  }
  if (pathname==="/api/rider/profile") {
    if(method==="GET"){
      const u=await env.DB.prepare("SELECT id,full_name,phone,username FROM users WHERE id=?").bind(uid).first();
      return json({profile:u||{}});
    }
    if(method==="PATCH"){
      const b=await readJson(request); if(!b)return fail(400,"بيانات غير صحيحة.");
      const name=String(b.full_name||"").trim();
      if(name.length<2||name.length>80)return fail(400,"الاسم لازم يكون من حرفين إلى 80 حرف.");
      await env.DB.prepare("UPDATE users SET full_name=? WHERE id=?").bind(name,uid).run();
      return json({ok:true});
    }
  }
  if(pathname==="/api/rider/notifications" && method==="GET"){
    const r=await env.DB.prepare("SELECT id,title,message,kind,created_at,read_at FROM rider_notifications WHERE user_id=? ORDER BY id DESC LIMIT 100").bind(uid).all();
    return json({notifications:r.results||[]});
  }
  if(pathname==="/api/rider/notifications/read" && method==="POST"){
    await env.DB.prepare("UPDATE rider_notifications SET read_at=datetime('now') WHERE user_id=? AND read_at IS NULL").bind(uid).run();
    return json({ok:true});
  }
  if(pathname==="/api/rider/sos" && method==="POST"){
    const b=await readJson(request)||{};
    const active=await env.DB.prepare("SELECT id,status,pickup_text,dest_text,captain_id FROM trips WHERE rider_id=? AND status IN ('requested','accepted','ongoing') ORDER BY created_at DESC LIMIT 1").bind(uid).first();
    if(!active)return fail(409,"مفيش رحلة نشطة لإرسال بلاغ عليها.");
    const alertId = crypto.randomUUID();
    const alertMessage = String(b.message||"طلب مساعدة طارئ").slice(0,250);
    await env.DB.prepare("INSERT INTO rider_safety_alerts(id,user_id,trip_id,message,lat,lng) VALUES(?,?,?,?,?,?)").bind(alertId,uid,active.id,alertMessage,Number.isFinite(Number(b.lat))?Number(b.lat):null,Number.isFinite(Number(b.lng))?Number(b.lng):null).run();
    // إخطار حسابات الإدارة داخل مركز إشعارات الإدارة الحالي.
    await env.DB.prepare("INSERT INTO notifications(user_id,title,body) SELECT id, ?, ? FROM users WHERE is_admin = 1").bind("🚨 استغاثة من راكب", "بلاغ SOS للرحلة #"+active.id+" — "+alertMessage).run();
    return json({ok:true,alert_id:alertId,message:"تم تسجيل البلاغ وإخطار الإدارة داخل النظام. اتصل بالطوارئ المحلية عند وجود خطر فوري."});
  }
  if (pathname === "/api/rider/support" && method === "GET") {
    const r = await env.DB.prepare("SELECT id,trip_id,subject,message,status,admin_reply,created_at,updated_at FROM rider_support_tickets WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(uid).all();
    return json({tickets:r.results||[]});
  }
  if (pathname === "/api/rider/support" && method === "POST") {
    const b = await readJson(request); if (!b) return fail(400,"بيانات غير صحيحة.");
    const subject=String(b.subject||"").trim().slice(0,120), message=String(b.message||"").trim().slice(0,2000);
    const tripId=b.trip_id?String(b.trip_id):null;
    if(subject.length<4||message.length<10) return fail(400,"اكتب عنوانًا واضحًا وتفاصيل لا تقل عن 10 أحرف.");
    if(tripId){const own=await env.DB.prepare("SELECT id FROM trips WHERE id=? AND rider_id=?").bind(tripId,uid).first();if(!own)return fail(404,"الرحلة غير موجودة في حسابك.");}
    const id=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO rider_support_tickets(id,user_id,trip_id,subject,message,status) VALUES(?,?,?,?,?,'open')").bind(id,uid,tripId,subject,message).run();
    await env.DB.prepare("INSERT INTO notifications(user_id,title,body) SELECT id, ?, ? FROM users WHERE is_admin=1").bind("شكوى جديدة من راكب",subject+" — رقم البلاغ: "+id).run();
    return json({ok:true,id,status:"open",message:"تم إرسال طلبك لفريق الدعم."},201);
  }
  return null;
}
