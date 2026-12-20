// على طريقي: الحساب (تسجيل ودخول) + وضع الراكب + تسجيل الكابتن ورفع المستندات
(function () {
  var TK = "ala_token", RK = "ala_role";
  var mode = "login", current = null, pending = null;

  function lsGet(k) { return k === RK ? (function(){ try { return localStorage.getItem(k); } catch(e) { return null; } })() : null; }
  function lsSet(k, v) { if (k === RK) { try { localStorage.setItem(k, v); } catch (e) {} } }
  function lsDel(k) { if (k === RK) { try { localStorage.removeItem(k); } catch (e) {} } }
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // ===== الستايل =====
  var rules = [
    [".a-card", "max-width:440px;min-height:100%;margin:auto;background:var(--card);box-shadow:0 0 0 1px var(--line);padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))"],
    [".a-top", "background:var(--g);color:#fff;border-radius:0 0 28px 28px;padding:14px 16px 26px;text-align:center"],
    [".a-back", "display:block;background:none;border:0;color:#fff;font:inherit;font-weight:600;cursor:pointer;padding:4px 0"],
    [".a-brand", "font-size:2rem;font-weight:800;line-height:1.2"],
    [".c-sub", "font-size:.95rem;opacity:.9"],
    [".a-body", "padding:18px"],
    [".a-tabs", "display:flex;background:var(--bg);border-radius:12px;padding:4px;margin-bottom:14px"],
    [".a-tabs button", "flex:1;font:inherit;font-weight:600;color:var(--fg);background:none;border:0;border-radius:9px;padding:10px;cursor:pointer"],
    [".a-tabs button[aria-selected=true]", "background:var(--card);color:var(--g);box-shadow:0 1px 4px #0002"],
    ["label", "display:block;font-weight:600;font-size:.92rem;margin:10px 0 0"],
    ["input:not([type=radio])", "display:block;width:100%;margin-top:4px;font:inherit;font-size:1rem;color:var(--fg);background:var(--bg);border:2px solid transparent;border-radius:10px;padding:12px"],
    ["input:focus", "outline:none;border-color:var(--g)"],
    [".a-err", "color:#d93025;min-height:1.5em;font-size:.92rem;margin:10px 0 0"],
    [".a-go", "display:block;width:100%;font:inherit;font-weight:800;font-size:1.2rem;color:#fff;background:var(--g);border:0;border-radius:999px;padding:12px;cursor:pointer;margin:8px 0 0"],
    [".a-go:disabled", "opacity:.55"],
    [".a-alt", "background:var(--gl);color:var(--g)"],
    [".a-go:focus-visible", "outline:3px solid var(--yel);outline-offset:2px"],
    [".a-back:focus-visible", "outline:3px solid var(--yel);outline-offset:2px"],
    [".a-who", "font-size:1.2rem;font-weight:800;margin:6px 0 2px"],
    [".a-sub", "color:var(--mut);margin:0 0 14px"],
    [".a-out", "width:100%;font:inherit;font-weight:800;color:#d93025;background:none;border:2px solid #d93025;border-radius:999px;padding:11px;cursor:pointer;margin-top:14px"],
    [".c-ban", "background:var(--bg);border-right:5px solid var(--g);border-radius:10px;padding:10px 14px;margin-bottom:14px"],
    [".c-ban b", "display:block"],
    [".c-ban.err", "border-right-color:#d93025"],
    [".c-ban.info", "border-right-color:#1e88e5"],
    [".c-car", "display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-bottom:10px"],
    [".c-car span", "flex:1;font-weight:600"],
    [".c-link", "font:inherit;font-weight:800;color:var(--g);background:none;border:0;cursor:pointer;text-decoration:underline"],
    [".c-note", "color:var(--mut);font-size:.88rem;margin:0 0 10px"],
    ["h3", "font-size:1.05rem;margin:14px 0 8px"],
    [".c-row", "display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin-bottom:8px"],
    [".c-ico", "width:28px;height:28px;border-radius:50%;display:grid;place-items:center;border:2px solid var(--line);color:var(--mut);flex:none;font-weight:800"],
    [".c-ico.done", "background:var(--g);border-color:var(--g);color:#fff"],
    [".c-lbl", "flex:1;font-weight:600"],
    [".c-up", "margin:0;font-weight:800;color:var(--g);background:var(--gl);border-radius:999px;padding:7px 16px;cursor:pointer;white-space:nowrap"],
    [".c-up.busy", "opacity:.6;pointer-events:none"],
    [".c-fs", "border:0;padding:0;margin:12px 0 0"],
    [".c-fs legend", "font-weight:600;font-size:.92rem;padding:0"],
    [".c-radio", "display:flex;align-items:center;gap:8px;font-weight:400;font-size:1rem;margin:8px 0"],
    [".c-radio input", "width:20px;height:20px;accent-color:var(--g);margin:0"]
  ];
  var css = "#auth,#cap{position:fixed;inset:0;background:var(--bg);overflow:auto;padding-top:env(safe-area-inset-top,0px)}#auth{z-index:50}#cap{z-index:40}" +
    rules.map(function (r) { return "#auth " + r[0] + ",#cap " + r[0] + "{" + r[1] + "}"; }).join("");
  var st = el("style");
  st.textContent = css;
  document.head.appendChild(st);

  // ===== شاشة الحساب =====
  var box = el("div");
  box.id = "auth";
  box.hidden = true;
  box.innerHTML =
    '<div class="a-card" role="dialog" aria-modal="true" aria-label="الحساب">' +
    '<div class="a-top"><button class="a-back" id="a-back" type="button">رجوع ←</button><div class="a-brand">على طريقي</div></div>' +
    '<div class="a-body">' +
    '<div id="a-forms"><div class="a-tabs" role="tablist">' +
    '<button type="button" role="tab" id="t-login" aria-selected="true">دخول</button>' +
    '<button type="button" role="tab" id="t-reg" aria-selected="false">حساب جديد</button></div>' +
    '<form id="a-form" novalidate>' +
    '<label class="a-reg" hidden>الاسم بالكامل<input id="f-name" autocomplete="name"></label>' +
    '<label class="a-reg" hidden>رقم الموبايل<input id="f-phone" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx"></label>' +
    '<label class="a-reg" hidden>تأكيد الباسورد<input id="f-pass-confirm" type="password" autocomplete="new-password" placeholder="اكتب الباسورد مرة تانية"></label>' +
    '<label>اليوزر<input id="f-user" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="حروف إنجليزي وأرقام"></label>' +
    '<label>الباسورد<input id="f-pass" type="password" autocomplete="current-password" placeholder="8 حروف على الأقل"></label>' +
    '<p class="a-err" id="a-err" role="alert"></p>' +
    '<button class="a-go" id="a-submit" type="submit">دخول</button></form></div>' +
    '<div id="a-account" hidden><p class="a-who" id="a-who"></p><p class="a-sub" id="a-sub"></p>' +
    '<button class="a-go" id="a-rider" type="button">وضع الراكب</button>' +
    '<button class="a-go a-alt" id="a-cap" type="button">وضع الكابتن</button>' +
    '<button class="a-out" id="a-out" type="button">تسجيل الخروج</button></div>' +
    "</div></div>";
  document.body.appendChild(box);

  // ===== شاشة الكابتن =====
  var cap = el("div");
  cap.id = "cap";
  cap.hidden = true;
  cap.innerHTML =
    '<div class="a-card"><div class="a-top"><button class="a-back" id="c-menu" type="button">الحساب ⋮</button>' +
    '<button class="a-back" id="c-rider" type="button">العودة لوضع الراكب ←</button>' +
    '<div class="a-brand">على طريقي</div><div class="c-sub">تسجيل كابتن</div></div>' +
    '<div class="a-body" id="c-body" aria-live="polite"></div></div>';
  document.body.appendChild(cap);
  var body = $("c-body");

  var regRows = box.querySelectorAll(".a-reg");
  function setMode(m) {
    mode = m;
    var reg = m === "reg";
    $("t-login").setAttribute("aria-selected", String(!reg));
    $("t-reg").setAttribute("aria-selected", String(reg));
    regRows.forEach(function (r) { r.hidden = !reg; });
    $("a-submit").textContent = reg ? "إنشاء الحساب" : "دخول";
    $("f-pass").setAttribute("autocomplete", reg ? "new-password" : "current-password");
    if ($("f-pass-confirm")) $("f-pass-confirm").closest("label").hidden = !reg;
    $("a-err").textContent = "";
  }

  function openAuth(view) {
    $("a-forms").hidden = view === "account";
    $("a-account").hidden = view !== "account";
    if (view === "account" && current) {
      $("a-who").textContent = current.full_name;
      $("a-sub").textContent = "@" + current.username + " · " + current.phone;
    } else {
      setMode("login");
    }
    box.hidden = false;
    var first = view === "account" ? $("a-rider") : $("f-user");
    if (first) first.focus();
  }
  function closeAuth() { box.hidden = true; }

  function showMode(role) {
    lsSet(RK, role);
    $("welcome").hidden = true;
    $("app").hidden = role !== "rider";
    cap.hidden = role !== "captain";
    window.scrollTo(0, 0);
    if (role === "rider") {
      var msg = $("msg");
      if (msg && current) msg.textContent = "أهلًا " + current.full_name;
    } else {
      loadCaptain();
    }
  }

  async function doLogout() {
    try {
      var logoutResponse = await fetch("/api/logout", { credentials: "same-origin", method: "POST" });
      if (!logoutResponse.ok) throw new Error("تعذر إنهاء الجلسة. تحقق من الاتصال وحاول مرة أخرى.");
    } catch (e) {
      alert(e.message || "تعذر الاتصال بالسيرفر؛ لم يتم تأكيد تسجيل الخروج.");
      return;
    }
    lsDel(TK);
    lsDel(RK);
    current = null;
    pending = null;
    closeAuth();
    $("app").hidden = true;
    cap.hidden = true;
    $("welcome").hidden = false;
    window.scrollTo(0, 0);
  }

  function call(path, method, jsonBody, raw) {
    var headers = {};
    var payload;
    if (raw) { payload = raw; headers["content-type"] = raw.type || "image/jpeg"; }
    else if (jsonBody) { payload = JSON.stringify(jsonBody); headers["content-type"] = "application/json"; }
    return fetch(path, { credentials: "same-origin", method: method, headers: headers, body: payload })
      .catch(function () { throw new Error("مفيش اتصال بالسيرفر. جرّب تاني."); })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) {
            var er = new Error(data.error || "حصل خطأ، جرّب تاني.");
            er.status = res.status;
            throw er;
          }
          return data;
        });
      });
  }

  $("t-login").addEventListener("click", function () { setMode("login"); });
  $("t-reg").addEventListener("click", function () { setMode("reg"); });
  $("a-back").addEventListener("click", closeAuth);
  $("a-rider").addEventListener("click", function () { closeAuth(); showMode("rider"); });
  $("a-cap").addEventListener("click", function () { closeAuth(); showMode("captain"); });
  $("a-out").addEventListener("click", doLogout);
  $("c-menu").addEventListener("click", function () { openAuth("account"); });
  $("c-rider").addEventListener("click", function () { closeAuth(); showMode("rider"); });

  function normalizeDigits(value) {
    return String(value || "").replace(/[٠-٩۰-۹]/g, function (digit) {
      var code = digit.charCodeAt(0);
      return String(code >= 0x06F0 ? code - 0x06F0 : code - 0x0660);
    });
  }

  $("a-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("a-err");
    err.textContent = "";
    var u = $("f-user").value.trim().toLowerCase();
    var p = $("f-pass").value;
    if (!u || !p) { err.textContent = "اكتب اليوزر والباسورد."; return; }
    var b = { username: u, password: p };
    if (mode === "reg") {
      b.full_name = $("f-name").value.trim().replace(/\s+/g, " ");
      b.phone = normalizeDigits($("f-phone").value).replace(/[\s()-]/g, "");
      b.confirm_password = $("f-pass-confirm").value;
      if (b.full_name.length < 2 || b.full_name.length > 80) {
        err.textContent = "اكتب الاسم بالكامل (من حرفين إلى 80 حرفًا).";
        return;
      }
      if (p.length < 8 || p.length > 128) {
        err.textContent = "الباسورد لازم يكون من 8 إلى 128 حرفًا.";
        return;
      }
      if (p !== b.confirm_password) {
        err.textContent = "تأكيد كلمة المرور غير مطابق.";
        return;
      }
      if (!/^01[0-9]{9}$/.test(b.phone)) {
        err.textContent = "رقم الموبايل لازم يكون مصري من 11 رقم.";
        return;
      }
    }
    var btn = $("a-submit");
    btn.disabled = true;
    call(mode === "reg" ? "/api/register" : "/api/login", "POST", b)
      .then(function (d) {
        
        current = d.user;
        $("f-pass").value = "";
        if ($("f-pass-confirm")) $("f-pass-confirm").value = "";
        var role = pending || "rider";
        pending = null;
        closeAuth();
        showMode(role);
      })
      .catch(function (ex) { err.textContent = ex.message; })
      .then(function () { btn.disabled = false; });
  });

  // ===== الكابتن =====
  var ORDER = ["photo", "id_card", "driver_license", "car_license", "car_front", "car_back", "car_interior", "criminal_record"];
  var LBL = {
    photo: "صورة شخصية واضحة", id_card: "بطاقة الرقم القومي", driver_license: "رخصة القيادة",
    car_license: "رخصة السيارة", car_front: "السيارة من الأمام", car_back: "السيارة من الخلف",
    car_interior: "السيارة من الداخل", criminal_record: "صورة الفيش الجنائي"
  };
  var cs = null, capErr = null;

  function banner(kind, title, text) {
    var b = el("div", "c-ban " + kind);
    b.appendChild(el("b", null, title));
    if (text) b.appendChild(el("span", null, text));
    return b;
  }

  // بيصغّر الصورة ويضغطها عشان تفضل خفيفة (حد أقصى حوالي 450 ك.ب)
  function compress(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var scales = [1, 0.8, 0.6], quals = [0.8, 0.65, 0.5], si = 0, qi = 0;
        var maxSide = 1280;
        (function attempt() {
          var r = Math.min(1, maxSide / Math.max(img.width, img.height)) * scales[si];
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * r));
          c.height = Math.max(1, Math.round(img.height * r));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          c.toBlob(function (blob) {
            if (!blob) { reject(new Error("معرفتش أجهّز الصورة.")); return; }
            var last = si === scales.length - 1 && qi === quals.length - 1;
            if (blob.size <= 450 * 1024 || last) { resolve(blob); return; }
            qi++;
            if (qi >= quals.length) { qi = 0; si++; }
            attempt();
          }, "image/jpeg", quals[qi]);
        })();
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("الملف مش صورة صالحة.")); };
      img.src = url;
    });
  }

  function loadCaptain() {
    body.textContent = "";
    body.appendChild(el("p", "a-sub", "جاري التحميل..."));
    call("/api/captain/status", "GET").then(renderCaptain).catch(function (ex) {
      if (ex.status === 401) { doLogout(); return; }
      body.textContent = "";
      body.appendChild(el("p", "a-err", ex.message));
      var r = el("button", "a-go", "حاول تاني");
      r.type = "button";
      r.onclick = loadCaptain;
      body.appendChild(r);
    });
  }

  function profileForm(p) {
    var f = el("div");
    f.innerHTML =
      '<label>موديل العربية<input id="c-model" autocomplete="off" placeholder="مثال: هيونداي فيرنا 2018"></label>' +
      '<label>رقم اللوحة<input id="c-plate" autocomplete="off" placeholder="مثال: س ع ر 1234"></label>' +
      '<fieldset class="c-fs"><legend>الفيش الجنائي</legend>' +
      '<label class="c-radio"><input type="radio" name="crim" value="have" checked> معايا فيش وهرفع صورته</label>' +
      '<label class="c-radio"><input type="radio" name="crim" value="pledge"> هقدّم تعهد وأجيبه خلال 20 يوم</label></fieldset>' +
      '<p class="a-err" id="c-perr" role="alert"></p>';
    var go = el("button", "a-go", "حفظ ومتابعة");
    go.type = "button";
    f.appendChild(go);
    if (p) {
      f.querySelector("#c-model").value = p.car_model || "";
      f.querySelector("#c-plate").value = p.car_plate || "";
      f.querySelector('input[value="' + (p.pledge_signed ? "pledge" : "have") + '"]').checked = true;
      var cancel = el("button", "a-go a-alt", "إلغاء");
      cancel.type = "button";
      cancel.onclick = loadCaptain;
      f.appendChild(cancel);
    }
    go.onclick = function () {
      var perr = f.querySelector("#c-perr");
      perr.textContent = "";
      var model = f.querySelector("#c-model").value.trim();
      var plate = f.querySelector("#c-plate").value.trim();
      var crim = f.querySelector('input[name="crim"]:checked').value;
      if (model.length < 2) { perr.textContent = "اكتب موديل العربية."; return; }
      if (plate.length < 3) { perr.textContent = "اكتب رقم اللوحة."; return; }
      go.disabled = true;
      call("/api/captain/profile", "POST", { car_model: model, car_plate: plate, criminal_record: crim })
        .then(loadCaptain)
        .catch(function (ex) {
          if (ex.status === 401) { doLogout(); return; }
          perr.textContent = ex.message;
          go.disabled = false;
        });
    };
    return f;
  }

  function renderCaptain(s) {
    var p = s.profile;
    body.textContent = "";
    if (!p) {
      body.appendChild(el("p", "a-sub", "الأول بيانات عربيتك، وبعدها بترفع المستندات."));
      body.appendChild(profileForm(null));
      return;
    }
    var have = {};
    s.documents.forEach(function (d) { have[d.doc_type] = 1; });
    cs = { p: p, have: have, required: s.required };
    var approved = p.status === "approved";

    var banBox = el("div");
    body.appendChild(banBox);
    function paintBanner() {
      banBox.textContent = "";
      if (approved) banBox.appendChild(banner("ok", "تم قبولك ككابتن 🎉", "استقبال المشاوير هيتفعّل في الخطوة الجاية."));
      else if (p.status === "rejected") banBox.appendChild(banner("err", "طلبك اترفض", p.reject_reason || "عدّل البيانات والمستندات وابعته تاني."));
      else if (p.submitted_at) banBox.appendChild(banner("info", "طلبك قيد المراجعة", "الإدارة هتراجع مستنداتك وتبلغك بالقرار. ادخل هنا تتابع الحالة."));
      else banBox.appendChild(banner("info", "كمّل طلبك", "ارفع المستندات المطلوبة وبعدها ابعت الطلب للمراجعة."));
    }
    paintBanner();

    var car = el("div", "c-car");
    car.appendChild(el("span", null, "🚗 " + p.car_model + " — " + p.car_plate));
    if (!approved) {
      var ed = el("button", "c-link", "تعديل");
      ed.type = "button";
      ed.onclick = function () { body.textContent = ""; body.appendChild(profileForm(p)); };
      car.appendChild(ed);
    }
    body.appendChild(car);
    if (p.pledge_signed) {
      body.appendChild(el("p", "c-note", "تعهدت بتقديم الفيش الجنائي خلال 20 يوم. آخر ميعاد: " + (p.criminal_record_deadline || "")));
    }
    if (approved) return;

    capErr = el("p", "a-err");
    capErr.setAttribute("role", "alert");
    var sub = el("button", "a-go", "إرسال الطلب للمراجعة");
    sub.type = "button";
    function updateSubmit() {
      var miss = cs.required.filter(function (t) { return !cs.have[t]; }).length;
      sub.disabled = miss > 0 || !!cs.p.submitted_at;
      sub.textContent = miss > 0 ? "ناقص " + miss + " مستند" : (cs.p.submitted_at ? "تم إرسال الطلب" : "إرسال الطلب للمراجعة");
    }
    sub.onclick = function () {
      capErr.textContent = "";
      sub.disabled = true;
      call("/api/captain/submit", "POST", {}).then(loadCaptain).catch(function (ex) {
        if (ex.status === 401) { doLogout(); return; }
        capErr.textContent = ex.message;
        updateSubmit();
      });
    };

    function docRow(type) {
      var row = el("div", "c-row");
      var ico = el("span", "c-ico");
      var up = el("label", "c-up");
      var btn = el("span");
      var inp = document.createElement("input");
      inp.type = "file";
      inp.accept = "image/*";
      inp.hidden = true;
      up.appendChild(btn);
      up.appendChild(inp);
      function paint() {
        var h = !!cs.have[type];
        ico.textContent = h ? "✓" : "○";
        ico.className = "c-ico" + (h ? " done" : "");
        btn.textContent = h ? "تغيير" : "رفع";
      }
      paint();
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        capErr.textContent = "";
        btn.textContent = "جاري الرفع...";
        up.classList.add("busy");
        compress(f)
          .then(function (blob) { return call("/api/captain/doc/" + type, "PUT", null, blob); })
          .then(function () {
            cs.have[type] = 1;
            cs.p.submitted_at = null;
            p.submitted_at = null;
            paintBanner();
            updateSubmit();
          })
          .catch(function (ex) {
            if (ex.status === 401) { doLogout(); return; }
            capErr.textContent = ex.message;
          })
          .then(function () { up.classList.remove("busy"); paint(); inp.value = ""; });
      });
      row.appendChild(ico);
      row.appendChild(el("span", "c-lbl", LBL[type]));
      row.appendChild(up);
      return row;
    }

    body.appendChild(el("h3", null, "المستندات المطلوبة"));
    ORDER.forEach(function (t) { if (s.required.indexOf(t) !== -1) body.appendChild(docRow(t)); });
    body.appendChild(capErr);
    body.appendChild(sub);
    updateSubmit();
  }

  // ===== اعتراض أزرار البداية =====
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var rb = t.closest("#rider-btn"), cb = t.closest("#captain-btn");
    if (rb || cb) {
      var ok = $("ok");
      if (!ok || !ok.checked) return; // الكود الأصلي بيظهر تنبيه الموافقة
      e.stopImmediatePropagation();
      e.preventDefault();
      var role = cb ? "captain" : "rider";
      if (current) { showMode(role); } else { pending = role; openAuth("login"); }
      return;
    }
    if (t.closest("#app nav button:last-child") || t.closest("#app .top .ic:last-child")) {
      openAuth(current ? "account" : "login");
    }
  }, true);

  // لو فيه جلسة صالحة يدخل على طول على آخر وضع استخدمه
  call("/api/me", "GET").then(function (d) {
    current = d.user;
    showMode(lsGet(RK) === "captain" ? "captain" : "rider");
  }).catch(function () { lsDel(TK); });
})();
