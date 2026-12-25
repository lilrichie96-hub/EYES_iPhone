/* EYES 6.6.3+party · Eyes Party, phone side, inside the EYES app (Android and iPhone share this file).

   While your Eye is visiting a computer (your own or a friend's Shared Backyard), that computer can invite it to
   Eyes Party. The invitation appears here, in EYES: no QR, browser, IP address or new pairing. Accept, and this
   phone becomes the Party Controller for YOUR Eye only; the computer or TV shows the game. When the party ends (or
   your Eye comes home), the normal EYES screens come straight back.

   Channel: freeRoamV1/party/<computer>/<you> (Firebase, the same anonymous device session as the rest of EYES).
   The rules let only you and that computer use it, and only while your Eye is there on a live lease:
     inv (computer -> you)  ans (you -> computer, once)  up/0..15 (your inputs)  dn/0..7 (your layouts)
   Inputs are EPC/1, exactly like the browser controller. Aiming and the joystick are coalesced to ~10 per second;
   releases, cancels, buttons, choices and emotes are sent at once, in order, and never dropped or merged.

   Accessibility of the controls never depends on Slingshot or the satellite: the controller is its own full-screen
   layer with a persistent top bar (your Eye, connection, minimise, Leave Party), and while minimised a pill stays
   on screen to come back. Battery: nothing runs unless your Eye is away on a computer and EYES is visible. */
