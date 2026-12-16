// على طريقي: حالة الكابتن (متاح / مش متاح) + تقييم الكابتن بعد الرحلة
(function () {
  var TK = "ala_token";
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function tok() { try { return localStorage.getItem(TK); } catch (e) { return null; } }

  var _fetch = window.fetch.bind(window);
  var lastTrip = null, capState = null;

  function api(path, method, body) {
    var h = { authorization: "Bearer " + tok() };
    if (body) h["content-type"] = "application/json";
    return window.fetch(path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .catch(function () { throw new Error("مفيش اتصال بالسيرفر."); })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) {
          if (!res.ok) throw new Error(d.error || "حصل خطأ، جرّب تاني.");
          return d;
        });
      });
  }

  // بنراقب ردود السيرفر (من غير ما نغيّرها) عشان نعرف آخر رحلة وحالة الكابتن
  window.fetch = function (input, init) {
    var u = typeof input === "string" ? input : input && input.url;
    var p = _fetch(input, init);
    if (typeof u === "string" && /^\/api\/(trips|captain\/trips)/.test(u)) {
      p.then(function (res) {
        if (!res.ok) return;
        res.clone().json().then(function (d) {
          if (d && d.trip) { lastTrip = d.trip; setTimeout(tryRate, 0); }
          if (u === "/api/captain/trips" && d && typeof d.online === "boolean") { capState = d; paintCard(); }
          if (u === "/api/captain/trips/online" && d && typeof d.online === "boolean") { capState = Object.assign({}, capState, { online: d.online }); paintCard(); }
        }).catch(function () {});
      }).catch(function () {});
    }
    return p;
  };

  var st = el("style");
  st.textContent =
    ".x-hidden{display:none!important}" +
    ".x-card{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:0 0 12px}" +
    ".x-dot{flex:none;width:12px;height:12px;border-radius:50%;background:var(--mut)}.x-dot.on{background:var(--g)}" +
    ".x-txt{flex:1;line-height:1.3}.x-txt b{display:block}.x-txt small{color:var(--mut)}" +
    ".x-sw{flex:none;position:relative;width:54px;height:30px;border-radius:999px;border:0;background:var(--line);cursor:pointer;padding:0}" +
    ".x-sw span{position:absolute;top:3px;right:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0004;transition:transform .15s}" +
    ".x-sw.on{background:var(--g)}.x-sw.on span{transform:translateX(-24px)}.x-sw:disabled{opacity:.6}" +
    ".x-sw:focus-visible,.x-star:focus-visible{outline:3px solid var(--yel);outline-offset:2px}" +
    "@media (prefers-reduced-motion:reduce){.x-sw span{transition:none}}" +
    ".x-rate{border:1px solid var(--line);border-radius:14px;padding:12px;margin-top:14px;text-align:center}" +
    ".x-stars{display:flex;gap:4px;justify-content:center;margin:8px 0}" +
    ".x-star{font-size:2.2rem;line-height:1;background:none;border:0;cursor:pointer;color:var(--line);padding:0 2px}.x-star.on{color:#f5b301}" +
    ".x-ro{font-size:1.6rem;color:#f5b301;letter-spacing:3px}" +
    ".x-rate input{display:block;width:100%;font:inherit;color:var(--fg);background:var(--bg);border:2px solid transparent;border-radius:10px;padding:10px;margin-top:6px}" +
    ".x-rate input:focus{outline:none;border-color:var(--g)}" +
    ".x-err{color:#d93025;min-height:1.3em;font-size:.9rem;margin:6px 0 0}.x-rt{margin-top:2px;font-size:.92rem}";
  document.head.appendChild(st);

  // ===== الكابتن: متاح / مش متاح =====
  var capBody = $("c-body");

  function paintCard() {
    var sw = $("x-sw");
    if (!sw || !capState) return;
    var on = !!capState.online, r = capState.rating;
    var rt = r && r.count > 0 ? "تقييمك ⭐ " + r.avg + " (" + r.count + ")" : "لسه معندكش تقييمات";
    $("x-dot").className = "x-dot" + (on ? " on" : "");
    $("x-state").textContent = on ? "أنت متاح لاستقبال الطلبات" : "أنت مش متاح دلوقتي";
    $("x-sub").textContent = on ? rt : "فعّل الزرار عشان تظهرلك الطلبات · " + rt;
    sw.className = "x-sw" + (on ? " on" : "");
    sw.setAttribute("aria-checked", String(on));
    var box = $("c-trips");
    if (box) box.classList.toggle("x-hidden", !on && !capState.active);
  }

  function mountCard() {
    var trips = capBody.querySelector("#c-trips");
    if (!trips || capBody.querySelector("#c-online")) return;
    var card = el("div", "x-card");
    card.id = "c-online";
    card.innerHTML =
      '<span class="x-dot" id="x-dot"></span><div class="x-txt"><b id="x-state">جاري التحميل...</b><small id="x-sub"></small></div>' +
      '<button class="x-sw" id="x-sw" type="button" role="switch" aria-checked="false" aria-label="متاح لاستقبال الطلبات"><span></span></button>';
    capBody.insertBefore(card, trips);
    $("x-sw").addEventListener("click", function () {
      var sw = $("x-sw"), want = !(capState && capState.online);
      sw.disabled = true;
      api("/api/captain/trips/online", "POST", { online: want })
        .catch(function (ex) { $("x-sub").textContent = ex.message; })
        .then(function () { sw.disabled = false; });
    });
    paintCard();
  }
  new MutationObserver(mountCard).observe(capBody, { childList: true });

  // ===== الراكب: تقييم الكابتن =====
  function decorateWho() {
    var t = lastTrip;
    var who = document.querySelector("#t-body .t-who");
    if (!t || !t.captain || !who || who.querySelector(".x-rt")) return;
    if (t.captain.rating_count > 0) who.appendChild(el("div", "x-rt", "⭐ " + t.captain.rating_avg + " (" + t.captain.rating_count + " تقييم)"));
  }

  function tryRate() {
    var panel = $("trip"), body = $("t-body"), head = $("t-head");
    if (!panel || panel.hidden || !body || !lastTrip) return;
    decorateWho();
    var t = lastTrip;
    if (t.status !== "completed" || t.role !== "rider") return;
    if (!head || head.textContent.indexOf("وصلت") !== 0) return;
    if (body.querySelector("#x-rate")) return;

    var box = el("div", "x-rate");
    box.id = "x-rate";
    var done = body.querySelector(".t-btn:last-child");
    if (done) body.insertBefore(box, done); else body.appendChild(box);

    if (t.rating) {
      box.appendChild(el("b", null, "تقييمك للكابتن"));
      box.appendChild(el("div", "x-ro", "★".repeat(t.rating) + "☆".repeat(5 - t.rating)));
      return;
    }
    box.appendChild(el("b", null, "قيّم الكابتن"));
    var stars = el("div", "x-stars"), btns = [], val = 0;
    var cm = el("input");
    cm.placeholder = "تعليق (اختياري)";
    cm.maxLength = 200;
    cm.setAttribute("aria-label", "تعليق");
    var er = el("p", "x-err");
    er.setAttribute("role", "alert");
    var send = el("button", "t-btn", "ابعت التقييم");
    send.type = "button";
    send.disabled = true;
    for (var i = 1; i <= 5; i++) (function (n) {
      var b = el("button", "x-star", "★");
      b.type = "button";
      b.setAttribute("aria-label", n + " نجوم");
      b.addEventListener("click", function () {
        val = n;
        btns.forEach(function (x, j) { x.classList.toggle("on", j < n); });
        send.disabled = false;
      });
      btns.push(b);
      stars.appendChild(b);
    })(i);
    send.addEventListener("click", function () {
      send.disabled = true;
      er.textContent = "";
      api("/api/trips/" + t.id + "/rate", "POST", { rating: val, comment: cm.value.trim() })
        .then(function () { box.textContent = ""; box.appendChild(el("b", null, "شكرًا لتقييمك 🙏")); })
        .catch(function (ex) { er.textContent = ex.message; send.disabled = false; });
    });
    box.appendChild(stars);
    box.appendChild(cm);
    box.appendChild(er);
    box.appendChild(send);
  }
  new MutationObserver(tryRate).observe($("t-body"), { childList: true });
})();
