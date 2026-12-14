// على طريقي: شاشة التسجيل وتسجيل الدخول (بتكلم /api/register و/api/login و/api/me)
(function () {
  var TK = "ala_token";
  var mode = "login";
  var current = null;

  function getToken() { try { return localStorage.getItem(TK); } catch (e) { return null; } }
  function setToken(t) { try { localStorage.setItem(TK, t); } catch (e) {} }
  function clearToken() { try { localStorage.removeItem(TK); } catch (e) {} }

  var css =
    "#auth{position:fixed;inset:0;z-index:50;background:var(--bg);overflow:auto;padding-top:env(safe-area-inset-top,0px)}" +
    "#auth .a-card{max-width:440px;min-height:100%;margin:auto;background:var(--card);box-shadow:0 0 0 1px var(--line);padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}" +
    "#auth .a-top{background:var(--g);color:#fff;border-radius:0 0 28px 28px;padding:14px 16px 26px;text-align:center}" +
    "#auth .a-back{display:block;background:none;border:0;color:#fff;font:inherit;font-weight:600;cursor:pointer;padding:4px 0}" +
    "#auth .a-brand{font-size:2rem;font-weight:800;line-height:1.2}" +
    "#auth .a-body{padding:18px}" +
    "#auth .a-tabs{display:flex;background:var(--bg);border-radius:12px;padding:4px;margin-bottom:14px}" +
    "#auth .a-tabs button{flex:1;font:inherit;font-weight:600;color:var(--fg);background:none;border:0;border-radius:9px;padding:10px;cursor:pointer}" +
    "#auth .a-tabs button[aria-selected=true]{background:var(--card);color:var(--g);box-shadow:0 1px 4px #0002}" +
    "#auth label{display:block;font-weight:600;font-size:.92rem;margin:10px 0 0}" +
    "#auth input{display:block;width:100%;margin-top:4px;font:inherit;font-size:1rem;color:var(--fg);background:var(--bg);border:2px solid transparent;border-radius:10px;padding:12px}" +
    "#auth input:focus{outline:none;border-color:var(--g)}" +
    "#auth .a-err{color:#d93025;min-height:1.5em;font-size:.92rem;margin:10px 0 0}" +
    "#auth .a-go{width:100%;font:inherit;font-weight:800;font-size:1.2rem;color:#fff;background:var(--g);border:0;border-radius:999px;padding:12px;cursor:pointer;margin-top:4px}" +
    "#auth .a-go:disabled{opacity:.6}" +
    "#auth .a-go:focus-visible,#auth .a-back:focus-visible,#auth .a-tabs button:focus-visible{outline:3px solid var(--yel);outline-offset:2px}" +
    "#auth .a-who{font-size:1.2rem;font-weight:800;margin:6px 0 2px}" +
    "#auth .a-sub{color:var(--mut);margin:0 0 16px}" +
    "#auth .a-out{width:100%;font:inherit;font-weight:800;color:#d93025;background:none;border:2px solid #d93025;border-radius:999px;padding:11px;cursor:pointer}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  var box = document.createElement("div");
  box.id = "auth";
  box.hidden = true;
  box.innerHTML =
    '<div class="a-card" role="dialog" aria-modal="true" aria-label="الحساب">' +
    '<div class="a-top"><button class="a-back" id="a-back" type="button">رجوع ←</button><div class="a-brand">على طريقي</div></div>' +
    '<div class="a-body">' +
    '<div id="a-forms">' +
    '<div class="a-tabs" role="tablist">' +
    '<button type="button" role="tab" id="t-login" aria-selected="true">دخول</button>' +
    '<button type="button" role="tab" id="t-reg" aria-selected="false">حساب جديد</button></div>' +
    '<form id="a-form" novalidate>' +
    '<label class="a-reg" hidden>الاسم بالكامل<input id="f-name" autocomplete="name"></label>' +
    '<label class="a-reg" hidden>رقم الموبايل<input id="f-phone" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx"></label>' +
    '<label>اليوزر<input id="f-user" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="حروف إنجليزي وأرقام"></label>' +
    '<label>الباسورد<input id="f-pass" type="password" autocomplete="current-password" placeholder="8 حروف على الأقل"></label>' +
    '<p class="a-err" id="a-err" role="alert"></p>' +
    '<button class="a-go" id="a-submit" type="submit">دخول</button>' +
    "</form></div>" +
    '<div id="a-account" hidden>' +
    '<p class="a-who" id="a-who"></p><p class="a-sub" id="a-sub"></p>' +
    '<button class="a-out" id="a-out" type="button">تسجيل الخروج</button></div>' +
    "</div></div>";
  document.body.appendChild(box);

  var $ = function (id) { return document.getElementById(id); };
  var regRows = box.querySelectorAll(".a-reg");

  function setMode(m) {
    mode = m;
    var reg = m === "reg";
    $("t-login").setAttribute("aria-selected", String(!reg));
    $("t-reg").setAttribute("aria-selected", String(reg));
    regRows.forEach(function (r) { r.hidden = !reg; });
    $("a-submit").textContent = reg ? "إنشاء الحساب" : "دخول";
    $("f-pass").setAttribute("autocomplete", reg ? "new-password" : "current-password");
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
    var first = view === "account" ? $("a-out") : $("f-user");
    if (first) first.focus();
  }
  function closeAuth() { box.hidden = true; }

  function enterApp() {
    $("welcome").hidden = true;
    $("app").hidden = false;
    var msg = $("msg");
    if (msg && current) msg.textContent = "أهلًا " + current.full_name;
    window.scrollTo(0, 0);
  }

  function call(path, method, body) {
    var headers = { "content-type": "application/json" };
    var t = getToken();
    if (t) headers.authorization = "Bearer " + t;
    return fetch(path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined })
      .catch(function () { throw new Error("مفيش اتصال بالسيرفر. جرّب تاني."); })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) throw new Error(data.error || "حصل خطأ، جرّب تاني.");
          return data;
        });
      });
  }

  $("t-login").addEventListener("click", function () { setMode("login"); });
  $("t-reg").addEventListener("click", function () { setMode("reg"); });
  $("a-back").addEventListener("click", closeAuth);

  $("a-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("a-err");
    err.textContent = "";
    var u = $("f-user").value.trim().toLowerCase();
    var p = $("f-pass").value;
    if (!u || !p) { err.textContent = "اكتب اليوزر والباسورد."; return; }
    var body = { username: u, password: p };
    if (mode === "reg") {
      body.full_name = $("f-name").value.trim();
      body.phone = $("f-phone").value.trim();
    }
    var btn = $("a-submit");
    btn.disabled = true;
    call(mode === "reg" ? "/api/register" : "/api/login", "POST", body)
      .then(function (d) {
        setToken(d.token);
        current = d.user;
        $("f-pass").value = "";
        closeAuth();
        enterApp();
      })
      .catch(function (ex) { err.textContent = ex.message; })
      .then(function () { btn.disabled = false; });
  });

  $("a-out").addEventListener("click", function () {
    clearToken();
    current = null;
    closeAuth();
    $("app").hidden = true;
    $("welcome").hidden = false;
    window.scrollTo(0, 0);
  });

  // بيعترض زرار "راكب" لو مفيش حساب مسجّل دخول (بعد الموافقة على الشروط)
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest("#rider-btn")) {
      var ok = $("ok");
      if (!ok || !ok.checked || current) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      openAuth("login");
      return;
    }
    if (t.closest("#app nav button:last-child") || t.closest("#app .top .ic:last-child")) {
      openAuth(current ? "account" : "login");
    }
  }, true);

  // لو فيه جلسة قديمة صالحة، يدخل التطبيق على طول
  if (getToken()) {
    call("/api/me", "GET").then(function (d) {
      current = d.user;
      enterApp();
    }).catch(function () { clearToken(); });
  }
})();
