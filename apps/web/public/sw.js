/*
 * HAMMER LINE: the alerts that reach this device with the site closed (Web Push).
 * Each push is one line of the bell; a click opens its page (or the open tab).
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let m = { title: 'HAMMER LINE', body: '', link: '/', tag: undefined };
  try {
    m = { ...m, ...event.data.json() };
  } catch {
    if (event.data) m.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(m.title, {
      body: m.body,
      icon: '/icon-192.png',
      badge: '/favicon-32.png',
      dir: 'rtl',
      lang: 'ar',
      tag: m.tag,
      data: { link: m.link || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.link || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => {
      const tab = tabs.find((t) => t.url.startsWith(self.location.origin));
      if (tab) return tab.focus().then(() => tab.navigate(url));
      return self.clients.openWindow(url);
    }),
  );
});
