// على طريقي: تتبع رحلة الراكب بخريطة حية مستقرة - OpenStreetMap + OSRM
(function () {
  function waitLeaflet(fn, tries) { if (window.L) return fn(); if ((tries || 0) > 40) return; setTimeout(function(){waitLeaflet(fn,(tries||0)+1);},250); }
  function valid(v){return v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v));}
  function coords(a,b){return valid(a)&&valid(b)&&Math.abs(Number(a))<=90&&Math.abs(Number(b))<=180;}
  function ageText(v){if(!v)return "لم يصل تحديث موقع الكابتن بعد";var t=Date.parse(String(v).replace(" ","T")+(String(v).includes("Z")?"":"Z"));if(!Number.isFinite(t))return "وقت تحديث الموقع غير متاح";var n=Math.max(0,Math.floor((Date.now()-t)/1000));return n<60?"آخر تحديث منذ "+n+" ثانية":"آخر تحديث منذ "+Math.floor(n/60)+" دقيقة";}
  function routeUrl(a,b){return "https://router.project-osrm.org/route/v1/driving/"+Number(a[1])+","+Number(a[0])+";"+Number(b[1])+","+Number(b[0])+"?overview=full&geometries=geojson";}
  function carIcon(L){return L.divIcon({className:"ala-live-car",html:"<span style='display:grid;place-items:center;width:38px;height:38px;border:3px solid white;border-radius:50%;background:#087c32;color:white;font-size:21px;box-shadow:0 2px 10px #0005'>🚗</span>",iconSize:[38,38],iconAnchor:[19,19]});}
  window.AlaTripMap={mount:function(node,trip,opts){
    if(!node||!trip)return;opts=opts||{};
    node.style.cssText="height:290px;min-height:250px;border-radius:16px;overflow:hidden;margin:12px 0;border:1px solid #dce7df;position:relative;z-index:1";
    waitLeaflet(function(){
      if(!document.body.contains(node))return;
      var L=window.L;if(!coords(trip.pickup_lat,trip.pickup_lng)||!coords(trip.dest_lat,trip.dest_lng))return;
      var pickup=[Number(trip.pickup_lat),Number(trip.pickup_lng)],dest=[Number(trip.dest_lat),Number(trip.dest_lng)];
      var loc=opts.driverLocation||{},has=coords(loc.captain_lat,loc.captain_lng),driver=has?[Number(loc.captain_lat),Number(loc.captain_lng)]:null;
      var stage=opts.stage||"pickup",s=node._alaTripState;
      if(!s||!s.map||!node._alaMap||s.stage!==stage){
        if(node._alaMap){try{node._alaMap.remove();}catch(e){}}
        var map=L.map(node,{zoomControl:true,scrollWheelZoom:false}).setView(pickup,13);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap"}).addTo(map);
        L.marker(pickup).addTo(map).bindPopup("مكان الركوب");L.marker(dest).addTo(map).bindPopup("الوجهة");
        var line=L.polyline([pickup,dest],{color:"#087c32",weight:5,opacity:.85}).addTo(map);
        var marker=driver?L.marker(driver,{icon:carIcon(L),zIndexOffset:1000}).addTo(map).bindPopup("موقع الكابتن"):null;
        var bounds=L.latLngBounds([pickup,dest]);if(driver)bounds.extend(driver);map.fitBounds(bounds.pad(.18));
        node._alaMap=map;s=node._alaTripState={map:map,stage:stage,line:line,driverMarker:marker,lastEta:null};
        var a=(stage==="pickup"&&driver)?driver:pickup,b=(stage==="pickup"&&driver)?pickup:dest;
        fetch(routeUrl(a,b)).then(function(r){return r.json();}).then(function(d){
          if(node._alaTripState!==s||!d.routes||!d.routes[0])return;
          var rt=d.routes[0],cs=rt.geometry.coordinates.map(function(c){return[c[1],c[0]];});
          s.line.setLatLngs(cs);s.lastEta=Math.max(1,Math.round(rt.duration/60));
          if(node._alaEta)node._alaEta.textContent="الوقت التقريبي على المسار: "+s.lastEta+" دقيقة";
          var bb=s.line.getBounds();if(bb.isValid())s.map.fitBounds(bb.pad(.18));
        }).catch(function(){});
        setTimeout(function(){if(node._alaMap===map)map.invalidateSize();},180);
      }else{
        s=node._alaTripState;
        if(driver){if(s.driverMarker)s.driverMarker.setLatLng(driver);else s.driverMarker=L.marker(driver,{icon:carIcon(L),zIndexOffset:1000}).addTo(s.map).bindPopup("موقع الكابتن");}
        else if(s.driverMarker){s.map.removeLayer(s.driverMarker);s.driverMarker=null;}
      }
      s=node._alaTripState;
      if(node._alaLocation)node._alaLocation.textContent=has?ageText(loc.location_updated_at):"لم يرسل الكابتن موقعه بعد";
      if(node._alaEta&&s.lastEta)node._alaEta.textContent="الوقت التقريبي على المسار: "+s.lastEta+" دقيقة";
    });
  }};
})();
