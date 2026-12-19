// على طريقي: الخريطة الحقيقية (Leaflet + OpenStreetMap) واختيار الأماكن وحساب السعر من المسافة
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

  var TYPES = { "اقتصادي": "economy", "VIP": "vip", "عائلي": "family", "سكوتر": "scooter" };
  var AREA = { latMin: 30.7, latMax: 31.4, lngMin: 29.4, lngMax: 30.2 };
  var PH = { pickup: "حدد مكان الانطلاق", dest: "حدد الوجهة" };
  var S = { pickup: null, dest: null, mode: null, kind: null };
  var map = null, layers = {}, routeLine = null, seq = 0, captainLayers = {}, selectedCaptain = null, nearbyTimer = null;
  var _fetch = window.fetch.bind(window);

  function inArea(lat, lng) { return lat >= AREA.latMin && lat <= AREA.latMax && lng >= AREA.lngMin && lng <= AREA.lngMax; }
  function msg(t) { var m = $("msg"); if (m) m.textContent = t || ""; }

  // بيضيف الإحداثيات على طلب الرحلة قبل ما يتبعت للسيرفر
  window.fetch = function (input, init) {
    try {
      var u = typeof input === "string" ? input : input && input.url;
      if (u === "/api/trips" && init && init.method === "POST" && typeof init.body === "string") {
        if (!S.pickup || !S.dest) {
          return Promise.resolve(new Response(JSON.stringify({ error: "حدد مكان الانطلاق والوجهة من الخريطة الأول." }), { status: 400, headers: { "content-type": "application/json" } }));
        }
        var b = JSON.parse(init.body);
        b.pickup_text = S.pickup.text; b.dest_text = S.dest.text;
        b.pickup_lat = S.pickup.lat; b.pickup_lng = S.pickup.lng;
        b.dest_lat = S.dest.lat; b.dest_lng = S.dest.lng;
        init = Object.assign({}, init, { body: JSON.stringify(b) });
      }
    } catch (e) {}
    return _fetch(input, init);
  };

  // ===== الستايل =====
  var st = el("style");
  st.textContent =
    "#app .map{min-height:300px}#app .map .m-lmap{position:absolute;inset:0;z-index:0}" +
    "#app .map .bubble,#app .map .loc{z-index:5}.m-hide{display:none!important}" +
    ".m-hint{position:absolute;top:30px;left:50%;transform:translateX(-50%);z-index:6;background:var(--fg);color:var(--card);border-radius:999px;padding:6px 14px;font-weight:600;font-size:.9rem;white-space:nowrap;display:flex;gap:10px;align-items:center}" +
    ".m-hint button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0 4px}" +
    ".m-pin{display:block;width:22px;height:22px;border-radius:50%;border:4px solid #fff;box-shadow:0 1px 6px #0006}.m-pin.g{background:var(--g)}.m-pin.r{background:#e53a2f}" +
    "#app .route .pt{cursor:pointer}#app .route .pt:focus-visible{outline:3px solid var(--g);outline-offset:2px;border-radius:8px}" +
    "#pick{position:fixed;inset:0;z-index:48;background:var(--bg);overflow:auto;padding-top:env(safe-area-inset-top,0px)}" +
    ".m-card{max-width:440px;min-height:100%;margin:auto;background:var(--card);color:var(--fg);box-shadow:0 0 0 1px var(--line);padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}" +
    ".m-top{background:var(--g);color:#fff;border-radius:0 0 28px 28px;padding:14px 16px 24px;text-align:center}" +
    ".m-top button{display:block;background:none;border:0;color:#fff;font:inherit;font-weight:600;cursor:pointer;padding:4px 0}" +
    ".m-title{font-size:1.6rem;font-weight:800}.m-body{padding:16px}" +
    ".m-body input{display:block;width:100%;font:inherit;font-size:1rem;color:var(--fg);background:var(--bg);border:2px solid transparent;border-radius:10px;padding:12px}" +
    ".m-body input:focus{outline:none;border-color:var(--g)}" +
    ".m-btn{display:block;width:100%;font:inherit;font-weight:800;font-size:1.05rem;color:#fff;background:var(--g);border:0;border-radius:999px;padding:11px;cursor:pointer;margin-top:10px}" +
    ".m-btn.alt{background:var(--gl);color:var(--g)}.m-btn:focus-visible,.m-top button:focus-visible,.m-res button:focus-visible{outline:3px solid var(--yel);outline-offset:2px}" +
    ".m-err{color:#d93025;min-height:1.4em;font-size:.92rem;margin:8px 0 0}" +
    ".m-res button{display:block;width:100%;text-align:right;font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-top:8px;cursor:pointer}";
  document.head.appendChild(st);

  // ===== شاشة اختيار المكان =====
  var pick = el("div");
  pick.id = "pick";
  pick.hidden = true;
  pick.innerHTML =
    '<div class="m-card"><div class="m-top"><button id="m-back" type="button">رجوع ←</button><div class="m-title" id="m-title"></div></div>' +
    '<div class="m-body"><form id="m-form" novalidate><input id="m-q" placeholder="ابحث عن مكان أو شارع" autocomplete="off" aria-label="ابحث عن مكان">' +
    '<button class="m-btn" type="submit">بحث</button></form><p class="m-err" id="m-err" role="alert"></p><div class="m-res" id="m-res"></div>' +
    '<button class="m-btn alt" id="m-gps" type="button">📍 موقعي الحالي</button>' +
    '<button class="m-btn alt" id="m-pickmap" type="button">🗺️ اختار على الخريطة</button></div></div>';
  document.body.appendChild(pick);

  function openPick(kind) {
    S.kind = kind;
    $("m-title").textContent = kind === "pickup" ? "مكان الانطلاق" : "الوجهة";
    $("m-gps").hidden = kind !== "pickup";
    $("m-res").textContent = "";
    $("m-err").textContent = "";
    $("m-q").value = "";
    pick.hidden = false;
    $("m-q").focus();
  }
  function closePick() { pick.hidden = true; }

  // ===== أسماء الأماكن (Nominatim) =====
  function shortName(d) {
    var a = (d && d.address) || {};
    var parts = [d && d.name || a.road, a.neighbourhood || a.suburb, a.city || a.town || a.state_district].filter(function (x, i, arr) { return x && arr.indexOf(x) === i; });
    return parts.slice(0, 3).join("، ") || "موقع على الخريطة";
  }
  function reverse(lat, lng) {
    return _fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=ar&lat=" + lat + "&lon=" + lng)
      .then(function (r) { return r.json(); }).then(shortName).catch(function () { return "موقع على الخريطة"; });
  }
  function search(q) {
    var url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=eg&accept-language=ar&bounded=1&viewbox=29.4,31.4,30.2,30.7&q=" + encodeURIComponent(q);
    return _fetch(url).then(function (r) { if (!r.ok) throw new Error("x"); return r.json(); });
  }

  $("m-back").addEventListener("click", closePick);
  $("m-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var q = $("m-q").value.trim(), res = $("m-res"), er = $("m-err");
    er.textContent = "";
    res.textContent = "";
    if (q.length < 3) { er.textContent = "اكتب 3 حروف على الأقل."; return; }
    er.textContent = "بدوّر...";
    search(q).then(function (items) {
      er.textContent = items.length ? "" : "ملقيتش نتايج. جرّب اسم تاني أو اختار من الخريطة.";
      items.forEach(function (it) {
        var label = String(it.display_name || "").split(", ").slice(0, 3).join("، ");
        var b = el("button", null, label);
        b.type = "button";
        b.addEventListener("click", function () {
          var lat = parseFloat(it.lat), lng = parseFloat(it.lon);
          closePick();
          setPoint(S.kind, lat, lng, label);
        });
        res.appendChild(b);
      });
    }).catch(function () { er.textContent = "البحث مش شغال دلوقتي. اختار من الخريطة."; });
  });
  $("m-gps").addEventListener("click", function () { closePick(); locate(); });
  $("m-pickmap").addEventListener("click", function () { closePick(); startMapPick(S.kind); });

  // ===== الموقع الحالي =====
  function locate() {
    if (!navigator.geolocation) { msg("جهازك مش بيدعم تحديد الموقع."); return; }
    msg("بحدد موقعك...");
    navigator.geolocation.getCurrentPosition(function (p) {
      var lat = p.coords.latitude, lng = p.coords.longitude;
      if (!inArea(lat, lng)) { msg("موقعك برّه منطقة الخدمة (الإسكندرية والعجمي). اختار مكان من الخريطة."); return; }
      msg("");
      setPoint("pickup", lat, lng, "جاري تحديد الاسم...");
      reverse(lat, lng).then(function (name) { renameIfSame("pickup", lat, lng, name); });
    }, function () { msg("مقدرتش أحدد موقعك. فعّل الموقع أو اختار من الخريطة."); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }

  // ===== الخريطة =====
  function loadLeaflet(cb) {
    if (window.L) { cb(); return; }
    var left = 2, failed = false;
    function done() { if (--left === 0 && !failed) cb(); }
    var css = el("link");
    css.rel = "stylesheet";
    css.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
    css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
    css.crossOrigin = "";
    css.onload = done;
    css.onerror = function () { failed = true; msg("مقدرتش أحمّل الخريطة. اتأكد من النت."); };
    var js = el("script");
    js.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
    js.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
    js.crossOrigin = "";
    js.onload = done;
    js.onerror = css.onerror;
    document.head.appendChild(css);
    document.head.appendChild(js);
  }

  function pinIcon(c) { return window.L.divIcon({ className: "", html: '<span class="m-pin ' + c + '"></span>', iconSize: [22, 22], iconAnchor: [11, 11] }); }
  function setMarker(kind) {
    if (!map) return;
    if (layers[kind]) { map.removeLayer(layers[kind]); layers[kind] = null; }
    var p = S[kind];
    if (p) layers[kind] = window.L.marker([p.lat, p.lng], { icon: pinIcon(kind === "pickup" ? "g" : "r") }).addTo(map);
  }
  function label(kind) { $(kind === "pickup" ? "a" : "b").textContent = S[kind] ? S[kind].text : PH[kind]; }

  function ensureMap() {
    if (map || !window.L) return;
    var L = window.L, box = document.querySelector("#app .map");
    var div = el("div", "m-lmap");
    box.insertBefore(div, box.firstChild);
    var svg = box.querySelector("svg"); if (svg) svg.classList.add("m-hide");
    var me = box.querySelector(".bubble.me"); if (me) me.classList.add("m-hide");
    map = L.map(div, { zoomControl: false, minZoom: 9, maxBounds: [[30.55, 29.25], [31.55, 30.35]], maxBoundsViscosity: 0.8 }).setView([31.15, 29.9], 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    map.on("click", function (e) {
      if (!S.mode) return;
      var kind = S.mode, lat = e.latlng.lat, lng = e.latlng.lng;
      S.mode = null;
      hideHint();
      setPoint(kind, lat, lng, "جاري تحديد الاسم...", true);
      reverse(lat, lng).then(function (name) { renameIfSame(kind, lat, lng, name); });
    });
    setMarker("pickup"); setMarker("dest");
  }

  var hint = null;
  function showHint(t) {
    hideHint();
    hint = el("div", "m-hint");
    hint.appendChild(el("span", null, t));
    var x = el("button", null, "✕");
    x.type = "button";
    x.setAttribute("aria-label", "إلغاء");
    x.addEventListener("click", function () { S.mode = null; hideHint(); });
    hint.appendChild(x);
    document.querySelector("#app .map").appendChild(hint);
  }
  function hideHint() { if (hint && hint.parentNode) hint.parentNode.removeChild(hint); hint = null; }
  function startMapPick(kind) {
    S.mode = kind;
    showHint(kind === "pickup" ? "دوس على الخريطة لتحديد مكان الانطلاق" : "دوس على الخريطة لتحديد الوجهة");
  }

  function renameIfSame(kind, lat, lng, name) {
    var p = S[kind];
    if (p && p.lat === lat && p.lng === lng) { p.text = name; label(kind); }
  }

  function setPoint(kind, lat, lng, text, keepView) {
    S[kind] = { lat: lat, lng: lng, text: text };
    label(kind);
    setMarker(kind);
    if (map && !keepView && !(S.pickup && S.dest)) map.setView([lat, lng], Math.max(map.getZoom(), 14));
    msg("");
    update();
  }

  // ===== الرحلة والسعر =====
  function clearQuote() { window.dispatchEvent(new CustomEvent("ala:quote-cleared"));
    document.querySelectorAll("#app .car").forEach(function (c) {
      c.querySelector(".pr b").textContent = "— ج.م";
      c.querySelector(".pr small").textContent = "حدد الرحلة";
    });
    var eta = document.querySelector("#app .bubble.eta");
    if (eta) eta.classList.add("m-hide");
  }
  function showQuote(d) {
    document.querySelectorAll("#app .car").forEach(function (c) {
      var t = TYPES[c.dataset.n];
      if (!t || d.prices[t] == null) return;
      c.querySelector(".pr b").textContent = d.prices[t] + " ج.م";
      c.querySelector(".pr small").textContent = d.minutes + " دقيقة ⏱";
    });
    var eta = document.querySelector("#app .bubble.eta");
    if (eta) {
      eta.classList.remove("m-hide");
      eta.textContent = d.minutes + " دقيقة";
      eta.appendChild(document.createElement("br"));
      eta.appendChild(document.createTextNode("(" + d.distance_km + " كم)"));
    }
  }

  function drawRoute(my) {
    if (!map) return;
    var L = window.L;
    if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
    if (!(S.pickup && S.dest)) return;
    var a = S.pickup, b = S.dest;
    var pts = [[a.lat, a.lng], [b.lat, b.lng]];
    routeLine = L.polyline(pts, { color: "#0f7a2c", weight: 5, dashArray: "8 8" }).addTo(map);
    map.fitBounds(L.latLngBounds(pts).pad(0.35));
    _fetch("https://router.project-osrm.org/route/v1/driving/" + a.lng + "," + a.lat + ";" + b.lng + "," + b.lat + "?overview=full&geometries=geojson")
      .then(function (r) { return r.json(); }).then(function (d) {
        if (my !== seq || !d.routes || !d.routes[0]) return;
        var line = d.routes[0].geometry.coordinates.map(function (c) { return [c[1], c[0]]; });
        if (routeLine) map.removeLayer(routeLine);
        routeLine = L.polyline(line, { color: "#0f7a2c", weight: 5 }).addTo(map);
      }).catch(function () {});
  }

  function clearCaptains() { Object.keys(captainLayers).forEach(function(id){ if(map) map.removeLayer(captainLayers[id]); }); captainLayers = {}; selectedCaptain = null; if(window.AlaRiderBooking) window.AlaRiderBooking.setSelected(null); }
  function renderCaptains(items) {
    if (!map) return;
    var keep = {};
    (items || []).forEach(function(d){
      var id=String(d.id); keep[id]=true;
      // أيقونة سيارة ثابتة الحجم على الشاشة، لا تتأثر بمستوى تكبير الخريطة.
      var html =
        '<div class="ala-captain-map-marker" role="img" aria-label="سيارة كابتن على طريقي" style="width:34px;height:40px;display:block;transform:none;transform-origin:50% 50%;pointer-events:none">' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="40" viewBox="0 0 34 40" style="display:block;width:34px;height:40px;max-width:none;transform:none" aria-hidden="true">' +
            '<ellipse cx="17" cy="20" rx="15" ry="18" fill="#087b35" opacity=".13"/>' +
            '<path d="M10 2.8 Q17 0 24 2.8 L28 9 L30 29 Q30 36 24 38 L10 38 Q4 36 4 29 L6 9 Z" fill="#087b35" stroke="#075c29" stroke-width="1.2"/>' +
            '<path d="M11 4.5 Q17 2.5 23 4.5 L26 10 L27.5 28 Q27.5 33.5 22.5 35 L11.5 35 Q6.5 33.5 6.5 28 L8 10 Z" fill="#fff" stroke="#d6e5dc" stroke-width="1"/>' +
            '<path d="M8.5 12 Q17 9 25.5 12 L26 19 Q17 21 8 19 Z" fill="#26343a"/>' +
            '<path d="M9 23 Q17 25 25 23 L24 30 Q17 33 10 30 Z" fill="#eaf4ed" stroke="#c7d9ce" stroke-width=".8"/>' +
            '<path d="M12 25 Q17 27 22 25 L21 30 Q17 31.5 13 30 Z" fill="#0b8a3d"/>' +
            '<path d="M6 10 L3.5 13 L4.5 19 L7 18 M28 10 L30.5 13 L29.5 19 L27 18" fill="#26343a" stroke="#fff" stroke-width=".8"/>' +
            '<path d="M12 4 L22 4 M12 35 L22 35" stroke="#0b8a3d" stroke-width="1.8" stroke-linecap="round"/>' +
            '<circle cx="8" cy="9" r="1.3" fill="#f4d36a"/><circle cx="26" cy="9" r="1.3" fill="#f4d36a"/>' +
          '</svg>' +
        '</div>';
      var icon=window.L.divIcon({className:'',html:html,iconSize:[34,40],iconAnchor:[17,20]});
      if(captainLayers[id]) { captainLayers[id].setLatLng([d.lat,d.lng]); captainLayers[id].setIcon(icon); }
      else { captainLayers[id]=window.L.marker([d.lat,d.lng],{icon:icon}).addTo(map); }
    });
    Object.keys(captainLayers).forEach(function(id){if(!keep[id]){map.removeLayer(captainLayers[id]);delete captainLayers[id];if(selectedCaptain&&String(selectedCaptain.id)===id){selectedCaptain=null;if(window.AlaRiderBooking)window.AlaRiderBooking.setSelected(null);}}});
    window.dispatchEvent(new CustomEvent('ala:captains-updated',{detail:items||[]})); var status=$('nearby-status'); if(status) status.textContent=items&&items.length?'الكباتن المتاحون ظاهرون على الخريطة. اضغط اطلب رحلتك وسنختار الأقرب تلقائيًا.':'لا يوجد كباتن متصلون ظاهرون حاليًا؛ يمكنك إرسال الطلب وسيستمر البحث.';
  }
  function loadCaptains() {
    var h={}; if(tok()) h.authorization='Bearer '+tok();
    _fetch('/api/nearby-captains',{headers:h})
      .then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'تعذر تحميل الكباتن');return d;});})
      .then(function(d){renderCaptains(d.captains||[]);})
      .catch(function(){var st=$('nearby-status');if(st)st.textContent='تعذر تحديث مواقع الكباتن. تحقق من اتصال السيرفر.';});
  }

  function update() {
    var my = ++seq;
    drawRoute(my);
    loadCaptains();
    if (!(S.pickup && S.dest)) { clearQuote(); return; }
    var q = "plat=" + S.pickup.lat + "&plng=" + S.pickup.lng + "&dlat=" + S.dest.lat + "&dlng=" + S.dest.lng;
    var h = {};
    if (tok()) h.authorization = "Bearer " + tok();
    _fetch("/api/quote?" + q, { headers: h })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || "تعذر حساب السعر."); return d; }); })
      .then(function (d) { if (my === seq) { msg(""); showQuote(d); window.dispatchEvent(new CustomEvent("ala:quote-ready",{detail:d})); } })
      .catch(function (ex) { if (my === seq) { clearQuote(); msg(ex.message); } });
  }

  // خريطة موحدة قابلة لإعادة الاستخدام في شاشة الراكب والكابتن.
  window.AlaTripMap = {
    render: function (container, trip, options) {
      options = options || {};
      if (!container || !trip) return function () {};
      container.innerHTML = '';
      container.style.cssText += ';height:270px;min-height:270px;width:100%;border-radius:16px;overflow:hidden;background:#e8eee9;position:relative;';
      var mapEl = el('div'); mapEl.style.cssText = 'height:100%;width:100%;'; container.appendChild(mapEl);
      var disposed = false, m = null, route = null, approachRoute = null, liveMarker = null, refreshTimer = null, lastLiveKey = "";
      function draw() {
        if (disposed || !window.L) return;
        var L = window.L;
        var a = [Number(trip.pickup_lat), Number(trip.pickup_lng)], b = [Number(trip.dest_lat), Number(trip.dest_lng)];
        if (!a.every(Number.isFinite) || !b.every(Number.isFinite)) { container.textContent = 'إحداثيات الرحلة غير متاحة.'; return; }
        m = L.map(mapEl, { zoomControl:true, scrollWheelZoom:false }).setView(a, 13);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom:19, attribution:'&copy; OpenStreetMap' }).addTo(m);
        L.marker(a).addTo(m).bindPopup('مكان الانطلاق');
        L.marker(b).addTo(m).bindPopup('الوجهة');
        route = L.polyline([a,b], {color:'#087b35',weight:5,dashArray:'7 7'}).addTo(m);
        m.fitBounds(L.latLngBounds([a,b]).pad(0.22));
        var url = 'https://router.project-osrm.org/route/v1/driving/'+a[1]+','+a[0]+';'+b[1]+','+b[0]+'?overview=full&geometries=geojson';
        _fetch(url).then(function(r){if(!r.ok) throw Error('route');return r.json();}).then(function(d){
          if(disposed || !d.routes || !d.routes[0]) return;
          var pts=d.routes[0].geometry.coordinates.map(function(c){return [c[1],c[0]];});
          if(route) m.removeLayer(route);
          route=L.polyline(pts,{color:'#087b35',weight:6,opacity:.9}).addTo(m);
          m.fitBounds(route.getBounds().pad(.2));
        }).catch(function(){});
        function updateLive(){
          if(disposed || !options.getLiveLocation) return;
          Promise.resolve(options.getLiveLocation()).then(function(pos){
            if(disposed || !pos || !Number.isFinite(Number(pos.lat)) || !Number.isFinite(Number(pos.lng))) return;
            var live=[Number(pos.lat),Number(pos.lng)];
            if(!liveMarker) liveMarker=L.marker(live).addTo(m).bindPopup('موقع الكابتن');
            else liveMarker.setLatLng(live);
            // للكابتن: خط الوصول إلى الراكب يظهر قبل القبول، وخط الرحلة للوجهة يظل ظاهرًا.
            var key=live[0].toFixed(4)+','+live[1].toFixed(4);
            if(options.showApproachRoute && key!==lastLiveKey){
              lastLiveKey=key;
              var approachUrl='https://router.project-osrm.org/route/v1/driving/'+live[1]+','+live[0]+';'+a[1]+','+a[0]+'?overview=full&geometries=geojson';
              _fetch(approachUrl).then(function(r){if(!r.ok)throw Error('route');return r.json();}).then(function(d){
                if(disposed||!d.routes||!d.routes[0])return;
                var line=d.routes[0].geometry.coordinates.map(function(c){return [c[1],c[0]];});
                if(approachRoute)m.removeLayer(approachRoute);
                approachRoute=L.polyline(line,{color:'#2476d2',weight:4,dashArray:'6 7'}).addTo(m);
              }).catch(function(){});
            }
          }).catch(function(){});
        }
        updateLive();
        if(options.getLiveLocation) refreshTimer=setInterval(updateLive,5000);
        setTimeout(function(){if(m&&!disposed)m.invalidateSize();},100);
      }
      if (window.L) draw(); else loadLeaflet(draw);
      return function(){disposed=true;if(refreshTimer)clearInterval(refreshTimer);if(m){m.remove();m=null;}};
    }
  };

  // ===== ربط عناصر الصفحة =====
  window.AlaMapState = S;

  function init() {
    var pts = document.querySelectorAll("#app .route .pt");
    pts.forEach(function (p, i) {
      var kind = i === 0 ? "pickup" : "dest";
      p.setAttribute("role", "button");
      p.setAttribute("tabindex", "0");
      p.addEventListener("click", function () { openPick(kind); });
      p.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPick(kind); } });
    });
    label("pickup"); label("dest");
    clearQuote();
    $("swap").addEventListener("click", function () {
      var t = S.pickup; S.pickup = S.dest; S.dest = t;
      label("pickup"); label("dest");
      setMarker("pickup"); setMarker("dest");
      update();
    });
    var loc = document.querySelector("#app .loc");
    if (loc) loc.addEventListener("click", locate);
  }
  init();

  var app = $("app");
  function onShow() {
    if (app.hidden) return;
    loadLeaflet(function () {
      ensureMap();
      setTimeout(function () { if (map) { map.invalidateSize(); loadCaptains(); } }, 60);
      if (!nearbyTimer) nearbyTimer = setInterval(function(){ if(!app.hidden) loadCaptains(); }, 5000);
    });
  }
  new MutationObserver(onShow).observe(app, { attributes: true, attributeFilter: ["hidden"] });
  onShow();
})();
