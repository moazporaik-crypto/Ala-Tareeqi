// على طريقي: سجل الرحلات (للراكب والكابتن)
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
  function get(path) {
    return fetch(path, { headers: { authorization: "Bearer " + tok() } })
      .catch(function () { throw new Error("مفيش اتصال بالسيرفر."); })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) {
          if (!res.ok) { var e = new Error(d.error || "حصل خطأ، جرّب تاني."); e.status = res.status; throw e; }
          return d;
        });
      });
  }

  var TYPE_LBL = { economy: "اقتصادي", vip: "VIP", family: "عائلي", scooter: "سكوتر" };

  var st = el("style");
  st.textContent =
    "#hist{position:fixed;inset:0;z-index:43;background:var(--bg);overflow:auto;padding-top:env(safe-area-inset-top,0px)}" +
    ".h-card{max-width:440px;min-height:100%;margin:auto;background:var(--card);color:var(--fg);box-shadow:0 0 0 1px var(--line);padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}" +
    ".h-top{background:var(--g);color:#fff;border-radius:0 0 28px 28px;padding:14px 16px 24px;text-align:center}" +
    ".h-top button{display:block;background:none;border:0;color:#fff;font:inherit;font-weight:600;cursor:pointer;padding:4px 0}" +
    ".h-top button:focus-visible,.h-open:focus-visible{outline:3px solid var(--yel);outline-offset:2px}" +
    ".h-title{font-size:1.7rem;font-weight:800}.h-body{padding:16px}" +
    ".h-sum{display:flex;gap:10px;margin-bottom:14px}" +
    ".h-sum div{flex:1;background:var(--gl);border-radius:14px;padding:10px;text-align:center}" +
    ".h-sum b{display:block;font-size:1.3rem;color:var(--g)}.h-sum span{font-size:.85rem;color:var(--mut)}" +
    ".h-item{border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-bottom:10px}" +
    ".h-line{display:flex;justify-content:space-between;gap:10px;align-items:center}" +
    ".h-date{color:var(--mut);font-size:.88rem}" +
    ".h-badge{border-radius:999px;padding:1px 12px;font-weight:600;font-size:.82rem;background:var(--gl);color:var(--g)}" +
    ".h-badge.red{background:#d9302522;color:#d93025}" +
    ".h-route{margin:6px 0;font-weight:600}.h-meta{color:var(--mut);font-size:.9rem}" +
    ".h-empty{color:var(--mut);text-align:center;padding:36px 0}.h-err{color:#d93025;text-align:center;padding:20px 0}" +
    ".h-open{display:block;width:100%;font:inherit;font-weight:800;color:var(--g);background:var(--gl);border:0;border-radius:999px;padding:10px;cursor:pointer;margin-top:14px}" +
    ".h-repeat{display:block;width:100%;font:inherit;font-weight:800;color:#fff;background:var(--g);border:0;border-radius:999px;padding:10px;cursor:pointer;margin-top:9px}" +
    ".h-receipt{display:block;width:100%;font:inherit;font-weight:800;color:var(--g);background:var(--gl);border:0;border-radius:999px;padding:10px;cursor:pointer;margin-top:8px}" +
    ".h-filters{display:flex;gap:7px;margin:0 0 14px;flex-wrap:wrap}.h-filter{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:999px;padding:8px 13px;font:inherit}.h-filter.active{background:var(--g);color:#fff;border-color:var(--g)}.h-rate{display:flex;gap:6px;margin-top:8px}.h-rate button{border:1px solid var(--line);background:var(--gl);border-radius:9px;padding:8px;flex:1;font:inherit}";
  document.head.appendChild(st);

  var panel = el("div");
  panel.id = "hist";
  panel.hidden = true;
  panel.innerHTML =
    '<div class="h-card"><div class="h-top"><button id="h-back" type="button">رجوع ←</button><div class="h-title">رحلاتي</div></div>' +
    '<div class="h-body" id="h-body" aria-live="polite"></div></div>';
  document.body.appendChild(panel);
  $("h-back").addEventListener("click", function () { panel.hidden = true; });

  function fmt(s) {
    var d = new Date(String(s).replace(" ", "T") + "Z");
    if (isNaN(d.getTime())) return "";
    try { return d.toLocaleString("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); }
    catch (e) { return d.toISOString().slice(0, 16).replace("T", " "); }
  }

  function item(t, role) {
    var c = el("div", "h-item");
    var l1 = el("div", "h-line");
    l1.appendChild(el("span", "h-date", fmt(t.status === "completed" ? t.updated_at : t.created_at)));
    var statusLabel = {completed:"مكتملة",cancelled:"ملغية",requested:"بانتظار كابتن",accepted:"تم قبولها",ongoing:"جارية"}[t.status] || "غير معروفة";
    l1.appendChild(el("span", "h-badge" + (t.status === "cancelled" ? " red" : ""), statusLabel));
    c.appendChild(l1);
    c.appendChild(el("div", "h-route", t.pickup_text + " ← " + t.dest_text));
    var meta = (TYPE_LBL[t.car_type] || t.car_type) + " · " + t.price_egp + " ج.م";
    if (t.distance_km) meta += " · " + t.distance_km + " كم";
    var who = role === "captain" ? t.rider_first : t.captain_name;
    if (who) meta += " · " + (role === "captain" ? "الراكب " : "الكابتن ") + who;
    c.appendChild(el("div", "h-meta", meta));
    if (role === "rider" && t.status === "completed") {
      var receiptBtn = el("button", "h-receipt", "عرض إيصال الرحلة"); receiptBtn.type = "button";
      receiptBtn.onclick = function () { receiptBtn.disabled = true; receiptBtn.textContent = "جاري تحميل الإيصال...";
        get("/api/trips/" + encodeURIComponent(t.id) + "/receipt").then(function(d){ showReceipt(d.receipt); })
          .catch(function(e){ alert(e.message); }).then(function(){ receiptBtn.disabled = false; receiptBtn.textContent = "عرض إيصال الرحلة"; });
      }; c.appendChild(receiptBtn);
    }
    if (role === "rider" && t.status === "completed" && !t.rating) {
      var rateBox=el("div","h-rate");
      for(var score=1;score<=5;score++){(function(v){var rb=el("button",null,"★ "+v);rb.type="button";rb.onclick=function(){var comment=prompt("تعليق اختياري على الرحلة:")||"";rb.disabled=true;fetch("/api/trips/"+encodeURIComponent(t.id)+"/rate",{method:"POST",headers:{authorization:"Bearer "+tok(),"content-type":"application/json"},body:JSON.stringify({rating:v,comment:comment})}).then(function(r){return r.json().then(function(d){if(!r.ok)throw Error(d.error||"تعذر حفظ التقييم");alert("شكرًا لتقييمك!");rb.parentNode.textContent="تم تقييم الرحلة: "+v+"/5";});}).catch(function(e){alert(e.message);rb.disabled=false;});};rateBox.appendChild(rb);})(score);}
      c.appendChild(rateBox);
    } else if(role === "rider" && t.status === "completed") { c.appendChild(el("div","h-meta","تقييمك: "+t.rating+"/5 ⭐")); }
    if (role === "rider" && t.pickup_lat != null && t.pickup_lng != null && t.dest_lat != null && t.dest_lng != null) {
      var repeat=el("button","h-repeat","إعادة نفس الرحلة"); repeat.type="button";
      repeat.addEventListener("click",function(){
        if (!window.AlaRestoreTrip || !window.AlaRestoreTrip(t)) { alert("تعذر استرجاع مواقع الرحلة القديمة."); return; }
        panel.hidden=true;
        var m=document.getElementById("msg"); if(m) m.textContent="تم استرجاع الرحلة القديمة. راجع السعر الحالي ثم اطلب رحلتك.";
      });
      c.appendChild(repeat);
    }
    return c;
  }

  function showReceipt(r) {
    var old = document.getElementById("h-receipt-view"); if (old) old.remove();
    var box = el("section"); box.id = "h-receipt-view";
    box.style.cssText = "position:fixed;inset:0;z-index:100;background:#0008;display:grid;place-items:center;padding:14px";
    var card = el("div"); card.style.cssText = "width:min(100%,420px);max-height:90vh;overflow:auto;background:var(--card);color:var(--fg);border-radius:18px;padding:18px";
    card.appendChild(el("h2", null, "إيصال رحلة على طريقي"));
    [["رقم الرحلة",r.trip_id],["من",r.pickup],["إلى",r.destination],["فئة السيارة",TYPE_LBL[r.car_type]||r.car_type],["الكابتن",r.captain_name],["المسافة",(r.distance_km||"—")+" كم"],["المدة",(r.duration_minutes||"—")+" دقيقة"],["طريقة الدفع",r.payment_method==="wallet"?"المحفظة":"نقدًا"],["الإجمالي",Number(r.amount_egp||0).toFixed(2)+" جنيه"]].forEach(function(x){var row=el("p");row.style.cssText="border-bottom:1px solid var(--line);padding:7px 0;margin:0";row.textContent=x[0]+": "+(x[1]||"—");card.appendChild(row);});
    var print=el("button","h-open","طباعة / حفظ PDF");print.type="button";print.onclick=function(){window.print();};
    var close=el("button","h-receipt","إغلاق");close.type="button";close.onclick=function(){box.remove();};card.appendChild(print);card.appendChild(close);box.appendChild(card);box.onclick=function(e){if(e.target===box)box.remove();};document.body.appendChild(box);
  }
  function render(role, d) {
    var b = $("h-body");
    b.textContent = "";
    if (role === "captain" && d.summary) {
      var sum = el("div", "h-sum");
      var a = el("div"), e = el("div");
      a.appendChild(el("b", null, String(d.summary.completed)));
      a.appendChild(el("span", null, "رحلة مكتملة"));
      e.appendChild(el("b", null, d.summary.earnings + " ج.م"));
      e.appendChild(el("span", null, "إجمالي الأجرة"));
      sum.appendChild(a);
      sum.appendChild(e);
      b.appendChild(sum);
    }
    if(role === "rider"){
      var filters=el("div","h-filters"), current=panel._historyFilter||"all";
      [["all","الكل"],["requested","بانتظار كابتن"],["accepted","تم القبول"],["ongoing","جارية"],["completed","مكتملة"],["cancelled","ملغية"]].forEach(function(f){var bt=el("button","h-filter"+(current===f[0]?" active":""),f[1]);bt.type="button";bt.onclick=function(){panel._historyFilter=f[0];render(role,d);};filters.appendChild(bt);});b.appendChild(filters);
    }
    var trips=d.trips||[]; if(role==="rider" && panel._historyFilter && panel._historyFilter!=="all")trips=trips.filter(function(t){return t.status===panel._historyFilter;});
    if (!trips.length) { b.appendChild(el("p", "h-empty", "مفيش رحلات في التصنيف ده.")); return; }
    trips.forEach(function (t) { b.appendChild(item(t, role)); });
  }

  function open(role) {
    var b = $("h-body");
    b.textContent = "";
    b.appendChild(el("p", "h-empty", "جاري التحميل..."));
    panel.hidden = false;
    get(role === "captain" ? "/api/captain/trips/history" : "/api/trips/history")
      .then(function (d) { render(role, d); })
      .catch(function (ex) { b.textContent = ""; b.appendChild(el("p", "h-err", ex.message)); });
  }

  // الراكب: زرار "رحلاتي" في الشريط السفلي
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t && t.closest && t.closest("#app nav button:nth-child(2)")) { e.preventDefault(); open("rider"); }
  }, true);

  // الكابتن: زرار تحت قايمة الطلبات بعد القبول
  var capBody = $("c-body");
  new MutationObserver(function () {
    if (!capBody.querySelector(".c-ban.ok") || capBody.querySelector("#c-histbtn")) return;
    var b = el("button", "h-open", "سجل رحلاتي");
    b.id = "c-histbtn";
    b.type = "button";
    b.addEventListener("click", function () { open("captain"); });
    capBody.appendChild(b);
  }).observe(capBody, { childList: true });
})();
