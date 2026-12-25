/* EYES for iPhone: offline after the first visit, and notifications from the EYES push relay.
   Eye Contact itself (ntfy.sh) and the relay are never cached. */
const CACHE = 'eyes-8.7.0-ios-188', NAMES = 'eyes-push-names';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["living-core.js?v=870188","living-ui.js?v=870188","living-ui.css?v=870188","eye-solid.js?v=870188","eye-depth.js?v=870188","iphone-recovery.js?v=870188","glass-props.js?v=870188", "glass-acts.js?v=870188", "glass-land.js?v=870188", "glass-tales.js?v=870188", "glass-mind.js?v=870188", "glass-world.js?v=870188", "glass.css?v=870188", "glass-dims2.js?v=870188", "glass-glow.js?v=870188", "glass-acts-dims2.js?v=870188", "glass-boot.js?v=870188", "glass.js?v=870188", "glass-pick.js?v=870188", "glass-dims.js?v=870188", "glass-pick-art.js?v=870188", "glass-acts-dims.js?v=870188", "glass-travel.js?v=870188", "glass-glow-worlds.js?v=870188", "glass-life.js?v=870188", "./","index.html","awakening.css?v=870188","haven-friend.css?v=870188","haven.css?v=870188","eyes.css?v=870188","eyes-social.css?v=870188","eyes-contact.css?v=870188","eyes-duel.css?v=870188","eyes-hangout.css?v=870188","eyes-polish.css?v=870188","ability-wheel.css?v=870188","vision.css?v=870188","arcade.css?v=870188","pocket.css?v=870188","weather.css?v=870188","eyes-ios-tapfix.css?v=870188","eyes-web.css?v=870188","eyes-playtime.css?v=870188","slingshot.css?v=870188","play-hub.css?v=870188","eyes-journal.css?v=870188","eyes-exchange.css?v=870188","eyes-resonance-controller.css?v=870188","eyes-backyard.css?v=870188","eyes-party.css?v=870188","eyes-legacy.css?v=870188","eyes-gba.css?v=870188","eyes-iris.css?v=870188","eyes-solo.css?v=870188","eyes-near.css?v=870188","eyes-satellites.css?v=870188","eyes-organ.css?v=870188","eyes-build.js?v=870188","eyes-life-core.js?v=870188","eyes-web-shim.js?v=870188","safety.js?v=870188","eyes-legacy.js?v=870188","eyes-exchange-boot.js?v=870188","haven-dna.js?v=870188","awakening.js?v=870188","eyes-rename.js?v=870188","haven-life.js?v=870188","haven-friend.js?v=870188","presence.js?v=870188","home-gestures.js?v=870188","app-management.js?v=870188","iris.js?v=870188","skin-system.js?v=870188","eye-detail.js?v=870188","eye-render.js?v=870188","eye-dive.js?v=870188","haven-link-ui.js?v=870188","link-effects.js?v=870188","eyes-mind.js?v=870188","personality.js?v=870188","eyes-living.js?v=870188","tips.js?v=870188","eyes-brand.js?v=870188","eyes-config.js?v=870188","eyes-firebase.js?v=870188","eyes-friends.js?v=870188","eyes-friendship.js?v=870188","eyes-push.js?v=870188","eyes-passport.js?v=870188","eyes-senses.js?v=870188","eyes-play.js?v=870188","launcher.js?v=870188","eyes-dex.js?v=870188","eyes-qr.js?v=870188","eyes-social.js?v=870188","eyes-contact.js?v=870188","eyes-frames-data.js?v=870188","eyes-frames.js?v=870188","eyes-solo.js?v=870188","eyes-near.js?v=870188","eyes-duel.js?v=870188","eyes-visits.js?v=870188","eyes-hangout.js?v=870188","eyes-exchange.js?v=870188","eyes-web-shell.js?v=870188","ability-wheel.js?v=870188","vision-qr.js?v=870188","vision.js?v=870188","eyes-catalog.js?v=870188","eyes-chronicle.js?v=870188","eyes-roam.js?v=870188","eyes-experience.js?v=870188","eyes-world-art.js?v=870188","eyes-keepsake-art.js?v=870188","slingshot.js?v=870188","eyes-resonance-rules.js?v=870188","eyes-backyard.js?v=870188","eyes-resonance-controller.js?v=870188","eyes-yard-battle.js?v=870188","eyes-iris.js?v=870188","eyes-party.js?v=870188","arcade.js?v=870188","pocket-store.js?v=870188","pocket.js?v=870188","weather-data.js?v=870188","weather-sky.js?v=870188","weather.js?v=870188","eyes-playtime.js?v=870188","play-hub.js?v=870188","eyes-journal.js?v=870188","eyes-ios-native-bridge.js?v=870188","eyes-ios-pocket-backup.js?v=870188","eyes-polish.js?v=870188","eyes-ios-tapfix.js?v=870188","eyes-life.js?v=870188","eyes-organ.js?v=870188","eyes-care.js?v=870188","eyes-satellites.js?v=870188","manifest.webmanifest","icons/apple-touch-icon.png","icons/icon-192.png"].map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^eyes-[0-9]/.test(k) && k !== CACHE && k !== 'eyes-8.6.0-ios-186').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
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
