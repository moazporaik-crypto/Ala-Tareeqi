// على طريقي: service worker لاستقبال تنبيهات الرحلات الجديدة
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("push", function (event) {
  event.waitUntil(
    self.registration.showNotification("طلب رحلة جديد 🚖", {
      body: "فيه طلب جديد. افتح التطبيق وشوف الطلبات المتاحة.",
      tag: "new-trip",
      renotify: true,
      requireInteraction: true,
      vibrate: [250, 120, 250, 120, 400],
      lang: "ar",
      dir: "rtl"
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ("focus" in list[i]) return list[i].focus();
      }
      return self.clients.openWindow("/");
    })
  );
});
