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
  function tok() { return "cookie-session"; }
  function call(path, method, body) {
    var h = {};
    if (body) h["content-type"] = "application/json";
    return fetch(path, { credentials: "same-origin", method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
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
    ".t-resume-trip[hidden]{display:none!important}" +
    ".t-resume-trip:not([hidden]){animation:tResumeIn .22s ease-out}" +
    "@keyframes tResumeIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}" +
    ".t-spin{width:34px;height:34px;border-radius:50%;border:4px solid var(--line);border-top-color:var(--g);margin:6px auto 12px;animation:tsp 1s linear infinite}" +
    "@keyframes tsp{to{transform:rotate(360deg)}}" +
    "@media (prefers-reduced-motion:reduce){.t-spin{animation:none}}" +
    ".t-job{border:1px solid var(--line);border-radius:12px;padding:6px 14px 12px;margin-bottom:10px}" +
    ".t-err{color:#d93025;min-height:1.4em;font-size:.92rem;margin:6px 0 0}" +
    ".t-note{color:var(--mut);font-size:.9rem;margin:10px 0 0;text-align:center}" +
    ".t-map{height:260px;min-height:260px;border-radius:16px;overflow:hidden;margin:12px 0;border:1px solid var(--line)}" +
    ".t-candidate{background:var(--gl);border:1px solid var(--line);border-radius:16px;padding:12px;margin:12px 0}" +
    ".t-picker-title{font-size:1.35rem;font-weight:900;text-align:center;margin:16px 0 12px}" +
    ".t-option{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:10px;align-items:center;border:2px solid var(--line);border-radius:18px;padding:12px;margin:10px 0;background:var(--card);cursor:pointer}" +
    ".t-option.selected{border-color:var(--g);background:var(--gl);box-shadow:0 0 0 2px color-mix(in srgb,var(--g) 12%,transparent)}" +
    ".t-car-icon{width:58px;height:48px;display:grid;place-items:center;background:var(--gl);border-radius:14px;font-size:2rem}" +
    ".t-option-name{font-weight:850;font-size:1.02rem}.t-option-meta{color:var(--mut);font-size:.82rem;margin-top:4px;line-height:1.6}" +
    ".t-option-price{font-weight:900;white-space:nowrap;font-size:1rem}.t-option-check{color:var(--g);font-weight:900;font-size:1.2rem}" +
    ".t-picker-map{height:32vh;min-height:210px;max-height:310px;border-radius:0 0 24px 24px;overflow:hidden;margin:-18px -18px 12px}" +
    ".t-picker-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;background:linear-gradient(135deg,#f4faf6,#eaf5ee);border:1px solid var(--line);border-radius:18px;padding:12px 6px;margin:8px 0 14px}" +
    ".t-picker-stat{text-align:center;padding:2px 4px;min-width:0}.t-picker-stat+.t-picker-stat{border-right:1px solid #d4e4d9}.t-picker-stat b{display:block;font-size:1.05rem;color:var(--fg);white-space:nowrap}.t-picker-stat small{display:block;color:var(--mut);font-size:.78rem;margin-bottom:3px}" +
    ".t-picker-live{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:12px 0;color:var(--mut);font-size:.86rem}.t-picker-live strong{color:var(--g);background:var(--gl);border-radius:999px;padding:6px 10px;white-space:nowrap}" +
    ".t-picker-title{font-size:1.2rem;font-weight:900;text-align:right;margin:16px 0 10px}" +
    ".t-option{grid-template-columns:48px minmax(0,1fr) auto;gap:9px;padding:12px;margin:10px 0;min-height:104px;text-align:right;width:100%;color:var(--fg);font:inherit}" +
    ".t-option.selected{border-color:var(--g);background:linear-gradient(110deg,#f1faf4,#fff);box-shadow:0 0 0 2px rgba(8,124,50,.10)}" +
    ".t-option-avatar{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:#e2f2e7;color:#087c32;font-size:1.15rem;font-weight:900;border:2px solid #fff;box-shadow:0 2px 8px #1232}" +
    ".t-option-info{min-width:0}.t-option-top{display:flex;align-items:center;justify-content:space-between;gap:6px}.t-option-name{font-weight:900;font-size:1rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.t-option-price{font-weight:950;white-space:nowrap;font-size:1.05rem;color:var(--g)}" +
    ".t-option-meta{color:var(--mut);font-size:.78rem;margin-top:4px;line-height:1.55;overflow-wrap:anywhere}.t-option-class{display:inline-flex;align-items:center;background:#e7f5eb;color:#087c32;border-radius:999px;padding:3px 9px;font-size:.76rem;font-weight:850;margin-top:5px}" +
    ".t-option-select{width:22px;height:22px;border:2px solid #aab8af;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:13px;align-self:center;flex:none}.t-option.selected .t-option-select{background:var(--g);border-color:var(--g)}" +
    ".t-picker-footer{position:sticky;bottom:0;background:linear-gradient(180deg,rgba(255,255,255,.90),var(--card) 24%);padding:14px 0 calc(10px + env(safe-area-inset-bottom,0px));}" +
    ".t-picker-footer .t-btn{margin-top:0;box-shadow:0 6px 16px rgba(8,124,50,.2)}" +
    "@media(max-width:380px){.t-option{grid-template-columns:40px minmax(0,1fr) auto;padding:10px 8px;gap:7px}.t-option-avatar{width:38px;height:38px}.t-option-name{font-size:.92rem}.t-option-price{font-size:.95rem}.t-picker-stat b{font-size:.92rem}}" +
    ".t-live-card{background:linear-gradient(135deg,#f0faf3,#fff);border:1px solid #cfe5d5;border-radius:18px;padding:14px;margin:10px 0 12px;color:#173d25}" +
    ".t-live-top{display:flex;align-items:center;gap:12px}.t-live-icon{width:44px;height:44px;flex:none;border-radius:50%;display:grid;place-items:center;background:#d9f1e1;color:#087b35;font-size:22px;font-weight:900}.t-live-copy{display:flex;flex-direction:column;gap:4px;min-width:0}.t-live-copy b{font-size:1.04rem;font-weight:900}.t-live-copy span{font-size:.86rem;color:#567060;line-height:1.5}.t-live-route{border-top:1px solid #dcebe0;margin-top:12px;padding-top:10px;display:grid;gap:9px}.t-live-point{display:flex;align-items:center;gap:9px;font-size:.88rem;color:#263b2d;line-height:1.5}.t-live-point span{min-width:0;overflow-wrap:anywhere}.t-live-dot{width:11px;height:11px;border-radius:50%;flex:none;border:3px solid #087b35;background:#fff}.t-live-dot.destination{border-color:#d43a36}" +
    ".t-payment-overlay{position:fixed;inset:0;z-index:10001;background:rgba(8,24,14,.62);display:flex;align-items:center;justify-content:center;padding:22px}" +
    ".t-payment-dialog{width:min(430px,100%);background:#fff;color:#17251b;border-radius:26px;padding:28px 22px 22px;text-align:center;box-shadow:0 18px 60px #0005}" +
    ".t-payment-icon{width:62px;height:62px;border-radius:50%;background:#e6f5eb;color:#087b35;font-size:36px;font-weight:900;line-height:62px;margin:0 auto 12px}" +
    ".t-payment-title{font-size:21px;font-weight:900;margin-bottom:10px}" +
    ".t-payment-amount{font-size:clamp(34px,9vw,46px);font-weight:900;color:#087b35;direction:ltr;margin:8px 0 10px}" +
    ".t-payment-detail{font-size:19px;font-weight:800;line-height:1.7;margin-bottom:22px}" +
    ".t-payment-ok{width:100%;border:0;border-radius:16px;background:var(--g);color:#fff;padding:15px;font:900 19px inherit;cursor:pointer}" +
    ".t-is-picker .t-top{display:none}.t-is-picker .t-body{padding:0 18px 18px}.t-is-picker .t-row{display:none}";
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
  var resumeTripButton = el("button", "t-resume-trip", "↩ العودة إلى رحلتك الحالية");
  resumeTripButton.id = "t-resume-trip";
  resumeTripButton.type = "button";
  resumeTripButton.hidden = true;
  resumeTripButton.setAttribute("aria-label", "↩ العودة إلى رحلتك الحالية");
  resumeTripButton.style.cssText = "display:block;width:calc(100% - 24px);max-width:520px;margin:10px auto;padding:12px 16px;border:1px solid #b8e2c7;border-radius:14px;background:#e8f6ed;color:#087c32;font:inherit;font-weight:900;font-size:1rem;box-shadow:0 3px 12px #06451b18;cursor:pointer";
  var appHeader = document.querySelector("#app > header");
  if (appHeader) appHeader.insertBefore(resumeTripButton, appHeader.firstChild);
  else document.body.appendChild(resumeTripButton);
  var tripId = null, timer = null, paymentAcknowledgedTripId = null, panelMinimized = false;

  function stopPoll() { if (timer) { clearInterval(timer); timer = null; } }
  function closePanel() { stopPoll(); panel.hidden = true; resumeTripButton.hidden = true; tripId = null; panelMinimized = false; }
  function minimizePanel() {
    if (!tripId) return;
    panelMinimized = true;
    panel.hidden = true;
    resumeTripButton.hidden = false;
  }
  resumeTripButton.onclick = function () {
    panelMinimized = false;
    panel.hidden = false;
    resumeTripButton.hidden = true;
    refresh();
    if (tripId && !timer) timer = setInterval(function(){ if (document.hidden && ((window.__alaTick = (window.__alaTick||0) + 1) % 4)) return; refresh(); }, 4000);
  };
  function refresh() {
    if (!tripId) return;
    call("/api/trips/" + tripId, "GET").then(function (d) { renderTrip(d.trip); })
      .catch(function (ex) { if (ex.status === 401 || ex.status === 404) closePanel(); });
  }

  var HEAD = { requested: "بندوّر لك على كابتن...", accepted: "الكابتن في الطريق ليك", ongoing: "الرحلة شغالة", completed: "وصلت بالسلامة ✅", cancelled: "الرحلة اتلغت" };

  function renderTrip(t) {
    tripId = t.id;
    panel.hidden = panelMinimized;
    resumeTripButton.hidden = !panelMinimized;
    panel.classList.toggle("t-is-picker", t.status === "requested" && !t.rider_approved);
    $("t-head").textContent = (t.status === "accepted" && t.captain_arrived) ? "الكابتن وصل لمكانك" : (HEAD[t.status] || "");
    var b = $("t-body");
    b.textContent = "";
    if (t.status === "requested" || t.status === "accepted" || t.status === "ongoing") {
      var minimize = el("button", "t-btn alt", "تصغير الرحلة والعودة للطلب");
      minimize.type = "button";
      minimize.onclick = minimizePanel;
      b.appendChild(minimize);
    }
    if (t.status === "requested" && !t.rider_approved) {
      var pickerMap = el("div", "t-picker-map");
      b.appendChild(pickerMap);
      if (window.AlaTripMap) window.AlaTripMap.mount(pickerMap, t, {stage:"preview"});
      var optionsBox = el("div");
      optionsBox.appendChild(el("div", "t-spin"));
      optionsBox.appendChild(el("p", "t-picker-title", "جاري البحث عن كباتن متاحين"));
      b.appendChild(optionsBox);
      var pickerError = el("p", "t-err");
      b.appendChild(pickerError);
      var selectedCaptain = null;
      call("/api/trips/" + t.id + "/options", "GET").then(function(d) {
        optionsBox.textContent = "";
        var options = d.options || [];
        if (!options.length) {
          optionsBox.appendChild(el("p", "t-picker-title", "جاري البحث عن كباتن متاحين في نطاقك"));
          optionsBox.appendChild(el("p", "t-note", "القائمة بتتحدث تلقائيًا مع توافر الكباتن."));
          return;
        }
        var summary = el("div", "t-picker-summary");
        function stat(value, label) {
          var item = el("div", "t-picker-stat");
          item.appendChild(el("small", null, label));
          item.appendChild(el("b", null, value));
          summary.appendChild(item);
        }
        stat(String(options.length), "كابتن متاح");
        stat((t.minutes || "—") + (t.minutes ? " د" : ""), "الوقت المتوقع");
        stat((t.distance_km || "—") + (t.distance_km ? " كم" : ""), "مسافة الرحلة");
        optionsBox.appendChild(summary);
        var live = el("div", "t-picker-live");
        live.appendChild(el("span", null, "اختار الكابتن المناسب من المتاحين الآن"));
        live.appendChild(el("strong", null, "● متاحون الآن"));
        optionsBox.appendChild(live);
        optionsBox.appendChild(el("div", "t-picker-title", "اختيار الرحلة المناسبة"));
        var cards = [];
        var confirm;
        options.forEach(function(o, index) {
          var card = el("button", "t-option" + (index === 0 ? " selected" : ""));
          card.type = "button";
          card.setAttribute("aria-pressed", index === 0 ? "true" : "false");
          var avatarText = String(o.full_name || "ك").trim().charAt(0) || "ك";
          var avatar = el("div", "t-option-avatar", avatarText);
          var info = el("div", "t-option-info");
          var top = el("div", "t-option-top");
          top.appendChild(el("div", "t-option-name", o.full_name || "كابتن على طريقي"));
          top.appendChild(el("div", "t-option-price", Number(o.price_egp || 0).toLocaleString("ar-EG") + " ج.م"));
          info.appendChild(top);
          info.appendChild(el("div", "t-option-meta", "⭐ " + (o.rating_avg || "جديد") + " · " + (o.car_model || "سيارة") + " · لوحة " + (o.car_plate || "غير متاح")));
          info.appendChild(el("div", "t-option-meta", "يصل إليك خلال " + o.eta_minutes + " دقيقة · يبعد " + o.pickup_distance_km + " كم"));
          info.appendChild(el("span", "t-option-class", TYPE_LBL[o.car_class] || o.car_class));
          var check = el("span", "t-option-select", index === 0 ? "✓" : "");
          card.appendChild(avatar); card.appendChild(info); card.appendChild(check);
          card.onclick = function() {
            selectedCaptain = o;
            cards.forEach(function(c) {
              c.classList.remove("selected");
              c.setAttribute("aria-pressed", "false");
              var mark = c.querySelector(".t-option-select");
              if (mark) mark.textContent = "";
            });
            card.classList.add("selected");
            card.setAttribute("aria-pressed", "true");
            check.textContent = "✓";
            confirm.textContent = "تأكيد واختيار " + (o.full_name || "الكابتن");
          };
          cards.push(card); optionsBox.appendChild(card);
        });
        selectedCaptain = options[0];
        var footer = el("div", "t-picker-footer");
        confirm = el("button", "t-btn", "تأكيد واختيار " + (selectedCaptain.full_name || "الكابتن"));
        confirm.type = "button";
        confirm.onclick = function() {
          if (!selectedCaptain || confirm.disabled) return;
          confirm.disabled = true;
          pickerError.textContent = "جاري إرسال الطلب للكابتن المختار...";
          call("/api/trips/" + t.id + "/select", "POST", {captain_id:selectedCaptain.id})
            .then(function(result) { renderTrip(result.trip); })
            .catch(function(ex) { pickerError.textContent = ex.message; confirm.disabled = false; });
        };
        footer.appendChild(confirm); optionsBox.appendChild(footer);
      }).catch(function(ex) { optionsBox.textContent = ""; pickerError.textContent = ex.message; });
      if (!timer) timer = setInterval(function(){ if (document.hidden && ((window.__alaTick = (window.__alaTick||0) + 1) % 4)) return; refresh(); }, 7000);
    }
    if (t.status === "requested" && t.rider_approved) {
      b.appendChild(el("p", "t-note", "تم إرسال اختيارك للكابتن. في انتظار تأكيده..."));
    }
    if (t.status === "accepted" || t.status === "ongoing") {
      var liveCard = el("section", "t-live-card");
      var liveTop = el("div", "t-live-top");
      var liveIcon = el("span", "t-live-icon", t.status === "ongoing" ? "🚗" : (t.captain_arrived ? "✓" : "⌖"));
      var liveCopy = el("div", "t-live-copy");
      var liveTitle = t.status === "ongoing" ? "رحلتك بدأت" : (t.captain_arrived ? "الكابتن وصل لمكانك" : "الكابتن في الطريق إليك");
      var liveDesc = t.status === "ongoing" ? "تابع تحرك الكابتن حتى الوصول إلى وجهتك." : (t.captain_arrived ? "الكابتن بانتظارك لبدء الرحلة." : "تقدر تتابع موقع الكابتن مباشرة على الخريطة.");
      liveCopy.appendChild(el("b", null, liveTitle));
      liveCopy.appendChild(el("span", null, liveDesc));
      liveTop.appendChild(liveIcon);
      liveTop.appendChild(liveCopy);
      liveCard.appendChild(liveTop);
      var liveRoute = el("div", "t-live-route");
      var pickupPoint = el("div", "t-live-point");
      pickupPoint.appendChild(el("i", "t-live-dot pickup"));
      pickupPoint.appendChild(el("span", null, t.pickup_text || "موقع الانطلاق"));
      var destPoint = el("div", "t-live-point");
      destPoint.appendChild(el("i", "t-live-dot destination"));
      destPoint.appendChild(el("span", null, t.dest_text || "الوجهة"));
      liveRoute.appendChild(pickupPoint);
      liveRoute.appendChild(destPoint);
      liveCard.appendChild(liveRoute);
      var locationFreshness=el("p","t-note");
      var locationStamp=t.captain_location&&t.captain_location.location_updated_at;
      if(locationStamp){var stampMs=new Date(String(locationStamp).replace(" ","T")+"Z").getTime();var age=Date.now()-stampMs;locationFreshness.textContent=(!Number.isFinite(stampMs)||age>120000)?"تنبيه: موقع الكابتن لم يتم تحديثه مؤخرًا. قد لا يعكس مكانه الحالي.":"آخر تحديث لموقع الكابتن: "+Math.max(0,Math.floor(age/60000))+" دقيقة مضت.";}
      else locationFreshness.textContent="موقع الكابتن غير متاح حاليًا؛ سنحاول تحديثه تلقائيًا.";
      liveCard.appendChild(locationFreshness);
      var stageBar=el("div");stageBar.style.cssText="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:12px";
      [["accepted","الكابتن بالطريق"],["arrived","وصل"],["ongoing","بدأت"]].forEach(function(stage,i){var done=(i===0)||(i===1&&t.captain_arrived)||(i===2&&t.status==="ongoing");var cell=el("div",null,stage[1]);cell.style.cssText="text-align:center;font-size:.72rem;padding:7px 3px;border-radius:8px;background:"+(done?"#dff3e5":"var(--line)")+";color:"+(done?"#087b35":"var(--mut)")+";font-weight:800";stageBar.appendChild(cell);});liveCard.appendChild(stageBar);
      var sosNow=el("button","t-btn red","طلب مساعدة طارئة SOS");sosNow.type="button";sosNow.onclick=async function(){if(!confirm("تأكيد إرسال طلب مساعدة طارئ؟"))return;sosNow.disabled=true;sosNow.textContent="جاري إرسال البلاغ...";try{var coords=await new Promise(function(resolve){if(!navigator.geolocation)return resolve(null);navigator.geolocation.getCurrentPosition(function(pos){resolve(pos.coords)},function(){resolve(null)},{timeout:5000});});var result=await call("/api/rider/sos","POST",{lat:coords&&coords.latitude,lng:coords&&coords.longitude,message:"طلب مساعدة أثناء الرحلة النشطة"});sosNow.textContent="تم تسجيل البلاغ رقم "+(result.alert_id||"—");}catch(err){sosNow.textContent=err.message;sosNow.disabled=false;}};liveCard.appendChild(sosNow);
      var safetyShortcut = el("button", "t-btn alt", "مركز الأمان ومشاركة الرحلة"); safetyShortcut.type = "button";
      safetyShortcut.onclick = function(){ var safetyNav=document.getElementById("rider-account-nav"); if(safetyNav) safetyNav.click(); setTimeout(function(){var btn=document.getElementById("rf-safety");if(btn)btn.click();},80); };
      liveCard.appendChild(safetyShortcut);
      b.appendChild(liveCard);
      var mapBox = el("div", "t-map");
      b.appendChild(mapBox);
      if (window.AlaTripMap) window.AlaTripMap.mount(mapBox, t, {stage: t.status === "ongoing" ? "trip" : (t.captain_arrived ? "preview" : "pickup"), driverLocation: t.captain_location});
    }
    if (t.captain) {
      var c = t.captain;
      var profile = el("section", "t-captain-profile");
      profile.style.cssText = "border:1px solid var(--line);border-radius:18px;padding:14px;margin:12px 0;background:var(--card)";
      var summary = el("button", "t-captain-summary");
      summary.type = "button";
      summary.style.cssText = "display:flex;align-items:center;gap:12px;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:right;font:inherit;cursor:pointer";
      var avatar = el("div", "t-captain-avatar", (c.full_name || "ك").trim().charAt(0));
      avatar.style.cssText = "width:66px;height:66px;min-width:66px;border-radius:50%;display:grid;place-items:center;background:var(--gl);color:var(--g);font-size:25px;font-weight:900;overflow:hidden";
      var summaryInfo = el("div");
      summaryInfo.style.cssText = "flex:1;min-width:0";
      summaryInfo.appendChild(el("b", null, c.full_name || "كابتن على طريقي"));
      summaryInfo.appendChild(el("div", null, "⭐ " + (c.rating_avg || "جديد") + " · " + (c.rating_count || 0) + " تقييم"));
      summaryInfo.appendChild(el("small", null, (c.car_model || "السيارة") + " · لوحة " + (c.car_plate || "غير متاحة")));
      summary.appendChild(avatar); summary.appendChild(summaryInfo); summary.appendChild(el("b", null, "التفاصيل ⌄"));
      profile.appendChild(summary);
      var details = el("div", "t-captain-details");
      details.hidden = true;
      details.style.cssText = "border-top:1px solid var(--line);margin-top:12px;padding-top:12px;line-height:2";
      details.appendChild(el("div", null, "اسم الكابتن: " + (c.full_name || "غير متاح")));
      details.appendChild(el("div", null, "موديل السيارة: " + (c.car_model || "غير مسجل")));
      details.appendChild(el("div", null, "رقم اللوحة: " + (c.car_plate || "غير مسجل")));
      details.appendChild(el("div", null, "التقييم: " + (c.rating_avg || "لا يوجد تقييم بعد")));
      details.appendChild(el("div", null, "عدد التقييمات: " + (c.rating_count || 0)));
      var call1 = phoneLink(c.phone, "اتصل بالكابتن");
      if (call1) details.appendChild(call1);
      var photo = el("img");
      photo.alt = "الصورة الشخصية للكابتن";
      photo.style.cssText = "display:block;width:96px;height:96px;object-fit:cover;border-radius:50%;margin:10px auto";
      fetch("/api/trips/" + encodeURIComponent(t.id) + "/captain-photo", {credentials: "same-origin", headers:{}})
        .then(function(r){if(!r.ok) return null;return r.blob();})
        .then(function(blob){if(!blob || !/^image\/(jpeg|png|webp)$/.test(blob.type)) return;var u=URL.createObjectURL(blob);photo.onload=function(){URL.revokeObjectURL(u);};photo.src=u;avatar.textContent="";avatar.appendChild(photo.cloneNode());})
        .catch(function(){});
      details.appendChild(photo);
      summary.onclick = function(){details.hidden = !details.hidden;};
      profile.appendChild(details);
      b.appendChild(profile);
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
      if (!timer) timer = setInterval(function(){ if (document.hidden && ((window.__alaTick = (window.__alaTick||0) + 1) % 4)) return; refresh(); }, 4000);
    } else if (t.status === "ongoing") {
      if (!timer) timer = setInterval(function(){ if (document.hidden && ((window.__alaTick = (window.__alaTick||0) + 1) % 4)) return; refresh(); }, 4000);
    } else {
      stopPoll();
      if (t.status === "completed" && paymentAcknowledgedTripId !== t.id) {
        var overlay = el("div", "t-payment-overlay");
        var dialog = el("section", "t-payment-dialog");
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", "true");
        var icon = el("div", "t-payment-icon", "✓");
        var title = el("div", "t-payment-title", "تم إنهاء الرحلة بنجاح");
        var amount = el("div", "t-payment-amount", Number(t.price_egp || 0).toLocaleString("en-US", {minimumFractionDigits:2, maximumFractionDigits:2}) + " ج.م");
        var detail = el("div", "t-payment-detail", t.payment_method === "wallet" ? "تم خصم قيمة الرحلة من محفظتك." : "يرجى دفع المبلغ للسائق نقدًا");
        var done = el("button", "t-payment-ok", "موافق");
        done.type = "button";
        done.onclick = function () {
          paymentAcknowledgedTripId = t.id;
          overlay.remove();
          renderTrip(t);
        };
        dialog.appendChild(icon); dialog.appendChild(title); dialog.appendChild(amount); dialog.appendChild(detail); dialog.appendChild(done);
        overlay.appendChild(dialog);
        b.appendChild(overlay);
        done.focus();
      } else {
        var done = el("button", "t-btn", "العودة للرئيسية");
        done.type = "button";
        done.onclick = closePanel;
        b.appendChild(done);
      }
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
      dest_lat: detail.dest.lat, dest_lng: detail.dest.lng,
      payment_method: (document.getElementById("payment-method") || {}).value || "cash",
      car_type: window.AlaSelectedCarClass || "economy"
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
  // استعادة حالة الرحلة بعد التنقل أو الرجوع للتبويب، دون الاعتماد على بقاء نافذة التتبع مفتوحة.
  var activeRecoveryBusy = false;
  function recoverActiveTrip() {
    if (!tok() || rolePref === "captain" || activeRecoveryBusy || document.visibilityState === "hidden") return;
    activeRecoveryBusy = true;
    call("/api/trips/active", "GET").then(function(d){ if(d.trip && (!tripId || tripId !== d.trip.id)) renderTrip(d.trip); })
      .catch(function(){}) .then(function(){activeRecoveryBusy=false;});
  }
  setInterval(recoverActiveTrip, 15000);
  document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") recoverActiveTrip(); });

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
