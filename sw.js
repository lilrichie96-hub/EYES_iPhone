/* EYES for iPhone: offline after the first visit, and notifications from the EYES push relay.
   Eye Contact itself (ntfy.sh) and the relay are never cached. */
const CACHE = 'eyes-8.5.0-ios-180', NAMES = 'eyes-push-names';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["iphone-recovery.js?v=850180","glass-props.js?v=850180", "glass-acts.js?v=850180", "glass-land.js?v=850180", "glass-tales.js?v=850180", "glass-mind.js?v=850180", "glass-world.js?v=850180", "glass.css?v=850180", "glass-dims2.js?v=850180", "glass-glow.js?v=850180", "glass-acts-dims2.js?v=850180", "glass-boot.js?v=850180", "glass.js?v=850180", "glass-pick.js?v=850180", "glass-dims.js?v=850180", "glass-pick-art.js?v=850180", "glass-acts-dims.js?v=850180", "glass-travel.js?v=850180", "glass-glow-worlds.js?v=850180", "glass-life.js?v=850180", "./","index.html","awakening.css?v=850180","haven-friend.css?v=850180","haven.css?v=850180","eyes.css?v=850180","eyes-social.css?v=850180","eyes-contact.css?v=850180","eyes-duel.css?v=850180","eyes-hangout.css?v=850180","eyes-polish.css?v=850180","ability-wheel.css?v=850180","vision.css?v=850180","arcade.css?v=850180","pocket.css?v=850180","weather.css?v=850180","eyes-ios-tapfix.css?v=850180","eyes-web.css?v=850180","eyes-playtime.css?v=850180","slingshot.css?v=850180","play-hub.css?v=850180","eyes-journal.css?v=850180","eyes-exchange.css?v=850180","eyes-resonance-controller.css?v=850180","eyes-backyard.css?v=850180","eyes-party.css?v=850180","eyes-legacy.css?v=850180","eyes-gba.css?v=850180","eyes-iris.css?v=850180","eyes-solo.css?v=850180","eyes-near.css?v=850180","eyes-satellites.css?v=850180","eyes-organ.css?v=850180","eyes-build.js?v=850180","eyes-life-core.js?v=850180","eyes-web-shim.js?v=850180","safety.js?v=850180","eyes-legacy.js?v=850180","eyes-exchange-boot.js?v=850180","haven-dna.js?v=850180","awakening.js?v=850180","eyes-rename.js?v=850180","haven-life.js?v=850180","haven-friend.js?v=850180","presence.js?v=850180","home-gestures.js?v=850180","app-management.js?v=850180","iris.js?v=850180","skin-system.js?v=850180","eye-detail.js?v=850180","eye-render.js?v=850180","eye-dive.js?v=850180","haven-link-ui.js?v=850180","link-effects.js?v=850180","eyes-mind.js?v=850180","personality.js?v=850180","eyes-living.js?v=850180","tips.js?v=850180","eyes-brand.js?v=850180","eyes-config.js?v=850180","eyes-firebase.js?v=850180","eyes-friends.js?v=850180","eyes-friendship.js?v=850180","eyes-push.js?v=850180","eyes-passport.js?v=850180","eyes-senses.js?v=850180","eyes-play.js?v=850180","launcher.js?v=850180","eyes-dex.js?v=850180","eyes-qr.js?v=850180","eyes-social.js?v=850180","eyes-contact.js?v=850180","eyes-frames-data.js?v=850180","eyes-frames.js?v=850180","eyes-solo.js?v=850180","eyes-near.js?v=850180","eyes-duel.js?v=850180","eyes-visits.js?v=850180","eyes-hangout.js?v=850180","eyes-exchange.js?v=850180","eyes-web-shell.js?v=850180","ability-wheel.js?v=850180","vision-qr.js?v=850180","vision.js?v=850180","eyes-catalog.js?v=850180","eyes-chronicle.js?v=850180","eyes-roam.js?v=850180","eyes-experience.js?v=850180","eyes-world-art.js?v=850180","eyes-keepsake-art.js?v=850180","slingshot.js?v=850180","eyes-resonance-rules.js?v=850180","eyes-backyard.js?v=850180","eyes-resonance-controller.js?v=850180","eyes-yard-battle.js?v=850180","eyes-iris.js?v=850180","eyes-party.js?v=850180","arcade.js?v=850180","pocket-store.js?v=850180","pocket.js?v=850180","weather-data.js?v=850180","weather-sky.js?v=850180","weather.js?v=850180","eyes-playtime.js?v=850180","play-hub.js?v=850180","eyes-journal.js?v=850180","eyes-ios-native-bridge.js?v=850180","eyes-ios-pocket-backup.js?v=850180","eyes-polish.js?v=850180","eyes-ios-tapfix.js?v=850180","eyes-life.js?v=850180","eyes-organ.js?v=850180","eyes-care.js?v=850180","eyes-satellites.js?v=850180","manifest.webmanifest","icons/apple-touch-icon.png","icons/icon-192.png"].map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^eyes-[0-9]/.test(k) && k !== CACHE && k !== 'eyes-7.1.0-157').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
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
