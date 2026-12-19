// على طريقي: واجهة المشاوير (طلب الراكب + طلبات الكابتن)
(function () {
  var TK = "ala_token", RK = "ala_role";
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function tok() { try { return localStorage.getItem(TK); } catch (e) { return null; } }
  function call(path, method, body) {
    var h = {};
    if (tok()) h.authorization = "Bearer " + tok();
    if (body) h["content-type"] = "application/json";
    return fetch(path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .catch(function () { throw new Error("مفيش اتصال بالسيرفر."); })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) {
          if (!res.ok) { var e = new Error(d.error || "حصل خطأ، جرّب تاني."); e.status = res.status; throw e; }
          return d;
        });
      });
  }

  var TYPES = { "اقتصادي": "economy", "VIP": "vip", "عائلي": "family", "سكوتر": "scooter" };
  var TYPE_LBL = { economy: "اقتصادي", vip: "VIP", family: "عائلي", scooter: "سكوتر" };

  var st = el("style");
  st.textContent =
    "#trip{position:fixed;inset:0;z-index:45;background:var(--bg);overflow:auto;padding-top:env(safe-area-inset-top,0px)}" +
    ".t-card{max-width:440px;min-height:100%;margin:auto;background:var(--card);color:var(--fg);box-shadow:0 0 0 1px var(--line);padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}" +
    ".t-top{background:var(--g);color:#fff;border-radius:0 0 28px 28px;padding:22px 16px 28px;text-align:center}" +
    ".t-brand{font-size:2rem;font-weight:800;line-height:1.2}" +
    ".t-sub{font-size:1.15rem;margin-top:4px}" +
    ".t-body{padding:18px}" +
    ".t-row{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid var(--line);padding:8px 0}" +
    ".t-row span:first-child{color:var(--mut);flex:none}" +
    ".t-row span:last-child{font-weight:600}" +
    ".t-who{background:var(--gl);border-radius:14px;padding:12px 14px;margin:14px 0}" +
    ".t-who b{display:block;font-size:1.1rem}" +
    ".t-btn{display:block;width:100%;text-align:center;text-decoration:none;font:inherit;font-weight:800;font-size:1.1rem;color:#fff;background:var(--g);border:0;border-radius:999px;padding:11px;cursor:pointer;margin-top:10px}" +
    ".t-btn.red{background:#d93025}" +
    ".t-btn.alt{background:var(--gl);color:var(--g)}" +
    ".t-btn:disabled{opacity:.55}" +
    ".t-btn:focus-visible{outline:3px solid var(--yel);outline-offset:2px}" +
    ".t-spin{width:34px;height:34px;border-radius:50%;border:4px solid var(--line);border-top-color:var(--g);margin:6px auto 12px;animation:tsp 1s linear infinite}" +
    "@keyframes tsp{to{transform:rotate(360deg)}}" +
    "@media (prefers-reduced-motion:reduce){.t-spin{animation:none}}" +
    ".t-job{border:1px solid var(--line);border-radius:12px;padding:6px 14px 12px;margin-bottom:10px}" +
    ".t-err{color:#d93025;min-height:1.4em;font-size:.92rem;margin:6px 0 0}" +
    ".t-note{color:var(--mut);font-size:.9rem;margin:10px 0 0;text-align:center}";

  st.textContent +=
    "#trip{background:#f2f7f4} .t-card{max-width:520px;background:#f2f7f4;padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}" +
    ".t-top{background:linear-gradient(135deg,#064d22,#087d32 62%,#0da640);padding:16px}" +
    ".t-brand{font-size:1.65rem;font-weight:900}.t-sub{font-size:1.12rem;font-weight:800}" +
    ".t-body{padding:12px;display:grid;gap:12px}" +
    ".t-progress{background:#fff;border-radius:22px;padding:14px 8px;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;text-align:center;box-shadow:0 4px 16px #1231}" +
    ".t-step{font-size:.8rem;font-weight:800;color:#68766d}.t-step i{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;margin:0 auto 6px;background:#dce4df;color:#fff;font-style:normal;font-size:21px}.t-step.done{color:#14251a}.t-step.done i{background:#079536}" +
    ".t-mapcard,.t-info,.t-who{background:#fff;border-radius:22px;padding:14px;box-shadow:0 4px 16px #1231}" +
    ".t-map{height:205px;border-radius:16px;background:linear-gradient(145deg,#7ac8ef 0 35%,#e8eee9 35% 100%);position:relative;overflow:hidden;margin-bottom:10px}" +
    ".t-map:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(25deg,transparent 0 18px,#fff9 19px 21px,transparent 22px 38px),repeating-linear-gradient(115deg,transparent 0 28px,#d2d9d2 29px 31px,transparent 32px 55px)}" +
    ".t-map:after{content:'';position:absolute;left:12%;right:12%;top:52%;height:7px;background:#078c35;border:2px solid white;border-radius:100%;transform:rotate(-12deg)}" +
    ".t-map-pin{position:absolute;z-index:2;background:#fff;border:3px solid #07963b;color:#087b32;border-radius:18px;padding:6px 8px;font-weight:900;font-size:.75rem;box-shadow:0 3px 10px #1233}.t-map-pin.start{left:7%;bottom:17%}.t-map-pin.end{right:6%;top:12%;border-color:#df2727;color:#c51e1e}.t-map-label{position:absolute;z-index:2;left:36%;top:43%;font-weight:900;text-shadow:0 1px white,1px 0 white}" +
    ".t-maplink{display:block;text-align:center;text-decoration:none;background:#f2faf4;border:1px solid #d4e9da;border-radius:14px;padding:10px;color:#08672d;font-weight:900}" +
    ".t-stats{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;gap:4px;margin-top:12px}.t-stat{border-left:1px solid #dce5df;padding:4px}.t-stat:last-child{border:0}.t-stat small{display:block;color:#607067;font-weight:700}.t-stat b{display:block;font-size:1.05rem;margin-top:4px}" +
    ".t-row{padding:9px 0}.t-who{margin:0}.t-who span{display:block;color:#536258;margin-top:4px}" +
    ".t-btn{background:linear-gradient(135deg,#079c36,#006b25);padding:13px;font-weight:900}.t-btn.red{background:#fff;color:#c91e25;border:2px solid #df2525;box-shadow:none}.t-btn.alt{background:#eff8f1;color:#087b32;border:1px solid #d7e8dc;box-shadow:none}" +
    "@media(max-width:370px){.t-map{height:175px}.t-step{font-size:.7rem}.t-stat b{font-size:.92rem}}";
  document.head.appendChild(st);

  function row(box, k, v) {
    var r = el("div", "t-row");
    r.appendChild(el("span", null, k));
    r.appendChild(el("span", null, v));
    box.appendChild(r);
  }
  function phoneLink(phone, label) {
    if (!/^\+?[0-9]{6,15}$/.test(phone || "")) return null;
    var a = el("a", "t-btn", label);
    a.href = "tel:" + phone;
    return a;
  }

  function navLink(lat, lng, label) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    var a = el("a", "t-btn alt", label);
    a.href = "https://www.google.com/maps/dir/?api=1&destination=" + lat + "," + lng + "&travelmode=driving";
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  // ===== شاشة رحلة الراكب =====
  var panel = el("div");
  panel.id = "trip";
  panel.hidden = true;
  panel.innerHTML =
    '<div class="t-card"><div class="t-top"><div class="t-brand">على طريقي</div><div class="t-sub" id="t-head"></div></div>' +
    '<div class="t-body" id="t-body" aria-live="polite"></div></div>';
  document.body.appendChild(panel);
  var tripId = null, timer = null;

  function stopPoll() { if (timer) { clearInterval(timer); timer = null; } }
  function closePanel() { stopPoll(); panel.hidden = true; tripId = null; }
  function refresh() {
    if (!tripId) return;
    call("/api/trips/" + tripId, "GET").then(function (d) { renderTrip(d.trip); })
      .catch(function (ex) { if (ex.status === 401 || ex.status === 404) closePanel(); });
  }

  var HEAD = { requested: "بندوّر لك على كابتن...", accepted: "الكابتن في الطريق ليك", ongoing: "الرحلة شغالة", completed: "وصلت بالسلامة ✅", cancelled: "الرحلة اتلغت" };

  function renderTrip(t) {
    tripId = t.id;
    panel.hidden = false;
    $("t-head").textContent = HEAD[t.status] || "رحلتك الحالية";
    var b = $("t-body");
    b.textContent = "";

    var progress = el("div", "t-progress");
    [
      ["✓", "تم تأكيد الطلب", t.status !== "requested"],
      ["🚗", "الكابتن في الطريق", t.status === "accepted" || t.status === "ongoing"],
      ["⚑", "الوصول للوجهة", t.status === "completed"]
    ].forEach(function (x) {
      var q = el("div", "t-step" + (x[2] ? " done" : ""));
      q.appendChild(el("i", null, x[0]));
      q.appendChild(el("span", null, x[1]));
      progress.appendChild(q);
    });
    b.appendChild(progress);

    var map = el("section", "t-mapcard");
    var visual = el("div", "t-map");
    visual.appendChild(el("span", "t-map-pin start", "نقطة الانطلاق"));
    visual.appendChild(el("span", "t-map-pin end", "الوجهة"));
    visual.appendChild(el("span", "t-map-label", "مسار توضيحي · الإسكندرية"));
    map.appendChild(visual);
    var destination = navLink(Number(t.dest_lat), Number(t.dest_lng), "📍 عرض المسار على Google Maps ↗");
    if (destination) map.appendChild(destination);
    var stats = el("div", "t-stats");
    [["المسافة", t.distance_km ? t.distance_km + " كم" : "—"],
     ["الوقت المتوقع", t.minutes ? t.minutes + " دقيقة" : "—"],
     ["قيمة الرحلة", t.price_egp + " جنيه"]].forEach(function (x) {
       var q = el("div", "t-stat");
       q.appendChild(el("small", null, x[0]));
       q.appendChild(el("b", null, x[1]));
       stats.appendChild(q);
    });
    map.appendChild(stats);
    b.appendChild(map);

    var details = el("section", "t-info");
    row(details, "نقطة الانطلاق", t.pickup_text || "غير محدد");
    row(details, "الوجهة", t.dest_text || "غير محدد");
    row(details, "نوع السيارة", TYPE_LBL[t.car_type] || t.car_type);
    b.appendChild(details);

    if (t.captain) {
      var w = el("section", "t-who");
      w.appendChild(el("b", null, "🚘 الكابتن: " + t.captain.full_name));
      w.appendChild(el("span", null, (t.captain.car_model || "") + " · " + (t.captain.car_plate || "")));
      if (t.captain.rating_avg) w.appendChild(el("span", null, "⭐ " + t.captain.rating_avg + (t.captain.rating_count ? " · " + t.captain.rating_count + " تقييم" : "")));
      b.appendChild(w);
      var call1 = phoneLink(t.captain.phone, "☎ الاتصال بالكابتن");
      if (call1) b.appendChild(call1);
    }

    var er = el("p", "t-err");
    er.setAttribute("role", "alert");
    if (t.status === "requested" || t.status === "accepted") {
      if (t.status === "requested") {
        b.insertBefore(el("div", "t-info t-note", "جاري البحث عن كابتن متاح. هنحدّث حالة الطلب تلقائيًا."), b.children[1]);
      }
      var cancel = el("button", "t-btn red", "إلغاء الرحلة ✕");
      cancel.type = "button";
      cancel.onclick = function () {
        cancel.disabled = true;
        call("/api/trips/" + t.id + "/cancel", "POST", {}).then(function (d) { renderTrip(d.trip); })
          .catch(function (ex) { er.textContent = ex.message; cancel.disabled = false; refresh(); });
      };
      b.appendChild(cancel);
      b.appendChild(er);
      if (!timer) timer = setInterval(refresh, 4000);
    } else if (t.status === "ongoing") {
      if (!timer) timer = setInterval(refresh, 4000);
    } else {
      stopPoll();
      var done = el("button", "t-btn", "تمام");
      done.type = "button";
      done.onclick = closePanel;
      b.appendChild(done);
    }
  }

  function requestTrip() {
    var car = document.querySelector('.car[aria-pressed="true"]');
    var type = car && TYPES[car.dataset.n];
    var msg = $("msg"), btn = $("book");
    if (!type) { msg.textContent = "اختار نوع السيارة الأول."; return; }
    btn.disabled = true;
    msg.textContent = "";
    call("/api/trips", "POST", { pickup_text: $("a").textContent.trim(), dest_text: $("b").textContent.trim(), car_type: type })
      .then(function (d) { renderTrip(d.trip); })
      .catch(function (ex) {
        if (ex.status === 409) { resumeActive(); return; }
        msg.textContent = ex.message;
      })
      .then(function () { btn.disabled = false; });
  }
  function resumeActive() {
    return call("/api/trips/active", "GET").then(function (d) { if (d.trip) renderTrip(d.trip); }).catch(function () {});
  }

  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest("#book")) {
      e.stopImmediatePropagation();
      e.preventDefault();
      requestTrip();
    }
  }, true);

  var rolePref = null;
  try { rolePref = localStorage.getItem(RK); } catch (e) {}
  if (tok() && rolePref !== "captain") resumeActive();

  // ===== طلبات الكابتن =====
  var capBody = $("c-body");

  function tripCard(box, o, active) {
    var c = el("div", "t-job");
    var inner = el("div");
    if (active) {
      row(inner, "الراكب", active.rider ? active.rider.full_name : "");
    } else if (o.rider_first) {
      row(inner, "الراكب", o.rider_first);
    }
    var t = active || o;
    row(inner, "من", t.pickup_text);
    row(inner, "إلى", t.dest_text);
    if (t.distance_km) row(inner, "المسافة", t.distance_km + " كم تقريبًا");
    row(inner, "النوع", (TYPE_LBL[t.car_type] || t.car_type) + " · " + t.price_egp + " ج.م");
    c.appendChild(inner);
    return c;
  }

  function loadCap(box) {
    return call("/api/captain/trips", "GET").then(function (d) { renderCap(box, d); });
  }

  function act(box, id, action, btn, err) {
    err.textContent = "";
    btn.disabled = true;
    call("/api/captain/trips/" + id + "/" + action, "POST", {})
      .then(function () { box._sig = null; return loadCap(box); })
      .catch(function (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        box._sig = null;
        loadCap(box).catch(function () {});
      });
  }

  function renderCap(box, d) {
    var sig = JSON.stringify(d);
    if (box._sig === sig) return;
    box._sig = sig;
    box.textContent = "";
    box.appendChild(el("h3", null, d.active ? "رحلتك الحالية" : "الطلبات المتاحة"));
    var err = el("p", "t-err");
    err.setAttribute("role", "alert");
    if (d.active) {
      var a = d.active;
      var card = tripCard(box, null, a);
      if (a.rider) {
        var pl = phoneLink(a.rider.phone, "اتصل بالراكب");
        if (pl) card.appendChild(pl);
      }
      var nav = a.status === "accepted"
        ? navLink(a.pickup_lat, a.pickup_lng, "اتجه لمكان الراكب")
        : navLink(a.dest_lat, a.dest_lng, "اتجه للوجهة");
      if (nav) card.appendChild(nav);
      if (a.status === "accepted") {
        var s = el("button", "t-btn", "بدأت الرحلة");
        s.type = "button";
        s.onclick = function () { act(box, a.id, "start", s, err); };
        var r = el("button", "t-btn alt", "تراجع عن الرحلة");
        r.type = "button";
        r.onclick = function () { act(box, a.id, "release", r, err); };
        card.appendChild(s);
        card.appendChild(r);
      } else {
        var f = el("button", "t-btn", "أنهيت الرحلة");
        f.type = "button";
        f.onclick = function () { act(box, a.id, "complete", f, err); };
        card.appendChild(f);
      }
      box.appendChild(card);
      box.appendChild(err);
      return;
    }
    if (!d.open.length) {
      box.appendChild(el("p", "c-note", "مفيش طلبات دلوقتي. القايمة بتتحدّث لوحدها."));
    }
    d.open.forEach(function (o) {
      var card = tripCard(box, o, null);
      var b = el("button", "t-btn", "قبول الرحلة");
      b.type = "button";
      b.onclick = function () { act(box, o.id, "accept", b, err); };
      card.appendChild(b);
      box.appendChild(card);
    });
    box.appendChild(err);
  }

  function mountCaptain() {
    if (!capBody.querySelector(".c-ban.ok") || capBody.querySelector("#c-trips")) return;
    var box = el("div");
    box.id = "c-trips";
    capBody.appendChild(box);
    (function tick() {
      if (!document.body.contains(box)) return;
      if (!$("cap").hidden) loadCap(box).catch(function () {});
      setTimeout(tick, 5000);
    })();
  }
  new MutationObserver(mountCaptain).observe(capBody, { childList: true });
})();
