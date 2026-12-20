// على طريقي: تتبع الكابتن في الخلفية داخل تطبيق الأندرويد (Capacitor). خارج التطبيق لا يفعل شيئًا.
(function () {
  var cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  var plugin = cap.Plugins && cap.Plugins.BackgroundGeolocation;
  if (!plugin) return;
  var watcherId = null, lastSent = 0;
  function send(loc) {
    // في الواجهة المفتوحة صفحة الكابتن هي اللي بتبعت الموقع، فهنا بنبعت وقت الخلفية بس عشان ما نضاعفش الكتابة في القاعدة.
    if (!document.hidden) return;
    var now = Date.now();
    if (now - lastSent < 4000) return;
    lastSent = now;
    fetch("/api/captain/location", {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lat: loc.latitude, lng: loc.longitude })
    }).catch(function () {});
  }
  window.AlaNative = {
    active: true,
    start: function () {
      if (watcherId !== null) return;
      watcherId = "pending";
      plugin.addWatcher({
        backgroundTitle: "على طريقي كابتن",
        backgroundMessage: "مشاركة موقعك لاستقبال الرحلات",
        requestPermissions: true, stale: false, distanceFilter: 15
      }, function (loc, err) {
        if (err) { if (err.code === "NOT_AUTHORIZED") plugin.openSettings && plugin.openSettings(); return; }
        if (loc) send(loc);
      }).then(function (id) { watcherId = id; }).catch(function () { watcherId = null; });
    },
    stop: function () {
      var id = watcherId; watcherId = null;
      if (id && id !== "pending") plugin.removeWatcher({ id: id }).catch(function () {});
    }
  };
})();
