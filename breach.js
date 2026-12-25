/* EYES 9.2 · BREACH, the part the launcher talks to.

   launcher.js asks a few small questions a frame:
     before(t)        may something begin, or must it stop, before anybody draws      active()   is something going on
     step(t, L)       where is he just now (null: nowhere special)                    render(…)  paint the rest
     fps()            how often is worth drawing (0 when nothing is going on)         back()     Back was pressed
   It has no loop of its own and nothing on the page while nothing is happening: only one passive listener that remembers when
   you last touched the screen, and one cheap question a second when you have asked for visitors that come by themselves.

   Home always wins. Every reason the launcher already has for calling him home (glassBlocked) ends the scene in that same frame.
   Nothing here can reach an app: the canvas lets every touch through, and the few spots you may touch are only ever put where
   no button of the launcher is. Removing this file, its styles and its small hooks gives back 8.7. */
'use strict';
(function (root) {
  const C = root.EyesBreachCore, G0 = root.EyesBreachStage, Sc = root.EyesBreachScenes, A = root.EyesBreachArt; if (!C || !G0 || !Sc || !A) return;
  const $ = (id) => document.getElementById(id), ms = () => performance.now(), { clamp, mix } = C;
  const SOFT = new Set(['notification', 'visit', 'volume']), FINE = new Set(['', 'breach', 'touch', 'asleep']), STRAYS = ['mote', 'scrapper', 'gloop', 'wraith'];
  let host = null, S = null, settle = null, sheet = null, faults = [], lastWhy = '', touchedAt = ms(), quietFor = 0, askedAt = 0, rolled = false; const stats = { begun: 0, done: 0, stopped: 0, auto: 0, frames: 0 };
  const read = () => { try { return C.clean(JSON.parse(localStorage.getItem(C.KEY))); } catch (e) { return C.clean(null); } }, write = (s) => { try { localStorage.setItem(C.KEY, JSON.stringify(C.clean(s))); } catch (e) {} };
  let prefs = read(); const set = (k) => { prefs = Object.assign(read(), k); write(prefs); };
  const dna = () => { try { return (root.HavenDNA && HavenDNA.dna && HavenDNA.dna()) || null; } catch (e) { return null; } };
  const haptics = () => { try { const p = JSON.parse(localStorage.getItem('eyes.iris.v1')); return !p || p.haptics !== false; } catch (e) { return true; } };
  const now = () => (root.__breachNow ? root.__breachNow() : Date.now());

  // ------------------------------------------------------------------ the look a Gloop leaves behind
  // Earned by dealing with one, on this phone. { v: 1, gloop: when he tried it on, was: what he wore before }. Dealing with one in 9.1 counts.
  const LOOK = 'eyes.breach.look.v1', looks = () => { try { const v = JSON.parse(localStorage.getItem(LOOK)); return v && v.v === 1 ? v : null; } catch (e) { return null; } }, met = () => { try { const b = JSON.parse(localStorage.getItem(C.BOOK)); return !!b && Object.values(b.eyes || {}).some((l) => Array.isArray(l) && l.some((e) => /^A Gloop /.test((e && e.text) || ''))); } catch (e) { return false; } };
  const earned = () => { const l = looks(); return !!(l && l.gloop) || met(); }, chosen = () => { try { return host.look.chosen; } catch (e) { return 'original'; } }, tryOn = (on) => { try { if (host && host.look) host.look.preview(on ? 'gloop' : null); } catch (e) {} };
  function earn() { try { const l = looks() || { v: 1 }; if (!l.gloop) { l.gloop = now(); localStorage.setItem(LOOK, JSON.stringify(l)); } } catch (e) {} option(); }
  function wear(on) { if (!host || !host.look || (on && !earned())) return false; const l = looks() || { v: 1 }; if (on) { if (chosen() !== 'gloop') l.was = chosen(); } try { localStorage.setItem(LOOK, JSON.stringify(l)); } catch (e) {} return host.look.set(on ? 'gloop' : l.was && l.was !== 'gloop' ? l.was : 'original'); }
  function option() { const p = $('skinStyle'), q = p && p.querySelector('option[value="gloop"]'); if (!q) return; const ok = earned(); q.disabled = !ok; q.textContent = ok ? 'Gloop' : 'Gloop (locked)'; }

  // ------------------------------------------------------------------ beginning and ending
  /** o: { kind: 'show'|'fight', stray, gag, demo, auto, seed }.  True when it has begun. */
  function begin(o) {
    if (!host || !STRAYS.includes(o.stray) || prefs.mode === 'off' || !host.visible() || document.hidden || !dna()) return false; if (S) { if (ms() - S.at < 250) return true; drop('again', true); }
    const why = host.blocked(); if (o.auto ? why : !FINE.has(why) && why !== 'still') { lastWhy = why; return false; }
    const seed = (root.__breachSeed != null ? root.__breachSeed : o.seed != null ? o.seed : (Math.random() * 4294967296)) >>> 0, still = why === 'still' || !host.motion(), demo = !!o.demo, D = dna(), name = D.name || 'Your Eye';
    try {
      const st = G0.create({ seed, low: host.low() || (navigator.deviceMemory && navigator.deviceMemory <= 2) || host.lite() > 1, calm: still || host.gentle(), gentle: () => host.gentle(), lite: () => host.lite(), buzz: (p) => { if (haptics() && !o.auto && !still) try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} } });
      const log = { stray: o.stray || '', name, help: [], place: '' }, inp = { tap: 0, pinch: 0 }, tint = root.HavenDNA && HavenDNA.mapColor ? HavenDNA.mapColor(111, 193, 202, D).map(Math.round) : [111, 193, 202];
      S = { id: seed.toString(36) + '-' + now().toString(36), at: ms(), last: 0, o, st, log, inp, demo, still, leaving: false, ui: null };
      S.show = Sc.direct(st, { kind: o.kind, stray: o.stray, gag: o.gag, log, inp, tint, prize: o.stray === 'gloop' && !demo && !(looks() || {}).gloop ? () => { S.won = true; earn(); } : null, wear: tryOn }); S.main = S.show.main; settle = null;
      controls(); stats.begun++; if (o.auto) { stats.auto++; write((prefs = C.came(read(), now(), o.stray === 'wraith'))); } host.changed(); if (still) stillLife(S); host.schedule(); return true;
    } catch (e) { fault(e); return false; }
  }
  function drop(why, still) {
    const s = S; if (!s) return; S = null; lastWhy = why; tryOn(false); const E = s.st.E, m = E.m; settle = !still && m > 0.01 && host.motion() ? { x: (E.x - s.st.L.hx) * m, y: (E.y - s.st.L.hy) * m, k: mix(1, E.k, m), at: ms(), dur: 230 } : null; if (why !== 'done') stats.stopped++;
    try { if (s.ui) s.ui.remove(); } catch (e) {} s.ui = null; clearTimeout(s.timer); try { s.st.dispose(); } catch (e) {} s.main = s.show = null; quietFor = 0; rolled = true; if (host) { host.changed(); if (host.visible()) host.schedule(); }
  }
  function finished() {
    const s = S; if (!s) return; const whole = !s.leaving; if (whole) { stats.done++; if (s.o.kind === 'fight' && !s.demo) { const t = C.memory(s.log, C.rng(s.st.r() * 1e9)); s.text = t; C.note(localStorage, dna(), s.id, now(), t); } } S.last = 0; const won = whole && s.won; drop('done', true); if (won && host.toast) host.toast('New look: Gloop. Put it on in Play, Breach.');
  }
  function fault(e) { const w = String((e && e.message) || e).slice(0, 160); faults.push(w); if (faults.length > 5) faults.shift(); try { console.warn('breach: ' + w); } catch (x) {} if (S) drop('fault'); }
  /** Dismissed: they go, the glass closes, he comes home. */
  function leave(why) { if (!S) return false; tryOn(false); if (S.leaving || S.still) { drop(why); return true; } S.leaving = true; lastWhy = why; S.main = S.show.away(); if (S.ui) S.ui.classList.add('br-going'); host.schedule(); return true; }
  /** Motion is off: three quiet pictures instead, and no clock of ours running between them. */
  function stillLife(s) { const go = (n) => { if (S !== s) return; if (host.motion()) { drop('motion'); return; } try { if (n > 2) { drop('done', true); host.redraw(); return; } const to = [4.6, 8.2, 11.2][n]; for (let i = 0; i < 400 && s.st.T < to && s.main; i++) advance(s, 0.05); if (S === s) host.redraw(); } catch (e) { fault(e); return; } s.timer = setTimeout(() => go(n + 1), 2400); }; const wait = (n) => { if (S !== s) return; void n; go(0); }; s.timer = setTimeout(() => wait(0), 0); }

  // ------------------------------------------------------------------ every frame
  function advance(s, dt) { s.st.step(dt, () => { if (S !== s) return; s.show.run(); if (s.main && s.main.next().done) s.main = null; }); if (S === s && !s.main) finished(); }
  function before() {
    if (!host) return; try { if (S) { const why = host.blocked(); if (!FINE.has(why) && !(why === 'still' && S.still)) { if (SOFT.has(why)) { if (!S.leaving) leave(why); } else drop(why, why === 'dive' || why === 'hidden' || why === 'still'); } else if (S.st.T > 80) leave('long'); return; }
      if (prefs.mode !== 'rare' && prefs.mode !== 'living') return; const n = ms(); if (n - askedAt < 1000) return; const gap = Math.min(1500, n - askedAt); askedAt = n; consider(gap / 1000); } catch (e) { fault(e); }
  }
  const elsewhere = () => { const on = (o, f = 'isOpen') => { try { const v = root[o] && root[o][f]; return typeof v === 'function' ? !!v() : !!v; } catch (e) { return false; } }; return !!sheet || (root.HavenAwakening && HavenAwakening.open) || on('EyesSolo') || on('EyesNear') || on('EyesSatellites') || on('EyesIris') || on('EyesJournal') || on('EyesParty') || on('EyesGBA') || !!document.querySelector('.tip-bubble.shown, .ej-chip, #toast:not([hidden]), .safe-mode-panel, [aria-modal="true"]:not([hidden])'); };
  function consider(dt) {
    // idle: how long the glass has been left alone with nothing else on it. His own small doings only make a visitor wait, never the count start again
    const q = host.quiet(), still = Math.max(0, (ms() - touchedAt) / 1000), his = q === 'moving' || q === 'reacting' || q === 'glass'; if (still < 1.5) { quietFor = 0; rolled = false; return; } if ((q && !his) || elsewhere() || host.low() || host.lite() > 1 || !host.motion()) { quietFor = 0; return; } quietFor = Math.min(still, quietFor + dt); if (his || quietFor < C.IDLE || rolled) return;
    if (C.mayCome(prefs, now())) return; rolled = true; const r = root.__breachDice || Math.random; if (r() > C.CHANCE[prefs.mode]) return; const w = C.whoComes(prefs, now(), r); begin(Object.assign({ auto: true }, w));
  }
  function step(t, L) {
    if (!S) return null; const s = S; try {
      const n = ms(), dt = s.last ? clamp((n - s.last) / 1000, 0.001, 0.05) : 0.016; s.last = n; const l = s.st.L; if (Math.abs(L.w - l.W) > 1 || Math.abs(L.h - l.H) > 1) { if (Math.abs(L.w - l.W) > 8 || Math.abs(L.h / l.H - 1) > 0.12) { drop('turned'); return null; } s.st.measure(); s.meas = n; } if (n - (s.meas || 0) > 900) { s.meas = n; s.st.measure(); }
      if (!s.still) advance(s, dt); if (S !== s) return null; stats.frames++; spots(s); return s.st.E;
    } catch (e) { fault(e); return null; }
  }
  function render(ctx, paintEye) { if (!S) return; try { S.st.render(ctx, paintEye); } catch (e) { fault(e); } }
  /** the last few pixels of him, when he was let go half way */
  function carry(pose) { const c = settle; if (!c) return; const u = (ms() - c.at) / c.dur; if (u >= 1 || !host.motion()) { settle = null; return; } const k = 1 - C.smooth(u); pose.x += c.x * k; pose.y += c.y * k; const z = Math.pow(clamp(c.k, 0.08, 3), k); pose.sx *= z; pose.sy *= z; }

  // ------------------------------------------------------------------ what you may touch
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const icon = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
  const CROSS = 'M7 7l10 10M17 7L7 17';
  function controls() {
    const u = (S.ui = el('div', '')); u.id = 'breachUi'; const bar = el('div', 'br-bar'), bye = el('button', 'br-chip br-bye'); bye.type = 'button'; bye.append(icon(CROSS)); bye.setAttribute('aria-label', 'Send everyone home'); for (const k of ['pointerdown', 'pointerup']) bye.addEventListener(k, (e) => e.stopPropagation()); bye.onclick = (e) => { e.stopPropagation(); leave('dismissed'); }; bar.append(bye);
    const spot = (cls, label) => { const b = el('button', 'br-spot ' + cls); b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', label); u.append(b); return b; }, s = S, inp = S.inp, live = () => S === s && !s.leaving;
    s.tap = spot('br-tap', 'Poke it'); s.tap.addEventListener('pointerdown', () => { if (live()) inp.tap = 1; }); s.tap.onclick = (e) => { e.stopPropagation(); if (live() && e.detail === 0) inp.tap = 1; };      // the moment you touch it, because it may be gone before you let go. A swipe that starts here is still yours
    s.seam = spot('br-seam', 'Pinch the crack shut'); pinchable(s.seam, inp, live); u.append(bar); u.dataset.kind = S.o.kind; place(bar); $('home').append(u);
  }
  function pinchable(b, inp, live) { const on = new Map(); let d0 = 0; const gap = () => { const [a, z] = [...on.values()]; return Math.hypot(a[0] - z[0], a[1] - z[1]); }; b.addEventListener('pointerdown', (e) => { e.stopPropagation(); on.set(e.pointerId, [e.clientX, e.clientY]); try { b.setPointerCapture(e.pointerId); } catch (x) {} if (on.size === 2) d0 = gap(); }); b.addEventListener('pointermove', (e) => { if (!on.has(e.pointerId)) return; e.stopPropagation(); on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 2 && live() && d0 - gap() > Math.min(26, d0 * 0.3)) inp.pinch = 1; }); const up = (e) => { if (on.delete(e.pointerId)) e.stopPropagation(); }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, up); b.addEventListener('click', (e) => { e.stopPropagation(); if (e.detail === 0 && live()) inp.pinch = 1; }); }
  /** the quiet button goes where no button of yours is */
  function place(bar) { const L = S.st.L, w = 44, h = 44, ok = (x, y) => x > 6 && x + w < L.W - 6 && y > L.top + 40 && y + h < L.H - L.bottom - 4 && !L.solid.some(([a, b, c, d]) => x < c + 4 && x + w > a - 4 && y < d + 4 && y + h > b - 4) && Math.hypot(clamp(L.hx, x, x + w) - L.hx, clamp(L.hy, y, y + h) - L.hy) > (L.H <= 650 ? 90 : 113); const X = [L.W - w - 14, 14, (L.W - w) / 2]; let at = null; for (const y of [L.H - L.bottom - 62, L.H - L.bottom - 50, L.H * 0.735, L.H * 0.36, L.H * 0.24, L.H * 0.2, L.H * 0.62]) { for (const x of X) if (ok(x, y)) { at = [x, y]; break; } if (at) break; } if (!at) for (let y = L.top + 48; y < L.H - 60 && !at; y += 10) for (let x = 8; x < L.W - w - 6; x += 12) if (ok(x, y)) { at = [x, y]; break; } if (!at) at = [L.W - w - 10, L.top + 50]; bar.style.left = at[0] + 'px'; bar.style.top = at[1] + 'px'; }
  function spots(s) {
    const st = s.st, L = st.L, X = st.X, show = (b, x, y, r, on, core) => { on = on && !s.leaving && st.free(x, y, r, core); if (b.hidden === on) { b.hidden = !on; } if (on) { b.style.width = b.style.height = r * 2 + 'px'; b.style.transform = `translate(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px)`; } }; if (s.meas !== s.placed) { s.placed = s.meas; place(s.ui.querySelector('.br-bar')); }
    // the middle of it if that is empty glass, otherwise the nearest part of it that is
    let at = null; if (X && ['arrival', 'response', 'assist'].includes(st.phase) && (!X.inside || X.kind === 'wraith') && X.R > 12) for (const [dx, dy] of [[0, 0], [0, 0.6], [0.6, 0], [-0.6, 0], [0, -0.6], [0.7, 0.7], [-0.7, 0.7], [0, 1.1]]) { const x = X.x + dx * X.R, y = X.y + dy * X.R; if (st.free(x, y, 24, false)) { at = [x, y]; break; } } show(s.tap, at ? at[0] : 0, at ? at[1] : 0, 24, !!at, false); 
    // while it is closing: the part of the crack nearest its middle that lies on empty glass, chosen once so that it stays put
    const k = st.phase === 'seal' ? st.K : null; if (!k) s.seamAt = null; else if (!s.seamAt) { const n = k.spine.length, l = k.spine.map((q, i) => [q, Math.abs(i - (n - 1) / 2)]).sort((p, q) => p[1] - q[1]).map((p) => p[0]); for (const R of [44, 34]) { const q = l.find((q) => st.free(q.x, q.y, R, false)); if (q) { s.seamAt = [q.x, q.y, R]; break; } } } const z = s.seamAt || [0, 0, 34]; show(s.seam, z[0], z[1], z[2], !!s.seamAt, false);
  }
  // ------------------------------------------------------------------ the page in Play
  const say = { mote: ['Mote', 'Borrows a little light. Gives it back.'], scrapper: ['Scrapper', 'An iris that shattered and got up.'], gloop: ['Gloop', 'A pupil that spilled. Likes your icons.'], wraith: ['Wraith', 'Totality. Shy, really.'] }, MODE = { off: ['Off', 'Nothing comes, not even when asked.'], summon: ['Summon only', 'Only when you ask, here in Play.'], rare: ['Rare', 'At most one visitor a day, while Home is resting.'], living: ['Living World', 'Up to three a day, at least two hours apart.'] };
  function portrait(k) { const c = el('canvas', 'br-pic'), d = 2, n = 74; c.width = c.height = n * d; const g = c.getContext('2d'); g.scale(d, d); g.translate(n / 2, n / 2); const P = { t: 1.3, look: { x: 0.6, y: 0.5 } }; try { if (k === 'gloop') A.gloop(g, Object.assign(P, { p: { x: 0, y: 2, r: 24 } })); else A.DRAW[k](g, Object.assign(P, { x: k === 'scrapper' ? -4 : 0, y: k === 'wraith' ? 2 : 3, R: { mote: 18, scrapper: 17, wraith: 19 }[k] })); } catch (e) {} return c; }
  function open() {
    if (sheet) return true; if (!host || !dna()) return false; prefs = read(); const p = (sheet = el('div', '')); p.id = 'eyesBreach'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-labelledby', 'brTitle'); const back = document.activeElement; p.returnTo = back;
    const top = el('div', 'br-top'), h = el('h2', '', 'BREACH'), x = el('button', 'br-x', '×'); h.id = 'brTitle'; x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => close(); top.append(h, el('p', '', 'Something is on the other side of the glass.'), x); const body = el('div', 'br-body'), name = dna().name || 'Your Eye';
    const go = (o) => { close(); host.goHome(); const ok = begin(o); if (!ok && host.toast) host.toast(prefs.mode === 'off' ? 'BREACH is off.' : 'Not right now. Try again when Home is clear.'); };
    const first = el('button', 'br-go', 'Show me'); first.type = 'button'; first.onclick = () => go({ kind: 'show', stray: 'scrapper', gag: 'door', demo: true, seed: 90 }); body.append(first);
    body.append(el('h3', '', 'Invite a Stray'));
    const sg = el('div', 'br-grid'); for (const id of STRAYS) { const b = el('button', 'br-card br-stray'); b.type = 'button'; b.dataset.stray = id; b.append(portrait(id), el('b', '', say[id][0]), el('small', '', say[id][1])); b.onclick = () => go({ kind: 'fight', stray: id }); sg.append(b); } body.append(sg, el('p', 'br-note', `Nobody gets hurt and nothing is lost. ${name} handles it. You can poke them.`));
    const lk = el('div', 'br-modes br-look'), lb = el('button', ''), ls = el('small', ''), lsync = () => { const ok = earned(), on = chosen() === 'gloop'; lb.disabled = !ok; lb.setAttribute('aria-pressed', String(on)); ls.textContent = !ok ? `Locked. ${name} has to deal with a Gloop first.` : on ? `${name} is wearing it. Tap to take it off.` : `Tap and ${name} wears it.`; }; lb.type = 'button'; lb.append(portrait('gloop'), el('b', '', 'Gloop look'), ls); lb.onclick = () => { wear(chosen() !== 'gloop'); lsync(); }; lsync(); lk.append(lb); body.append(lk);
    body.append(el('h3', '', 'When they come')); const modes = el('div', 'br-modes'); modes.setAttribute('role', 'radiogroup'); modes.setAttribute('aria-label', 'When they come'); const sync = () => { for (const b of modes.children) b.setAttribute('aria-checked', String(b.dataset.mode === prefs.mode)); const off = prefs.mode === 'off'; for (const b of p.querySelectorAll('.br-go, .br-card')) b.disabled = off; p.classList.toggle('br-off', off); }; for (const m of C.MODES) { const b = el('button', ''); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.mode = m; b.append(el('b', '', MODE[m][0]), el('small', '', MODE[m][1])); b.onclick = () => { set({ mode: m }); if (m === 'off' && S) drop('off'); quietFor = 0; sync(); }; modes.append(b); } body.append(modes);
    p.append(top, body); for (const k of ['pointerdown', 'pointerup', 'touchstart', 'click', 'wheel']) p.addEventListener(k, (e) => e.stopPropagation(), { passive: true }); p.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }); document.body.append(p); sync(); try { host.hold(true); } catch (e) {} first.focus({ preventScroll: true }); return true;
  }
  function close() { if (!sheet) return false; const p = sheet; sheet = null; p.remove(); try { host.hold(false); } catch (e) {} try { if (p.returnTo && p.returnTo.isConnected) p.returnTo.focus({ preventScroll: true }); } catch (e) {} return true; }
  const backKey = () => (sheet ? close() : S ? leave('back') : false);

  function init(h) {
    host = h; option(); const note = () => { touchedAt = ms(); }; document.addEventListener('pointerdown', note, { capture: true, passive: true }); document.addEventListener('keydown', () => { touchedAt = ms(); }, { capture: true, passive: true });
    // away or back: nothing is owed and nothing is waiting
    document.addEventListener('visibilitychange', () => { touchedAt = ms(); quietFor = 0; rolled = false; settle = null; if (document.hidden) { if (S) drop('hidden', true); if (sheet) close(); } }); root.addEventListener('pagehide', () => { if (S) drop('hidden', true); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S && !sheet) leave('back'); });
  }
  root.EyesBreach = {
    init, before, step, render, carry, open, close, back: backKey, isOpen: () => !!sheet, active: () => !!S, get easing() { return !!settle; }, fps: () => (settle ? 60 : !S || S.still ? 0 : S.st.low || host.lite() > 1 ? 30 : 60), cancel: (w) => { if (S) drop(w || 'asked'); }, leave: () => leave('asked'),
    show: () => { if (!host) return false; close(); host.goHome(); return begin({ kind: 'show', stray: 'scrapper', gag: 'door', demo: true, seed: 90 }); }, invite: (s, gag) => begin({ kind: 'fight', stray: s, gag }), earned, wear,
    journal: (d) => C.journal(localStorage, d), diagnostics: () => ({ on: !!S, phase: S ? S.st.phase : 'idle', T: S ? S.st.T : 0, gag: S ? S.st.gag || '' : '', stray: S ? S.o.stray || '' : '', demo: S ? S.demo : false, leaving: !!(S && S.leaving), help: S ? S.log.help.slice() : [], parts: S ? S.st.parts.length : 0, why: lastWhy, faults: faults.slice(), stats: Object.assign({}, stats), mode: prefs.mode, quiet: quietFor, dom: document.querySelectorAll('#breachFx,#breachUi').length })
  };
  if (root.__breachTest) root.EyesBreach.test = { S: () => S, begin, advance, set, reload: () => { prefs = read(); } };
  // this file loads after the launcher, which leaves what we need of it here
  if (root.EyesBreachHost) init(root.EyesBreachHost);
})(window);
