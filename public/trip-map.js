// خريطة الرحلة المشتركة للراكب والكابتن - OpenStreetMap + OSRM
(function () {
  function waitLeaflet(fn, tries) {
    if (window.L) return fn();
    if ((tries || 0) > 30) return;
    setTimeout(function () { waitLeaflet(fn, (tries || 0) + 1); }, 250);
  }
  function point(lat, lng) { return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)); }
  window.AlaTripMap = {
    mount: function (node, trip, opts) {
      if (!node || !trip) return;
      node.style.cssText = 'height:260px;min-height:260px;border-radius:16px;overflow:hidden;margin:12px 0;border:1px solid #dce7df;position:relative;z-index:1';
      waitLeaflet(function () {
        if (!document.body.contains(node)) return;
        var L = window.L;
        if (node._alaMap) { node._alaMap.remove(); node._alaMap = null; }
        if (!point(trip.pickup_lat, trip.pickup_lng) || !point(trip.dest_lat, trip.dest_lng)) return;
        var map = L.map(node, { zoomControl: true, scrollWheelZoom: false }).setView([trip.pickup_lat, trip.pickup_lng], 13);
        node._alaMap = map;
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
        var pickup = L.marker([trip.pickup_lat, trip.pickup_lng]).addTo(map).bindPopup('نقطة الراكب');
        var dest = L.marker([trip.dest_lat, trip.dest_lng]).addTo(map).bindPopup('الوجهة');
        var line = L.polyline([[trip.pickup_lat, trip.pickup_lng], [trip.dest_lat, trip.dest_lng]], { color: '#0b8738', weight: 5, dashArray: '7 7' }).addTo(map);
        var live = null;
        var activeStage = opts && opts.stage;
        if (activeStage === 'preview' && opts.driverLocation && point(opts.driverLocation.captain_lat, opts.driverLocation.captain_lng)) {
          live = L.marker([opts.driverLocation.captain_lat, opts.driverLocation.captain_lng], { title: 'موقع الكابتن' }).addTo(map).bindPopup('موقع الكابتن');
          map.fitBounds(L.latLngBounds([[trip.pickup_lat, trip.pickup_lng], [trip.dest_lat, trip.dest_lng], [opts.driverLocation.captain_lat, opts.driverLocation.captain_lng]]).pad(0.2));
        }
        if (activeStage === 'pickup' && opts.driverLocation && point(opts.driverLocation.captain_lat, opts.driverLocation.captain_lng)) {
          live = L.marker([opts.driverLocation.captain_lat, opts.driverLocation.captain_lng], { title: 'موقع الكابتن' }).addTo(map).bindPopup('موقع الكابتن');
          line.setLatLngs([[opts.driverLocation.captain_lat, opts.driverLocation.captain_lng], [trip.pickup_lat, trip.pickup_lng]]);
          map.fitBounds(line.getBounds().pad(0.2));
        } else if (activeStage === 'trip' && opts.driverLocation && point(opts.driverLocation.captain_lat, opts.driverLocation.captain_lng)) {
          live = L.marker([opts.driverLocation.captain_lat, opts.driverLocation.captain_lng], { title: 'موقع الكابتن' }).addTo(map).bindPopup('موقع الكابتن');
          map.fitBounds(L.latLngBounds([[trip.pickup_lat, trip.pickup_lng], [trip.dest_lat, trip.dest_lng], [opts.driverLocation.captain_lat, opts.driverLocation.captain_lng]]).pad(0.2));
        } else {
          map.fitBounds(L.latLngBounds([[trip.pickup_lat, trip.pickup_lng], [trip.dest_lat, trip.dest_lng]]).pad(0.2));
        }
        var a = activeStage === 'pickup' && opts.driverLocation ? [opts.driverLocation.captain_lat, opts.driverLocation.captain_lng] : [trip.pickup_lat, trip.pickup_lng];
        var b = activeStage === 'pickup' ? [trip.pickup_lat, trip.pickup_lng] : [trip.dest_lat, trip.dest_lng];
        fetch('https://router.project-osrm.org/route/v1/driving/' + a[1] + ',' + a[0] + ';' + b[1] + ',' + b[0] + '?overview=full&geometries=geojson')
          .then(function (r) { return r.json(); }).then(function (d) {
            if (!node._alaMap || !d.routes || !d.routes[0]) return;
            var coords = d.routes[0].geometry.coordinates.map(function (c) { return [c[1], c[0]]; });
            line.setLatLngs(coords);
            if (activeStage === 'pickup') map.fitBounds(line.getBounds().pad(0.2));
          }).catch(function () {});
        node._alaMapLive = function (loc) {
          if (!loc || !point(loc.captain_lat, loc.captain_lng)) return;
          var ll = [Number(loc.captain_lat), Number(loc.captain_lng)];
          if (live) live.setLatLng(ll);
          else live = L.marker(ll, { title: 'موقع الكابتن' }).addTo(map).bindPopup('موقع الكابتن');
        };
        setTimeout(function () { map.invalidateSize(); }, 150);
      });
    }
  };
})();
