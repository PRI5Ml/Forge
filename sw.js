// Forge service worker: always tries the network first so updates show right away,
// and falls back to the saved copy when offline.
const CACHE = 'forge-v252';
const ASSETS = ['./', 'index.html', 'manifest.json', 'restaurants.json', 'icon-skull-180.png', 'icon-skull-192.png', 'icon-skull-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html')))
  );
});

// Notifications from Forge's server (team workouts, friends, leaderboard, reminders)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Forge', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Forge', {
    body: d.body || '', icon: 'icon-skull-192.png', badge: 'icon-skull-192.png', tag: d.tag || undefined, data: { url: d.url || './' }
  }));
});

// Tapping one opens Forge (or brings it forward) on the right screen
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  const go = (/#go=(\w+)/.exec(url) || [])[1];
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(x => x.url.startsWith(self.registration.scope));
    if (c) { if (go) c.postMessage({ go }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
