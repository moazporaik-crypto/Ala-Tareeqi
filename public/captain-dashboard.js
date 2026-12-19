
// لوحة الكابتن — واجهة تشغيلية متصلة بواجهات الرحلات والمحفظة
(function () {
  'use strict';

  var root = document.getElementById('cap');
  if (!root) return;

  var active = false, busy = false, online = false, poll = null, me = null, lastData = null, gpsWatch = null, gpsTimer = null, lastGpsSent = 0, gpsSending = false;

  var style = document.createElement('style');
  style.textContent = `
  #cap{position:fixed;inset:0;z-index:44;overflow:auto;background:#eef4f0;color:#13251a;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)}
  #cap .a-card{max-width:520px;min-height:100%;margin:auto;background:#eef4f0;box-shadow:none;padding:0 0 92px}
  #cap .a-top{display:none} #cap .a-body{padding:0!important}
  .cd-wrap{max-width:520px;margin:auto;font-family:Cairo,Tahoma,sans-serif}
  .cd-hero{background:linear-gradient(135deg,#075d27,#0da640 58%,#064d23);color:#fff;padding:18px 16px 22px;border-radius:0 0 28px 28px;position:relative;overflow:hidden}
  .cd-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.cd-brand{font-size:23px;font-weight:900;text-align:center;line-height:1.2}.cd-brand small{display:block;font-size:12px;font-weight:600}.cd-icon{border:0;border-radius:50%;width:44px;height:44px;background:#ffffff20;color:#fff;font-size:22px}
  .cd-driver{display:flex;align-items:center;gap:14px;margin-top:22px}.cd-avatar{width:82px;height:82px;border-radius:50%;border:4px solid white;background:#eaf4ed;color:#08772e;display:grid;place-items:center;font-size:32px;font-weight:900;flex:none;overflow:hidden}.cd-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}.cd-driver h2{font-size:20px;margin:0}.cd-driver p{margin:2px 0;font-size:14px;opacity:.95}.cd-rating{display:inline-block;background:#fff;color:#17241a;border-radius:20px;padding:3px 10px;margin-top:5px;font-weight:800}
  .cd-online{margin:-4px 12px 14px;position:relative;background:#fff;border-radius:22px;padding:13px 16px;box-shadow:0 4px 14px #1232;display:flex;align-items:center;justify-content:space-between;gap:10px}.cd-online strong{font-size:19px}.cd-radius{margin:0 12px 14px;background:#fff;border:1px solid #dce7df;border-radius:18px;padding:14px;box-shadow:0 2px 8px #1231}.cd-radius label{display:block;font-weight:900;margin-bottom:8px}.cd-radius select{width:100%;border:1px solid #cbd9ce;border-radius:12px;background:#f8fcf9;padding:12px;font:700 15px Cairo;color:#17351f}.cd-radius small{display:block;color:#627166;margin-top:7px;line-height:1.7}.cd-toggle{border:0;border-radius:30px;background:#07852e;color:#fff;padding:10px 18px;font:800 16px Cairo;min-width:150px}.cd-toggle.off{background:#b52d2d}.cd-toggle:disabled{opacity:.6}
  .cd-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:0 12px 14px}.cd-stat{background:#fff;border:1px solid #dce7df;border-radius:18px;padding:12px;text-align:center;box-shadow:0 2px 7px #1231}.cd-stat span{display:block;font-size:13px;color:#526258}.cd-stat b{display:block;color:#08752b;font-size:23px;direction:ltr}.cd-section{margin:0 12px 14px;background:#fff;border:1px solid #dce7df;border-radius:20px;overflow:hidden;box-shadow:0 2px 8px #1231}.cd-section-head{background:#087b2d;color:white;padding:11px 15px;font-size:19px;font-weight:900;display:flex;justify-content:space-between;align-items:center}.cd-trip{padding:14px;border-bottom:1px solid #e4ece6}.cd-trip:last-child{border-bottom:0}.cd-route{font-weight:800;line-height:1.8}.cd-meta{font-size:13px;color:#53645a;margin:7px 0}.cd-price{font-size:22px;font-weight:900;color:#08752b}.cd-actions{display:flex;gap:8px;margin-top:10px}.cd-btn{flex:1;border:0;border-radius:13px;padding:11px 8px;font:800 15px Cairo;background:#07852e;color:#fff}.cd-btn.red{background:#fff;color:#c32626;border:1px solid #d33}.cd-btn:disabled{opacity:.55}.cd-empty{padding:20px;text-align:center;color:#5d6b61}.cd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:12px}.cd-tile{border:1px solid #dce7df;border-radius:16px;background:#fff;padding:14px 8px;font:800 15px Cairo;color:#075f25;min-height:78px}.cd-tile small{display:block;color:#56645a;font-weight:500}.cd-bottom{position:fixed;z-index:46;bottom:0;left:50%;transform:translateX(-50%);width:min(520px,100%);background:#fff;border-top:1px solid #dce7df;display:grid;grid-template-columns:repeat(4,1fr);padding:7px 4px calc(7px + env(safe-area-inset-bottom,0))}.cd-bottom button{border:0;background:none;color:#304238;font:700 12px Cairo;padding:4px 0}.cd-bottom button b{display:block;font-size:22px;color:#08752b}.cd-notice{padding:10px 14px;color:#9b2525;font-size:13px;min-height:18px}
  .cd-wallet{padding:14px}.cd-wallet-balance{background:linear-gradient(135deg,#075d27,#0da640);color:#fff;border-radius:18px;padding:20px;text-align:center;margin-bottom:12px}.cd-wallet-balance span{display:block;font-size:14px}.cd-wallet-balance strong{display:block;font-size:29px;margin-top:8px;direction:ltr}.cd-wallet-info{background:#f0f6f1;border-radius:14px;padding:12px;margin-bottom:12px;line-height:1.9}.cd-wallet-item{padding:12px 4px;border-bottom:1px solid #e4ece6;display:flex;justify-content:space-between;gap:8px;align-items:center}.cd-wallet-item:last-child{border-bottom:0}.cd-wallet-item small{display:block;color:#68766c;font-size:12px}.cd-wallet-plus{color:#07852e;font-weight:900;direction:ltr}.cd-wallet-minus{color:#c32626;font-weight:900;direction:ltr}
  `;
  document.head.appendChild(style);

  function token() {
    try { return localStorage.getItem('ala_token'); }
    catch (e) { return null; }
  }

  function api(path, method, data) {
    var h = {};
    if (token()) h.authorization = 'Bearer ' + token();
    if (data) h['content-type'] = 'application/json';

    return fetch(path, {
      method: method || 'GET',
      headers: h,
      body: data ? JSON.stringify(data) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw Error(d.error || 'تعذر تنفيذ الطلب');
        return d;
      });
    });
  }

  function money(n) {
    return Number(n || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + ' ج.م';
  }

  function distanceMeters(lat1, lng1, lat2, lng2) {
    var rad = function (v) { return v * Math.PI / 180; };
    var dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function openNavigation(lat, lng) {
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
      notice('إحداثيات الوجهة غير متاحة.');
      return;
    }
    var url = 'https://www.google.com/maps/dir/?api=1&destination=' +
      encodeURIComponent(Number(lat) + ',' + Number(lng)) +
      '&travelmode=driving';
    window.location.href = url;
  }

  function node(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined) n.textContent = txt;
    return n;
  }

  function mount() {
    var body = document.getElementById('c-body');
    if (!body || !root.contains(body)) return;

    var banner = body.textContent || '';
    if (banner.indexOf('تم قبولك ككابتن') < 0) return;
    if (root.querySelector('.cd-wrap')) return;

    body.innerHTML = '';

    var wrap = node('div', 'cd-wrap');
    wrap.innerHTML = `
      <header class="cd-hero">
        <div class="cd-head">
          <button class="cd-icon" id="cd-alert" aria-label="الإشعارات">♧</button>
          <div class="cd-brand">على طريقي<small>Ala Tareeqi · لوحة الكابتن</small></div>
          <button class="cd-icon" id="cd-help" aria-label="الدعم">؟</button>
        </div>
        <div class="cd-driver">
          <div class="cd-avatar" id="cd-avatar" aria-label="الصورة الشخصية للكابتن">ك</div>
          <div>
            <h2 id="cd-name">الكابتن</h2>
            <p id="cd-car">كابتن على طريقي</p>
            <div class="cd-rating" id="cd-rating">⭐ جاري تحميل التقييم</div>
          </div>
        </div>
      </header>

      <div class="cd-online">
        <strong>حالة الاتصال</strong>
        <button class="cd-toggle" id="cd-toggle">جاري التحميل...</button>
      </div>

      <section class="cd-radius" aria-label="نطاق استقبال الطلبات">
        <label for="cd-radius-select">📍 نطاق استقبال الطلبات</label>
        <select id="cd-radius-select">
          <option value="2">طلبات في نطاق 2 كم</option>
          <option value="3">طلبات في نطاق 3 كم</option>
          <option value="5">طلبات في نطاق 5 كم</option>
          <option value="10">طلبات في نطاق 10 كم</option>
          <option value="60">أقصى مدى (حتى 60 كم)</option>
          <option value="0">بدون تحديد مسافة</option>
        </select>
        <small id="cd-radius-help">حدد أقصى مسافة بين موقعك ومكان انطلاق الراكب. يتم حفظ اختيارك تلقائيًا.</small>
      </section>

      <div class="cd-stats">
        <div class="cd-stat"><span>صافي الأرباح</span><b id="cd-earn">—</b></div>
        <div class="cd-stat"><span>الرحلات المكتملة</span><b id="cd-count">—</b></div>
        <div class="cd-stat"><span>متوسط التقييم</span><b id="cd-avg">—</b></div>
        <div class="cd-stat"><span>عدد التقييمات</span><b id="cd-rates">—</b></div>
      </div>

      <section class="cd-section">
        <div class="cd-section-head">
          <span>طلبات الرحلات</span>
          <span id="cd-refresh">↻</span>
        </div>
        <div id="cd-trips"><div class="cd-empty">جاري تحميل الرحلات...</div></div>
        <p class="cd-notice" id="cd-notice" role="status"></p>
      </section>

      <section class="cd-section">
        <div class="cd-section-head">خدمات الكابتن</div>
        <div class="cd-grid">
          <button class="cd-tile" data-panel="history">◷ سجل الرحلات<small>الرحلات المكتملة</small></button>
          <button class="cd-tile" data-panel="profile">♙ بياناتي ومستنداتي<small>حالة اعتماد الحساب</small></button>
          <button class="cd-tile" data-panel="wallet">▣ المحفظة<small>الرصيد والحركات</small></button>
          <button class="cd-tile" data-panel="support">☏ الدعم والمساعدة<small>التواصل والمساندة</small></button>
        </div>
        <div id="cd-panel"></div>
      </section>

      <nav class="cd-bottom">
        <button data-panel="home"><b>⌂</b>الرئيسية</button>
        <button data-panel="history"><b>◷</b>الرحلات</button>
        <button id="cd-online-nav"><b>●</b>متصل الآن</button>
        <button id="cd-account"><b>♙</b>حسابي</button>
      </nav>
    `;

    body.appendChild(wrap);

    document.getElementById('cd-toggle').addEventListener('click', toggleOnline);
    document.getElementById('cd-refresh').addEventListener('click', refresh);
    document.getElementById('cd-radius-select').addEventListener('change', saveRadius);
    document.getElementById('cd-online-nav').addEventListener('click', toggleOnline);

    document.getElementById('cd-account').addEventListener('click', function () {
      var b = document.getElementById('c-menu');
      if (b) b.click();
    });

    document.getElementById('cd-help').addEventListener('click', function () {
      panel('support');
    });

    document.getElementById('cd-alert').addEventListener('click', function () {
      panel('notifications');
    });

    wrap.querySelectorAll('[data-panel]').forEach(function (b) {
      b.addEventListener('click', function () {
        panel(b.getAttribute('data-panel'));
      });
    });

    refresh();
    loadMe();

    if (poll) clearInterval(poll);
    poll = setInterval(refresh, 4000);
  }

  window.addEventListener('pagehide', stopLocationSharing);

  function loadMe() {
    api('/api/me').then(function (d) {
      me = d.user || {};
      document.getElementById('cd-name').textContent = me.full_name || 'الكابتن';
      var avatar = document.getElementById('cd-avatar');
      avatar.textContent = (me.full_name || 'ك').trim().charAt(0);
      loadCaptainPhoto(avatar);
    }).catch(function () {});
  }

  function loadCaptainPhoto(avatar) {
    if (!avatar || !token()) return;
    fetch('/api/captain/photo', { headers: { authorization: 'Bearer ' + token() } })
      .then(function (response) {
        if (!response.ok) return null;
        return response.blob();
      })
      .then(function (blob) {
        if (!blob || !/^image\/(jpeg|png|webp)$/.test(blob.type)) return;
        var imageUrl = URL.createObjectURL(blob);
        var img = document.createElement('img');
        img.alt = 'الصورة الشخصية للكابتن';
        img.onload = function () { avatar.textContent = ''; avatar.appendChild(img); };
        img.onerror = function () { URL.revokeObjectURL(imageUrl); };
        img.src = imageUrl;
      })
      .catch(function () {});
  }

  function startLocationSharing() {
    if (!navigator.geolocation || gpsTimer !== null) return;
    function sendPosition() {
      if (!online || gpsSending) return;
      gpsSending = true;
      navigator.geolocation.getCurrentPosition(function(pos){
        var lat = pos.coords.latitude, lng = pos.coords.longitude;
        api('/api/captain/location','POST',{lat:lat,lng:lng})
          .catch(function(e){notice(e.message);})
          .then(function(){
            gpsSending = false;
            var trip = lastData && lastData.active;
            if (!trip || !trip.id || trip._geofenceBusy) return;
            var targetLat = trip.status === 'ongoing' ? trip.dest_lat : trip.pickup_lat;
            var targetLng = trip.status === 'ongoing' ? trip.dest_lng : trip.pickup_lng;
            if (trip.status !== 'accepted' && trip.status !== 'ongoing') return;
            if (distanceMeters(lat, lng, Number(targetLat), Number(targetLng)) > 120) return;
            trip._geofenceBusy = true;
            var endpoint = trip.status === 'ongoing' ? 'complete' : 'arrive';
            api('/api/captain/trips/' + encodeURIComponent(trip.id) + '/' + endpoint, 'POST', {})
              .then(function(){
                if (endpoint === 'arrive') {
                  notice('وصلت لموقع الراكب. تم إرسال إشعار له، اضغط بدء الرحلة.');
                } else {
                  showCaptainCashModal(trip.gross_price_egp || trip.price_egp);
                }
                refresh();
              })
              .catch(function(e){ trip._geofenceBusy = false; notice(e.message); });
          });
      },function(){
        gpsSending = false;
        notice('فعّل إذن الموقع ليظهر مكان سيارتك للركاب.');
      },{enableHighAccuracy:true,maximumAge:0,timeout:12000});
    }
    sendPosition();
    gpsTimer = setInterval(sendPosition, 5000);
  }
  function stopLocationSharing() {
    if(gpsTimer!==null){clearInterval(gpsTimer);gpsTimer=null;}
    gpsSending = false;
  }

  function saveRadius() {
    var select = document.getElementById('cd-radius-select');
    if (!select) return;
    var previous = select.dataset.saved || select.value;
    select.disabled = true;
    api('/api/captain/trips/radius', 'POST', { radius_km: Number(select.value) })
      .then(function (d) {
        select.dataset.saved = String(d.radius_km);
        select.dataset.changed = '';
        notice('تم حفظ نطاق استقبال الطلبات.');
        refresh();
      })
      .catch(function (e) {
        select.value = previous;
        notice(e.message);
      })
      .then(function () { select.disabled = false; });
  }

  function toggleOnline() {
    var b = document.getElementById('cd-toggle');
    if (!b || busy) return;

    busy = true;
    b.disabled = true;

    api('/api/captain/trips/online', 'POST', { online: !online })
      .then(function (d) {
        online = !!d.online;
        paintOnline();
        if(online) startLocationSharing(); else stopLocationSharing();
        refresh();
      })
      .catch(function (e) {
        notice(e.message);
      })
      .then(function () {
        busy = false;
        b.disabled = false;
      });
  }

  function paintOnline() {
    var b = document.getElementById('cd-toggle');
    if (!b) return;
    b.textContent = online ? 'متصل الآن' : 'غير متصل';
    b.classList.toggle('off', !online);
  }

  function notice(s) {
    var n = document.getElementById('cd-notice');
    if (n) n.textContent = s || '';
  }

  function showCaptainCashModal(amount) {
    var old = document.getElementById('cd-cash-modal');
    if (old) old.remove();
    var overlay = node('div');
    overlay.id = 'cd-cash-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(8,24,14,.62);display:flex;align-items:center;justify-content:center;padding:22px;';
    var dialog = node('section');
    dialog.setAttribute('role','dialog'); dialog.setAttribute('aria-modal','true'); dialog.setAttribute('aria-labelledby','cd-cash-title');
    dialog.style.cssText = 'width:min(430px,100%);background:#fff;border-radius:26px;padding:28px 22px 22px;text-align:center;box-shadow:0 18px 60px #0005;font-family:Cairo,Tahoma,sans-serif;color:#17251b;';
    var icon = node('div',null,'✓'); icon.style.cssText='width:62px;height:62px;border-radius:50%;background:#e6f5eb;color:#087b35;font-size:42px;font-weight:900;line-height:62px;margin:0 auto 12px;';
    var title = node('div',null,'تم إنهاء الرحلة بنجاح'); title.id='cd-cash-title'; title.style.cssText='font-size:22px;font-weight:900;margin-bottom:12px;';
    var value = node('div',null,money(amount)); value.style.cssText='font-size:clamp(32px,9vw,46px);font-weight:900;color:#087b35;direction:ltr;margin:8px 0 10px;';
    var detail = node('div',null,'استلم من الراكب المبلغ نقدًا'); detail.style.cssText='font-size:19px;font-weight:800;line-height:1.7;margin-bottom:22px;';
    var ok = node('button',null,'موافق'); ok.type='button'; ok.style.cssText='width:100%;border:0;border-radius:16px;background:#087b35;color:#fff;padding:15px;font:900 19px Cairo,Tahoma,sans-serif;';
    ok.addEventListener('click',function(){overlay.remove();});
    dialog.appendChild(icon);dialog.appendChild(title);dialog.appendChild(value);dialog.appendChild(detail);dialog.appendChild(ok);overlay.appendChild(dialog);document.body.appendChild(overlay);ok.focus();
  }

  function refresh() {
    if (!document.getElementById('cd-trips')) return;

    api('/api/captain/trips').then(function (d) {
      lastData = d;
      online = !!d.online;
      paintOnline();
      var radiusSelect = document.getElementById('cd-radius-select');
      if (radiusSelect && d.request_radius_km !== undefined && !radiusSelect.dataset.changed) {
        radiusSelect.value = String(d.request_radius_km);
        radiusSelect.dataset.saved = String(d.request_radius_km);
      }
      var radiusHelp = document.getElementById('cd-radius-help');
      if (radiusHelp) radiusHelp.textContent = d.needs_location
        ? 'فعّل إذن الموقع وانتظر تحديث موقعك حتى نستطيع ترتيب الطلبات حسب الأقرب وإرسالها لك.'
        : 'سيظهر لك فقط الطلبات التي تقع نقطة انطلاقها داخل النطاق الذي اخترته. يتم ترتيبها حسب الأقرب.';
      if(online) startLocationSharing(); else stopLocationSharing();
      renderTrips(d);

      var r = d.rating || {};
      document.getElementById('cd-rating').textContent =
        '⭐ ' + (r.avg || '—') + ' (' + (r.count || 0) + ' تقييم)';
      document.getElementById('cd-avg').textContent = r.avg || '—';
      document.getElementById('cd-rates').textContent = r.count || 0;
    }).catch(function (e) {
      notice(e.message);
    });

    api('/api/captain/wallet').then(function (d) {
      var summary = d.summary || {};
      document.getElementById('cd-earn').textContent =
        money(summary.net_earnings);
      document.getElementById('cd-count').textContent =
        summary.completed_trips || 0;
    }).catch(function () {
      api('/api/captain/trips/history').then(function (d) {
        var x = d.summary || {};
        document.getElementById('cd-earn').textContent = money(x.earnings);
        document.getElementById('cd-count').textContent = x.completed || 0;
      }).catch(function () {});
    });
  }

  function renderTrips(d) {
    var box = document.getElementById('cd-trips');
    box.innerHTML = '';

    if (d.active) {
      box.appendChild(tripCard(d.active, true));
      return;
    }

    var arr = d.open || [];
    if (!arr.length) {
      box.appendChild(node(
        'div',
        'cd-empty',
        online
          ? 'مفيش طلبات جديدة دلوقتي. هنحدّث الطلبات تلقائياً.'
          : 'فعّل الاتصال عشان تستقبل طلبات الرحلات.'
      ));
      return;
    }

    arr.forEach(function (t) {
      box.appendChild(tripCard(t, false));
    });
  }

  function tripCard(t, isActive) {
    var c = node('article', 'cd-trip');

    var state = {
      requested: 'طلب جديد',
      accepted: t.captain_arrived ? 'وصلت إلى الراكب · ابدأ الرحلة' : 'تم قبول الرحلة · جاري التوجه إلى الراكب',
      ongoing: 'الرحلة جارية إلى الوجهة',
      completed: 'مكتملة'
    }[t.status] || 'رحلة';

    c.appendChild(node('div', 'cd-meta', state));
    c.appendChild(node('div', 'cd-route', '📍 الانطلاق: ' + (t.pickup_text || 'غير محدد')));
    c.appendChild(node('div', 'cd-route', '🔴 الوجهة: ' + (t.dest_text || 'غير محدد')));
    c.appendChild(node(
      'div',
      'cd-meta',
      'بُعد الطلب عنك: ' + (t.pickup_distance_km == null ? 'غير محدد' : t.pickup_distance_km + ' كم') + ' · مسافة الرحلة: ' + (t.distance_km || '—') + ' كم · ' +
      (t.minutes || '—') + ' دقيقة · ' + ({economy:'اقتصادي',vip:'VIP',family:'عائلي',scooter:'سكوتر'}[t.car_type] || t.car_type || '')
    ));
    if (isActive && t.status !== 'requested') {
      c.appendChild(node('div', 'cd-price', 'صافي مستحقاتك: ' + money(t.net_price_egp)));
      c.appendChild(node('div', 'cd-meta', 'المبلغ الذي يستلمه الكابتن نقدًا من الراكب: ' + money(t.gross_price_egp || t.price_egp) + ' · عمولة المنصة: ' + money(t.commission_egp)));
    } else {
      c.appendChild(node('div', 'cd-price', 'صافي مستحقاتك بعد العمولة: ' + money(t.net_price_egp)));
      c.appendChild(node('div', 'cd-meta', 'سعر الراكب: ' + money(t.gross_price_egp || t.price_egp) + ' · عمولة المنصة: ' + money(t.commission_egp)));
    }
    var mapBox = node('div', 't-map');
    c.appendChild(mapBox);
    if (window.AlaTripMap) window.AlaTripMap.mount(mapBox, t, {stage: !isActive ? 'preview' : (t.status === 'ongoing' ? 'trip' : (t.captain_arrived ? 'preview' : 'pickup')), driverLocation: t.captain_location});

    var actions = node('div', 'cd-actions');

    function action(label, act, red) {
      var b = node('button', 'cd-btn' + (red ? ' red' : ''), label);
      b.type = 'button';

      b.addEventListener('click', function () {
        if (act === 'navigate-pickup') {
          openNavigation(t.pickup_lat, t.pickup_lng);
          return;
        }
        if (act === 'navigate-destination') {
          openNavigation(t.dest_lat, t.dest_lng);
          return;
        }
        b.disabled = true;

        api('/api/captain/trips/' + encodeURIComponent(t.id) + '/' + act, 'POST', {})
          .then(function () {
            if (act === 'complete') showCaptainCashModal(t.gross_price_egp || t.price_egp);
            return refresh();
          })
          .catch(function (e) {
            notice(e.message);
            b.disabled = false;
          });
      });

      actions.appendChild(b);
    }

    if (!isActive) {
      action('قبول الرحلة', 'accept', false);
      action('رفض', 'decline', true);
    } else if (t.status === 'accepted' && !t.captain_arrived) {
      action('الانتقال إلى الراكب · فتح خرائط Google', 'navigate-pickup', false);
      action('وصلت إلى الراكب', 'arrive', false);
      action('تحرير الرحلة', 'release', true);
    } else if (t.status === 'accepted' && t.captain_arrived) {
      action('بدء الرحلة إلى الوجهة', 'start', false);
    } else if (t.status === 'ongoing') {
      action('التوجه إلى وجهة الراكب · خرائط Google', 'navigate-destination', false);
      action('إنهاء الرحلة', 'complete', false);
    }

    c.appendChild(actions);
    return c;
  }

  function panel(which) {
    var p = document.getElementById('cd-panel');
    if (!p) return;

    p.innerHTML = '';

    if (which === 'home') return;

    if (which === 'history') {
      p.appendChild(node('div', 'cd-empty', 'جاري تحميل سجل الرحلات...'));

      api('/api/captain/trips/history').then(function (d) {
        p.innerHTML = '';
        var x = d.trips || [];

        if (!x.length) {
          p.appendChild(node('div', 'cd-empty', 'لا توجد رحلات مكتملة حتى الآن.'));
          return;
        }

        x.forEach(function (t) {
          var r = node('div', 'cd-trip');
          r.appendChild(node('b', null, (t.pickup_text || '') + ' ← ' + (t.dest_text || '')));
          r.appendChild(node('div', 'cd-meta', (t.updated_at || '') + ' · ' + money(t.price_egp)));
          p.appendChild(r);
        });
      }).catch(function (e) {
        p.textContent = e.message;
      });

      return;
    }

    if (which === 'wallet') {
      p.appendChild(node('div', 'cd-empty', 'جاري تحميل بيانات المحفظة...'));

      api('/api/captain/wallet').then(function (d) {
        p.innerHTML = '';

        var summary = d.summary || {};
        var movements = d.movements || [];
        var balance = Number(d.balance || 0);

        var wrap = node('div', 'cd-wallet');

        var balanceBox = node('div', 'cd-wallet-balance');
        balanceBox.appendChild(node('span', null, 'رصيد المحفظة الحالي'));
        balanceBox.appendChild(node('strong', null, money(balance)));
        wrap.appendChild(balanceBox);

        var info = node('div', 'cd-wallet-info');
        info.appendChild(node('div', null, 'صافي الأرباح: ' + money(summary.net_earnings)));
        info.appendChild(node('div', null, 'الرحلات المكتملة: ' + (summary.completed_trips || 0)));

        if (balance < 0) {
          info.appendChild(node(
            'div',
            null,
            'عليك مديونية مستحقة بقيمة ' + money(Math.abs(balance))
          ));
        } else {
          info.appendChild(node('div', null, 'لا توجد مديونية مسجلة على المحفظة.'));
        }

        wrap.appendChild(info);
        var wd = node('div', 'cd-wallet-info');
        wd.appendChild(node('b', null, 'طلب سحب الأرباح'));
        wd.appendChild(node('div', null, 'المتاح للسحب: جاري الحساب...'));
        var wa = node('input'); wa.type = 'number'; wa.min = '1'; wa.step = '0.01'; wa.placeholder = 'مبلغ السحب بالجنيه'; wa.inputMode = 'decimal'; wa.style.cssText = 'width:100%;padding:11px;border:1px solid #cbd8ce;border-radius:10px;margin-top:8px;font:inherit';
        var wn = node('input'); wn.maxLength = 120; wn.placeholder = 'ملاحظة أو طريقة استلام (اختياري)'; wn.style.cssText = wa.style.cssText;
        var wb = node('button', 'cd-btn', 'إرسال طلب السحب'); wb.type = 'button'; wb.style.marginTop = '8px';
        var we = node('div', 'cd-notice');
        wb.addEventListener('click', function () {
          we.textContent = ''; wb.disabled = true;
          api('/api/captain/withdrawals', 'POST', { amount: Number(wa.value), note: wn.value.trim() }).then(function () { panel('wallet'); }).catch(function (e) { we.textContent = e.message; wb.disabled = false; });
        });
        wd.appendChild(wa); wd.appendChild(wn); wd.appendChild(wb); wd.appendChild(we); wrap.appendChild(wd);
        api('/api/captain/withdrawals').then(function (x) {
          wd.childNodes[1].textContent = 'المتاح للسحب: ' + money(x.available) + ' · المحجوز: ' + money(x.reserved);
          var list = node('div'); list.appendChild(node('b', null, 'طلبات السحب السابقة'));
          (x.withdrawals || []).forEach(function (w) { list.appendChild(node('div', 'cd-wallet-item', (w.status === 'pending' ? 'قيد المراجعة' : w.status === 'approved' ? 'تمت الموافقة' : 'مرفوض') + ' · ' + money(w.amount) + ' ج · ' + (w.created_at || ''))); });
          if (!(x.withdrawals || []).length) list.appendChild(node('div', 'cd-empty', 'لا توجد طلبات سحب.'));
          wd.appendChild(list);
        }).catch(function () {});
        wrap.appendChild(node('h3', null, 'آخر حركات المحفظة'));

        if (!movements.length) {
          wrap.appendChild(node('div', 'cd-empty', 'لا توجد حركات مسجلة حتى الآن.'));
        } else {
          movements.forEach(function (m) {
            var item = node('div', 'cd-wallet-item');
            var details = node('div');

            details.appendChild(node('strong', null, m.description || m.type || 'حركة محفظة'));
            details.appendChild(node('small', null, m.created_at || ''));

            var amount = Number(m.amount || 0);
            var amountNode = node(
              'strong',
              amount >= 0 ? 'cd-wallet-plus' : 'cd-wallet-minus',
              (amount > 0 ? '+' : '') + money(amount)
            );

            item.appendChild(details);
            item.appendChild(amountNode);
            wrap.appendChild(item);
          });
        }

        p.appendChild(wrap);
      }).catch(function (e) {
        p.innerHTML = '';
        p.appendChild(node('div', 'cd-empty', 'تعذر تحميل المحفظة: ' + e.message));
      });

      return;
    }

    var messages = {
      profile: 'حسابك معتمد. إدارة بيانات السيارة والمستندات متاحة من شاشة الحساب الأصلية.',
      support: 'الدعم: لم يُضف رقم أو قناة تواصل إلى إعدادات هذا الإصدار بعد.',
      notifications: 'الإشعارات: يتم تحديث طلبات الرحلات تلقائياً أثناء اتصالك.'
    };

    p.appendChild(node('div', 'cd-empty', messages[which] || ''));
  }

  var observer = new MutationObserver(mount);
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true
  });

  mount();

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      refresh();
    } else if (poll) {
      clearInterval(poll);
      poll = null;
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && document.getElementById('cd-trips') && !poll) {
      poll = setInterval(refresh, 4000);
    }
  });

})();
