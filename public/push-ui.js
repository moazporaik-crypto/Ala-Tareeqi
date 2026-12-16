// على طريقي: تنبيهات الكابتن (إشعارات حتى والتطبيق مقفول + صوت واهتزاز لو التطبيق مفتوح)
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
  var supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  var synced = false;

  function b64uToU8(s) {
    var b = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    var raw = atob(b), a = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
    return a;
  }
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

  // ===== صوت واهتزاز لما يجي طلب جديد والتطبيق مفتوح =====
  var seen = null, audio = null;
  function unlockAudio() {
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (C && !audio) audio = new C();
      if (audio && audio.state === "suspended") audio.resume();
    } catch (e) {}
  }
  document.addEventListener("click", unlockAudio, true);
  function beep() {
    try {
      if (audio) {
        var t = audio.currentTime;
        [0, 0.3].forEach(function (off) {
          var o = audio.createOscillator(), g = audio.createGain();
          o.type = "sine";
          o.frequency.value = 880;
          g.gain.setValueAtTime(0.0001, t + off);
          g.gain.exponentialRampToValueAtTime(0.3, t + off + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.25);
          o.connect(g);
          g.connect(audio.destination);
          o.start(t + off);
          o.stop(t + off + 0.26);
        });
      }
    } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); } catch (e) {}
  }
  var _fetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var u = typeof input === "string" ? input : input && input.url;
    var p = _fetch(input, init);
    if (u === "/api/captain/trips" && (!init || !init.method || init.method === "GET")) {
      p.then(function (res) {
        if (!res.ok) return;
        res.clone().json().then(function (d) {
          if (!d || !Array.isArray(d.open)) return;
          var ids = d.open.map(function (x) { return x.id; });
          if (seen === null) { seen = ids; return; }
          var fresh = ids.filter(function (id) { return seen.indexOf(id) === -1; });
          seen = ids;
          if (fresh.length) beep();
        }).catch(function () {});
      }).catch(function () {});
    }
    return p;
  };

  // ===== كارت التنبيهات في شاشة الكابتن =====
  var capBody = $("c-body");

  function set(state, sub, btnText, handler) {
    $("p-state").textContent = state;
    $("p-sub").textContent = sub;
    var b = $("p-btn");
    b.hidden = !btnText;
    if (btnText) { b.textContent = btnText; b.onclick = handler; }
  }

  function refresh() {
    if (!$("p-state")) return;
    var offer = function () { set("فعّل التنبيهات 🔔", "عشان توصلك الطلبات الجديدة حتى والتطبيق مقفول.", "تفعيل", enable); };
    if (!supported) { set("التنبيهات مش متاحة", "المتصفح ده مش بيدعمها. استخدم كروم على الأندرويد.", null); return; }
    if (Notification.permission === "denied") { set("التنبيهات محظورة", "فعّلها من إعدادات الموقع في المتصفح وبعدها افتح الصفحة تاني.", null); return; }
    navigator.serviceWorker.getRegistration("/")
      .then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; })
      .then(function (sub) {
        if (sub && Notification.permission === "granted") {
          set("التنبيهات شغالة ✅", "هتوصلك إشعارات الطلبات الجديدة حتى والتطبيق مقفول.", "إيقاف", disable);
          if (!synced) { synced = true; api("/api/push/subscribe", "POST", { endpoint: sub.endpoint }).catch(function () {}); }
        } else offer();
      })
      .catch(offer);
  }

  function enable() {
    var btn = $("p-btn");
    btn.disabled = true;
    Notification.requestPermission()
      .then(function (perm) {
        if (perm !== "granted") throw new Error("لازم توافق على التنبيهات من نافذة المتصفح.");
        return navigator.serviceWorker.register("/sw.js");
      })
      .then(function () { return navigator.serviceWorker.ready; })
      .then(function (reg) {
        return api("/api/push/key", "GET").then(function (k) {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToU8(k.key) });
        });
      })
      .then(function (sub) { return api("/api/push/subscribe", "POST", { endpoint: sub.endpoint }); })
      .then(function () { synced = true; refresh(); })
      .catch(function (ex) { $("p-sub").textContent = ex.message || "حصل خطأ، جرّب تاني."; })
      .then(function () { btn.disabled = false; });
  }

  function disable() {
    navigator.serviceWorker.getRegistration("/")
      .then(function (reg) { return reg && reg.pushManager.getSubscription(); })
      .then(function (sub) {
        if (!sub) return;
        return api("/api/push/unsubscribe", "POST", { endpoint: sub.endpoint }).catch(function () {})
          .then(function () { return sub.unsubscribe(); });
      })
      .then(function () { synced = false; refresh(); })
      .catch(function () { refresh(); });
  }

  function mount() {
    var card = capBody.querySelector("#c-online");
    if (!card || capBody.querySelector("#c-push")) return;
    var row = el("div", "x-card");
    row.id = "c-push";
    row.innerHTML =
      '<div class="x-txt"><b id="p-state">جاري التحميل...</b><small id="p-sub"></small></div>' +
      '<button class="t-btn" id="p-btn" type="button" style="width:auto;margin:0;padding:8px 16px;font-size:1rem" hidden></button>';
    card.parentNode.insertBefore(row, card.nextSibling);
    refresh();
  }
  new MutationObserver(mount).observe(capBody, { childList: true });
})();
