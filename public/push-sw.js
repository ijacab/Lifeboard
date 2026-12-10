/*
 * Notifications for the home-screen app (iPhone) and browsers: Coles specials for the watch list,
 * sent by Lifeboard's service (neighbourhood/src/push.ts). Loaded into the service worker that
 * vite-plugin-pwa makes. Tapping one opens Shopping.
 */
self.addEventListener("push", (event) => {
  let msg = {};
  try {
    msg = event.data ? event.data.json() : {};
  } catch {
    msg = { body: event.data ? event.data.text() : "" };
  }
  const title = msg.title || "On special at Coles";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: msg.body || "",
      tag: msg.tag || "lifeboard-specials",
      icon: "icon-192.png",
      badge: "icon-192.png",
      data: { url: msg.url || "./#shopping" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "./#shopping", self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => w.url.startsWith(self.registration.scope));
      if (open) {
        open.navigate(url).catch(() => undefined);
        return open.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