'use strict';
(function (root) {
  const V = 'epc/1';                 // 7.0: the Party's own forms wear the Iris Controller's skin (end of eyes-party.css)
  const UP_RING = 16;
  const AIM_MS = 100;                 // coalesced aim / stick rate (~10 Hz)
  const PING_MS = 10000;              // the computer treats 25 s of silence as a lost controller (clears held aim)
  const MIN_PULL = 0.12;              // GameConfig.SLING_MIN_PULL: weaker pulls cancel
  const EMOTES = [['cheer', '🎉'], ['wow', '😮'], ['laugh', '😂'], ['love', '💜'], ['sad', '😢'], ['angry', '😤'], ['sleepy', '😴'], ['wave', '👋']];
  const BTN = { jump: 'Jump', dash: 'Dash', interact: 'Use', confirm: 'OK', back: 'Back', context: '★' };
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const enc = encodeURIComponent;

  const S = {
    dev: null, me: null, src: null, srcFor: null, node: null, timer: 0, backoff: 1000,
    sid: null, key: null, inv: null, answered: {}, live: false, ended: false, consentNeeded: false,
    dnN: 0, n: 0, sending: false, q: [], cont: null, contAt: 0, contTimer: 0, pingTimer: 0, lastOk: 0,
    ui: null, open: false, layout: 'wait', eye: { name: 'Your Eye' }, leaving: false,
    stats: { up: 0, dn: 0, rtt: [], errors: 0, coalesced: 0 }
  };

  // ---------------------------------------------------------------- where is my Eye?
  function away() {
    try { const a = root.EyesRoam && EyesRoam.cached().away; return a && a.device ? a : null; } catch (e) { return null; }
  }
  function fb() { return root.EyesFirebase; }
  async function base() {
    if (!S.me) S.me = await root.EyesRoam.me();
    return fb().project + '/freeRoamV1/party/' + enc(S.dev) + '/' + enc(S.me);
  }

  // ---------------------------------------------------------------- watching for an invitation (only while away and visible)
  function watch() {
    clearTimeout(S.timer);
    const a = away();
    const visit = a ? a.tid || a.device : null;
    if (visit && visit !== S.visit) { S.visit = visit; S.deniedUntil = 0; S.announced = null; }      // 7.1: a refusal belongs to the visit that ended, never to a new one
    const want = a && !document.hidden && root.EyesFirebase && root.EyesRoam ? a.device : null;
    if (want && (S.srcFor !== want || !S.src) && !(S.deniedUntil > Date.now() && S.dev === want)) {
      S.dev = want; stream();
      if (S.announced !== want && root.EyesRoam.announce) { S.announced = want; root.EyesRoam.announce().catch(() => { S.announced = null; }); }   // 7.0: an Eye that was already there when EYES was updated
    }
    if (!want && S.src && !(S.live && !document.hidden)) closeStream();
    if (!a && S.live) finish('Your Eye is home. The party is over for you.');
    S.timer = setTimeout(watch, S.src ? 5000 : 3000);
  }
  function closeStream() {
    if (S.src) { try { S.src.close(); } catch (e) {} }
    S.src = null; S.srcFor = null;
  }
  async function stream() {
    closeStream();
    let user, url;
    try { user = await fb().session(); url = (await base()) + '.json?auth=' + enc(user.token); } catch (e) { return retry(); }
    const dev = S.dev, src = new EventSource(url);
    S.src = src; S.srcFor = dev; S.node = null;
    const renew = setTimeout(() => { if (S.src === src) stream(); }, Math.max(60000, user.until - Date.now() - 110000));
    const apply = (ev) => {
      let f; try { f = JSON.parse(ev.data); } catch (e) { return; }
      S.node = patch(S.node, ev.type, f.path || '/', f.data);
      S.backoff = 1000; S.lastOk = Date.now(); net();
      onNode(S.node || {});
    };
    src.addEventListener('put', apply);
    src.addEventListener('patch', apply);
    // refused: the Eye left that computer, or this channel isn't enabled on the server yet. Back off for a minute.
    src.addEventListener('cancel', () => { clearTimeout(renew); closeStream(); S.deniedUntil = Date.now() + 60000; if (S.live) finish('Your Eye is no longer at that computer.'); });
    src.addEventListener('auth_revoked', () => { if (S.src !== src) return; clearTimeout(renew); fb().invalidateAccessToken(user.token); stream(); });
    src.onerror = () => { if (S.src !== src) return; clearTimeout(renew); closeStream(); net(); retry(); };
  }
  function retry() {
    clearTimeout(S.retryT);
    S.retryT = setTimeout(() => { if (away() && !document.hidden) stream(); }, S.backoff);
    S.backoff = Math.min(15000, S.backoff * 1.8);
  }
  function patch(v, type, path, data) {
    const segs = path.split('/').filter(Boolean);
    if (!segs.length) {
      if (type === 'put') return data;
      v = Object.assign({}, v || {});
      for (const k in data || {}) if (data[k] == null) delete v[k]; else v[k] = data[k];
      return v;
    }
    v = JSON.parse(JSON.stringify(v || {}));
    let n = v;
    for (const s of segs.slice(0, -1)) { if (!n[s] || typeof n[s] !== 'object') n[s] = {}; n = n[s]; }
    const last = segs[segs.length - 1];
    if (type === 'put') { if (data == null) delete n[last]; else n[last] = data; }
    else { const cur = Object.assign({}, n[last] || {}); for (const k in data || {}) if (data[k] == null) delete cur[k]; else cur[k] = data[k]; n[last] = cur; }
    return v;
  }

  // ---------------------------------------------------------------- the channel's state
  const channel = { base, session: () => fb().session() };
  function onNode(v) {
    const inv = v.inv, iris = root.EyesIris;
    // 7.0: the same private channel also carries the Universal Iris Controller (eyes-iris.js). One at a time.
    if (iris) {
      if (iris.isIris(inv)) {
        if (S.live) finish('', true);
        hideInvite(); iris.node(v, channel); return;
      }
      iris.node(null, channel);
    }
    const fresh = inv && typeof inv.sid === 'string' && inv.exp > Date.now() - 30000;
    if (S.live && (!inv || inv.sid !== S.sid || inv.st === 'end' || !fresh)) {
      return finish(inv && inv.st === 'end' ? 'The party is over. Your Eye is back on the computer.' : 'The party ended.');
    }
    if (!fresh || inv.st === 'end') { if (!S.live) hideInvite(); return; }
    const a = v.ans;
    const answered = a && a.sid === inv.sid ? a.ok : (S.answered[inv.sid]);
    S.inv = inv;
    if (answered === true) {
      if (!S.live) begin(inv);
    } else if (answered === false) {
      hideInvite();
    } else if (!S.live && !inv.c && iris && iris.expectsParty()) {
      if (S.joining !== inv.sid) { S.joining = inv.sid; answer(true).then((ok) => { S.joining = null; if (ok && !S.live) begin(inv); }); }   // started from the Iris Controller: already asked
    } else if (!S.live && S.dismissed !== inv.sid) {
      showInvite(inv);
    }
    if (S.live) {
      const rows = Object.values(v.dn || {}).filter((r) => r && r.sid === S.sid && r.n > S.dnN).sort((x, y) => x.n - y.n);
      for (const r of rows) {
        S.dnN = r.n; S.stats.dn++;
        let m = null; try { m = JSON.parse(r.m); } catch (e) { continue; }
        if (m && m.v === V) receive(m);
      }
    }
  }

  async function answer(ok) {
    const inv = S.inv; if (!inv) return false;
    S.answered[inv.sid] = ok;
    try {
      const user = await fb().session();
      const r = await fetch((await base()) + '/ans.json?auth=' + enc(user.token), { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid: inv.sid, ok: !!ok, at: { '.sv': 'timestamp' } }) });
      if (!r.ok && r.status !== 401) throw new Error('answer ' + r.status);
      return true;
    } catch (e) {
      delete S.answered[inv.sid];
      toast('Couldn’t reach the computer. Check your connection and try again.');
      return false;
    }
  }

  function begin(inv) {
    S.live = true; S.ended = false; S.leaving = false;
    S.sid = inv.sid; S.key = inv.key; S.dnN = 0;
    S.n = Number(store('n') || 0);
    S.eye = { name: inv.n || myName(), skin: mySkin() === 'gloop' ? 'original' : mySkin() };      // 9.2: the computer has not met a Gloop
    hideInvite();
    build();
    openUi(true);
    show('wait'); prompt('Joining ' + (inv.h || 'the party') + '…');
    clearInterval(S.pingTimer);
    S.pingTimer = setInterval(() => { if (S.live && !document.hidden) send({ t: 'ping' }); }, PING_MS);
    send({ t: 'ping' });                      // tells the computer this phone is here (it answers with welcome + layout)
    if (root.EyesIris) EyesIris.partyBegan();
    if (root.EyesParty.onBegin) try { root.EyesParty.onBegin(); } catch (e) {}
  }
  function finish(text, quick) {
    if (!S.live && !S.ui) return;
    if (S.live && root.EyesIris && !quick) setTimeout(() => EyesIris.partyEnded(), 2600);
    S.live = false; S.ended = true;
    clearInterval(S.pingTimer); S.q = []; S.cont = null;
    cancelAim(true); releaseStick(true);
    if (S.ui) { show('ended'); S.ui.endText.textContent = text; prompt(''); net(); }
    store('n', null);
    // the normal EYES screens come back by themselves a moment later
    clearTimeout(S.closeT);
    S.closeT = setTimeout(() => { closeUi(); S.sid = null; }, quick ? 0 : root.EyesIris ? 2500 : 4500);
  }

  // ---------------------------------------------------------------- sending (ordered; aim coalesced)
  function store(k, v) {
    const key = 'eyes.party.' + k + '.' + (S.sid || '');
    try { if (v === undefined) return localStorage.getItem(key); if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, String(v)); } catch (e) {}
    return null;
  }
  function continuous(m) { return (m.t === 'sling' && m.phase === 'aim') || (m.t === 'stick' && !(m.xy && m.xy[0] === 0 && m.xy[1] === 0)); }
  // 3.1: at most ONE aim/stick update waits behind the write in flight. Writes go out one at a time, so on a slow
  // network (each write >100 ms) queued updates used to pile up and replay seconds late (the Shard Scramble
  // "stuck at the edge" report). The newest position simply replaces a waiting older one.
  function queueCont(m) {
    const tail = S.q[S.q.length - 1];
    if (tail && continuous(tail) && tail.t === m.t) { S.q[S.q.length - 1] = m; S.stats.coalesced++; }
    else S.q.push(m);
  }
  function send(m) {
    if (!S.live) return false;
    m.v = V;
    if (continuous(m)) {
      if (S.cont) S.stats.coalesced++;
      S.cont = m;
      const wait = Math.max(0, AIM_MS - (performance.now() - S.contAt));
      if (!S.contTimer) S.contTimer = setTimeout(() => { S.contTimer = 0; if (S.cont) { queueCont(S.cont); S.cont = null; S.contAt = performance.now(); pump(); } }, wait);
      return true;
    }
    // a discrete action supersedes any aim still waiting (a release carries its own aim and pull)
    if (S.cont && m.t === 'sling') S.cont = null;
    else if (S.cont) { queueCont(S.cont); S.cont = null; }
    // 3.1: ...and an aim/stick still queued behind a slow write (a release, cancel or let-go of the same control)
    const tail = S.q[S.q.length - 1];
    if (tail && continuous(tail) && tail.t === m.t) { S.q.pop(); S.stats.coalesced++; }
    S.q.push(m);
    pump();
    return true;
  }
  async function pump() {
    if (S.sending || !S.q.length || !S.live) return;
    S.sending = true;
    try {
      while (S.q.length && S.live) {
        const m = S.q.shift();
        S.n += 1; store('n', S.n);
        m.seq = Date.now() * 1000 + (S.n % 1000);        // strictly increasing across reloads; stale ones are dropped
        const body = { sid: S.sid, n: S.n, m: JSON.stringify(m), at: { '.sv': 'timestamp' } };
        const t0 = performance.now();
        let ok = false;
        for (let attempt = 0; attempt < 3 && !ok && S.live; attempt++) {
          try {
            const user = await fb().session();
            const r = await fetch((await base()) + '/up/' + (S.n % UP_RING) + '.json?auth=' + enc(user.token), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            if (r.ok) ok = true;
            else if (r.status === 401 || r.status === 403) {
              // a slot still holds a higher n (e.g. after storage was cleared): jump ahead once, else the session is gone
              if (attempt === 0) { S.n += UP_RING * 4; body.n = S.n; store('n', S.n); continue; }
              break;
            } else await new Promise((res) => setTimeout(res, 250 * (attempt + 1)));
          } catch (e) { await new Promise((res) => setTimeout(res, 300 * (attempt + 1))); }
        }
        if (ok) { S.stats.up++; S.lastOk = Date.now(); const ms = performance.now() - t0; S.stats.rtt.push(Math.round(ms)); if (S.stats.rtt.length > 200) S.stats.rtt.shift(); }
        else { S.stats.errors++; if (m.t !== 'ping' && m.t !== 'sling') toast('Connection is slow. Trying again…'); }
        net();
      }
    } finally { S.sending = false; }
  }

  // ---------------------------------------------------------------- messages from the game
  function receive(m) {
    switch (m.t) {
      case 'welcome':
        if (m.eye && m.eye.name) S.eye.name = m.eye.name;
        if (m.eye && m.eye.skin) S.eye.skin = m.eye.skin;
        if (S.ui) S.ui.name.textContent = S.eye.name;
        if (m.layout) layout(m.layout);
        return;
      case 'layout': return layout(m);
      case 'error': if (m.code === 'not_playing') finish('This Eye isn’t in the party any more.'); return;
      default: return;
    }
  }
  function layout(l) {
    prompt(l.prompt || '');
    const p = l.private || {};
    switch (l.layout) {
      case 'consent': return show('wait');
      case 'slingshot': chips(l.options || [], p.menu || 'activity'); buzz(15); react('ready'); return show('slingshot');
      case 'joystick': buttons(l.options && l.options.length ? l.options : ['jump', 'dash']); return show('joystick');
      case 'menu': options(l.options || [], p.menu || 'confirm'); return show('menu');
      case 'spectate': react('cheer'); return show('spectate');
      case 'results': results(p, l.prompt); return show('results');
      case 'ended': return finish(l.prompt || 'The party is over. Your Eye is home on the computer.');
      default: show('wait'); if (p.roll) prompt((l.prompt || '') + ' 🎲');
    }
  }

  // ---------------------------------------------------------------- the Eye (the app's own renderer, own DNA and skin)
  let skins = null;
  function mySkin() { try { return JSON.parse(localStorage.getItem('haven.skin.material.v1')) || 'original'; } catch (e) { return 'original'; } }
  function myName() { try { const d = root.HavenDNA && HavenDNA.dna(); return (d && d.name) || 'Your Eye'; } catch (e) { return 'Your Eye'; } }
  function material() {
    try {
      if (!skins && root.createHavenSkins) skins = createHavenSkins({ read: (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch (e) { return f; } }, save: () => {}, draw: () => {}, now: () => performance.now() });
      return skins ? { material: skins.palette(), own: skins.value === 'original' } : null;
    } catch (e) { return null; }
  }
  const R = { mood: 0, moodT: 0, blinkAt: 0, wide: 0, squint: 0, bounce: 0 };
  function react(kind) {
    R.moodT = performance.now();
    if (kind === 'cheer' || kind === 'win') { R.squint = 0.35; R.bounce = 1; }
    else if (kind === 'ready') { R.wide = 0.3; }
    else if (kind === 'sad') { R.squint = 0.2; }
    else if (kind === 'launch') { R.wide = 0.6; R.bounce = 0.7; }
  }
  function paint(ctx, cx, cy, size, o) {
    const dna = root.HavenDNA && HavenDNA.dna();
    if (!dna || !root.HavenRender) {               // no Eye adopted on this phone (shouldn't happen when away): a tinted orb
      ctx.fillStyle = '#7ef6ee'; ctx.beginPath(); ctx.arc(cx, cy, size, 0, TAU); ctx.fill(); return;
    }
    const t = performance.now();
    if (t > R.blinkAt + 4200 + (dna.seed % 1700)) R.blinkAt = t;
    const blink = clamp(1 - Math.abs((t - R.blinkAt) - 90) / 90);
    const age = (t - R.moodT) / 1000;
    const wide = R.wide * Math.max(0, 1 - age / 1.6), squint = R.squint * Math.max(0, 1 - age / 1.8);
    const look = HavenDNA.looks ? HavenDNA.looks(dna) : { pupil: 1 };
    const rest = clamp(0.1 + (HavenDNA.lid ? HavenDNA.lid(dna) : 0) + squint * 0.5 - wide * 0.3 - (o.pull || 0) * 0.15, 0, 0.8);
    const M = material();
    ctx.save();
    const hop = R.bounce * Math.max(0, 1 - age / 0.9) * Math.abs(Math.sin(age * 9)) * size * 0.25;
    ctx.translate(cx, cy - hop);
    if (o.rot != null) ctx.rotate(o.rot);
    ctx.scale(o.sx || 1, o.sy || 1);
    if (o.rot != null) ctx.rotate(-o.rot);
    HavenRender.paintEye(ctx, Object.assign({
      dna, cx: 0, cy: 0, size, gaze: o.gaze || { x: Math.sin(t / 1900) * 0.25, y: Math.sin(t / 2600) * 0.15 },
      lids: { upper: clamp(rest + blink), lower: clamp(0.03 + squint * 0.2 + blink * 0.8) },
      pupilScale: (look.pupil || 1) * (1 + wide * 0.3 + (o.pull || 0) * 0.25), t, light: 1, breathing: Math.sin(t / 730), reveal: null, sweep: -1
    }, M ? { material: M.material } : {}));
    ctx.restore();
  }

  // ---------------------------------------------------------------- UI
  function build() {
    if (S.ui) return;
    const U = {};
    const ov = U.root = el('div', 'ep-root'); ov.id = 'eyesParty'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Eyes Party controller'); ov.hidden = true;
    U.glass = el('canvas', 'ep-glass'); U.glass.setAttribute('aria-hidden', 'true');
    U.lids = el('div', 'ep-lids'); U.lids.setAttribute('aria-hidden', 'true'); U.lids.append(el('i'), el('i')); ov.append(U.glass);
    const bar = el('div', 'ep-bar');
    U.mini = el('canvas', 'ep-mini'); U.mini.width = U.mini.height = 72; U.mini.setAttribute('aria-hidden', 'true');
    U.name = el('b', 'ep-name', S.eye.name);
    U.net = el('span', 'ep-net off', 'Connecting…'); U.net.setAttribute('role', 'status'); U.net.setAttribute('aria-live', 'polite');
    U.min = el('button', 'ep-btn', '⌄'); U.min.type = 'button'; U.min.setAttribute('aria-label', 'Minimise the controller (it stays one tap away)');
    U.leave = el('button', 'ep-btn ep-leave', 'Leave'); U.leave.type = 'button'; U.leave.setAttribute('aria-label', 'Leave Eyes Party');
    bar.append(U.mini, U.name, U.net, U.min, U.leave);
    const main = el('main', 'ep-main');
    U.prompt = el('p', 'ep-prompt'); U.prompt.setAttribute('aria-live', 'polite');
    const view = (id) => { const v = el('section', 'ep-view'); v.dataset.v = id; main.append(v); return v; };
    main.append(U.prompt);
    U.waitEye = el('canvas', 'ep-big'); view('wait').append(U.waitEye);
    const vs = view('slingshot');
    U.chips = el('div', 'ep-chips'); U.pad = el('canvas', 'ep-pad'); U.pad.setAttribute('aria-label', 'Slingshot: pull your Eye back and let go');
    vs.append(U.chips, U.pad, el('p', 'ep-hint', 'Pull your Eye back · let go to launch · bring it back to the middle to cancel'));
    const vj = view('joystick');
    U.stick = el('div', 'ep-stick'); U.knob = el('div', 'ep-knob'); U.stick.append(U.knob); U.stick.setAttribute('aria-label', 'Joystick');
    U.btns = el('div', 'ep-btns'); vj.append(U.stick, U.btns);
    U.options = el('div', 'ep-options'); view('menu').append(U.options);
    const sp = view('spectate'); U.spec = el('canvas', 'ep-big'); sp.append(U.spec, el('p', 'ep-note', 'Cheering from the sidelines!'));
    U.results = el('div', 'ep-results'); const vr = view('results'); U.resEye = el('canvas', 'ep-big'); vr.append(U.resEye, U.results);
    const ve = view('ended'); U.endEye = el('canvas', 'ep-big'); U.endText = el('p', 'ep-note'); ve.append(U.endEye, el('h2', '', 'Back home'), U.endText);
    const em = U.emotes = el('footer', 'ep-emotes'); em.setAttribute('aria-label', 'Emotes');
    for (const [id, icon] of EMOTES) {
      const b = el('button', '', icon); b.type = 'button'; b.setAttribute('aria-label', id); let last = 0;
      b.addEventListener('click', () => { const now = Date.now(); if (now - last < 1200) return; last = now; send({ t: 'emote', id }); react(id === 'sad' ? 'sad' : 'cheer'); buzz(10); });
      em.append(b);
    }
    U.dlg = el('div', 'ep-dlg'); U.dlg.hidden = true; U.dlg.setAttribute('role', 'alertdialog');
    const dq = el('p', '', 'Leave Eyes Party? Your Eye hops home to the computer through its portal. The others keep playing.');
    const dy = el('button', 'ep-big-btn danger', 'Leave'); dy.type = 'button';
    const dn = el('button', 'ep-big-btn ghost', 'Stay'); dn.type = 'button';
    U.dlg.append(dq, el('div', 'ep-row'));
    U.dlg.lastChild.append(dy, dn);
    ov.append(bar, main, em, U.lids, U.dlg);
    U.pill = el('button', 'ep-pill'); U.pill.type = 'button'; U.pill.hidden = true;
    U.pillEye = el('canvas', 'ep-mini'); U.pillEye.width = U.pillEye.height = 56;
    U.pillText = el('span', '', 'Eyes Party · back to controller');
    U.pill.append(U.pillEye, U.pillText); U.pill.setAttribute('aria-label', 'Back to the Eyes Party controller');
    document.body.append(ov, U.pill);
    S.ui = U;
    U.min.addEventListener('click', () => openUi(false));
    U.pill.addEventListener('click', () => openUi(true));
    U.leave.addEventListener('click', () => { U.dlg.hidden = false; dy.focus(); });
    dn.addEventListener('click', () => { U.dlg.hidden = true; });
    dy.addEventListener('click', () => {
      U.dlg.hidden = true;
      if (send({ t: 'leave' })) { S.leaving = true; show('wait'); prompt('Heading home through the portal…'); }
    });
    padSetup(); stickSetup();
    kickFrames();
  }
  function openUi(on) {
    if (!S.ui) return;
    S.open = !!on;
    S.ui.root.hidden = !on;
    S.ui.pill.hidden = on || !S.live;
    document.documentElement.classList.toggle('eyes-party-open', !!on);
    if (on) { if (S.layout === 'slingshot') sizePad(); try { S.ui.min.focus({ preventScroll: true }); } catch (e) {} }
    else { cancelAim(); releaseStick(); }
  }
  function closeUi() {
    if (!S.ui) return;
    releaseStick(!S.live);
    S.ui.root.remove(); S.ui.pill.remove(); S.ui = null; S.open = false;
    document.documentElement.classList.remove('eyes-party-open');
  }
  function prompt(t) { if (S.ui) S.ui.prompt.textContent = t || ''; }
  function net() {
    if (!S.ui) return;
    const ok = S.live && S.src && Date.now() - S.lastOk < 30000;
    S.ui.net.textContent = S.ended ? 'Finished' : ok ? 'Connected' : S.live ? 'Reconnecting…' : 'Connecting…';
    S.ui.net.className = 'ep-net ' + (ok ? 'on' : 'off');
  }
  function show(name) {
    const was = S.layout;
    S.layout = name;
    if (!S.ui) return;
    S.ui.root.dataset.layout = name;
    // 7.0: between two arrangements the whole controller blinks (never while a thumb is aiming or steering)
    if (was !== name && S.open && !(root.EyesIris && EyesIris.calm())) { const L = S.ui.lids; L.classList.remove('blink'); void L.offsetWidth; L.classList.add('blink'); }
    for (const v of S.ui.root.querySelectorAll('.ep-view')) v.classList.toggle('on', v.dataset.v === name);
    S.ui.emotes.hidden = name === 'ended';
    S.ui.leave.hidden = S.leaving || name === 'ended' || !S.live;
    if (name === 'slingshot') requestAnimationFrame(sizePad);
    if (name !== 'slingshot') cancelAim();
    if (name !== 'joystick') releaseStick();
  }
  function results(p, title) {
    const r = S.ui.results; r.replaceChildren();
    const add = (cls, txt) => { if (txt) r.append(el('div', cls, txt)); };
    add('', title || 'Results');
    const ord = ['', '1st', '2nd', '3rd', '4th'];
    if (p.turn && ord[p.turn]) add('', 'Turn order: ' + ord[p.turn]);
    if (p.place) add('num', ['', '🥇 1st', '🥈 2nd', '🥉 3rd', '4th'][p.place] || '');
    if (p.shards != null) add('num', '◆ ' + p.shards + ' Shards');
    if (p.prisms) add('', '▲ ' + p.prisms + ' Prism' + (p.prisms > 1 ? 's' : ''));
    react(p.place === 1 || p.turn === 1 ? 'win' : 'cheer');
    buzz([20, 40, 20]);
  }
  function options(list, menu) {
    const box = S.ui.options; box.replaceChildren();
    for (const o of list) {
      const id = typeof o === 'string' ? o : (o.id || ''), label = typeof o === 'string' ? o : (o.label || o.id || '');
      const b = el('button', '', label); b.type = 'button';
      b.addEventListener('click', () => { send({ t: 'choice', menu, id }); for (const x of box.children) x.classList.toggle('picked', x === b); buzz(10); });
      box.append(b);
    }
  }
  function chips(list, menu) {
    const box = S.ui.chips; box.replaceChildren();
    for (const o of list) {
      const id = typeof o === 'string' ? o : (o.id || '');
      const b = el('button', '', (typeof o === 'object' && o.label) || id); b.type = 'button';
      b.addEventListener('click', () => { if (send({ t: 'choice', menu, id })) { b.disabled = true; b.textContent += ' ✓'; buzz(10); } });
      box.append(b);
    }
    box.hidden = !list.length;
  }
  function buttons(ids) {
    const box = S.ui.btns; box.replaceChildren();
    for (const o of ids) {
      const id = typeof o === 'string' ? o : o.id;
      if (!BTN[id]) continue;
      const b = el('button', '', (typeof o === 'object' && o.label) || BTN[id]); b.type = 'button';
      const down = (e) => { e.preventDefault(); b.classList.add('held'); send({ t: 'button', id, down: true }); buzz(8); };
      const up = () => { if (!b.classList.contains('held')) return; b.classList.remove('held'); send({ t: 'button', id, down: false }); };
      b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
      box.append(b);
    }
  }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  let toastT = 0;
  function toast(text) {
    if (S.ui) { prompt(text); clearTimeout(toastT); toastT = setTimeout(() => { if (S.ui && S.ui.prompt.textContent === text) prompt(''); }, 3500); }
  }

  // ---------------------------------------------------------------- invitation (inside EYES)
  let inviteEl = null;
  function showInvite(inv) {
    if (inviteEl && inviteEl.dataset.sid === inv.sid) return;
    hideInvite();
    const d = inviteEl = el('div', 'ep-invite'); d.dataset.sid = inv.sid;
    d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'epInviteTitle');
    const card = el('div', 'ep-invite-card');
    const c = el('canvas', 'ep-big'); c.width = c.height = 220;
    const title = el('h2', '', inv.c ? (inv.h + ' invites ' + inv.n + ' to Eyes Party') : (inv.n + ' is going to Eyes Party'));
    title.id = 'epInviteTitle';
    const sub = el('p', '', inv.c ? 'Your Eye hops through a portal into the Forgotten Garden on ' + inv.h + '. This phone becomes its controller. It stays yours: nothing changes its growth or battles, and you can leave any time.'
      : 'Use this phone as ' + inv.n + '’s Party Controller on ' + inv.h + '.');
    const yes = el('button', 'ep-big-btn go', inv.c ? 'Join the party' : 'Open controller'); yes.type = 'button';
    const no = el('button', 'ep-big-btn ghost', inv.c ? 'No thanks' : 'Not now'); no.type = 'button';
    const row = el('div', 'ep-row'); row.append(yes, no);
    card.append(c, title, sub, row); d.append(card);
    document.body.append(d);
    S.inviteCanvas = c;
    buzz([30, 60, 30]);
    yes.focus();
    yes.addEventListener('click', async () => { yes.disabled = no.disabled = true; if (await answer(true)) { begin(inv); } else { yes.disabled = no.disabled = false; } });
    no.addEventListener('click', async () => {
      yes.disabled = no.disabled = true;
      if (inv.c) await answer(false);                 // a guest's owner declines: the Eye stays on the computer
      S.dismissed = inv.sid;                          // the host's own Eye plays anyway; the computer's controls still work
      hideInvite();
    });
    kickFrames();
  }
  function hideInvite() { if (inviteEl) { inviteEl.remove(); inviteEl = null; S.inviteCanvas = null; } }

  // ---------------------------------------------------------------- slingshot: your own Eye stretches on the band
  const A = { on: false, id: -1, ax: 0, ay: 0, x: 0, y: 0, pull: 0, aim: [0, 1], stepped: 0, fly: 0, flyDir: [0, -1], cancelGlow: 0 };
  let padG = null;
  function padSetup() {
    const pad = S.ui.pad;
    padG = pad.getContext('2d');
    pad.addEventListener('pointerdown', (e) => {
      if (A.on || !S.live) return;
      e.preventDefault();
      try { pad.setPointerCapture(e.pointerId); } catch (err) {}
      const r = pad.getBoundingClientRect();
      Object.assign(A, { on: true, id: e.pointerId, ax: r.width / 2, ay: r.height * 0.42, x: e.clientX - r.left, y: e.clientY - r.top, pull: 0, stepped: 0 });
      aimFrom();
    });
    pad.addEventListener('pointermove', (e) => {
      if (!A.on || e.pointerId !== A.id) return;
      const r = pad.getBoundingClientRect();
      A.x = e.clientX - r.left; A.y = e.clientY - r.top;
      aimFrom();
      send({ t: 'sling', phase: 'aim', aim: A.aim, pull: +A.pull.toFixed(3) });
    });
    const release = (e) => {
      if (!A.on || (e && e.pointerId !== A.id)) return;
      A.on = false;
      if (A.pull < MIN_PULL) { send({ t: 'sling', phase: 'cancel' }); A.cancelGlow = 1; buzz(5); }
      else {
        send({ t: 'sling', phase: 'release', aim: A.aim, pull: +A.pull.toFixed(3) });
        A.fly = 1; A.flyDir = [-(A.x - A.ax), -(A.y - A.ay)]; react('launch'); buzz(30);
      }
    };
    pad.addEventListener('pointerup', release);
    pad.addEventListener('pointercancel', () => cancelAim());
    window.addEventListener('resize', () => { if (S.layout === 'slingshot') sizePad(); });
  }
  function reach() { const r = S.ui.pad.getBoundingClientRect(); return Math.max(90, Math.min(r.width, r.height) * 0.36); }
  function aimFrom() {
    const dx = A.x - A.ax, dy = A.y - A.ay, d = Math.hypot(dx, dy);
    A.pull = Math.min(1, d / reach());
    // pulling DOWN (towards you) launches your Eye forward (into the screen), like a real slingshot
    A.aim = d > 1 ? [+(-dx / d).toFixed(3), +(dy / d).toFixed(3)] : [0, 1];
    const step = Math.floor(A.pull * 4);
    if (step !== A.stepped) { A.stepped = step; if (step > 0) buzz(6 + step * 3); }
  }
  function cancelAim(silent) {
    if (A.on) { A.on = false; if (!silent) send({ t: 'sling', phase: 'cancel' }); }
  }
  function sizePad() {
    if (!S.ui) return;
    const pad = S.ui.pad, r = pad.getBoundingClientRect(), d = Math.min(2, root.devicePixelRatio || 1);
    pad.width = Math.max(1, Math.round(r.width * d)); pad.height = Math.max(1, Math.round(r.height * d));
    padG.setTransform(d, 0, 0, d, 0, 0);
  }
  function drawPad() {
    const pad = S.ui.pad, r = pad.getBoundingClientRect(), w = r.width, h = r.height, g = padG;
    if (!w || !h) return;
    g.clearRect(0, 0, w, h);
    const tint = S.tint || '#7ef6ee', ax = w / 2, ay = h * 0.42, size = Math.min(w, h) * 0.17;
    // the slingshot's posts and band
    const px = size * 1.9, py = ay + size * 0.15;
    g.strokeStyle = '#3a4c55'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ax - px, py + size * 1.6); g.lineTo(ax - px, py); g.moveTo(ax + px, py + size * 1.6); g.lineTo(ax + px, py); g.stroke();
    let ex = ax, ey = ay, sx = 1, sy = 1, rot = null, gaze = null;
    if (A.on) {
      const dx = A.x - ax, dy = A.y - ay, d = Math.hypot(dx, dy) || 1, k = Math.min(d, reach());
      ex = ax + dx / d * k * 0.85; ey = ay + dy / d * k * 0.85;
      rot = Math.atan2(dy, dx); sx = 1 + A.pull * 0.35; sy = 1 - A.pull * 0.22;       // he stretches along the band
      gaze = { x: clamp(-dx / d, -1, 1) * 0.9, y: clamp(-dy / d, -1, 1) * 0.9 };      // and looks where he will fly
    } else if (A.fly > 0) {
      const t = 1 - A.fly, L = Math.hypot(A.flyDir[0], A.flyDir[1]) || 1;
      ex = ax + A.flyDir[0] / L * t * h * 0.9; ey = ay + A.flyDir[1] / L * t * h * 0.9;
      sx = 1 - t * 0.6; sy = 1 - t * 0.6;
      A.fly = Math.max(0, A.fly - 0.06);
      if (A.fly === 0) A.back = 1;
    } else if (A.back > 0) {
      sx = sy = 1 - A.back * 0.9 + Math.sin(A.back * 9) * 0.06 * A.back; A.back = Math.max(0, A.back - 0.05);
    }
    const weak = A.on && A.pull < MIN_PULL;
    g.strokeStyle = weak ? '#8aa0a8' : tint; g.lineWidth = 3 + (A.on ? A.pull * 4 : 0);
    g.beginPath(); g.moveTo(ax - px, py); g.lineTo(ex, ey + size * 0.2); g.lineTo(ax + px, py); g.stroke();
    if (A.on && !weak) {
      // trajectory preview: where your Eye will fly (opposite to the pull)
      const dx = ax - A.x, dy = ay - A.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, len = 50 + A.pull * reach() * 1.8;
      g.fillStyle = A.pull > 0.85 ? '#ffd36b' : tint;
      for (let i = 1; i <= 10; i++) {
        const t = i / 10, x = ax + ux * len * t, y = ay + uy * len * t - Math.sin(t * Math.PI) * 20 * A.pull;
        g.globalAlpha = 1 - t * 0.75; g.beginPath(); g.arc(x, y, 3 + 2.5 * (1 - t), 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (A.fly <= 0 || A.fly > 0.05) paint(g, ex, ey, size, { sx, sy, rot, gaze, pull: A.on ? A.pull : 0 });
    if (weak) { g.fillStyle = '#8aa0a8'; g.font = '600 14px system-ui'; g.textAlign = 'center'; g.fillText('let go here to cancel', ax, ay - size * 1.5); }
    if (!A.on && A.fly <= 0 && !(A.back > 0)) { g.fillStyle = tint; g.globalAlpha = 0.85; g.font = '600 15px system-ui'; g.textAlign = 'center'; g.fillText('Pull ' + (S.eye.name || 'your Eye') + ' back ↓ and let go', ax, h - 28); g.globalAlpha = 1; }
    // power meter
    if (A.on) { g.fillStyle = '#1b262c'; g.fillRect(16, h - 20, w - 32, 8); g.fillStyle = A.pull > 0.85 ? '#ffd36b' : weak ? '#8aa0a8' : tint; g.fillRect(16, h - 20, (w - 32) * A.pull, 8); }
  }

  // ---------------------------------------------------------------- joystick
  function stickSetup() {
    const stick = S.ui.stick, knob = S.ui.knob;
    let drag = false;
    const at = (e) => {
      const r = stick.getBoundingClientRect();
      let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      knob.style.transform = 'translate(' + (x * 60) + 'px,' + (y * 60) + 'px)';
      held = [+x.toFixed(3), +(-y).toFixed(3)];
      send({ t: 'stick', xy: held.slice() });
    };
    // 3.1: a thumb held perfectly still sends nothing, so repeat the held position once a second (the computer
    // treats a long-silent stick as released, which protects against a lost let-go)
    let held = null, keep = 0;
    stick.addEventListener('pointerdown', (e) => { e.preventDefault(); drag = true; try { stick.setPointerCapture(e.pointerId); } catch (err) {} at(e);
      clearInterval(keep); keep = setInterval(() => { if (drag && held) send({ t: 'stick', xy: held.slice() }); }, 1000); });
    stick.addEventListener('pointermove', (e) => { if (drag) at(e); });
    // 3.1.1: one release path. The keep-alive always stops; neutral is sent unless the session is already over.
    const release = (silent) => {
      clearInterval(keep); keep = 0;
      if (!drag) return;
      drag = false; held = null; knob.style.transform = '';
      if (!silent) send({ t: 'stick', xy: [0, 0] });
    };
    const up = () => release(false);
    stick.addEventListener('pointerup', up); stick.addEventListener('pointercancel', up);
    stick.addEventListener('lostpointercapture', up);   // capture lost without pointerup (system gesture, dialog)
    S.stickRelease = release;
  }
  // 3.1.1: a thumb on the stick when the app is hidden, the UI closes, the layout changes or the session ends
  // never generates pointerup; without this the 1 s keep-alive would keep the Eye running in a pocket.
  function releaseStick(silent) { if (S.stickRelease) S.stickRelease(silent); }

  // ---------------------------------------------------------------- animation loop (only while something is shown)
  let framing = false;
  function frame() {
    if (!S.ui && !inviteEl) { framing = false; return; }
    framing = true;
    const vis = !document.hidden;
    if (vis && S.ui) {
      const m = S.ui.mini.getContext('2d'); m.clearRect(0, 0, 72, 72); paint(m, 36, 36, 24, {});
      if (!S.ui.pill.hidden) { const p = S.ui.pillEye.getContext('2d'); p.clearRect(0, 0, 56, 56); paint(p, 28, 28, 19, {}); }
      if (S.open && root.EyesIris && EyesIris.dress) {
        const still = S.layout === 'wait' || S.layout === 'spectate' || S.layout === 'results' || S.layout === 'ended', b = S.ui.root.getBoundingClientRect();
        let at = { x: .5, y: .42 };
        if (still) { const c = { wait: S.ui.waitEye, spectate: S.ui.spec, results: S.ui.resEye, ended: S.ui.endEye }[S.layout].getBoundingClientRect(); if (c.width && b.height) at = { x: (c.x + c.width / 2 - b.x) / b.width, y: (c.y + c.height / 2 - b.y) / b.height, gate: S.layout === 'wait' ? c.width * .28 : 0 }; }
        S.tint = 'rgb(' + EyesIris.dress(S.ui.root, S.ui.glass, performance.now(), at).map(Math.round).join() + ')';
      }
      if (S.open && S.layout === 'slingshot') drawPad();
      for (const [name, c] of [['wait', S.ui.waitEye], ['spectate', S.ui.spec], ['results', S.ui.resEye], ['ended', S.ui.endEye]]) {
        if (S.open && S.layout === name) { if (c.width !== 240) { c.width = c.height = 240; } const g = c.getContext('2d'); g.clearRect(0, 0, 240, 240); paint(g, 120, 120, 66, {}); }
      }
    }
    if (vis && S.inviteCanvas) { const g = S.inviteCanvas.getContext('2d'); g.clearRect(0, 0, 220, 220); paint(g, 110, 110, 62, { pull: 0 }); }
    requestAnimationFrame(frame);
  }
  function kickFrames() { if (!framing) { framing = true; requestAnimationFrame(frame); } }

  // ---------------------------------------------------------------- lifecycle
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAim(); releaseStick(); }
    else { S.backoff = 1000; watch(); kickFrames(); if (S.live) send({ t: 'ping' }); }
  });
  root.addEventListener('online', () => { S.backoff = 1000; if (S.live || away()) stream(); });

  root.EyesParty = {
    state: () => ({ live: S.live, open: S.open, layout: S.layout, sid: S.sid, ended: S.ended, invite: !!inviteEl, streaming: !!S.src,
                    up: S.stats.up, dn: S.stats.dn, errors: S.stats.errors, coalesced: S.stats.coalesced,
                    rtt_median: S.stats.rtt.length ? S.stats.rtt.slice().sort((a, b) => a - b)[S.stats.rtt.length >> 1] : null }),
    open: () => openUi(true),
    _send: send
  };
  const start = () => { watch(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})(window);
