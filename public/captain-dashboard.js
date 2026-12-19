
// لوحة الكابتن — واجهة تشغيلية متصلة بواجهات الرحلات والمحفظة
(function () {
  'use strict';

  var root = document.getElementById('cap');
  if (!root) return;

  var active = false, busy = false, online = false, poll = null, me = null, lastData = null, gpsWatch = null, gpsTimer = null, lastGpsSent = 0, gpsSending = false, gpsErrorKey = '', gpsErrorShownAt = 0;

  var style = document.createElement('style');
  style.textContent = `
  #cap{position:fixed;inset:0;z-index:44;overflow:auto;background:#eef4f0;color:#13251a;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)}
  #cap .a-card{max-width:520px;min-height:100%;margin:auto;background:#eef4f0;box-shadow:none;padding:0 0 92px}
  #cap .a-top{display:none} #cap .a-body{padding:0!important}
  .cd-wrap{max-width:520px;margin:auto;font-family:Cairo,Tahoma,sans-serif}
  .cd-hero{background:linear-gradient(135deg,#075d27,#0da640 58%,#064d23);color:#fff;padding:18px 16px 22px;border-radius:0 0 28px 28px;position:relative;overflow:hidden}
  .cd-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.cd-brand{font-size:23px;font-weight:900;text-align:center;line-height:1.2}.cd-brand small{display:block;font-size:12px;font-weight:600}.cd-icon{border:0;border-radius:50%;width:44px;height:44px;background:#ffffff20;color:#fff;font-size:22px}
  .cd-driver{display:flex;align-items:center;gap:14px;margin-top:22px}.cd-avatar{width:82px;height:82px;border-radius:50%;border:4px solid white;background:#eaf4ed;color:#08772e;display:grid;place-items:center;font-size:32px;font-weight:900;flex:none}.cd-driver h2{font-size:20px;margin:0}.cd-driver p{margin:2px 0;font-size:14px;opacity:.95}.cd-rating{display:inline-block;background:#fff;color:#17241a;border-radius:20px;padding:3px 10px;margin-top:5px;font-weight:800}
  .cd-online{margin:-4px 12px 14px;position:relative;background:#fff;border-radius:22px;padding:13px 16px;box-shadow:0 4px 14px #1232;display:flex;align-items:center;justify-content:space-between;gap:10px}.cd-online strong{font-size:19px}.cd-radius{margin:0 12px 14px;background:#fff;border:1px solid #dce7df;border-radius:18px;padding:14px;box-shadow:0 2px 8px #1231}.cd-radius label{display:block;font-weight:900;margin-bottom:8px}.cd-radius select{width:100%;border:1px solid #cbd9ce;border-radius:12px;background:#f8fcf9;padding:12px;font:700 15px Cairo;color:#17351f}.cd-radius small{display:block;color:#627166;margin-top:7px;line-height:1.7}.cd-toggle{border:0;border-radius:30px;background:#07852e;color:#fff;padding:10px 18px;font:800 16px Cairo;min-width:150px}.cd-toggle.off{background:#b52d2d}.cd-toggle:disabled{opacity:.6}
  .cd-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:0 12px 14px}.cd-stat{background:#fff;border:1px solid #dce7df;border-radius:18px;padding:12px;text-align:center;box-shadow:0 2px 7px #1231}.cd-stat span{display:block;font-size:13px;color:#526258}.cd-stat b{display:block;color:#08752b;font-size:23px;direction:ltr}.cd-section{margin:0 12px 14px;background:#fff;border:1px solid #dce7df;border-radius:20px;overflow:hidden;box-shadow:0 2px 8px #1231}.cd-section-head{background:#087b2d;color:white;padding:11px 15px;font-size:19px;font-weight:900;display:flex;justify-content:space-between;align-items:center}.cd-trip{padding:14px;border-bottom:1px solid #e4ece6}.cd-trip:last-child{border-bottom:0}.cd-route{font-weight:800;line-height:1.8}.cd-meta{font-size:13px;color:#53645a;margin:7px 0}.cd-price{font-size:22px;font-weight:900;color:#08752b}.cd-actions{display:flex;gap:8px;margin-top:10px}.cd-btn{flex:1;border:0;border-radius:13px;padding:11px 8px;font:800 15px Cairo;background:#07852e;color:#fff}.cd-btn.red{background:#fff;color:#c32626;border:1px solid #d33}.cd-btn:disabled{opacity:.55}.cd-empty{padding:20px;text-align:center;color:#5d6b61}.cd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:12px}.cd-tile{border:1px solid #dce7df;border-radius:16px;background:#fff;padding:14px 8px;font:800 15px Cairo;color:#075f25;min-height:78px}.cd-tile small{display:block;color:#56645a;font-weight:500}.cd-bottom{position:fixed;z-index:46;bottom:0;left:50%;transform:translateX(-50%);width:min(520px,100%);background:#fff;border-top:1px solid #dce7df;display:grid;grid-template-columns:repeat(4,1fr);padding:7px 4px calc(7px + env(safe-area-inset-bottom,0))}.cd-bottom button{border:0;background:none;color:#304238;font:700 12px Cairo;padding:4px 0}.cd-bottom button b{display:block;font-size:22px;color:#08752b}.cd-notice{padding:10px 14px;color:#9b2525;font-size:13px;min-height:18px}
  .cd-wallet{padding:14px}.cd-wallet-balance{background:linear-gradient(135deg,#075d27,#0da640);color:#fff;border-radius:18px;padding:20px;text-align:center;margin-bottom:12px}.cd-wallet-balance span{display:block;font-size:14px}.cd-wallet-balance strong{display:block;font-size:29px;margin-top:8px;direction:ltr}.cd-wallet-info{background:#f0f6f1;border-radius:14px;padding:12px;margin-bottom:12px;line-height:1.9}.cd-wallet-item{padding:12px 4px;border-bottom:1px solid #e4ece6;display:flex;justify-content:space-between;gap:8px;align-items:center}.cd-wallet-item:last-child{border-bottom:0}.cd-wallet-item small{display:block;color:#68766c;font-size:12px}.cd-wallet-plus{color:#07852e;font-weight:900;direction:ltr}.cd-wallet-minus{color:#c32626;font-weight:900;direction:ltr}
  /* تحسين بصري متجاوب لشاشة الكابتن مع الحفاظ على وظائفها الحالية */
  #cap{background:#f3f8f4}
  #cap .cd-wrap{padding-bottom:12px}
  #cap .cd-hero{padding:20px 18px 26px;border-radius:0 0 30px 30px;background:radial-gradient(circle at 8% 8%,#ffffff22 0 2px,transparent 3px),linear-gradient(145deg,#064c24 0%,#087c32 58%,#10a34a 100%);box-shadow:0 9px 24px #075b2926}
  #cap .cd-brand{font-size:25px;letter-spacing:-.4px}
  #cap .cd-driver{margin-top:24px;gap:13px}
  #cap .cd-avatar{width:76px;height:76px;border:3px solid #fff;box-shadow:0 5px 18px #001b0b35;background:linear-gradient(145deg,#fff,#dcefe2);font-size:30px}
  #cap .cd-driver h2{font-size:21px;font-weight:900}
  #cap .cd-driver p{font-size:13px;line-height:1.7;opacity:.98}
  #cap .cd-rating{background:#fff;color:#075d29;padding:4px 12px;font-size:13px;box-shadow:0 2px 8px #00210d22}
  #cap .cd-online{margin:-13px 13px 14px;border:1px solid #d8eadf;border-radius:22px;padding:15px 16px;box-shadow:0 8px 22px #173c2412}
  #cap .cd-online strong{font-size:18px}
  #cap .cd-toggle{min-width:138px;box-shadow:0 4px 12px #07852e25}
  #cap .cd-toggle.off{box-shadow:none}
  #cap .cd-radius{border-radius:20px;padding:15px;margin-left:13px;margin-right:13px;box-shadow:0 5px 16px #173c2410}
  #cap .cd-radius select{font-size:16px;min-height:48px}
  #cap .cd-stats{gap:11px;padding:0 13px 16px}
  #cap .cd-stat{border-radius:20px;padding:14px 10px;box-shadow:0 5px 16px #173c2410}
  #cap .cd-stat b{font-size:25px;margin-top:3px}
  #cap .cd-section{margin:0 13px 16px;border-radius:22px;box-shadow:0 6px 18px #173c2410}
  #cap .cd-section-head{padding:14px 16px;font-size:19px;min-height:54px}
  #cap .cd-trip{padding:16px;border-bottom:1px solid #e8efe9}
  #cap .cd-route{font-size:15px;line-height:1.9;overflow-wrap:anywhere}
  #cap .cd-meta{font-size:13px;line-height:1.8}
  #cap .cd-price{font-size:24px;line-height:1.5}
  #cap .cd-actions{gap:10px;margin-top:14px}
  #cap .cd-btn{min-height:48px;border-radius:15px;font-size:15px;box-shadow:0 3px 9px #087b2d18}
  #cap .cd-btn.red{box-shadow:none}
  #cap .cd-grid{gap:10px;padding:13px}
  #cap .cd-tile{border-radius:18px;min-height:88px;box-shadow:0 3px 10px #173c240c}
  #cap .cd-bottom{box-shadow:0 -5px 18px #173c2410;border-radius:18px 18px 0 0}
  #cap .cd-bottom button{font-size:12px;min-height:54px}
  #cap .cd-bottom button b{font-size:23px}
  #cap .cd-notice{font-size:14px;line-height:1.7}
  @media(min-width:600px){#cap .cd-wrap{max-width:560px}#cap .cd-hero{padding-left:22px;padding-right:22px}}
  @media(max-width:360px){#cap .cd-stats{gap:7px;padding-left:9px;padding-right:9px}#cap .cd-stat b{font-size:20px}#cap .cd-actions{flex-direction:column}}
  #cap .cd-driver{align-items:center;justify-content:flex-start;min-height:112px}
  #cap .cd-driver>div:last-child{flex:1;min-width:0}
  #cap .cd-avatar{width:88px;height:88px;border:3px solid #fff;box-shadow:0 5px 18px #001b0b35}
  #cap .cd-online{background:linear-gradient(110deg,#fff 0%,#e8f7ed 100%);border:1px solid #d5eadc;min-height:82px}
  #cap .cd-radius{background:linear-gradient(145deg,#fff,#f7fbf8)}
  #cap .cd-section-head{background:linear-gradient(105deg,#075d27,#0a963b)}
  #cap .cd-trip{padding:17px;background:#fff}
  #cap .cd-trip .t-map{height:168px;overflow:hidden;border-radius:17px;margin:12px 0;background:#e8f0eb;border:1px solid #dce8df}
  #cap .cd-empty{margin:12px;padding:23px 16px;border-radius:18px;background:linear-gradient(145deg,#f3faf5,#fff);border:1px dashed #b9d9c3;color:#42604b;font-weight:700;line-height:1.9}
  #cap .cd-notice{margin:8px 13px 12px;border-radius:14px;background:#f3f8f4;color:#52685a;font-weight:700}
  #cap .cd-notice:empty{display:none}
  #cap .cd-tile{background:linear-gradient(145deg,#fff,#f7fbf8);color:#075d29}
  #cap .cd-bottom{max-width:520px;left:50%;right:auto}
  @media(max-width:380px){#cap .cd-driver h2{font-size:18px}#cap .cd-avatar{width:76px;height:76px}#cap .cd-online{padding:12px}#cap .cd-toggle{min-width:120px;font-size:14px}}

  /* التصميم النهائي المعتمد - Mobile first */
  #cap{background:#f1f6f2;color:#14231a;overscroll-behavior:contain}
  #cap .a-card{max-width:560px;padding:0 0 calc(104px + env(safe-area-inset-bottom,0px));background:#f1f6f2}
  #cap .cd-wrap{width:100%;max-width:560px;margin:0 auto;padding:0 0 14px;font-family:Cairo,Tahoma,sans-serif;box-sizing:border-box}
  #cap .cd-wrap *{box-sizing:border-box}
  #cap .cd-hero{padding:14px 14px 18px;border-radius:0 0 28px 28px;background:linear-gradient(145deg,#07552a,#078737 65%,#0b9b43);box-shadow:0 5px 18px #07552a20;color:#fff}
  #cap .cd-head{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:8px}
  #cap .cd-icon{width:42px;height:42px;border:0;border-radius:50%;background:#ffffff20;color:#fff;font:800 22px Cairo}
  #cap .cd-brand{font-size:clamp(20px,6vw,25px);font-weight:900;line-height:1.2;text-align:center;white-space:nowrap}
  #cap .cd-brand small{display:block;font-size:11px;font-weight:700}
  #cap .cd-driver{display:grid;grid-template-columns:minmax(0,1fr) 84px;align-items:center;gap:12px;margin-top:16px;min-height:88px}
  #cap .cd-driver-info{grid-column:1;grid-row:1;min-width:0;text-align:right}
  #cap .cd-driver-info h2{font-size:clamp(17px,5vw,21px);line-height:1.35;margin:0 0 3px;overflow-wrap:anywhere}
  #cap .cd-driver-info p{font-size:12px;line-height:1.6;margin:0;opacity:.95;overflow-wrap:anywhere}
  #cap .cd-rating{display:inline-block;margin-top:5px;padding:3px 9px;border-radius:20px;background:#fff;color:#075d29;font-size:12px;font-weight:900}
  #cap .cd-avatar{grid-column:2;grid-row:1;width:82px;height:82px;min-width:82px;border:3px solid #fff;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#e8f5eb;color:#087b35;font-size:28px;font-weight:900}
  #cap .cd-avatar img{display:block;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:cover;object-position:center;border-radius:50%}
  #cap .cd-car-badge{display:flex;align-items:center;justify-content:flex-start;gap:9px;margin-top:10px;padding:9px 11px;background:#ffffffed;color:#17251b;border-radius:14px;font-size:12px;font-weight:800}
  #cap .cd-car-badge .car-emoji{font-size:23px}
  #cap .cd-online{margin:12px 12px 10px;padding:12px 14px;min-height:76px;border:1px solid #d8e9dd;border-radius:20px;background:#fff;box-shadow:0 4px 14px #183d2510;display:flex;align-items:center;justify-content:space-between;gap:10px}
  #cap .cd-online strong{display:block;font-size:18px;line-height:1.4}
  #cap .cd-online small{display:block;color:#59695e;font-size:11px;line-height:1.5}
  #cap .cd-toggle{flex:none;min-width:116px;min-height:46px;padding:8px 13px;border:0;border-radius:28px;background:#078637;color:#fff;font:900 14px Cairo;box-shadow:0 3px 9px #07863725}
  #cap .cd-toggle.off{background:#8b9690;box-shadow:none}
  #cap .cd-radius{margin:0 12px 10px;padding:10px 12px;border:1px solid #dce9df;border-radius:17px;background:#fff;box-shadow:0 3px 10px #183d250b}
  #cap .cd-radius-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0}
  #cap .cd-radius-title label{margin:0;font-size:13px;font-weight:900}
  #cap .cd-radius select{width:48%;min-height:42px;padding:7px 10px;border:0;border-radius:13px;background:#e6f6eb;color:#075d29;font:900 14px Cairo}
  #cap .cd-radius small{display:none}
  #cap .cd-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;padding:0 12px 11px}
  #cap .cd-stat{min-width:0;min-height:86px;padding:10px 5px;border:1px solid #e0e9e2;border-radius:17px;background:#fff;text-align:center;box-shadow:0 3px 10px #183d250a;display:flex;flex-direction:column;justify-content:center}
  #cap .cd-stat span{font-size:clamp(10px,2.7vw,12px);line-height:1.45;color:#56645a;overflow-wrap:anywhere}
  #cap .cd-stat b{font-size:clamp(15px,4.4vw,21px);line-height:1.4;margin-top:4px;color:#087b35;direction:ltr;overflow-wrap:anywhere}
  #cap .cd-stat:nth-child(2) b{color:#17251b}
  #cap .cd-section{margin:0 12px 14px;border:1px solid #dce9df;border-radius:20px;background:#fff;overflow:hidden;box-shadow:0 4px 14px #183d2510}
  #cap .cd-section-head{min-height:50px;padding:10px 13px;background:#fff;color:#14231a;font-size:17px;font-weight:900;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e7eee8}
  #cap #cd-refresh{border:0;border-radius:22px;background:#e5f6ea;color:#087b35;padding:7px 11px;font:800 12px Cairo}
  #cap .cd-trip{padding:12px;border-bottom:1px solid #e6eee8;background:#fff}
  #cap .cd-trip:last-child{border-bottom:0}
  #cap .cd-trip .cd-meta{margin:5px 0;color:#53645a;font-size:11px;line-height:1.6}
  #cap .cd-trip .cd-route{font-size:13px;line-height:1.7;font-weight:800;overflow-wrap:anywhere}
  #cap .cd-trip .t-map{height:142px;max-height:142px;margin:10px 0;border:1px solid #dce9df;border-radius:14px;overflow:hidden;background:#eaf3ed}
  #cap .cd-trip .cd-price{font-size:20px;line-height:1.45;color:#087b35;font-weight:900}
  #cap .cd-trip .cd-actions{display:grid;grid-template-columns:1.25fr .85fr;gap:8px;margin-top:11px}
  #cap .cd-trip .cd-btn{min-width:0;min-height:45px;padding:8px 7px;border:0;border-radius:24px;background:#078637;color:#fff;font:900 14px Cairo;box-shadow:0 3px 9px #07863720}
  #cap .cd-trip .cd-btn.red{background:#fff;color:#d32626;border:1.5px solid #df3333;box-shadow:none}
  #cap .cd-empty{margin:10px;padding:18px 12px;border:1px dashed #bcd9c5;border-radius:15px;background:#f2faf4;color:#4c6353;text-align:center;font-size:13px;line-height:1.8;font-weight:700}
  #cap .cd-notice{margin:6px 12px 10px;padding:8px 10px;border-radius:12px;background:#f4f8f5;color:#52685a;font-size:12px;line-height:1.6}
  #cap .cd-notice:empty{display:none}
  #cap .cd-panel-new:empty{display:none}
  #cap .cd-panel-new:not(:empty){margin:0 12px 14px;background:#fff;border:1px solid #dce7df;border-radius:18px;overflow:hidden}
  #cap .cd-bottom{position:fixed;z-index:46;left:50%;right:auto;bottom:0;transform:translateX(-50%);width:min(560px,100%);max-width:100%;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;padding:6px 5px calc(6px + env(safe-area-inset-bottom,0px));border-top:1px solid #e0e9e2;border-radius:18px 18px 0 0;background:#fffffff7;box-shadow:0 -5px 18px #173c2410}
  #cap .cd-bottom button{min-width:0;min-height:55px;padding:4px 1px;border:0;border-radius:13px;background:transparent;color:#273b2e;font:700 10px Cairo;white-space:nowrap}
  #cap .cd-bottom button b{display:block;color:#087b35;font-size:21px;line-height:1.3}
  #cap .cd-bottom button.is-active{background:#e4f6e9;color:#075d29}
  #cap .cd-wallet{padding:12px}
  #cap .cd-trip-main{display:grid;grid-template-columns:minmax(0,1fr) minmax(112px,42%);gap:10px;align-items:stretch}
  #cap .cd-trip-details{min-width:0;display:flex;flex-direction:column;justify-content:center}
  #cap .cd-trip .t-map{height:136px;max-height:136px;margin:0}
  #cap .cd-trip-amounts{margin-top:10px;padding:10px 12px;border-radius:14px;background:#e8f7ed}
  #cap .cd-trip-amounts .cd-price{font-size:21px}
  #cap .cd-trip-amounts .cd-meta{margin:3px 0 0}
    @media(max-width:429px){#cap .cd-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#cap .cd-stat{min-height:78px;padding:9px 6px}#cap .cd-stat span{font-size:12px}#cap .cd-stat b{font-size:19px}}
  @media(min-width:430px){#cap .cd-wrap{max-width:560px}#cap .cd-driver{grid-template-columns:minmax(0,1fr) 90px}#cap .cd-avatar{width:88px;height:88px}#cap .cd-trip .t-map{height:165px;max-height:165px}}
  @media(max-width:360px){#cap .cd-hero{padding-left:11px;padding-right:11px}#cap .cd-avatar{width:70px;height:70px;min-width:70px}#cap .cd-online{margin-left:9px;margin-right:9px;padding:10px}#cap .cd-toggle{min-width:100px;font-size:12px}#cap .cd-stats{gap:5px;padding-left:9px;padding-right:9px}#cap .cd-stat{min-height:78px;padding:8px 3px}#cap .cd-section{margin-left:9px;margin-right:9px}#cap .cd-trip .cd-actions{grid-template-columns:1fr 1fr}#cap .cd-bottom button{font-size:9px}}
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
          <button class="cd-icon" id="cd-help" aria-label="الدعم">☰</button>
        </div>
        <div class="cd-driver">
          <div class="cd-driver-info">
            <h2 id="cd-name">الكابتن</h2>
            <p id="cd-car">بيانات السيارة</p>
            <div class="cd-rating" id="cd-rating">⭐ جاري تحميل التقييم</div>
          </div>
          <div class="cd-avatar" id="cd-avatar">ك</div>
        </div>
      </header>

      <section class="cd-online">
        <div><strong id="cd-online-title">حالة الاتصال</strong><small id="cd-online-caption">جاري تحميل حالة الاتصال...</small></div>
        <button class="cd-toggle" id="cd-toggle">جاري التحميل...</button>
      </section>

      <section class="cd-stats">
        <div class="cd-stat"><span>الرصيد</span><b id="cd-balance">—</b></div>
        <div class="cd-stat"><span>صافي الأرباح</span><b id="cd-earn">—</b></div>
        <div class="cd-stat"><span>عدد الرحلات</span><b id="cd-count">—</b></div>
        <div class="cd-stat"><span>متوسط التقييم</span><b id="cd-avg">—</b></div>
      </section>

      <section class="cd-radius" aria-label="نطاق استقبال الطلبات">
        <div class="cd-radius-title"><label for="cd-radius-select">📍 نطاق استقبال الطلبات</label>
          <select id="cd-radius-select">
            <option value="2">2 كم</option><option value="3">3 كم</option><option value="5">5 كم</option>
            <option value="10">10 كم</option><option value="60">60 كم</option><option value="0">بدون تحديد</option>
          </select>
        </div>
        <small id="cd-radius-help">تظهر الطلبات القريبة حسب النطاق المختار.</small>
      </section>

      <section class="cd-section">
        <div class="cd-section-head"><span>🚘 طلبات الرحلات القريبة</span><button id="cd-refresh" type="button">↻ تحديث</button></div>
        <div id="cd-trips"><div class="cd-empty">جاري تحميل الرحلات...</div></div>
        <p class="cd-notice" id="cd-notice" role="status"></p>
      </section>
      <div id="cd-panel" class="cd-panel-new"></div>

      <nav class="cd-bottom" aria-label="التنقل الرئيسي">
        <button data-panel="home" class="is-active"><b>⌂</b>الرئيسية</button>
        <button data-panel="history"><b>◷</b>الرحلات</button>
        <button id="cd-online-nav"><b>●</b>متصل الآن</button>
        <button data-panel="wallet"><b>▣</b>المحفظة</button>
        <button id="cd-account"><b>♙</b>حسابي</button>
      </nav>
    `;

    body.appendChild(wrap);

    document.getElementById('cd-toggle').addEventListener('click', toggleOnline);
    document.getElementById('cd-refresh').addEventListener('click', refresh);
    document.getElementById('cd-radius-select').addEventListener('change', saveRadius);
    var onlineNav = document.getElementById('cd-online-nav');
    if (onlineNav) onlineNav.addEventListener('click', toggleOnline);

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
      var profile = d.captain || {};
      var vehicle = [profile.car_model, profile.car_plate ? 'لوحة ' + profile.car_plate : ''].filter(Boolean).join(' · ');
      var classNames = {economy:'اقتصادي',vip:'VIP',family:'عائلي',scooter:'سكوتر'};
      var carLine = [classNames[profile.car_class] || profile.car_class, vehicle].filter(Boolean).join(' · ');
      document.getElementById('cd-car').textContent = carLine || 'كابتن على طريقي';
    }).catch(function () {});
  }

  function loadCaptainPhoto(avatar) {
    if (!avatar || !token()) return;
    fetch('/api/captain/photo', {headers:{authorization:'Bearer ' + token()}})
      .then(function(r){ if(!r.ok) return null; return r.blob(); })
      .then(function(blob){
        if(!blob || !/^image\/(jpeg|png|webp)$/.test(blob.type)) return;
        var url = URL.createObjectURL(blob), img = document.createElement('img');
        img.alt = 'الصورة الشخصية للكابتن';
        img.onload = function(){ avatar.textContent=''; avatar.appendChild(img); };
        img.onerror = function(){ URL.revokeObjectURL(url); };
        img.src = url;
      }).catch(function(){});
  }

  function startLocationSharing() {
    if (!navigator.geolocation || gpsTimer !== null) return;
    function sendPosition() {
      if (!online || gpsSending) return;
      gpsSending = true;
      navigator.geolocation.getCurrentPosition(function(pos){
        gpsErrorKey = '';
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
      },function(err){
        gpsSending = false;
        var code = err && err.code;
        var key = code === 1 ? 'permission' : code === 2 ? 'unavailable' : code === 3 ? 'timeout' : 'unknown';
        var message = key === 'permission'
          ? 'إذن الموقع مرفوض من المتصفح. افتح إعدادات الموقع لهذا الموقع واسمح بالوصول.'
          : key === 'unavailable'
            ? 'إذن الموقع مسموح، لكن الهاتف لم يحدد موقعك. فعّل خدمة الموقع GPS وحاول مرة أخرى.'
            : key === 'timeout'
              ? 'تحديد الموقع أخذ وقتًا أطول من المعتاد. تأكد من تشغيل GPS وحاول مرة أخرى.'
              : 'تعذر تحديد موقعك حاليًا. تأكد من تشغيل خدمة الموقع وحاول مرة أخرى.';
        var now = Date.now();
        if (key !== gpsErrorKey || now - gpsErrorShownAt > 60000) {
          notice(message);
          gpsErrorKey = key;
          gpsErrorShownAt = now;
        }
      },{enableHighAccuracy:true,maximumAge:15000,timeout:20000});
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
    var caption = document.getElementById('cd-online-caption');
    if (caption) caption.textContent = online ? 'أنت جاهز لاستقبال الرحلات' : 'فعّل الاتصال لبدء استقبال الطلبات';
    var nav = document.getElementById('cd-online-nav');
    if (nav) { nav.innerHTML = '<b>●</b>' + (online ? 'متصل الآن' : 'غير متصل'); nav.classList.toggle('is-active', online); }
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
        ? 'نحتاج إلى تحديد موقعك الحالي لترتيب الطلبات حسب الأقرب. تأكد من تشغيل GPS والسماح للموقع بالوصول.'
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
      var balanceNode = document.getElementById('cd-balance');
      if (balanceNode) balanceNode.textContent = money(d.balance || 0);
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

    var main = node('div', 'cd-trip-main');
    var details = node('div', 'cd-trip-details');
    details.appendChild(node('div', 'cd-route', '📍 الانطلاق: ' + (t.pickup_text || 'غير محدد')));
    details.appendChild(node('div', 'cd-route', '🔴 الوجهة: ' + (t.dest_text || 'غير محدد')));
    details.appendChild(node('div', 'cd-meta',
      'مسافة الرحلة: ' + (t.distance_km || '—') + ' كم · ' + (t.minutes || '—') + ' دقيقة · ' +
      ({economy:'اقتصادي',vip:'VIP',family:'عائلي',scooter:'سكوتر'}[t.car_type] || t.car_type || '')
    ));
    main.appendChild(details);
    var mapBox = node('div', 't-map');
    main.appendChild(mapBox);
    c.appendChild(main);
    if (window.AlaTripMap) window.AlaTripMap.mount(mapBox, t, {stage: !isActive ? 'preview' : (t.status === 'ongoing' ? 'trip' : (t.captain_arrived ? 'preview' : 'pickup')), driverLocation: t.captain_location});

    var amountBox = node('div', 'cd-trip-amounts');
    if (isActive && t.status !== 'requested') {
      amountBox.appendChild(node('div', 'cd-price', 'صافي مستحقاتك: ' + money(t.net_price_egp)));
      amountBox.appendChild(node('div', 'cd-meta', 'المبلغ النقدي من الراكب: ' + money(t.gross_price_egp || t.price_egp) + ' · عمولة المنصة: ' + money(t.commission_egp)));
    } else {
      amountBox.appendChild(node('div', 'cd-price', 'صافي مستحقاتك: ' + money(t.net_price_egp)));
      amountBox.appendChild(node('div', 'cd-meta', 'سعر الراكب: ' + money(t.gross_price_egp || t.price_egp) + ' · عمولة المنصة: ' + money(t.commission_egp)));
    }
    c.appendChild(amountBox);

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
    var navButtons = root.querySelectorAll('.cd-bottom [data-panel]');
    navButtons.forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-panel') === which); });

    if (which === 'home') { navButtons.forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-panel') === 'home'); }); return; }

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
