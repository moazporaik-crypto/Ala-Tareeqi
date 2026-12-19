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
    ".t-note{color:var(--mut);font-size:.9rem;margin:10px 0 0;text-align:center}" +
    ".t-map{height:260px;min-height:260px;border-radius:16px;overflow:hidden;margin:12px 0;border:1px solid var(--line)}" +
    ".t-candidate{background:var(--gl);border:1px solid var(--line);border-radius:16px;padding:12px;margin:12px 0}";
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
    if (typeof lat !== "number" || typeof lng !== "number") return null;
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
    $("t-head").textContent = (t.status === "accepted" && t.captain_arrived) ? "الكابتن وصل لمكانك" : (HEAD[t.status] || "");
    var b = $("t-body");
    b.textContent = "";
    if (t.status === "requested" && !t.candidate) {
      b.appendChild(el("div", "t-spin"));
      b.appendChild(el("p", "t-note", "جاري البحث عن أقرب كابتن متاح..."));
    }
    row(b, "من", t.pickup_text);
    row(b, "إلى", t.dest_text);
    if (t.status !== "requested" || t.dispatching) {
      row(b, "السيارة", TYPE_LBL[t.car_type] || t.car_type);
      row(b, "السعر التقديري", t.price_egp + " ج.م");
    } else {
      row(b, "حالة الطلب", "بنبحث عن أقرب كابتن متاح");
    }
    if (t.distance_km) row(b, "مسافة الرحلة", t.distance_km + " كم تقريبًا");
    if (t.candidate && t.status === "requested" && !t.rider_approved) {
      var candidateBox = el("div", "t-candidate");
      candidateBox.appendChild(el("b", null, "أقرب كابتن متاح لك"));
      row(candidateBox, "الكابتن", t.candidate.full_name || "كابتن على طريقي");
      row(candidateBox, "السيارة", (TYPE_LBL[t.candidate.car_class] || t.candidate.car_class || "") + " · " + (t.candidate.car_model || ""));
      row(candidateBox, "رقم اللوحة", t.candidate.car_plate || "غير متاح");
      row(candidateBox, "التقييم", t.candidate.rating_avg ? "⭐ " + t.candidate.rating_avg : "لا توجد تقييمات بعد");
      row(candidateBox, "السعر", t.price_egp + " ج.م");
      var yes = el("button", "t-btn", "موافق على الكابتن ده");
      yes.type = "button";
      yes.onclick = function () { yes.disabled = true; call("/api/trips/" + t.id + "/candidate", "POST", {decision:"approve"}).then(function(d){renderTrip(d.trip);}).catch(function(ex){er.textContent=ex.message;yes.disabled=false;}); };
      var no = el("button", "t-btn alt", "اختار كابتن تاني");
      no.type = "button";
      no.onclick = function () { no.disabled = true; call("/api/trips/" + t.id + "/candidate", "POST", {decision:"reject"}).then(function(d){renderTrip(d.trip);}).catch(function(ex){er.textContent=ex.message;no.disabled=false;}); };
      candidateBox.appendChild(yes); candidateBox.appendChild(no);
      b.appendChild(candidateBox);
    } else if (t.status === "requested" && t.rider_approved) {
      b.appendChild(el("p", "t-note", "تم اختيار الكابتن. في انتظار تأكيده للرحلة..."));
    }
    if (t.status === "accepted" || t.status === "ongoing" || (t.status === "requested" && t.candidate)) {
      var mapBox = el("div", "t-map");
      b.appendChild(mapBox);
      if (window.AlaTripMap) window.AlaTripMap.mount(mapBox, t, {stage: t.status === "ongoing" ? "trip" : (t.captain_arrived ? "preview" : "pickup"), driverLocation: t.candidate ? {captain_lat:t.candidate.captain_lat,captain_lng:t.candidate.captain_lng} : t.captain_location});
    }
    if (t.captain) {
      var w = el("div", "t-who");
      w.appendChild(el("b", null, "الكابتن: " + t.captain.full_name));
      w.appendChild(el("span", null, (t.captain.car_model || "") + " · " + (t.captain.car_plate || "")));
      b.appendChild(w);
      var call1 = phoneLink(t.captain.phone, "اتصل بالكابتن");
      if (call1) b.appendChild(call1);
    }
    var er = el("p", "t-err");
    er.setAttribute("role", "alert");
    if (t.status === "requested" || t.status === "accepted") {
      if (t.status === "requested") b.appendChild(el("p", "t-note", "الطلب بيفضل شغال 30 دقيقة. لو مفيش كابتن ظهر تقدر تلغيه."));
      var cancel = el("button", "t-btn red", "إلغاء الرحلة");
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
    var msg = $("msg"), btn = $("book");
    // الإحداثيات والنصوص تؤخذ من آخر اختيار على الخريطة، دون اختيار فئة سيارة.
    var detail = window.AlaMapState;
    if (!detail || !detail.pickup || !detail.dest) {
      msg.textContent = "حدد مكان الانطلاق والوجهة على الخريطة أولاً."; return;
    }
    btn.disabled = true;
    msg.textContent = "جاري إرسال الطلب والبحث عن أقرب كابتن...";
    call("/api/trips", "POST", {
      pickup_text: detail.pickup.text, dest_text: detail.dest.text,
      pickup_lat: detail.pickup.lat, pickup_lng: detail.pickup.lng,
      dest_lat: detail.dest.lat, dest_lng: detail.dest.lng
    }).then(function (d) { msg.textContent = ""; renderTrip(d.trip); })
      .catch(function (ex) {
        if (ex.status === 409) { resumeActive(); return; }
        msg.textContent = ex.message;
      }).then(function () { btn.disabled = false; });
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
    var mapBox = el("div", "t-map");
    inner.appendChild(mapBox);
    if (window.AlaTripMap) window.AlaTripMap.mount(mapBox, t, {stage: active ? (t.status === "accepted" ? "pickup" : "trip") : "preview", driverLocation: t.captain_location});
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
      if (a.status === "accepted" && !a.captain_arrived) {
        var arrived = el("button", "t-btn", "وصلت إلى الراكب");
        arrived.type = "button";
        arrived.onclick = function () { act(box, a.id, "arrive", arrived, err); };
        var r = el("button", "t-btn alt", "تراجع عن الرحلة");
        r.type = "button";
        r.onclick = function () { act(box, a.id, "release", r, err); };
        card.appendChild(arrived); card.appendChild(r);
      } else if (a.status === "accepted" && a.captain_arrived) {
        var s = el("button", "t-btn", "بدء الرحلة إلى الوجهة");
        s.type = "button";
        s.onclick = function () { act(box, a.id, "start", s, err); };
        card.appendChild(s);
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
