/* EYES for iPhone: offline after the first visit, and notifications from the EYES push relay.
   Eye Contact itself (ntfy.sh) and the relay are never cached. */
const CACHE = 'eyes-9.2.0-ios-192', NAMES = 'eyes-push-names';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["breach-core.js?v=920192","breach-art.js?v=920192","breach-beasts.js?v=920192","breach-props.js?v=920192","breach-gags.js?v=920192","breach-stage.js?v=920192","breach-scenes.js?v=920192","breach.js?v=920192","breach.css?v=920192","living-core.js?v=920192","living-ui.js?v=920192","living-ui.css?v=920192","eye-solid.js?v=920192","eye-depth.js?v=920192","iphone-recovery.js?v=920192","glass-props.js?v=920192", "glass-acts.js?v=920192", "glass-land.js?v=920192", "glass-tales.js?v=920192", "glass-mind.js?v=920192", "glass-world.js?v=920192", "glass.css?v=920192", "glass-dims2.js?v=920192", "glass-glow.js?v=920192", "glass-acts-dims2.js?v=920192", "glass-boot.js?v=920192", "glass.js?v=920192", "glass-pick.js?v=920192", "glass-dims.js?v=920192", "glass-pick-art.js?v=920192", "glass-acts-dims.js?v=920192", "glass-travel.js?v=920192", "glass-glow-worlds.js?v=920192", "glass-life.js?v=920192", "./","index.html","awakening.css?v=920192","haven-friend.css?v=920192","haven.css?v=920192","eyes.css?v=920192","eyes-social.css?v=920192","eyes-contact.css?v=920192","eyes-duel.css?v=920192","eyes-hangout.css?v=920192","eyes-polish.css?v=920192","ability-wheel.css?v=920192","vision.css?v=920192","arcade.css?v=920192","pocket.css?v=920192","weather.css?v=920192","eyes-ios-tapfix.css?v=920192","eyes-web.css?v=920192","eyes-playtime.css?v=920192","slingshot.css?v=920192","play-hub.css?v=920192","eyes-journal.css?v=920192","eyes-exchange.css?v=920192","eyes-resonance-controller.css?v=920192","eyes-backyard.css?v=920192","eyes-party.css?v=920192","eyes-legacy.css?v=920192","eyes-gba.css?v=920192","eyes-iris.css?v=920192","eyes-solo.css?v=920192","eyes-near.css?v=920192","eyes-satellites.css?v=920192","eyes-organ.css?v=920192","eyes-build.js?v=920192","eyes-life-core.js?v=920192","eyes-web-shim.js?v=920192","safety.js?v=920192","eyes-legacy.js?v=920192","eyes-exchange-boot.js?v=920192","haven-dna.js?v=920192","awakening.js?v=920192","eyes-rename.js?v=920192","haven-life.js?v=920192","haven-friend.js?v=920192","presence.js?v=920192","home-gestures.js?v=920192","app-management.js?v=920192","iris.js?v=920192","skin-system.js?v=920192","eye-detail.js?v=920192","eye-render.js?v=920192","eye-dive.js?v=920192","haven-link-ui.js?v=920192","link-effects.js?v=920192","eyes-mind.js?v=920192","personality.js?v=920192","eyes-living.js?v=920192","tips.js?v=920192","eyes-brand.js?v=920192","eyes-config.js?v=920192","eyes-firebase.js?v=920192","eyes-friends.js?v=920192","eyes-friendship.js?v=920192","eyes-push.js?v=920192","eyes-passport.js?v=920192","eyes-senses.js?v=920192","eyes-play.js?v=920192","launcher.js?v=920192","eyes-dex.js?v=920192","eyes-qr.js?v=920192","eyes-social.js?v=920192","eyes-contact.js?v=920192","eyes-frames-data.js?v=920192","eyes-frames.js?v=920192","eyes-solo.js?v=920192","eyes-near.js?v=920192","eyes-duel.js?v=920192","eyes-visits.js?v=920192","eyes-hangout.js?v=920192","eyes-exchange.js?v=920192","eyes-web-shell.js?v=920192","ability-wheel.js?v=920192","vision-qr.js?v=920192","vision.js?v=920192","eyes-catalog.js?v=920192","eyes-chronicle.js?v=920192","eyes-roam.js?v=920192","eyes-experience.js?v=920192","eyes-world-art.js?v=920192","eyes-keepsake-art.js?v=920192","slingshot.js?v=920192","eyes-resonance-rules.js?v=920192","eyes-backyard.js?v=920192","eyes-resonance-controller.js?v=920192","eyes-yard-battle.js?v=920192","eyes-iris.js?v=920192","eyes-party.js?v=920192","arcade.js?v=920192","pocket-store.js?v=920192","pocket.js?v=920192","weather-data.js?v=920192","weather-sky.js?v=920192","weather.js?v=920192","eyes-playtime.js?v=920192","play-hub.js?v=920192","eyes-journal.js?v=920192","eyes-ios-native-bridge.js?v=920192","eyes-ios-pocket-backup.js?v=920192","eyes-polish.js?v=920192","eyes-ios-tapfix.js?v=920192","eyes-life.js?v=920192","eyes-organ.js?v=920192","eyes-care.js?v=920192","eyes-satellites.js?v=920192","manifest.webmanifest","icons/apple-touch-icon.png","icons/icon-192.png"].map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^eyes-[0-9]/.test(k) && k !== CACHE && k !== 'eyes-9.1.0-ios-191').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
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
