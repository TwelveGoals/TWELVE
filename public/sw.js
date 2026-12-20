// Phone notifications (#73). Only shows what the push function sends and opens the app on a tap:
// no caching and no offline mode (out of scope). The message's fields are built in
// supabase/functions/push/message.ts.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = {};
  }
  const title = typeof message.title === 'string' ? message.title : 'Twelve';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof message.body === 'string' ? message.body : '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: typeof message.tag === 'string' ? message.tag : undefined,
      lang: message.lang,
      dir: message.dir === 'rtl' ? 'rtl' : 'ltr',
      data: { url: typeof message.url === 'string' ? message.url : '/' },
    }),
  );
});

// A tap opens the app where the notification leads, in an open window if there is one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = event.notification.data && event.notification.data.url;
  // Only a path inside the app ("//elsewhere" would leave it).
  const inside = typeof path === 'string' && path.startsWith('/') && !path.startsWith('//');
  const target = new URL(inside ? path : '/', self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (new URL(client.url).origin === target.origin && 'focus' in client) {
          return client
            .focus()
            .then((focused) =>
              focused && 'navigate' in focused ? focused.navigate(target.href) : focused,
            );
        }
      }
      return self.clients.openWindow(target.href);
    }),
  );
});
