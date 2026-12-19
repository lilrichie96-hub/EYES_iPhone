/* EYES for iPhone: offline after the first visit, and notifications from the EYES push relay.
   Eye Contact itself (ntfy.sh) and the relay are never cached. */
const CACHE = 'eyes-7.1.0-157', NAMES = 'eyes-push-names';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./","index.html","awakening.css?v=710157","haven-friend.css?v=710157","haven.css?v=710157","eyes.css?v=710157","eyes-social.css?v=710157","eyes-contact.css?v=710157","eyes-duel.css?v=710157","eyes-hangout.css?v=710157","eyes-polish.css?v=710157","ability-wheel.css?v=710157","vision.css?v=710157","arcade.css?v=710157","pocket.css?v=710157","weather.css?v=710157","eyes-ios-tapfix.css?v=710157","eyes-web.css?v=710157","eyes-playtime.css?v=710157","slingshot.css?v=710157","play-hub.css?v=710157","eyes-journal.css?v=710157","eyes-exchange.css?v=710157","eyes-resonance-controller.css?v=710157","eyes-backyard.css?v=710157","eyes-party.css?v=710157","eyes-legacy.css?v=710157","eyes-gba.css?v=710157","eyes-iris.css?v=710157","eyes-solo.css?v=710157","eyes-near.css?v=710157","eyes-satellites.css?v=710157","eyes-organ.css?v=710157","eyes-build.js?v=710157","eyes-life-core.js?v=710157","eyes-web-shim.js?v=710157","safety.js?v=710157","eyes-legacy.js?v=710157","eyes-exchange-boot.js?v=710157","haven-dna.js?v=710157","awakening.js?v=710157","eyes-rename.js?v=710157","haven-life.js?v=710157","haven-friend.js?v=710157","presence.js?v=710157","home-gestures.js?v=710157","app-management.js?v=710157","iris.js?v=710157","skin-system.js?v=710157","eye-detail.js?v=710157","eye-render.js?v=710157","eye-dive.js?v=710157","haven-link-ui.js?v=710157","link-effects.js?v=710157","eyes-mind.js?v=710157","personality.js?v=710157","eyes-living.js?v=710157","tips.js?v=710157","eyes-brand.js?v=710157","eyes-config.js?v=710157","eyes-firebase.js?v=710157","eyes-friends.js?v=710157","eyes-friendship.js?v=710157","eyes-push.js?v=710157","eyes-passport.js?v=710157","eyes-senses.js?v=710157","eyes-play.js?v=710157","launcher.js?v=710157","eyes-dex.js?v=710157","eyes-qr.js?v=710157","eyes-social.js?v=710157","eyes-contact.js?v=710157","eyes-frames-data.js?v=710157","eyes-frames.js?v=710157","eyes-solo.js?v=710157","eyes-near.js?v=710157","eyes-duel.js?v=710157","eyes-visits.js?v=710157","eyes-hangout.js?v=710157","eyes-exchange.js?v=710157","eyes-web-shell.js?v=710157","ability-wheel.js?v=710157","vision-qr.js?v=710157","vision.js?v=710157","eyes-catalog.js?v=710157","eyes-chronicle.js?v=710157","eyes-roam.js?v=710157","eyes-experience.js?v=710157","eyes-world-art.js?v=710157","eyes-keepsake-art.js?v=710157","slingshot.js?v=710157","eyes-resonance-rules.js?v=710157","eyes-backyard.js?v=710157","eyes-resonance-controller.js?v=710157","eyes-yard-battle.js?v=710157","eyes-iris.js?v=710157","eyes-party.js?v=710157","arcade.js?v=710157","pocket-store.js?v=710157","pocket.js?v=710157","weather-data.js?v=710157","weather-sky.js?v=710157","weather.js?v=710157","eyes-playtime.js?v=710157","play-hub.js?v=710157","eyes-journal.js?v=710157","eyes-ios-native-bridge.js?v=710157","eyes-ios-pocket-backup.js?v=710157","eyes-polish.js?v=710157","eyes-ios-tapfix.js?v=710157","eyes-life.js?v=710157","eyes-organ.js?v=710157","eyes-care.js?v=710157","eyes-satellites.js?v=710157","manifest.webmanifest","icons/apple-touch-icon.png","icons/icon-192.png"].map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== NAMES).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
let slowUntil = 0;   // after one request had to fall back to the cache, don't make every other file wait 4 s too
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // The isolated HTTPS gateway shares the app origin. Auth, custody, ownership,
  // private action and memory responses must never become offline authority.
  if (u.origin !== location.origin || e.request.method !== 'GET' || u.pathname.startsWith('/_eyes/') || e.request.cache==='no-store' || u.pathname.endsWith('/__names')) return;
  // network first so updates arrive; the cache is the fallback when offline, and also when the network is
  // too slow (a weak signal or a captive portal must not leave EYES on a blank screen: after 4 s a cached copy wins,
  // and the stuck request is abandoned so it can't hold a connection).
  // Requests revalidate with the server (304s are cheap) so a fresh upload is never shadowed by the HTTP cache.
  const fromCache = () => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: !u.searchParams.has('v') })).catch(() => null);
  const ac = new AbortController();
  const net = e.request.mode === 'navigate' ? fetch(u.href, { cache: 'no-cache', credentials: 'same-origin', signal: ac.signal }) : fetch(new Request(e.request, { cache: 'no-cache', signal: ac.signal }));
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const give = (r) => { if (!done && r) { done = true; resolve(r); } };
    const fallback = () => fromCache().then((r) => { if (r) { give(r); ac.abort(); } });   // abort frees the stuck connection
    if (Date.now() < slowUntil) fromCache().then(give);           // the network is known to be crawling: cache first, network only refreshes
    const slow = setTimeout(() => { slowUntil = Date.now() + 30000; fallback(); }, 4000);
    net.then((r) => {
      if (!r.ok) throw Error('Network response unavailable');
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      clearTimeout(slow); slowUntil = 0; give(r);
    }).catch(() => {
      clearTimeout(slow);
      fromCache().then((r) => { if (r) give(r); else if (!done) { done = true; resolve(Response.error()); } });
    });
  }));
});
// a friend reached for you: { m: mailbox, k: kind } (names were left in the cache by the app)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) {}
  e.waitUntil((async () => {
    let names = {};
    try { const r = await (await caches.open(NAMES)).match('./__names'); if (r) names = await r.json(); } catch (err) {}
    const who = names[d.m] || 'Your Eye Contact';
    const what = { pulse: 'sent you a pulse', spark: 'sent you a spark', calm: 'sent you calm', resonance: 'resonated with you' }[d.k] || 'is reaching for you';
    await self.registration.showNotification(who, { body: what, tag: 'eyes-' + (d.m || 'x'), renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { m: d.m } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { for (const c of cs) if ('focus' in c) return c.focus(); return clients.openWindow('./'); }));
});
