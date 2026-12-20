// محفظة الراكب المستقلة - على طريقي
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var n=document.createElement(tag); if(cls)n.className=cls; if(text!=null)n.textContent=text; return n; }
  function token(){ try{return localStorage.getItem('ala_token');}catch(e){return null;} }
  function api(path,method,body){ var h={}; if(token())h.authorization='Bearer '+token(); if(body)h['content-type']='application/json'; return fetch(path,{method:method||'GET',headers:h,body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().catch(function(){return {};}).then(function(d){if(!r.ok)throw new Error(d.error||'تعذر تنفيذ الطلب.');return d;});}); }
  var style=el('style');
  style.textContent='#rider-wallet{position:fixed;inset:0;z-index:52;background:var(--bg);overflow:auto;padding-top:env(safe-area-inset-top,0px)}.rw-card{max-width:440px;min-height:100%;margin:auto;background:var(--card);color:var(--fg);box-shadow:0 0 0 1px var(--line);padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}.rw-head{background:var(--g);color:#fff;border-radius:0 0 28px 28px;padding:16px;text-align:center}.rw-back{display:block;background:none;border:0;color:#fff;font:inherit;font-weight:700;cursor:pointer;text-align:right}.rw-title{font-size:1.55rem;font-weight:900;margin-top:8px}.rw-body{padding:16px}.rw-balance{background:linear-gradient(135deg,#0f7a2c,#159447);color:#fff;border-radius:22px;padding:20px;margin-bottom:14px}.rw-balance small{opacity:.9}.rw-amount{font-size:2.15rem;font-weight:900;direction:ltr;text-align:center;margin:6px 0}.rw-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}.rw-stat{background:var(--gl);border-radius:14px;padding:12px;text-align:center}.rw-stat b{display:block;color:var(--g);font-size:1.15rem}.rw-stat span{font-size:.82rem;color:var(--mut)}.rw-section{font-weight:900;margin:18px 0 8px}.rw-input{width:100%;font:inherit;padding:11px 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--fg);margin:5px 0}.rw-btn{width:100%;border:0;border-radius:999px;background:var(--g);color:#fff;font:inherit;font-weight:900;padding:11px;margin-top:8px;cursor:pointer}.rw-btn.alt{background:var(--gl);color:var(--g)}.rw-item{border:1px solid var(--line);border-radius:13px;padding:11px;margin:8px 0}.rw-line{display:flex;justify-content:space-between;gap:8px}.rw-muted{font-size:.84rem;color:var(--mut)}.rw-plus{color:#16823a;font-weight:900;direction:ltr}.rw-minus{color:#c43b32;font-weight:900;direction:ltr}.rw-alert{color:#b42318;font-size:.9rem;min-height:1.3em}.rw-empty{text-align:center;color:var(--mut);padding:20px 0}.rw-pending{background:#fff7df;color:#805b00;border-radius:10px;padding:8px;margin:6px 0;font-size:.88rem}';
  document.head.appendChild(style);
  var panel=el('div'); panel.id='rider-wallet'; panel.hidden=true;
  panel.innerHTML='<div class="rw-card"><div class="rw-head"><button class="rw-back" id="rw-back" type="button">رجوع ←</button><div class="rw-title">محفظتي</div><div>محفظة الراكب - على طريقي</div></div><div class="rw-body" id="rw-body" aria-live="polite"><p class="rw-empty">جاري تحميل المحفظة...</p></div></div>';
  document.body.appendChild(panel);
  function money(n){return Number(n||0).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2})+' ج.م';}
  function render(d){var b=$('rw-body');b.textContent='';
    var bal=el('section','rw-balance');bal.appendChild(el('small',null,'الرصيد المتاح'));bal.appendChild(el('div','rw-amount',money(d.balance)));bal.appendChild(el('small',null,'الرصيد محسوب من الحركات المالية المسجلة'));b.appendChild(bal);
    var stats=el('div','rw-stats');[['إجمالي الشحن',d.credits],['إجمالي المدفوعات',d.debits]].forEach(function(x){var q=el('div','rw-stat');q.appendChild(el('b',null,money(x[1])));q.appendChild(el('span',null,x[0]));stats.appendChild(q);});b.appendChild(stats);
    b.appendChild(el('div','rw-section','شحن المحفظة'));
    var form=el('form'); var amount=el('input','rw-input');amount.type='number';amount.min='20';amount.max='10000';amount.step='1';amount.required=true;amount.placeholder='مبلغ الشحن بالجنيه';
    var channel=el('select','rw-input');[['cash','شحن نقدي لدى نقطة/مندوب معتمد'],['transfer','تحويل بنكي أو محفظة إلكترونية']].forEach(function(x){var o=el('option',null,x[1]);o.value=x[0];channel.appendChild(o);});
    var ref=el('input','rw-input');ref.placeholder='الرقم المرجعي للتحويل (إن وجد)';ref.maxLength=80;
    var hint=el('p','rw-muted','طلبات الشحن تظل معلّقة حتى تستلم الإدارة المبلغ وتراجع العملية. لا تحول أموالًا إلى جهة غير معتمدة.');
    var err=el('p','rw-alert');var submit=el('button','rw-btn','إرسال طلب شحن');submit.type='submit';form.appendChild(amount);form.appendChild(channel);form.appendChild(ref);form.appendChild(hint);form.appendChild(err);form.appendChild(submit);
    form.addEventListener('submit',function(e){e.preventDefault();submit.disabled=true;err.textContent='جاري إرسال الطلب...';api('/api/rider/wallet/topups','POST',{amount:Number(amount.value),channel:channel.value,reference:ref.value}).then(function(r){err.textContent=r.message||'تم إرسال طلب الشحن.';amount.value='';ref.value='';return load();}).catch(function(x){err.textContent=x.message;}).then(function(){submit.disabled=false;});});
    b.appendChild(form);
    b.appendChild(el('div','rw-section','حالة طلبات الشحن'));
    var requests=d.topup_requests||d.pending_topups||[];
    if(!requests.length)b.appendChild(el('p','rw-empty','لا توجد طلبات شحن سابقة.'));
    requests.forEach(function(x){var q=el('div','rw-pending');var st={pending:'قيد المراجعة',approved:'تم الاعتماد وإضافة الرصيد',rejected:'مرفوض'}[x.status]||'حالة غير معروفة';q.textContent=money(x.amount)+' · '+(x.channel==='cash'?'نقدي':'تحويل')+' · '+st+(x.created_at?' · '+date(x.created_at):'')+(x.review_note?' · ملاحظة الإدارة: '+x.review_note:'');b.appendChild(q);});
    b.appendChild(el('div','rw-section','سجل المعاملات'));
    if(!(d.movements||[]).length)b.appendChild(el('p','rw-empty','لا توجد معاملات مسجلة حتى الآن.'));
    (d.movements||[]).forEach(function(x){var q=el('div','rw-item'),line=el('div','rw-line');line.appendChild(el('b',null,label(x.type)));line.appendChild(el('strong',Number(x.amount)>=0?'rw-plus':'rw-minus',(Number(x.amount)>0?'+':'')+money(x.amount)));q.appendChild(line);q.appendChild(el('div','rw-muted',(x.note||'')+' · '+date(x.created_at)));b.appendChild(q);});
  }
  function label(t){var m={rider_topup:'شحن محفظة',payment:'دفعة',trip_payment:'دفع رحلة',trip_refund:'استرداد رحلة',refund:'استرداد',bonus:'مكافأة',adjustment:'تسوية',cashback:'كاش باك'};return m[t]||t||'حركة مالية';}
  function date(v){if(!v)return '';var d=new Date(String(v).replace(' ','T')+'Z');return isNaN(d)?String(v):d.toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'});}
  function load(){var b=$('rw-body');if(b)b.textContent='';return api('/api/rider/wallet').then(render).catch(function(e){var b=$('rw-body');b.textContent='';b.appendChild(el('p','rw-alert',e.message));});}
  function open(){panel.hidden=false;load();}
  $('rw-back').addEventListener('click',function(){panel.hidden=true;});
  document.addEventListener('click',function(e){var btn=e.target&&e.target.closest&&e.target.closest('#rider-wallet-nav');if(!btn)return;e.preventDefault();open();},true);
  window.AlaRiderWallet={open:open,refresh:load};
})();
