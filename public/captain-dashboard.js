
// لوحة الكابتن — واجهة تشغيلية متصلة بواجهات الرحلات والمحفظة
(function () {
  'use strict';

  var root = document.getElementById('cap');
  if (!root) return;

  var active = false, busy = false, online = false, poll = null, me = null, lastData = null, gpsWatch = null, gpsTimer = null, lastGpsSent = 0, gpsSending = false, gpsErrorKey = '', gpsErrorShownAt = 0, walletBalanceVisible = true;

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
  .cd-wallet{padding:12px 13px 18px}.cd-wallet-balance{position:relative;overflow:hidden;background:radial-gradient(circle at 18% 30%,#ffffff26,transparent 34%),linear-gradient(125deg,#064c24,#078b35 58%,#075b29);border:3px solid #fff;color:#fff;border-radius:25px;padding:23px 18px;text-align:right;margin-bottom:12px;box-shadow:0 7px 18px #08752b2b}.cd-wallet-balance span{display:block;font-size:15px;font-weight:800}.cd-wallet-balance strong{display:block;font-size:34px;margin-top:7px;direction:ltr;text-align:right}.cd-wallet-balance small{display:block;font-size:13px;margin-top:7px;opacity:.92}.cd-wallet-cards{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0}.cd-wallet-mini{border:2px solid #fff;border-radius:20px;padding:12px 9px;box-shadow:0 4px 12px #1232;min-width:0}.cd-wallet-mini b{display:block;font-size:14px;color:#17251b}.cd-wallet-mini strong{display:block;font-size:23px;margin-top:5px;direction:ltr;text-align:center;color:#075d27}.cd-wallet-mini.reward{background:linear-gradient(135deg,#fff7d5,#ffe69a)}.cd-wallet-mini.held{background:linear-gradient(135deg,#eff8ff,#d8efff)}.cd-wallet-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0}.cd-wallet-action{border:0;border-radius:18px;min-height:54px;padding:10px 7px;font:900 16px Cairo;background:linear-gradient(135deg,#08a63e,#006d27);color:#fff;box-shadow:0 4px 12px #08752b35}.cd-wallet-action.outline{background:#fff;color:#075d27;border:2px solid #08752b}.cd-wallet-action:disabled{opacity:.65}.cd-wallet-earn{background:linear-gradient(130deg,#00a94a,#075b29);color:#fff;border-radius:22px;padding:12px;margin:14px 0;box-shadow:0 5px 15px #075b2928}.cd-wallet-earn h3{margin:0 0 9px;font-size:17px}.cd-wallet-earn-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;background:#fff;color:#102016;border-radius:15px;padding:10px 5px}.cd-wallet-earn-grid div{text-align:center;border-left:1px solid #d9e8dd;padding:3px}.cd-wallet-earn-grid div:last-child{border:0}.cd-wallet-earn-grid small{display:block;font-size:11px;color:#53645a}.cd-wallet-earn-grid b{display:block;font-size:15px;color:#075d27;direction:ltr}.cd-wallet-info{background:#f0f6f1;border-radius:14px;padding:12px;margin-bottom:12px;line-height:1.9}.cd-wallet-item{padding:12px 4px;border-bottom:1px solid #e4ece6;display:flex;justify-content:space-between;gap:8px;align-items:center}.cd-wallet-item:last-child{border-bottom:0}.cd-wallet-item small{display:block;color:#68766c;font-size:12px}.cd-wallet-plus{color:#07852e;font-weight:900;direction:ltr}.cd-wallet-minus{color:#c32626;font-weight:900;direction:ltr}.cd-wallet-subhead{font-weight:900;font-size:18px;margin:17px 2px 8px;color:#123d21}.cd-wallet-methods{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:8px 0 14px}.cd-wallet-method{background:#fff;border:1px solid #dce8df;border-radius:15px;padding:12px 5px;text-align:center;font-size:13px;font-weight:800;color:#174326}.cd-wallet-note{font-size:12px;color:#607166;line-height:1.7;margin:6px 2px 12px}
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

  /* إعادة بناء لوحة الكابتن: تخطيط مختصر بدل تكديس أقسام النسخة القديمة */
  #cap .cd-wrap{max-width:560px;padding:0 0 104px;background:#f1f7f3}
  #cap .cd-hero-new{padding:15px 18px 22px;border-radius:0 0 28px 28px;box-shadow:0 8px 22px #075b2924}
  #cap .cd-hero-new .cd-head{margin-bottom:8px}
  #cap .cd-hero-new .cd-driver{margin-top:14px;min-height:84px;gap:13px}
  #cap .cd-hero-new .cd-avatar{width:78px;height:78px;min-width:78px;overflow:hidden;border-radius:50%;display:grid;place-items:center}
  #cap .cd-avatar img{display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;object-fit:cover!important;object-position:center!important;border-radius:50%!important}
  #cap .cd-driver-info{min-width:0;flex:1}
  #cap .cd-driver-info h2{margin:0 0 2px;font-size:20px;line-height:1.4}
  #cap .cd-driver-info p{margin:0;font-size:13px;line-height:1.6;overflow-wrap:anywhere}
  #cap .cd-online-new{margin:12px 13px 11px;min-height:76px;padding:12px 15px;border-radius:20px;display:flex;align-items:center}
  #cap .cd-online-new>div{display:flex;flex-direction:column;gap:3px}
  #cap .cd-online-new strong{font-size:18px}
  #cap .cd-online-new small{font-size:12px;color:#65746a}
  #cap .cd-radius-new{margin:0 13px 12px;padding:12px 14px;border-radius:18px}
  #cap .cd-radius-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:7px}
  #cap .cd-radius-title label{margin:0;font-size:14px}
  #cap .cd-radius-new select{min-height:44px;padding:9px 12px;font-size:14px}
  #cap .cd-radius-new small{font-size:11px;line-height:1.5}
  #cap .cd-stats-new{gap:9px;padding:0 13px 12px}
  #cap .cd-stats-new .cd-stat{min-height:82px;padding:11px 8px;border-radius:18px;display:flex;flex-direction:column;justify-content:center}
  #cap .cd-stats-new .cd-stat span{font-size:12px}
  #cap .cd-stats-new .cd-stat b{font-size:22px;margin-top:2px}
  #cap .cd-requests-new{margin:0 13px 14px;border-radius:20px}
  #cap .cd-requests-new .cd-section-head{min-height:52px;padding:11px 14px;font-size:17px}
  #cap #cd-refresh{border:0;background:#ffffff24;color:#fff;border-radius:20px;padding:5px 9px;font:700 12px Cairo,Tahoma,sans-serif}
  #cap .cd-trip{padding:14px;background:#fff}
  #cap .cd-trip .cd-route{font-size:14px;line-height:1.75}
  #cap .cd-trip .cd-price{font-size:23px;color:#087b35}
  #cap .cd-trip .t-map{height:145px;margin:10px 0}
  #cap .cd-trip .cd-actions{display:grid;grid-template-columns:1.3fr .8fr}
  #cap .cd-trip .cd-btn{min-height:46px;font-size:14px}
  #cap .cd-panel-new:empty{display:none}
  #cap .cd-panel-new:not(:empty){margin:0 13px 14px;background:#fff;border:1px solid #dce7df;border-radius:18px;overflow:hidden}
  #cap .cd-wrap.cd-subpage>.cd-hero,#cap .cd-wrap.cd-subpage>.cd-online,#cap .cd-wrap.cd-subpage>.cd-radius,#cap .cd-wrap.cd-subpage>.cd-stats,#cap .cd-wrap.cd-subpage>.cd-section{display:none!important}
  #cap .cd-wrap.cd-subpage{min-height:100dvh;padding-bottom:calc(76px + env(safe-area-inset-bottom,0))}
  #cap .cd-wrap.cd-subpage .cd-panel-new{display:block;min-height:calc(100dvh - 76px - env(safe-area-inset-bottom,0));margin:0!important;border:0!important;border-radius:0!important;background:#f3f8f4;overflow:visible}
  #cap .cd-page-head{position:sticky;top:0;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;background:linear-gradient(135deg,#075d27,#0da640);color:#fff;box-shadow:0 3px 12px #075b2926}
  #cap .cd-page-head strong{font-size:20px;font-weight:900}
  #cap .cd-page-back{border:0;border-radius:13px;background:#ffffff24;color:#fff;padding:8px 14px;font:800 14px Cairo}
  #cap .cd-wrap.cd-subpage .cd-wallet{max-width:560px;margin:0 auto;padding:14px 13px 24px}
  #cap .cd-bottom{width:min(560px,100%);grid-template-columns:repeat(4,1fr);padding:7px 5px calc(7px + env(safe-area-inset-bottom,0));}
  #cap .cd-bottom button{font-size:12px;min-height:55px}
  #cap .cd-bottom button b{font-size:22px}
  #cap .cd-notice{margin:6px 12px 10px;font-size:12px}
  @media(max-width:380px){#cap .cd-hero-new .cd-avatar{width:70px;height:70px;min-width:70px}#cap .cd-stats-new .cd-stat b{font-size:19px}#cap .cd-online-new strong{font-size:16px}}
  /* ضبط نهائي للمقاسات والاتجاه في رأس لوحة الكابتن */
  #cap .cd-hero-new .cd-driver{direction:rtl;justify-content:flex-start;gap:12px;min-height:76px;margin-top:12px}
  #cap .cd-hero-new .cd-driver .cd-avatar{order:0;flex:0 0 78px;width:78px;height:78px;min-width:78px;margin:0}
  #cap .cd-hero-new .cd-driver-info{order:1;flex:1;min-width:0;text-align:right;direction:rtl}
  #cap .cd-hero-new .cd-driver-info h2{font-size:19px;line-height:1.35}
  #cap .cd-hero-new .cd-driver-info p{font-size:12px;line-height:1.5}
  #cap .cd-hero-new .cd-rating{font-size:12px;padding:3px 9px;margin-top:4px}
  #cap .cd-online-new{min-height:68px;padding:10px 13px;margin:10px 13px 9px}
  #cap .cd-online-new strong{font-size:17px}
  #cap .cd-online-new small{font-size:11px;line-height:1.45}
  #cap .cd-toggle{min-width:126px;padding:8px 14px;font-size:14px}
  #cap .cd-stats-new{gap:8px;padding:0 13px 10px}
  #cap .cd-stats-new .cd-stat{min-height:72px;padding:8px 7px;border-radius:16px}
  #cap .cd-stats-new .cd-stat span{font-size:11px}
  #cap .cd-stats-new .cd-stat b{font-size:20px;line-height:1.35}
  @media(max-width:380px){#cap .cd-hero-new .cd-driver .cd-avatar{width:68px;height:68px;min-width:68px}#cap .cd-stats-new .cd-stat{min-height:66px;padding:7px 5px}#cap .cd-stats-new .cd-stat b{font-size:18px}}

  /* Mobile-first final layout: compact dimensions, Egyptian plate, five-tab navigation */
  #cap{--cd-green:#087b35;--cd-deep:#075b2a;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
  #cap .cd-wrap{width:100%;max-width:560px;margin:0 auto;padding:0 0 calc(104px + env(safe-area-inset-bottom,0));box-sizing:border-box}
  #cap .cd-hero-new{padding:clamp(12px,3.5vw,18px) clamp(12px,4vw,20px) 20px}
  #cap .cd-head{min-height:42px}
  #cap .cd-brand{font-size:clamp(20px,5.8vw,25px);line-height:1.15}
  #cap .cd-brand small{font-size:11px}
  #cap .cd-icon{width:40px;height:40px;flex:0 0 40px}
  #cap .cd-driver-profile{direction:rtl;display:grid;grid-template-columns:clamp(62px,18vw,82px) minmax(0,1fr) minmax(88px,30%);align-items:center;gap:clamp(7px,2.2vw,12px);margin-top:14px;min-height:82px}
  #cap .cd-driver-profile .cd-avatar{grid-column:1;grid-row:1;width:clamp(62px,18vw,82px);height:clamp(62px,18vw,82px);min-width:0;border-radius:50%;overflow:hidden;padding:0}
  #cap .cd-driver-profile .cd-driver-info{grid-column:2;grid-row:1;min-width:0;text-align:right}
  #cap .cd-driver-profile .cd-driver-info h2{font-size:clamp(16px,4.4vw,20px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #cap .cd-driver-profile .cd-driver-info p{font-size:clamp(10px,3vw,13px);white-space:normal;line-height:1.45}
  #cap .cd-driver-profile .cd-rating{font-size:clamp(10px,2.8vw,12px);white-space:nowrap;padding:3px 7px}
  #cap .cd-car-plate{grid-column:3;grid-row:1;align-self:center;min-width:0;border:2px solid #1d2930;border-radius:9px;background:#fff;color:#111;overflow:hidden;text-align:center;box-shadow:0 2px 5px #0002;direction:rtl}
  #cap .cd-car-plate span{display:block;background:#0759bd;color:#fff;font-size:clamp(8px,2.2vw,10px);font-weight:900;padding:2px 3px;white-space:nowrap}
  #cap .cd-car-plate b{display:block;font-size:clamp(12px,3.4vw,17px);line-height:1.55;letter-spacing:1px;white-space:nowrap;padding:0 2px}
  #cap .cd-car-plate.is-empty b{font-size:10px;letter-spacing:0}
  #cap .cd-online-new{margin:10px 12px 10px;min-height:66px;padding:9px 12px;border-radius:19px;gap:8px}
  #cap .cd-online-new strong{font-size:clamp(15px,4.2vw,18px)}
  #cap .cd-online-new small{font-size:clamp(10px,2.8vw,12px)}
  #cap .cd-toggle{min-width:clamp(105px,34vw,132px);padding:8px 10px;font-size:clamp(12px,3.4vw,14px)}
  #cap .cd-stats-new{grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;padding:0 12px 10px}
  #cap .cd-stats-new .cd-stat{min-width:0;min-height:74px;padding:8px 3px;border-radius:15px}
  #cap .cd-stats-new .cd-stat span{font-size:clamp(9px,2.5vw,11px);line-height:1.35;white-space:normal}
  #cap .cd-stats-new .cd-stat b{font-size:clamp(12px,3.6vw,19px);line-height:1.35;overflow-wrap:anywhere}
  #cap .cd-radius-new{margin:0 12px 10px;padding:10px 12px;border-radius:16px}
  #cap .cd-radius-title{margin-bottom:5px}
  #cap .cd-radius-title label{font-size:clamp(12px,3.5vw,14px)}
  #cap .cd-radius-new select{min-height:40px;padding:7px 10px;font-size:13px}
  #cap .cd-radius-new small{font-size:10px;margin-top:5px}
  #cap .cd-requests-new{margin:0 12px 12px;border-radius:18px}
  #cap .cd-requests-new .cd-section-head{min-height:48px;padding:9px 12px;font-size:clamp(14px,4vw,17px)}
  #cap .cd-trip{padding:11px}
  #cap .cd-trip .cd-route{font-size:clamp(12px,3.5vw,14px);line-height:1.65;overflow-wrap:anywhere}
  #cap .cd-trip .cd-meta{font-size:11px;line-height:1.6}
  #cap .cd-trip .cd-price{font-size:clamp(17px,5vw,22px)}
  #cap .cd-trip .t-map{height:clamp(118px,36vw,158px);margin:8px 0;border-radius:13px}
  #cap .cd-trip .cd-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
  #cap .cd-trip .cd-btn{min-height:43px;padding:8px 5px;font-size:clamp(12px,3.4vw,14px);border-radius:12px}
  #cap .cd-bottom{width:100%;max-width:560px;grid-template-columns:repeat(4,minmax(0,1fr));left:50%;right:auto;transform:translateX(-50%);padding:5px 3px calc(5px + env(safe-area-inset-bottom,0));border-radius:17px 17px 0 0;box-sizing:border-box}
  #cap .cd-bottom button{min-width:0;min-height:54px;padding:4px 1px;font-size:clamp(9px,2.8vw,11px);white-space:nowrap}
  #cap .cd-bottom button b{font-size:clamp(18px,5.5vw,22px);line-height:1.2}
  #cap .cd-bottom button:active{background:#e5f5ea;border-radius:12px}
  #cap .cd-notice{margin:6px 10px 9px;font-size:11px}
  @media(max-width:390px){#cap .cd-stats-new{grid-template-columns:repeat(2,minmax(0,1fr))}#cap .cd-stats-new .cd-stat{min-height:62px}#cap .cd-stats-new .cd-stat span{font-size:11px}#cap .cd-stats-new .cd-stat b{font-size:18px}#cap .cd-driver-profile{grid-template-columns:64px minmax(0,1fr) 88px}}
  @media(min-width:500px){#cap .cd-wrap{max-width:560px}#cap .cd-stats-new{grid-template-columns:repeat(4,minmax(0,1fr))}}

  /* محفظة مستقلة: تصميم احترافي مضبوط على عرض وارتفاع شاشة الهاتف */
  #cap,#cap *{box-sizing:border-box}
  #cap{width:100%;height:100vh;height:100dvh;max-width:100vw;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain}
  #cap .cd-wrap.cd-subpage{width:100%;max-width:none;min-height:100vh;min-height:100dvh;padding:0 0 calc(112px + env(safe-area-inset-bottom,0));margin:0}
  #cap .cd-wrap.cd-subpage .cd-panel-new{width:100%;max-width:none;min-height:calc(100dvh - 62px);padding:0 0 calc(30px + env(safe-area-inset-bottom,0));overflow:visible}
  #cap .cd-page-head{width:100%;min-height:68px;padding:12px clamp(14px,4vw,22px);gap:10px}
  #cap .cd-page-head strong{font-size:clamp(18px,5vw,22px);letter-spacing:-.2px}
  #cap .cd-page-back{min-height:42px;padding:8px 14px;font-size:clamp(12px,3.5vw,14px);white-space:nowrap}
  #cap .cd-wrap.cd-subpage .cd-wallet{width:100%;max-width:560px;margin:0 auto;padding:clamp(13px,3.8vw,20px) clamp(12px,3.8vw,18px) 28px}
  #cap .cd-wallet-balance{min-height:190px;padding:clamp(22px,6vw,30px) clamp(18px,5vw,26px);border:2px solid #fff;border-radius:26px;text-align:right;display:flex;flex-direction:column;justify-content:center;box-shadow:0 10px 25px #075b2928;isolation:isolate}
  #cap .cd-wallet-balance:before{content:"▣";position:absolute;z-index:-1;left:16px;bottom:7px;font-size:clamp(76px,22vw,118px);line-height:1;color:#ffffff20;transform:rotate(-12deg)}
  #cap .cd-wallet-balance span{font-size:clamp(15px,4vw,18px);letter-spacing:.1px}
  #cap .cd-wallet-balance strong{font-size:clamp(32px,9vw,44px);line-height:1.2;margin-top:12px;white-space:nowrap}
  #cap .cd-wallet-balance small{font-size:clamp(12px,3.4vw,15px);line-height:1.6;margin-top:9px}
  #cap .cd-wallet-cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}
  #cap .cd-wallet-mini{position:relative;min-height:112px;padding:16px 12px;border:1px solid #fff;border-radius:22px;box-shadow:0 5px 15px #163b2415;display:flex;flex-direction:column;justify-content:center;gap:8px;overflow:hidden}
  #cap .cd-wallet-mini:before{font-size:25px;line-height:1}
  #cap .cd-wallet-mini.reward:before{content:"🎁"}
  #cap .cd-wallet-mini.held:before{content:"🔒"}
  #cap .cd-wallet-mini b{font-size:clamp(12px,3.5vw,15px);line-height:1.4;overflow-wrap:anywhere}
  #cap .cd-wallet-mini strong{font-size:clamp(19px,5.7vw,25px);line-height:1.25;text-align:right;white-space:nowrap}
  #cap .cd-wallet-actions{gap:10px;margin:14px 0 16px}
  #cap .cd-wallet-action{min-height:58px;border-radius:18px;font-size:clamp(14px,4vw,17px);padding:11px 8px;box-shadow:0 6px 15px #08752b25}
  #cap .cd-wallet-action:before{display:inline-block;margin-left:8px;font-size:19px;vertical-align:-1px}
  #cap .cd-wallet-action:not(.outline):before{content:"＋"}
  #cap .cd-wallet-action.outline:before{content:"↗"}
  #cap .cd-wallet-earn{margin:16px 0;padding:15px;border-radius:23px;box-shadow:0 8px 20px #075b2925}
  #cap .cd-wallet-earn h3{font-size:clamp(17px,4.7vw,20px);margin:0 0 12px}
  #cap .cd-wallet-earn-grid{grid-template-columns:repeat(3,minmax(0,1fr));padding:12px 5px;border-radius:17px;gap:2px}
  #cap .cd-wallet-earn-grid div{min-width:0;padding:4px 3px}
  #cap .cd-wallet-earn-grid small{font-size:clamp(9px,2.8vw,12px);line-height:1.5;min-height:28px}
  #cap .cd-wallet-earn-grid b{font-size:clamp(11px,3.4vw,16px);line-height:1.4;white-space:nowrap}
  #cap .cd-wallet-subhead{font-size:clamp(16px,4.5vw,19px);margin:20px 2px 10px;padding-right:2px}
  #cap .cd-wallet-info{padding:15px;border:1px solid #e0ebe3;border-radius:19px;box-shadow:0 4px 13px #163b2410;line-height:1.8}
  #cap .cd-wallet-info input{max-width:100%;min-height:48px;font-size:16px!important;background:#fff}
  #cap .cd-wallet-info .cd-btn{min-height:50px;border-radius:14px}
  #cap .cd-wallet-methods{gap:8px;margin:10px 0 12px}
  #cap .cd-wallet-method{min-width:0;min-height:78px;padding:12px 5px;border-radius:17px;display:flex;align-items:center;justify-content:center;line-height:1.5;font-size:clamp(10px,3vw,13px);box-shadow:0 3px 10px #163b2410;overflow-wrap:anywhere}
  #cap .cd-wallet-note{padding:10px 12px;border-radius:13px;background:#edf5ef;line-height:1.7}
  #cap .cd-wallet-item{min-width:0;margin:7px 0;padding:13px 12px;border:1px solid #e4ece6;border-radius:15px;background:#fff;box-shadow:0 2px 8px #163b2409}
  #cap .cd-wallet-item>div{min-width:0;overflow-wrap:anywhere}
  #cap .cd-wallet-item strong{font-size:clamp(12px,3.5vw,14px);line-height:1.5}
  #cap .cd-wallet-item small{font-size:11px;line-height:1.5}
  #cap .cd-wallet-item .cd-wallet-plus,#cap .cd-wallet-item .cd-wallet-minus{white-space:nowrap;font-size:clamp(12px,3.7vw,15px)}
  #cap .cd-bottom{width:100%;max-width:560px;min-height:64px;padding:6px 4px calc(6px + env(safe-area-inset-bottom,0));box-shadow:0 -5px 20px #173c2412;backdrop-filter:blur(12px)}
  #cap .cd-bottom button{min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:clamp(10px,2.9vw,12px)}
  #cap .cd-bottom button b{font-size:clamp(20px,5.7vw,24px)}
  @media(max-width:360px){#cap .cd-wallet-mini{min-height:104px;padding:12px 9px}#cap .cd-wallet-earn-grid b{font-size:10px}#cap .cd-wallet-methods{grid-template-columns:1fr}#cap .cd-wallet-method{min-height:48px}}
  @media(min-width:561px){#cap .cd-wrap.cd-subpage .cd-wallet{padding-left:18px;padding-right:18px}#cap .cd-bottom{left:50%;transform:translateX(-50%)}}

  /* المرجع المعتمد لمحفظة الكابتن: أيقونات خطية صغيرة وترويسة بلا زر رجوع */
  #cap .cd-page-head:has(.cd-wallet-brand){min-height:112px;padding:13px 20px 15px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;background:radial-gradient(circle at 8% 10%,#ffffff20,transparent 28%),linear-gradient(125deg,#064c24,#078b35 58%,#075b29);box-shadow:0 5px 16px #075b2925}
  #cap .cd-wallet-brand{display:flex;align-items:center;justify-content:center;gap:9px;color:#fff;text-align:right;line-height:1.1}
  #cap .cd-wallet-brand b{display:block;font-size:clamp(22px,6vw,28px);font-weight:900;letter-spacing:-.4px}
  #cap .cd-wallet-brand small{display:block;margin-top:3px;font-size:clamp(11px,3vw,13px);font-weight:700;opacity:.95;direction:ltr;text-align:right}
  #cap .cd-wallet-brand-icon{width:54px;height:42px;color:#fff;flex:0 0 54px}
  #cap .cd-wallet-brand-icon svg{width:100%;height:100%;stroke-width:1.75}
  #cap .cd-wallet-page-title{display:flex;align-items:center;justify-content:center;gap:8px;font-size:clamp(18px,5vw,22px);font-weight:900;color:#fff}
  #cap .cd-wallet-title-icon{width:23px;height:23px;min-width:23px;color:#fff}
  #cap .cd-wallet-icon{width:22px;height:22px;min-width:22px;display:inline-flex;align-items:center;justify-content:center;color:#08752b;vertical-align:middle}
  #cap .cd-wallet-icon svg{width:100%;height:100%;display:block}
  #cap .cd-wallet-balance{min-height:190px;padding:24px 22px 24px 72px;gap:0;position:relative;display:flex;flex-direction:column;justify-content:center;text-align:right;background:radial-gradient(circle at 18% 35%,#ffffff20,transparent 34%),linear-gradient(125deg,#064c24,#078b35 58%,#075b29);border:3px solid #fff;border-radius:27px}
  #cap .cd-wallet-balance:before{content:none}
  #cap .cd-wallet-balance-icon{position:absolute;left:22px;top:50%;transform:translateY(-50%);width:34px;height:34px;min-width:34px;color:#ffffffd9;opacity:.9}
  #cap .cd-wallet-balance-icon svg{stroke-width:1.55}
  #cap .cd-wallet-balance span{font-size:clamp(15px,4.2vw,18px);font-weight:900}
  #cap .cd-wallet-balance strong{font-size:clamp(32px,8.8vw,44px);margin-top:10px;line-height:1.15;text-align:right}
  #cap .cd-wallet-balance small{font-size:clamp(12px,3.4vw,15px);margin-top:8px}
  #cap .cd-wallet-cards{gap:12px;margin:15px 0}
  #cap .cd-wallet-mini{min-height:112px;padding:14px 13px;gap:7px;border:2px solid #fff;border-radius:23px;align-items:flex-start}
  #cap .cd-wallet-mini:before{content:none!important}
  #cap .cd-wallet-mini>.cd-wallet-icon{width:21px;height:21px;min-width:21px;margin-bottom:1px}
  #cap .cd-wallet-mini.reward>.cd-wallet-icon{color:#b67b00}
  #cap .cd-wallet-mini.held>.cd-wallet-icon{color:#1265b8}
  #cap .cd-wallet-mini b{font-size:clamp(12px,3.5vw,15px);font-weight:900}
  #cap .cd-wallet-mini strong{font-size:clamp(20px,5.8vw,26px);text-align:right;width:100%}
  #cap .cd-wallet-actions{gap:12px;margin:16px 0 18px}
  #cap .cd-wallet-action{min-height:60px;border-radius:19px;font-size:clamp(14px,4vw,17px);display:flex;align-items:center;justify-content:center;gap:8px}
  #cap .cd-wallet-action:before{content:none!important}
  #cap .cd-wallet-action .cd-wallet-icon{width:19px;height:19px;min-width:19px;color:currentColor}
  #cap .cd-wallet-earn{margin:18px 0;padding:15px;border-radius:25px;background:linear-gradient(125deg,#00a94a,#075b29)}
  #cap .cd-wallet-earn h3{display:flex;align-items:center;justify-content:flex-start;gap:8px;font-size:clamp(17px,4.7vw,20px)}
  #cap .cd-wallet-earn h3 .cd-wallet-icon{color:#fff;width:20px;height:20px;min-width:20px}
  #cap .cd-wallet-earn-grid{padding:12px 6px;border-radius:18px}
  #cap .cd-wallet-earn-grid small{font-size:clamp(10px,2.9vw,12px)}
  #cap .cd-wallet-earn-grid b{font-size:clamp(11px,3.4vw,16px)}
  #cap .cd-wallet-item{display:grid;grid-template-columns:30px minmax(0,1fr) auto;align-items:center;gap:10px;padding:13px 12px;border-radius:16px}
  #cap .cd-wallet-item>.cd-wallet-icon{width:20px;height:20px;min-width:20px;padding:3px;border-radius:50%;background:#e8f5eb}
  #cap .cd-wallet-item>div{grid-column:auto}
  #cap .cd-wallet-item>strong{font-size:clamp(12px,3.6vw,15px)}
  #cap .cd-wallet-subhead{font-size:clamp(16px,4.5vw,19px)}
  @media(max-width:390px){#cap .cd-wallet-balance{padding-left:64px;min-height:174px}#cap .cd-wallet-balance-icon{left:16px;width:30px;height:30px;min-width:30px}#cap .cd-wallet-mini{min-height:104px;padding:12px 10px}#cap .cd-wallet-item{grid-template-columns:27px minmax(0,1fr) auto;gap:7px}}
  @media(max-width:340px){#cap .cd-wallet-balance{padding-left:56px;padding-right:14px}#cap .cd-wallet-balance-icon{left:12px;width:26px;height:26px;min-width:26px}}
  /* Final icon normalization: restrained line icons matching the approved wallet reference. */
  #cap .cd-wallet-icon svg{width:100%;height:100%;display:block;stroke-width:1.65}
  #cap .cd-wallet-balance-icon{width:34px;height:34px;min-width:34px;left:20px;top:50%;transform:translateY(-50%)}
  #cap .cd-wallet-mini>.cd-wallet-icon{width:21px;height:21px;min-width:21px}
  #cap .cd-wallet-item>.cd-wallet-icon{width:20px;height:20px;min-width:20px;padding:2px}
  #cap .cd-wallet-action .cd-wallet-icon{width:19px;height:19px;min-width:19px}
  #cap .cd-wallet-earn h3 .cd-wallet-icon{width:20px;height:20px;min-width:20px}
  #cap .cd-wallet-brand-icon{width:54px;height:42px;min-width:54px}
  #cap .cd-wallet-title-icon{width:21px;height:21px;min-width:21px}
  @media(max-width:390px){#cap .cd-wallet-balance-icon{left:16px;width:30px;height:30px;min-width:30px}}
  @media(max-width:340px){#cap .cd-wallet-balance-icon{left:12px;width:26px;height:26px;min-width:26px}}

  /* Wallet full-screen fit: the page itself never scrolls; only transactions do. */
  #cap.cd-wallet-screen{height:100vh;height:100dvh;overflow:hidden!important;overscroll-behavior:none;touch-action:pan-y}
  #cap.cd-wallet-screen .cd-wrap.cd-subpage{height:100%;min-height:0;width:100%;max-width:none;margin:0;padding:0!important;display:flex;flex-direction:column;overflow:hidden}
  #cap.cd-wallet-screen .cd-wrap.cd-subpage>.cd-panel-new{display:flex!important;flex:1 1 auto;flex-direction:column;width:100%;height:auto;min-height:0;margin:0!important;padding:0 0 calc(68px + env(safe-area-inset-bottom,0));border:0!important;border-radius:0!important;overflow:hidden!important;background:#f3f8f4}
  #cap.cd-wallet-screen .cd-page-head{position:relative;top:auto;z-index:2;flex:0 0 auto;height:clamp(72px,11dvh,94px);min-height:0;padding:7px 14px;gap:3px;box-shadow:0 3px 12px #075b2920}
  #cap.cd-wallet-screen .cd-page-head:has(.cd-wallet-brand){height:clamp(76px,12dvh,98px);min-height:0;padding:6px 12px}
  #cap.cd-wallet-screen .cd-wallet-brand-icon{width:42px;height:32px;min-width:42px}
  #cap.cd-wallet-screen .cd-wallet-brand b{font-size:clamp(20px,5.5vw,26px)}
  #cap.cd-wallet-screen .cd-wallet-page-title{font-size:clamp(17px,4.7vw,21px)}
  #cap.cd-wallet-screen .cd-wallet{width:100%;max-width:560px;flex:1 1 auto;min-height:0;height:100%;margin:0 auto;padding:clamp(7px,1.5dvh,13px) clamp(10px,3vw,16px) clamp(5px,1dvh,9px);display:grid;grid-template-rows:minmax(94px,1.25fr) minmax(64px,.82fr) minmax(44px,.58fr) minmax(76px,.92fr) minmax(0,1fr);gap:clamp(5px,1.15dvh,10px);overflow:hidden}
  #cap.cd-wallet-screen .cd-wallet-balance{min-height:0;height:100%;margin:0;padding:12px 16px 12px 58px;border-width:2px;border-radius:22px;display:flex;justify-content:center;gap:2px}
  #cap.cd-wallet-screen .cd-wallet-balance-icon{left:15px;width:27px;height:27px;min-width:27px}
  #cap.cd-wallet-screen .cd-wallet-balance-label{display:flex;align-items:center;justify-content:flex-start;gap:8px}
  #cap.cd-wallet-screen .cd-wallet-balance-label>span{font-size:clamp(12px,3.6vw,16px)}
  #cap.cd-wallet-screen .cd-wallet-visibility{width:27px;height:27px;min-width:27px;padding:4px;border:0;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#ffffff20;color:#fff}
  #cap.cd-wallet-screen .cd-wallet-visibility .cd-wallet-icon{width:18px;height:18px;min-width:18px;color:inherit}
  #cap.cd-wallet-screen .cd-wallet-balance strong{font-size:clamp(27px,7.7vw,39px);line-height:1.08;margin:4px 0;white-space:nowrap}
  #cap.cd-wallet-screen .cd-wallet-balance small{font-size:clamp(10px,3vw,13px);line-height:1.35;margin:2px 0 0}
  #cap.cd-wallet-screen .cd-wallet-cards{height:100%;min-height:0;margin:0;gap:8px}
  #cap.cd-wallet-screen .cd-wallet-mini{height:100%;min-height:0;padding:7px 10px;gap:3px;border-radius:17px;border-width:1px;justify-content:center}
  #cap.cd-wallet-screen .cd-wallet-mini>.cd-wallet-icon{width:18px;height:18px;min-width:18px;margin:0}
  #cap.cd-wallet-screen .cd-wallet-mini b{font-size:clamp(10px,3.1vw,13px);line-height:1.25}
  #cap.cd-wallet-screen .cd-wallet-mini strong{font-size:clamp(16px,4.8vw,22px);line-height:1.1;margin:0}
  #cap.cd-wallet-screen .cd-wallet-actions{height:100%;min-height:0;margin:0;gap:8px}
  #cap.cd-wallet-screen .cd-wallet-action{height:100%;min-height:0;padding:5px;border-radius:15px;font-size:clamp(12px,3.6vw,15px);gap:6px;box-shadow:0 3px 9px #08752b20}
  #cap.cd-wallet-screen .cd-wallet-action .cd-wallet-icon{width:17px;height:17px;min-width:17px}
  #cap.cd-wallet-screen .cd-wallet-earn{height:100%;min-height:0;margin:0;padding:8px 10px;border-radius:18px;display:flex;flex-direction:column;justify-content:center;gap:5px}
  #cap.cd-wallet-screen .cd-wallet-earn h3{margin:0;font-size:clamp(13px,3.8vw,17px);gap:6px}
  #cap.cd-wallet-screen .cd-wallet-earn h3 .cd-wallet-icon{width:17px;height:17px;min-width:17px}
  #cap.cd-wallet-screen .cd-wallet-earn-grid{flex:0 0 auto;padding:7px 3px;border-radius:12px}
  #cap.cd-wallet-screen .cd-wallet-earn-grid div{padding:2px}
  #cap.cd-wallet-screen .cd-wallet-earn-grid small{min-height:0;font-size:clamp(8px,2.5vw,10px);line-height:1.25}
  #cap.cd-wallet-screen .cd-wallet-earn-grid b{font-size:clamp(9px,2.8vw,13px);line-height:1.25}
  #cap.cd-wallet-screen .cd-wallet-transactions{min-height:0;height:100%;display:flex;flex-direction:column;overflow:hidden;background:#fff;border:1px solid #e5eee7;border-radius:17px;padding:7px 8px;box-shadow:0 3px 10px #173c2410}
  #cap.cd-wallet-screen .cd-wallet-transactions-head{flex:0 0 auto;min-height:28px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:clamp(12px,3.5vw,15px);font-weight:900;color:#12251a;padding:0 2px 5px}
  #cap.cd-wallet-screen .cd-wallet-movement-list{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:#9ab6a2 transparent}
  #cap.cd-wallet-screen .cd-wallet-item{min-height:48px;margin:0;padding:5px 4px;border:0;border-top:1px solid #edf1ee;border-radius:0;box-shadow:none;grid-template-columns:23px minmax(0,1fr) auto;gap:6px}
  #cap.cd-wallet-screen .cd-wallet-item>.cd-wallet-icon{width:18px;height:18px;min-width:18px;padding:2px}
  #cap.cd-wallet-screen .cd-wallet-item>div strong{font-size:clamp(10px,3vw,12px)}
  #cap.cd-wallet-screen .cd-wallet-item small{font-size:clamp(8px,2.5vw,10px)}
  #cap.cd-wallet-screen .cd-wallet-item>strong{font-size:clamp(10px,3vw,12px);white-space:nowrap}
  #cap.cd-wallet-screen .cd-bottom{z-index:50;height:calc(62px + env(safe-area-inset-bottom,0));min-height:0;padding:4px 4px calc(4px + env(safe-area-inset-bottom,0));border-radius:17px 17px 0 0}
  #cap.cd-wallet-screen .cd-bottom button{min-height:0;height:52px;gap:1px;font-size:clamp(9px,2.8vw,11px)}
  #cap.cd-wallet-screen .cd-bottom button b{font-size:clamp(18px,5vw,21px)}
  @media(max-height:700px){#cap.cd-wallet-screen .cd-wallet{grid-template-rows:minmax(82px,1.05fr) minmax(56px,.72fr) minmax(40px,.5fr) minmax(68px,.82fr) minmax(0,1fr);gap:5px;padding-top:6px}#cap.cd-wallet-screen .cd-page-head:has(.cd-wallet-brand){height:70px}#cap.cd-wallet-screen .cd-wallet-balance{padding-top:7px;padding-bottom:7px}#cap.cd-wallet-screen .cd-wallet-earn{padding:6px 9px}}
  @media(max-width:360px){#cap.cd-wallet-screen .cd-wallet{padding-left:8px;padding-right:8px;grid-template-rows:minmax(88px,1.15fr) minmax(60px,.8fr) minmax(42px,.54fr) minmax(72px,.9fr) minmax(0,1fr)}#cap.cd-wallet-screen .cd-wallet-mini{padding-left:7px;padding-right:7px}#cap.cd-wallet-screen .cd-wallet-earn-grid b{font-size:9px}}
  @media(min-width:561px){#cap.cd-wallet-screen .cd-wallet{padding-left:16px;padding-right:16px}}
  /* Wallet viewport repair: strict viewport layout; only the movement list scrolls. */
  #cap.cd-wallet-screen{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;min-height:0!important;overflow:hidden!important;overscroll-behavior:none!important}
  #cap.cd-wallet-screen .a-card{height:100%!important;min-height:0!important;max-height:100%!important;padding:0!important;overflow:hidden!important}
  #cap.cd-wallet-screen .cd-wrap.cd-subpage{display:flex!important;flex-direction:column!important;width:100%!important;height:100%!important;min-height:0!important;max-height:100%!important;padding:0!important;margin:0!important;overflow:hidden!important}
  #cap.cd-wallet-screen .cd-panel-new{display:flex!important;flex:1 1 0!important;flex-direction:column!important;width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0 0 calc(62px + env(safe-area-inset-bottom,0))!important;border:0!important;border-radius:0!important;overflow:hidden!important;box-sizing:border-box!important;background:#f3f8f4!important}
  #cap.cd-wallet-screen .cd-page-head:has(.cd-wallet-brand){flex:0 0 76px!important;height:76px!important;min-height:76px!important;padding:5px 12px!important;gap:2px!important;box-sizing:border-box!important}
  #cap.cd-wallet-screen .cd-wallet{display:flex!important;flex:1 1 0!important;flex-direction:column!important;width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;max-width:560px!important;margin:0 auto!important;padding:7px 10px 6px!important;gap:7px!important;overflow:hidden!important;box-sizing:border-box!important}
  #cap.cd-wallet-screen .cd-wallet-balance{flex:0 0 18%!important;height:auto!important;min-height:82px!important;max-height:160px!important;margin:0!important;padding:10px 14px 10px 52px!important;border-radius:21px!important;box-sizing:border-box!important;overflow:hidden!important}
  #cap.cd-wallet-screen .cd-wallet-balance-label{display:flex!important;align-items:center!important;gap:7px!important;min-width:0!important}
  #cap.cd-wallet-screen .cd-wallet-balance-label>span{font-size:clamp(12px,3.5vw,16px)!important}
  #cap.cd-wallet-screen .cd-wallet-balance-icon{left:13px!important;width:25px!important;height:25px!important;min-width:25px!important}
  #cap.cd-wallet-screen .cd-wallet-visibility{flex:0 0 25px!important;width:25px!important;height:25px!important;min-width:25px!important;padding:4px!important;border:0!important;border-radius:50%!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;background:#ffffff22!important;color:#fff!important}
  #cap.cd-wallet-screen .cd-wallet-visibility .cd-wallet-icon{width:16px!important;height:16px!important;min-width:16px!important;color:inherit!important}
  #cap.cd-wallet-screen .cd-wallet-balance strong{font-size:clamp(25px,7vw,38px)!important;line-height:1.05!important;margin:4px 0!important;white-space:nowrap!important}
  #cap.cd-wallet-screen .cd-wallet-balance small{font-size:clamp(10px,2.9vw,13px)!important;line-height:1.25!important;margin:2px 0 0!important}
  #cap.cd-wallet-screen .cd-wallet-cards{flex:0 0 12%!important;height:auto!important;min-height:56px!important;margin:0!important;gap:8px!important}
  #cap.cd-wallet-screen .cd-wallet-mini{height:100%!important;min-height:0!important;padding:6px 8px!important;gap:3px!important;border-radius:17px!important;justify-content:center!important;box-sizing:border-box!important}
  #cap.cd-wallet-screen .cd-wallet-mini>.cd-wallet-icon{width:17px!important;height:17px!important;min-width:17px!important;margin:0!important}
  #cap.cd-wallet-screen .cd-wallet-mini b{font-size:clamp(10px,3vw,13px)!important;line-height:1.2!important}
  #cap.cd-wallet-screen .cd-wallet-mini strong{font-size:clamp(15px,4.6vw,21px)!important;line-height:1.1!important;margin:0!important}
  #cap.cd-wallet-screen .cd-wallet-actions{flex:0 0 9%!important;height:auto!important;min-height:42px!important;margin:0!important;gap:8px!important}
  #cap.cd-wallet-screen .cd-wallet-action{height:100%!important;min-height:0!important;padding:4px!important;border-radius:15px!important;font-size:clamp(12px,3.5vw,15px)!important;gap:5px!important}
  #cap.cd-wallet-screen .cd-wallet-action .cd-wallet-icon{width:16px!important;height:16px!important;min-width:16px!important}
  #cap.cd-wallet-screen .cd-wallet-earn{flex:0 0 17%!important;height:auto!important;min-height:68px!important;margin:0!important;padding:7px 9px!important;border-radius:18px!important;display:flex!important;flex-direction:column!important;justify-content:center!important;gap:4px!important;box-sizing:border-box!important}
  #cap.cd-wallet-screen .cd-wallet-earn h3{margin:0!important;font-size:clamp(13px,3.7vw,17px)!important;gap:5px!important}
  #cap.cd-wallet-screen .cd-wallet-earn h3 .cd-wallet-icon{width:16px!important;height:16px!important;min-width:16px!important}
  #cap.cd-wallet-screen .cd-wallet-earn-grid{flex:0 0 auto!important;padding:6px 3px!important;border-radius:12px!important}
  #cap.cd-wallet-screen .cd-wallet-earn-grid div{padding:2px!important}
  #cap.cd-wallet-screen .cd-wallet-earn-grid small{font-size:clamp(8px,2.4vw,10px)!important;line-height:1.2!important}
  #cap.cd-wallet-screen .cd-wallet-earn-grid b{font-size:clamp(9px,2.7vw,13px)!important;line-height:1.2!important}
  #cap.cd-wallet-screen .cd-wallet-transactions{flex:1 1 0!important;height:auto!important;min-height:0!important;margin:0!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;padding:6px 8px!important;border-radius:16px!important;box-sizing:border-box!important}
  #cap.cd-wallet-screen .cd-wallet-transactions-head{flex:0 0 27px!important;min-height:27px!important;padding:0 2px 4px!important;font-size:clamp(12px,3.4vw,15px)!important}
  #cap.cd-wallet-screen .cd-wallet-movement-list{flex:1 1 0!important;height:auto!important;min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important;touch-action:pan-y!important;-webkit-overflow-scrolling:touch!important}
  #cap.cd-wallet-screen .cd-wallet-item{min-height:43px!important;margin:0!important;padding:4px!important;border:0!important;border-top:1px solid #edf1ee!important;border-radius:0!important;box-shadow:none!important;grid-template-columns:22px minmax(0,1fr) auto!important;gap:5px!important}
  #cap.cd-wallet-screen .cd-wallet-item>.cd-wallet-icon{width:17px!important;height:17px!important;min-width:17px!important;padding:2px!important}
  #cap.cd-wallet-screen .cd-wallet-item>div strong{font-size:clamp(10px,2.9vw,12px)!important}
  #cap.cd-wallet-screen .cd-wallet-item small{font-size:clamp(8px,2.4vw,10px)!important}
  #cap.cd-wallet-screen .cd-wallet-item>strong{font-size:clamp(10px,2.9vw,12px)!important;white-space:nowrap!important}
  #cap.cd-wallet-screen .cd-bottom{position:fixed!important;z-index:60!important;left:0!important;right:0!important;bottom:0!important;transform:none!important;width:100%!important;max-width:none!important;height:calc(62px + env(safe-area-inset-bottom,0))!important;min-height:0!important;padding:4px 4px calc(4px + env(safe-area-inset-bottom,0))!important;box-sizing:border-box!important}
  #cap.cd-wallet-screen .cd-bottom button{height:52px!important;min-height:0!important;font-size:clamp(9px,2.8vw,11px)!important}
  #cap.cd-wallet-screen .cd-bottom button b{font-size:clamp(18px,5vw,21px)!important}
  @media(max-height:740px){#cap.cd-wallet-screen .cd-page-head:has(.cd-wallet-brand){flex-basis:68px!important;height:68px!important;min-height:68px!important}#cap.cd-wallet-screen .cd-wallet{gap:5px!important;padding-top:5px!important}#cap.cd-wallet-screen .cd-wallet-balance{flex-basis:16%!important;min-height:70px!important}#cap.cd-wallet-screen .cd-wallet-cards{flex-basis:11%!important;min-height:50px!important}#cap.cd-wallet-screen .cd-wallet-actions{flex-basis:8%!important;min-height:38px!important}#cap.cd-wallet-screen .cd-wallet-earn{flex-basis:15%!important;min-height:60px!important}}
  @media(max-width:360px){#cap.cd-wallet-screen .cd-wallet{padding-left:7px!important;padding-right:7px!important;gap:5px!important}#cap.cd-wallet-screen .cd-wallet-mini{padding-left:6px!important;padding-right:6px!important}#cap.cd-wallet-screen .cd-wallet-earn-grid b{font-size:9px!important}}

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

  function walletIcon(name, extraClass) {
    var paths = {
      brand: '<path d="M2.5 17.5C7.2 9.8 12.8 5.7 20.8 6.2" stroke="currentColor"/><path d="M6 20.5c3.8-5.1 8-7.6 14.8-7.2" stroke="#b8e63c"/><path d="M8.5 11.8h7.2l2.1 2.5H7.2z"/><path d="M10 11.8l1.1-2h3.4l1.2 2"/>',
      wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H20v14H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M4 8h13a3 3 0 0 1 3 3v5h-6a3 3 0 0 1 0-6h6"/><path d="M15.5 12.5h.01"/>',
      eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.7"/>',
      eyeOff: '<path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a15 15 0 0 1-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
      gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M2 9h20V6H2zM12 6c-4 0-5-4-2-4 2 0 2 4 2 4zm0 0c4 0 5-4 2-4-2 0-2 4-2 4z"/>',
      lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      withdraw: '<path d="M7 17 17 7M8 7h9v9"/>',
      chart: '<path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 5-7"/>',
      car: '<path d="m5 11 2-5h10l2 5M3 11h18v7H3z"/><path d="M6 18v2m12-2v2M6 14h.01M18 14h.01"/>',
      percent: '<path d="m19 5-14 14"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/> '
    };
    var span = node('span', 'cd-wallet-icon' + (extraClass ? ' ' + extraClass : ''));
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg viewBox="0 0 24 24" focusable="false" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || paths.wallet) + '</svg>';
    return span;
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
      <header class="cd-hero cd-hero-new">
        <div class="cd-head">
          <button class="cd-icon" id="cd-alert" aria-label="الإشعارات">♧</button>
          <div class="cd-brand">على طريقي<small>Ala Tareeqi · لوحة الكابتن</small></div>
          <button class="cd-icon" id="cd-help" aria-label="الدعم">؟</button>
        </div>
        <div class="cd-driver cd-driver-profile">
          <div class="cd-avatar" id="cd-avatar">ك</div>
          <div class="cd-driver-info">
            <h2 id="cd-name">جاري تحميل الاسم...</h2>
            <p id="cd-car">جاري تحميل بيانات السيارة...</p>
            <div class="cd-rating" id="cd-rating">⭐ جاري تحميل التقييم</div>
          </div>
          <div class="cd-car-plate" id="cd-car-plate" aria-label="رقم لوحة السيارة"><span>مصر · EGYPT</span><b>—</b></div>
        </div>
      </header>

      <section class="cd-online cd-online-new">
        <div><strong>حالة الاتصال</strong><small id="cd-online-caption">أنت جاهز لاستقبال الرحلات</small></div>
        <button class="cd-toggle" id="cd-toggle">جاري التحميل...</button>
      </section>

      <section class="cd-radius cd-radius-new" aria-label="نطاق استقبال الطلبات">
        <div class="cd-radius-title"><label for="cd-radius-select">نطاق استقبال الطلبات</label><span>📍</span></div>
        <select id="cd-radius-select">
          <option value="2">طلبات في نطاق 2 كم</option>
          <option value="3">طلبات في نطاق 3 كم</option>
          <option value="5">طلبات في نطاق 5 كم</option>
          <option value="10">طلبات في نطاق 10 كم</option>
          <option value="60">أقصى مدى (حتى 60 كم)</option>
          <option value="0">بدون تحديد مسافة</option>
        </select>
        <small id="cd-radius-help">ستظهر الطلبات القريبة منك حسب النطاق الذي تختاره.</small>
      </section>

      <div class="cd-stats cd-stats-new">
        <div class="cd-stat"><span>الرصيد</span><b id="cd-balance">—</b></div>
        <div class="cd-stat"><span>صافي الأرباح</span><b id="cd-earn">—</b></div>
        <div class="cd-stat"><span>عدد الرحلات</span><b id="cd-count">—</b></div>
        <div class="cd-stat"><span>متوسط التقييم</span><b id="cd-avg">—</b></div>
      </div>

      <section class="cd-section cd-requests-new">
        <div class="cd-section-head"><span>طلبات الرحلات القريبة</span><button id="cd-refresh" type="button" aria-label="تحديث الطلبات">↻ تحديث</button></div>
        <div id="cd-trips"><div class="cd-empty">جاري تحميل الرحلات...</div></div>
        <p class="cd-notice" id="cd-notice" role="status"></p>
      </section>
      <div id="cd-panel" class="cd-panel-new"></div>

      <nav class="cd-bottom" aria-label="التنقل الرئيسي">
        <button data-panel="home"><b>⌂</b>الرئيسية</button>
        <button data-panel="history"><b>◷</b>الرحلات</button>
        <button data-panel="wallet"><b>▣</b>المحفظة</button>
        <button id="cd-account" type="button"><b>♙</b>حسابي</button>
      </nav>
    `;

    body.appendChild(wrap);

    document.getElementById('cd-toggle').addEventListener('click', toggleOnline);
    document.getElementById('cd-refresh').addEventListener('click', refresh);
    document.getElementById('cd-radius-select').addEventListener('change', saveRadius);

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
      var plate = document.getElementById('cd-car-plate');
      if (plate) {
        var plateValue = profile.car_plate || '';
        plate.querySelector('b').textContent = plateValue || 'غير مسجلة';
        plate.classList.toggle('is-empty', !plateValue);
      }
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
      // عدد التقييمات يظل ظاهرًا ضمن شارة التقييم بجوار اسم الكابتن.
    }).catch(function (e) {
      notice(e.message);
    });

    api('/api/captain/wallet').then(function (d) {
      var summary = d.summary || {};
      var balanceEl = document.getElementById('cd-balance');
      if (balanceEl) balanceEl.textContent = money(d.balance);
      document.getElementById('cd-earn').textContent =
        money(summary.net_earnings);
      document.getElementById('cd-count').textContent =
        summary.completed_trips || 0;
    }).catch(function () {
      api('/api/captain/trips/history').then(function (d) {
        var x = d.summary || {};
        document.getElementById('cd-earn').textContent = money(x.earnings);
        var balanceEl = document.getElementById('cd-balance');
        if (balanceEl) balanceEl.textContent = '—';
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
    var wrap = root.querySelector('.cd-wrap');
    if (!p || !wrap) return;

    p.innerHTML = '';
    wrap.classList.toggle('cd-subpage', which !== 'home');
    root.classList.toggle('cd-wallet-screen', which === 'wallet');

    if (which === 'home') return;

    function addPageHead(title, showBack) {
      var head = node('div', 'cd-page-head');
      if (title === 'محفظة الكابتن') {
        var brand = node('div', 'cd-wallet-brand');
        brand.appendChild(walletIcon('brand', 'cd-wallet-brand-icon'));
        var brandText = node('div');
        brandText.appendChild(node('b', null, 'على طريقي'));
        brandText.appendChild(node('small', null, 'Ala Tareeqi'));
        brand.appendChild(brandText);
        head.appendChild(brand);
        var pageTitle = node('strong', 'cd-wallet-page-title', title);
        pageTitle.appendChild(walletIcon('wallet', 'cd-wallet-title-icon'));
        head.appendChild(pageTitle);
      } else {
        head.appendChild(node('strong', null, title));
      }
      if (showBack !== false) {
        var back = node('button', 'cd-page-back', '→ الرئيسية');
        back.type = 'button';
        back.addEventListener('click', function () { panel('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        head.appendChild(back);
      }
      p.appendChild(head);
    }

    if (which === 'history') {
      addPageHead('سجل الرحلات');
      p.appendChild(node('div', 'cd-empty', 'جاري تحميل سجل الرحلات...'));

      api('/api/captain/trips/history').then(function (d) {
        p.innerHTML = '';
        addPageHead('سجل الرحلات');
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
      addPageHead('محفظة الكابتن', false);
      p.appendChild(node('div', 'cd-empty', 'جاري تحميل بيانات المحفظة...'));
      Promise.all([api('/api/captain/wallet'), api('/api/captain/withdrawals')]).then(function (result) {
        p.innerHTML = '';
        addPageHead('محفظة الكابتن', false);
        var d = result[0] || {}, wdata = result[1] || {};
        var summary = d.summary || {}, movements = d.movements || [];
        var balance = Number(d.balance || 0), reserved = Number(wdata.reserved || 0);
        var available = Number(wdata.available != null ? wdata.available : balance);
        var wallet = node('div', 'cd-wallet');

        var balanceBox = node('div', 'cd-wallet-balance');
        balanceBox.appendChild(walletIcon('wallet', 'cd-wallet-balance-icon'));
        var balanceLabel = node('div', 'cd-wallet-balance-label');
        balanceLabel.appendChild(node('span', null, 'الرصيد المتاح للكابتن'));
        var visibility = node('button', 'cd-wallet-visibility');
        visibility.type = 'button';
        visibility.setAttribute('aria-label', walletBalanceVisible ? 'إخفاء الرصيد' : 'إظهار الرصيد');
        visibility.setAttribute('aria-pressed', walletBalanceVisible ? 'true' : 'false');
        visibility.appendChild(walletIcon(walletBalanceVisible ? 'eye' : 'eyeOff'));
        var balanceValue = node('strong', null, walletBalanceVisible ? money(available) : '••••••');
        visibility.addEventListener('click', function () {
          walletBalanceVisible = !walletBalanceVisible;
          balanceValue.textContent = walletBalanceVisible ? money(available) : '••••••';
          visibility.innerHTML = '';
          visibility.appendChild(walletIcon(walletBalanceVisible ? 'eye' : 'eyeOff'));
          visibility.setAttribute('aria-label', walletBalanceVisible ? 'إخفاء الرصيد' : 'إظهار الرصيد');
          visibility.setAttribute('aria-pressed', walletBalanceVisible ? 'true' : 'false');
        });
        balanceLabel.appendChild(visibility);
        balanceBox.appendChild(balanceLabel);
        balanceBox.appendChild(balanceValue);
        balanceBox.appendChild(node('small', null, 'الرصيد المتاح للسحب أو الاستخدام'));
        wallet.appendChild(balanceBox);

        var cards = node('div', 'cd-wallet-cards');
        var rewards = node('div', 'cd-wallet-mini reward');
        rewards.appendChild(walletIcon('gift'));
        rewards.appendChild(node('b', null, 'الكاش باك والمكافآت'));
        rewards.appendChild(node('strong', null, money(summary.cashback_rewards || 0)));
        var held = node('div', 'cd-wallet-mini held');
        held.appendChild(walletIcon('lock'));
        held.appendChild(node('b', null, 'الرصيد المحجوز'));
        held.appendChild(node('strong', null, money(reserved)));
        cards.appendChild(rewards); cards.appendChild(held); wallet.appendChild(cards);

        var actions = node('div', 'cd-wallet-actions');
        var withdraw = node('button', 'cd-wallet-action outline', 'سحب الرصيد');
        withdraw.insertBefore(walletIcon('withdraw'), withdraw.firstChild);
        var topup = node('button', 'cd-wallet-action', 'شحن المحفظة');
        topup.insertBefore(walletIcon('plus'), topup.firstChild);
        topup.type = 'button';
        topup.addEventListener('click', function () { alert('شحن محفظة الكابتن غير متاح إلكترونياً حالياً.'); });
        actions.appendChild(withdraw); actions.appendChild(topup); wallet.appendChild(actions);

        var earn = node('div', 'cd-wallet-earn');
        var earnTitle = node('h3', null, 'إجمالي أرباحك');
        earnTitle.insertBefore(walletIcon('chart'), earnTitle.firstChild);
        earn.appendChild(earnTitle);
        var earnGrid = node('div', 'cd-wallet-earn-grid');
        [[ 'أرباح اليوم', summary.today_earnings ], ['أرباح الأسبوع', summary.week_earnings], ['إجمالي الأرباح', summary.net_earnings ]].forEach(function (item) {
          var cell = node('div'); cell.appendChild(node('small', null, item[0])); cell.appendChild(node('b', null, money(item[1] || 0))); earnGrid.appendChild(cell);
        });
        earn.appendChild(earnGrid); wallet.appendChild(earn);

        var transactions = node('section', 'cd-wallet-transactions');
        var transactionsHead = node('div', 'cd-wallet-transactions-head');
        transactionsHead.appendChild(node('span', null, 'آخر المعاملات'));
        transactionsHead.appendChild(node('span', null, 'عرض السجل داخل هذه القائمة'));
        transactions.appendChild(transactionsHead);
        var movementList = node('div', 'cd-wallet-movement-list');
        if (!movements.length) movementList.appendChild(node('div', 'cd-empty', 'لا توجد حركات مسجلة حتى الآن.'));
        movements.forEach(function (m) {
          var item = node('div', 'cd-wallet-item'), details = node('div');
          var movementLabel = String(m.description || m.type || 'حركة محفظة');
          var movementIcon = /رحلة|trip|ride/i.test(movementLabel) ? 'car' : /حجز|reserved|hold/i.test(movementLabel) ? 'lock' : /كاش|cash|استرداد|back/i.test(movementLabel) ? 'percent' : /مكاف|reward|gift/i.test(movementLabel) ? 'gift' : 'wallet';
          item.appendChild(walletIcon(movementIcon));
          details.appendChild(node('strong', null, movementLabel));
          details.appendChild(node('small', null, m.created_at || ''));
          var amount = Number(m.amount || 0);
          item.appendChild(details);
          item.appendChild(node('strong', amount >= 0 ? 'cd-wallet-plus' : 'cd-wallet-minus', (amount > 0 ? '+' : '') + money(amount)));
          movementList.appendChild(item);
        });
        transactions.appendChild(movementList);
        wallet.appendChild(transactions);
        p.appendChild(wallet);

        function openWithdrawDialog() {
          var overlay = node('div', 'cd-wallet-modal-backdrop');
          overlay.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#061b0dcc;display:flex;align-items:center;justify-content:center;padding:18px;';
          var dialog = node('div', 'cd-wallet-modal');
          dialog.style.cssText = 'width:min(420px,100%);max-height:90dvh;overflow:auto;background:#fff;border-radius:22px;padding:20px;box-shadow:0 18px 55px #0005;font-family:Cairo,Tahoma,sans-serif;direction:rtl;';
          dialog.appendChild(node('h3', null, 'طلب سحب الرصيد'));
          dialog.appendChild(node('p', null, 'المتاح للسحب: ' + money(available) + ' · المحجوز: ' + money(reserved)));
          var amountInput = node('input'); amountInput.type = 'number'; amountInput.min = '1'; amountInput.step = '0.01'; amountInput.max = String(Math.max(0, available)); amountInput.placeholder = 'مبلغ السحب بالجنيه'; amountInput.inputMode = 'decimal';
          amountInput.style.cssText = 'width:100%;padding:13px;border:1px solid #cbd8ce;border-radius:12px;margin:7px 0;font:16px Cairo;';
          var noteInput = node('input'); noteInput.maxLength = 120; noteInput.placeholder = 'طريقة استلام المبلغ (اختياري)';
          noteInput.style.cssText = amountInput.style.cssText;
          var error = node('div'); error.style.cssText = 'color:#b32626;font-size:13px;min-height:20px;margin:5px 0;';
          var submit = node('button', 'cd-btn', 'إرسال طلب السحب'); submit.type = 'button'; submit.style.cssText = 'width:100%;margin-top:8px;';
          var cancel = node('button', 'cd-btn red', 'إلغاء'); cancel.type = 'button'; cancel.style.cssText = 'width:100%;margin-top:8px;';
          cancel.addEventListener('click', function () { overlay.remove(); });
          overlay.addEventListener('click', function (ev) { if (ev.target === overlay) overlay.remove(); });
          submit.addEventListener('click', function () {
            var amount = Number(amountInput.value);
            if (!Number.isFinite(amount) || amount <= 0 || amount > available) { error.textContent = 'اكتب مبلغًا صحيحًا لا يتجاوز الرصيد المتاح.'; return; }
            error.textContent = ''; submit.disabled = true;
            api('/api/captain/withdrawals', 'POST', { amount: amount, note: noteInput.value.trim() }).then(function () { overlay.remove(); panel('wallet'); }).catch(function (e) { error.textContent = e.message; submit.disabled = false; });
          });
          dialog.appendChild(amountInput); dialog.appendChild(noteInput); dialog.appendChild(error); dialog.appendChild(submit); dialog.appendChild(cancel); overlay.appendChild(dialog); document.body.appendChild(overlay); amountInput.focus();
        }
        withdraw.addEventListener('click', openWithdrawDialog);
      }).catch(function (e) {
        p.innerHTML = ''; addPageHead('محفظة الكابتن', false); p.appendChild(node('div', 'cd-empty', 'تعذر تحميل المحفظة: ' + e.message));
      });
      return;
    }

    var messages = {
      profile: 'حسابك معتمد. إدارة بيانات السيارة والمستندات متاحة من شاشة الحساب الأصلية.',
      support: 'الدعم: لم يُضف رقم أو قناة تواصل إلى إعدادات هذا الإصدار بعد.',
      notifications: 'الإشعارات: يتم تحديث طلبات الرحلات تلقائياً أثناء اتصالك.'
    };

    addPageHead(which === 'support' ? 'الدعم' : which === 'notifications' ? 'الإشعارات' : 'حسابي');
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
