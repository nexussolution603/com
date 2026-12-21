// CHATVERSE service worker: offline app shell. Never caches Supabase data or auth.
const V = 'cv-v9';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'badge-96.png'];
const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all([...SHELL, CDN].map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (r.mode === 'navigate') {
      e.respondWith(fetch(r).then(res => {
        if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put('index.html', cp)); }
        return res;
      }).catch(() => caches.match('index.html')));
      return;
    }
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => {
        if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  } else if (r.url === CDN) {
    e.respondWith(caches.match(r).then(h => h || fetch(r)));
  }
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) {}
  e.waitUntil((async () => {
    try { if (typeof d.badge === 'number' && self.navigator && navigator.setAppBadge) await navigator.setAppBadge(d.badge); } catch (_) {}
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (list.some(c => c.visibilityState === 'visible' && c.focused)) return;
    await self.registration.showNotification(d.title || 'CHATVERSE', {
      body: d.body || '', icon: 'icon-192.png', badge: 'badge-96.png', tag: d.tag, renotify: !!d.tag,
      vibrate: [200, 100, 200], silent: false, timestamp: Date.now(), data: d.data || {}
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    if (l.length) { l[0].postMessage({ open: d }); return l[0].focus(); }
    return clients.openWindow('./' + (d.conversation_id ? '#open=' + d.conversation_id : d.post_id ? '#post=' + d.post_id : ''));
  }));
});
