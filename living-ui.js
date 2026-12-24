/* EYES 8.6 · Living Interface: the launcher's own controls, as parts of the creature.

   launcher.js, iris.js, app-management.js, home-gestures.js, eyes-polish.js and ability-wheel.js tell this file what just
   happened, after it has happened. It answers only with pictures: a pressed body, a wider pupil, icons that come round from
   behind him. It never decides anything. Every tap is still judged by the same code, on the same buttons, in the same places,
   from the first frame; a button is in place and working before its picture has arrived.

   No loop of its own: it is stepped by the launcher's draw() and asks for frames only while something is moving (fps()).
   Three levels: original (this file does nothing and every earlier animation runs), subtle, living. Classic home and Motion
   off are always original; Gentle motion, battery saver and 20 % battery are at most subtle.
   Anything that goes wrong here ends in reset(): the original interface, with every button visible. */
'use strict';
(function (root) {
  const C = root.EyesLivingCore; if (!C) return;
  const { clamp, mix, smooth, out3, Spring } = C, TAU = Math.PI * 2, $ = (id) => document.getElementById(id), KEY = 'eyes.livingui.v1', LEVELS = ['original', 'subtle', 'living'];
  let host = null, want = 'living', failed = '', lvl = 0, lvlAt = -1e9, uiAt = 0, last = 0, count = 0;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && LEVELS.includes(s.mode)) want = s.mode; } catch (e) {}

  // ------------------------------------------------------------------ how much, right now
  function level(fresh) {
    const n = performance.now(); if (!fresh && n - lvlAt < 300) return lvl; lvlAt = n; const was = lvl;
    lvl = !host || failed || want === 'original' || !host.motion() || !(root.EyesGlass && EyesGlass.running) ? 0 : want === 'subtle' || host.gentle() || host.low() ? 1 : 2;
    if (lvl !== was) { const d = document.documentElement; if (lvl) { d.dataset.living = LEVELS[lvl]; if (!was) warm(); } else { delete d.dataset.living; reset(); } }
    return lvl;
  }
  function fail(e) { failed = String((e && e.message) || e).slice(0, 140); try { console.warn('living interface: ' + failed); } catch (x) {} try { root.EyesGlassBoot && EyesGlassBoot.note && EyesGlassBoot.note('Living Interface: ' + failed); } catch (x) {} reset(); level(true); syncRow(); }
  /** Everything the launcher may call: does nothing at Original, and can never throw into the launcher. */
  const safe = (f, none) => (...a) => { if (!level()) return none; try { const r = f(...a); return r === undefined ? none : r; } catch (e) { fail(e); return none; } };
  const event = (f, none) => { const g = safe(f, none); return (...a) => { level(true); const r = g(...a); if (lvl && host) host.schedule(); return r; }; };

  // ------------------------------------------------------------------ the body
  const B = { press: new Spring(0, 42, 0.8), cx: 0, cy: 0, ap: new Spring(0, 24, 0.9), brace: new Spring(0, 26, 0.8), lx: new Spring(0, 18, 1), ly: new Spring(0, 18, 1), glow: new Spring(0, 18, 1), hold: 0, holdAt: 0, holding: false, wob: new Spring(0, 62, 0.09), up: new Spring(0, 20, 0.9), ox: new Spring(0, 15, 0.5), oy: new Spring(0, 15, 0.5) };
  const springs = [B.press, B.ap, B.brace, B.lx, B.ly, B.glow, B.wob, B.up];
  let dil = 0, g = { cx: 0, cy: 0, size: 96, rx: 96, ry: 101, w: 0, h: 0, px: 0, py: 0, tint: () => 'transparent', pose: { tilt: 0, sx: 1, sy: 1 } }, man = C.manner(), manAt = -1e9, fx = [], sketch = null, moving = 0, vol = null, lastDt = 0.016;
  const full = () => lvl === 2, amp = () => (lvl === 2 ? 1 : 0.5), addFx = (o) => { if (fx.length > 22) fx.shift(); fx.push(Object.assign({ t: 0 }, o)); };
  const toward = (x, y) => { const dx = x - g.cx, dy = y - g.cy, n = Math.max(g.size, Math.hypot(dx, dy)); return [dx / n, dy / n]; };

  // ------------------------------------------------------------------ pictures of icons: small, shared, kept
  const pics = new Map(), PIC = 104, KEEP = 96; let probe = null, stock = [];
  function raster(im) { const c = document.createElement('canvas'); c.width = c.height = PIC; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, PIC, PIC); let rgb = [190, 200, 205]; try { if (!probe) { const p = document.createElement('canvas'); p.width = p.height = 6; probe = p.getContext('2d', { willReadFrequently: true }); } probe.clearRect(0, 0, 6, 6); probe.drawImage(c, 0, 0, 6, 6); const d = probe.getImageData(0, 0, 6, 6).data; let r = 0, q = 0, b = 0, a = 0; for (let i = 0; i < d.length; i += 4) { const w = d[i + 3] / 255; r += d[i] * w; q += d[i + 1] * w; b += d[i + 2] * w; a += w; } if (a > 1) rgb = [r / a, q / a, b / a].map(Math.round); } catch (e) {} return { c, rgb }; }
  function pic(src, im) {
    if (!src) return null; const had = pics.get(src); if (had) { if (had.c) { pics.delete(src); pics.set(src, had); } return had.c ? had : null; }
    if (pics.size >= KEEP) pics.delete(pics.keys().next().value);
    if (im && im.complete && im.naturalWidth) { const p = raster(im); pics.set(src, p); return p; }
    const e = { c: null }; pics.set(src, e); const n = new Image(); n.onload = () => { try { Object.assign(e, raster(n)); if (host) host.schedule(); } catch (x) {} }; n.onerror = () => pics.delete(src); n.src = src; return null;
  }
  let warming = 0;
  /** A few pictures at a time while nothing is happening, so the first opening is as smooth as the hundredth. */
  function warm() { if (warming || !host) return; const list = host.icons().slice(0, 36); stock = list.slice(0, 14); let i = 0; const next = () => { warming = 0; if (!level() || document.hidden || i >= list.length) return; while (i < list.length && pics.has(list[i])) i++; if (i < list.length) { pic(list[i++]); warming = setTimeout(next, 45); } }; warming = setTimeout(next, 900); }

  /** A real button, as one small picture: its panel, its icon or folder, its name. Measured once, when it appears. */
  function card(b) {
    const r = b.getBoundingClientRect(), s = 2, pad = 3, c = document.createElement('canvas'), W = r.width, H = r.height; c.width = Math.max(4, (W + pad * 2) * s); c.height = Math.max(4, (H + pad * 2) * s); const x = c.getContext('2d'), st = getComputedStyle(b); x.scale(s, s); x.translate(pad, pad);
    const box = (X, Y, w, h, rad, fill, line) => { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, rad); else x.rect(X, Y, w, h); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = 1; x.stroke(); } };
    box(0.5, 0.5, W - 1, H - 1, Math.min(22, H / 2), st.backgroundColor, st.borderColor); let rgb = null; const late = [];
    const f = b.querySelector('.folder-preview'); if (f) { const q = f.getBoundingClientRect(); box(q.left - r.left, q.top - r.top, q.width, q.height, 11, 'rgba(120,140,140,.16)', getComputedStyle(f).borderColor); }
    for (const im of b.querySelectorAll('img')) { const q = im.getBoundingClientRect(), p = pic(im.getAttribute('src'), im), at = [q.left - r.left, q.top - r.top, q.width, q.height]; if (p) { x.drawImage(p.c, ...at); rgb = rgb || p.rgb; } else late.push([im.getAttribute('src'), at]); }
    const l = b.lastElementChild; if (l && l.tagName === 'SPAN' && !l.classList.contains('folder-preview')) { const q = l.getBoundingClientRect(), t = getComputedStyle(l); x.font = `${t.fontWeight} ${t.fontSize} ${t.fontFamily}`; x.fillStyle = t.color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l.textContent, q.left - r.left + q.width / 2, q.top - r.top + q.height / 2 + 0.5, q.width); }
    else if (!b.querySelector('img') && b.textContent) { x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; x.fillStyle = st.color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b.textContent, W / 2, H / 2); }
    return { c, W: W + pad * 2, H: H + pad * 2, rgb: rgb || [200, 205, 200], late, x, bx: r.left + W / 2, by: r.top + H / 2 };
  }
  function stamp(ctx, k, x, y, sc, lean, dim, a) {
    if (k.late.length) k.late = k.late.filter(([src, at]) => { const p = pic(src); if (!p) return true; k.x.drawImage(p.c, ...at); k.rgb = p.rgb; return false; });
    ctx.save(); ctx.globalAlpha *= clamp(a); ctx.translate(x, y); ctx.transform(Math.cos(lean) * sc, Math.sin(lean) * 0.10 * sc, 0, sc, 0, 0); ctx.drawImage(k.c, -k.W / 2, -k.H / 2, k.W, k.H);
    if (dim > 0.02) { ctx.globalAlpha *= dim; ctx.fillStyle = '#04070b'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-k.W / 2 + 3, -k.H / 2 + 3, k.W - 6, k.H - 6, 20); else ctx.rect(-k.W / 2, -k.H / 2, k.W, k.H); ctx.fill(); } ctx.restore();
  }

  // ------------------------------------------------------------------ 1. a finger on him, and the four quick apps
  let Q = [], quad = false, finger = null;
  function press(x, y, holds) { const d = Math.hypot(x - g.cx, y - g.cy); if (d > g.size * 1.12) return; B.cx = clamp((x - g.cx) / g.size, -1, 1); B.cy = clamp((y - g.cy) / g.size, -1, 1); B.press.to(1, 46, 0.85); B.holding = !!holds; B.hold = 0; sketch = null; finger = { x, y }; if (man.sleepy) addFx({ k: 'blink', dur: 0.17 }); }
  function lift() { if (B.press.to_) B.press.to(0, 21, man.z * 0.72); B.holding = false; finger = null; }
  function reachOpen(list) {
    if (!list.length) return; const old = Q; quad = true; B.holding = false; B.press.to(0.35, 20, 0.7);
    Q = list.map((t, i) => { const was = old.find((o) => o.id === t.id && o.dir < 0), k = card(t.button), dx = t.x - g.cx, dy = t.y - g.cy; if (!(was && was.u > 0.9)) t.button.style.opacity = '0';
      return { id: t.id, b: t.button, k, dx, dy, u: was ? was.u : 0, dir: 1, wait: was ? 0 : i * 0.016, turn: (dx * dy > 0 ? 1 : -1) * (full() ? 1.25 : 0.4), hx: new Spring(0, 26, 0.8), hy: new Spring(0, 26, 0.8), done: false, sel: new Spring(0, 24, 0.7), refl: 0 }; });
    addFx({ k: 'seams', dur: 0.42, at: Q.map((q) => Math.atan2(q.dy, q.dx)) }); if (full()) addFx({ k: 'ring', dur: 0.36, x: 0, y: 0, r0: 0.96, r1: 1.34, a: 0.35 }); later(700);
  }
  function reachMove(x, y, id) { finger = { x, y }; if (Math.hypot(x - g.cx, y - g.cy) > g.size && B.press.to_) B.press.to(0, 20, man.z); for (const q of Q) { if (q.dir < 0) continue; const X = g.cx + q.dx, Y = g.cy + q.dy, dx = x - X, dy = y - Y, d = Math.hypot(dx, dy) || 1, on = q.id === id; const pull = on ? Math.min(5, d * 0.22) : d < 110 ? (1 - d / 110) * 4 : id ? -2.2 : 0; q.hx.to(dx / d * pull * amp()); q.hy.to(dy / d * pull * amp()); q.sel.to(on ? 1 : 0); } }
  function reachClose() { quad = false; finger = null; lift(); for (const q of Q) { if (q.dir > 0) { q.dir = -1; q.b = null; q.wait = 0; q.hx.to(0); q.hy.to(0); } } }
  function stepQuad(dt) {
    for (const q of Q) { q.hx.step(dt); q.hy.step(dt); q.sel.step(dt); if (q.wait > 0) { q.wait -= dt; continue; }
      q.u = clamp(q.u + q.dir * dt / (q.dir > 0 ? (full() ? 0.27 : 0.19) : q.gone ? 0.24 : 0.20)); if (q.dir > 0 && q.u >= 1 && !q.done) { q.done = true; q.b.style.opacity = ''; }
      if (q.done && q.b) { const t = q.sel.x; q.b.style.translate = `${q.hx.x.toFixed(2)}px ${q.hy.x.toFixed(2)}px`; q.b.style.scale = (1 + 0.055 * t * amp()).toFixed(3); } }
    if (Q.length && Q.every((q) => q.dir < 0 && q.u <= 0)) Q = [];
  }
  const at = (q) => C.swing(q.u, q.dx, q.dy, g.size * 1.03, 40, q.turn);
  function paintQuad(ctx, behind) {
    for (const q of Q) { if (q.done && q.dir > 0) continue; if (q.gone) { if (!behind) { const e = 1 - q.u; stamp(ctx, q.k, g.cx + q.dx, g.cy + q.dy, 1 + 0.30 * out3(e), 0, 0, 1 - smooth(0.25, 1, e)); } continue; } const p = at(q); if (behind !== p.z > 0) continue; stamp(ctx, q.k, g.cx + p.x + q.hx.x, g.cy + p.y + q.hy.x, p.scale, p.lean * (1 - q.u), p.dim, smooth(0, 0.1, q.u)); }
  }

  // ------------------------------------------------------------------ 2. folders: a pocket kept inside the pupil
  let F = null, from = null;
  function folderFrom(p) { from = p && Number.isFinite(p.x) ? { x: p.x, y: p.y } : null; }
  function folderNodes(list) {                                            // called whenever the arrangement is drawn again
    if (!F || !F.fresh) { if (F && F.dir > 0) { F.n = nodesOf(list, 1); F.live = list; } return; }
    F.fresh = false; F.live = list; F.n = nodesOf(list, 0); if (list.length) for (const n of F.n) n.b.style.opacity = '0'; later(800);
  }
  function nodesOf(list, u) { return list.map((b, i) => { const k = card(b), dx = k.bx - g.cx, dy = k.by - g.cy; return { b, k, dx, dy, u, wait: i * (full() ? 0.022 : 0.01), done: u >= 1, side: i % 2 ? 1 : -1 }; }); }
  function folderOpen(accent) { const o = from || (M && M.hit ? { x: M.hit.x, y: M.hit.y } : null); from = null; F = { dir: 1, fresh: true, n: [], live: [], o, rgb: hex(accent), th: 0, t: 0 }; if (o) { const [x, y] = toward(o.x, o.y); B.lx.to(x * 0.8 * man.inspect); B.ly.to(y * 0.8 * man.inspect); F.look = 0.16; } B.ap.to(0.62, 26, 0.85); if (full()) addFx({ k: 'ring', dur: 0.5, x: 0, y: 0, r0: 0.3, r1: 1.7, a: 0.30, rgb: F.rgb, wait: 0.07 }); }
  function folderClose() { if (!F || F.dir < 0) return; if (F.live.length && F.live[0].isConnected) { const was = F.n; F.n = nodesOf(F.live, 1); F.n.forEach((n, i) => { if (was[i] && !was[i].done) n.u = was[i].u; }); } F.dir = -1; F.t = 0; B.ap.to(0.55, 30, 0.9); F.n.forEach((n, i) => { n.b.style.opacity = ''; n.b = null; n.done = false; n.wait = (F.n.length - 1 - i) * 0.008; }); }
  const folderOwns = () => !!F && F.dir < 0;
  function stepFolder(dt) {
    if (!F) return; F.t += dt; F.th = clamp(F.th + dt / 0.12); let busy = false;
    for (const n of F.n) { if (n.wait > 0) { n.wait -= dt; busy = true; continue; } const u = clamp(n.u + F.dir * dt / (F.dir > 0 ? (full() ? 0.30 : 0.2) : 0.23)); if (u !== n.u) busy = true; n.u = u; if (F.dir > 0 && u >= 1 && !n.done) { n.done = true; n.b.style.opacity = ''; } }
    if (F.dir > 0 && F.look && F.t > F.look) { F.look = 0; B.lx.to(0); B.ly.to(-0.18); } if (F.dir > 0 && F.t > 0.42 && B.ap.to_ > 0.2) { B.ap.to(0.14, 16, 1); B.ly.to(0); }
    if (F.dir < 0 && !busy) { if (F.o && full()) addFx({ k: 'spark', dur: 0.3, X: F.o.x, Y: F.o.y, rgb: F.rgb }); F = null; B.ap.to(0, 20, man.z); }
  }
  function paintFolder(ctx) {
    if (!F) return; const o = F.o;
    if (o) { const a = F.dir > 0 ? 1 - smooth(0.30, 0.62, F.t) : smooth(0, 0.1, F.t); if (a > 0.01) thread(ctx, o.x, o.y, g.px, g.py, F.dir > 0 ? F.th : 1, a, F.rgb, F.dir > 0 ? F.t / 0.20 : 1 - F.t / 0.24); }
    for (const n of F.n) { if (n.done || (F.dir > 0 && n.wait > 0)) continue; const dx = g.cx + n.dx - g.px, dy = g.cy + n.dy - g.py, p = C.pour(n.u, dx, dy, n.side * (full() ? 1.5 : 0.4)), x = g.px + p.x, y = g.py + p.y; if (n.u > 0.12 && n.u < 0.97 && full()) line(ctx, g.px, g.py, x, y, F.rgb, 0.30 * Math.sin(Math.PI * n.u)); stamp(ctx, n.k, x, y, p.scale, 0, clamp(p.z * 0.09), p.alpha); }
  }
  const hex = (h) => { const m = /^#(..)(..)(..)$/.exec(h || ''); return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)) : [150, 200, 205]; }, css = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a).toFixed(3)})`;
  function line(ctx, x0, y0, x1, y1, rgb, a) { if (a < 0.01) return; const q = ctx.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, css(rgb, 0)); q.addColorStop(1, css(rgb, a)); ctx.strokeStyle = q; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  /** One luminous strand between something and his iris, with a bead of light running along it. */
  function thread(ctx, x0, y0, x1, y1, grow, a, rgb, bead) {
    const dx = x1 - x0, dy = y1 - y0, mx = (x0 + x1) / 2 - dy * 0.16, my = (y0 + y1) / 2 + dx * 0.16, P = (k) => [(1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * mx + k * k * x1, (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * my + k * k * y1];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; for (const [w, b] of full() ? [[5, 0.10], [1.4, 0.55]] : [[1.2, 0.4]]) { ctx.beginPath(); ctx.moveTo(x0, y0); for (let i = 1; i <= 14; i++) ctx.lineTo(...P(i / 14 * grow)); ctx.lineWidth = w; ctx.strokeStyle = css(rgb, a * b); ctx.stroke(); }
    if (bead > 0 && bead < 1) glow(ctx, ...P(bead), 13, rgb, a * 0.9); ctx.restore();
  }
  function glow(ctx, x, y, r, rgb, a) { if (a < 0.01 || r < 0.5) return; const q = ctx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, css(rgb.map((v) => v + (255 - v) * 0.55), a)); q.addColorStop(0.3, css(rgb, a * 0.45)); q.addColorStop(1, css(rgb, 0)); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

  // ------------------------------------------------------------------ 3. the drawer: a look inside him
  let D = null, pullK = 0, pulling = false;
  const PULL = 116;
  function pull(dx, dy) { if (D && D.dir > 0) return; const on = dy < -6 && Math.abs(dx) < 90; pulling = on; pullK = on ? clamp((-dy - 6) / PULL) : 0; B.ap.to(pullK * 0.74, 40, 1); B.up.to(pullK * amp(), 40, 1); if (on && !stock.length) stock = host.icons().slice(0, 14); }
  function pullEnd(opened) { if (!pulling && !pullK) return; pulling = false; pullK = 0; B.up.to(0, 24, man.z); if (!opened) B.ap.to(0, 22, 0.9); }
  function measure(d, tiles) { const b = d.getBoundingClientRect(), q = getComputedStyle(d), one = (v, of) => (/%/.test(v) ? parseFloat(v) / 100 * of : parseFloat(v) || 0), two = q.borderTopLeftRadius.split(' '), rad = [one(two[0], b.width), one(two[1] || two[0], b.height), one(q.borderBottomLeftRadius.split(' ')[0], b.width)], items = []; for (const { el } of tiles) { const im = el.querySelector('img'); if (!im) continue; const r = im.getBoundingClientRect(); if (r.width < 4 || r.top > Math.min(innerHeight, b.bottom)) continue; items.push({ s: im.getAttribute('src'), im, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }); } return { b: { x: b.left, y: b.top, w: b.width, h: b.height }, rad, items }; }
  function drawerOpen(d, tiles) {
    d.style.animation = 'none'; const m = measure(d, tiles), u = D && D.dir < 0 ? D.u : 0; D = Object.assign(m, { dir: 1, u, el: d, max: 1 }); order(D); stock = m.items.slice(0, 14).map((i) => i.s); for (const i of m.items) pic(i.s, i.im);
    d.classList.add('li-flying'); d.style.opacity = String(smooth(0.4, 0.78, u)); B.ap.to(1, 34, 1); B.up.to(0, 24, 1); pulling = false; pullK = 0; later(760); return true;
  }
  function drawerClose(d, tiles) {
    settleDrawer(); const m = measure(d, tiles), exp = d.classList.contains('expanded'); D = Object.assign(m, { dir: -1, u: 1, el: null, exp }); order(D); for (const i of m.items) pic(i.s, i.im); B.ap.to(0.8, 40, 1); B.lx.to(0); B.ly.to(0.3); return true;
  }
  function order(D) { const b = D.b, far = Math.hypot(b.w, b.h) || 1; D.items.forEach((i, n) => { i.d = clamp(Math.hypot(i.x - g.px, i.y - b.y) / far); i.side = i.x < g.px ? -1 : 1; if (Math.abs(i.x - g.px) < 30) i.side = n % 2 ? 0.5 : -0.5; }); }
  function settleDrawer() { if (!D) return; if (D.el) { D.el.classList.remove('li-flying'); D.el.style.opacity = ''; } if (D.dir > 0) B.ap.to(0, 14, 1); else B.ap.to(0, 22, man.z); if (D.dir < 0) B.ly.to(0); D = null; }
  function stepDrawer(dt) {
    if (!D) return; if (D.el && D.el.hidden) { settleDrawer(); return; } D.u = clamp(D.u + D.dir * dt / (D.dir > 0 ? (full() ? 0.40 : 0.24) : full() ? 0.31 : 0.2)); if (D.el) D.el.style.opacity = D.u >= 0.78 ? '' : smooth(0.4, 0.78, D.u).toFixed(3);
    if (D.dir > 0 && D.u > 0.5) B.ap.to(0.10, 13, 1); if (D.dir < 0 && D.u < 0.4) B.ap.to(0.22, 20, 1); if (D.dir > 0 ? D.u >= 1 : D.u <= 0) { const shut = D.dir < 0; settleDrawer(); if (shut) { addFx({ k: 'blink', dur: 0.2 }); B.press.kick(5 * amp()); } }
  }
  /** The drawer's own outline: a curved lid above, round corners below. */
  function sheet(c, b, [rx, ry, r]) { c.beginPath(); if (!rx) { c.rect(b.x, b.y, b.w, b.h); return; } const X = b.x + b.w, Y = b.y + b.h; c.ellipse(b.x + rx, b.y + ry, rx, ry, 0, Math.PI, 1.5 * Math.PI); c.ellipse(X - rx, b.y + ry, rx, ry, 0, 1.5 * Math.PI, TAU); c.arcTo(X, Y, X - r, Y, r); c.arcTo(b.x, Y, b.x, Y - r, r); c.closePath(); }
  function paintDrawer(c) {
    if (!D) return; const b = D.b, u = D.u, S = 0.42, e = smooth(0, 0.62, u), far = Math.hypot(Math.max(g.px - b.x, b.x + b.w - g.px), b.y + b.h - g.py), R = mix(g.size * 0.30, far, Math.pow(e, 1.6)), st = D.dir > 0 ? 1 - smooth(0.62, 0.95, u) : smooth(0, 0.35, u);
    if (full() || D.dir < 0) { c.save(); sheet(c, b, D.rad); c.clip(); c.beginPath(); c.arc(g.px, g.py, R, 0, TAU); c.globalAlpha = st * (D.dir > 0 ? smooth(0.02, 0.2, u) : 1); const q = c.createRadialGradient(g.px, g.py, 0, g.px, g.py, Math.max(R, 1)); q.addColorStop(0, '#0a1013'); q.addColorStop(0.9, D.exp ? '#05090c' : '#0b1114'); q.addColorStop(1, g.tint(0.13, 1)); c.fillStyle = q; c.fill(); c.restore(); }
    if (full() && u > 0.02 && u < 0.92) { c.save(); c.globalCompositeOperation = 'lighter'; const a = Math.sin(Math.PI * clamp(u / 0.92)); for (const [w, k] of [[9, 0.07], [1.6, 0.42]]) { c.beginPath(); c.arc(g.px, g.py, R, 0, TAU); c.lineWidth = w; c.strokeStyle = g.tint(1.15, a * k); c.stroke(); } c.restore(); }      // the rim of the pupil, passing you on your way in
    for (const i of D.items) { const k = clamp(u * (1 + S) - i.d * S), s = pic(i.s); if (k <= 0 || !s) continue; const p = C.pour(k, i.x - g.px, i.y - g.py, i.side * (full() ? 1.2 : 0.3)), w = i.w * p.scale, X = g.px + p.x, Y = g.py + p.y; c.globalAlpha = p.alpha; c.drawImage(s.c, X - w / 2, Y - w / 2, w, w); const dim = clamp(p.z * 0.10, 0, 0.6); if (dim > 0.03) { c.globalAlpha = p.alpha * dim; c.fillStyle = '#05080b'; c.beginPath(); if (c.roundRect) c.roundRect(X - w / 2, Y - w / 2, w, w, w * 0.27); else c.rect(X - w / 2, Y - w / 2, w, w); c.fill(); } } c.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ 4. inside the pupil (painted into his skin, so it turns with him)
  const MOTES = Array.from({ length: 22 }, (_, i) => { const a = i * 2.39996; return [Math.cos(a) * Math.sqrt((i + 0.5) / 22), Math.sin(a) * Math.sqrt((i + 0.5) / 22), 0.6 + (i * 7 % 11) / 4]; });
  /** Hearts, stars, rings and crescents keep their own outline; only an oval or a round pupil gets the glow. */
  const plain = () => { const d = root.HavenDNA && HavenDNA.dna && HavenDNA.dna(); return !d || !d.pupil || /round|tall|wide/.test(d.pupil.id); };
  function inside(c, o) {
    if (dil > 0.06 && plain()) { const r = o.size * 0.17 * 1.3 * (1 + dil) * 1.75, k = smooth(0.06, 0.4, dil), q = c.createRadialGradient(o.gx, o.gy, 0, o.gx, o.gy, r); q.addColorStop(0, g.tint(1.0, 0.7 * k)); q.addColorStop(0.5, g.tint(0.95, 0.46 * k)); q.addColorStop(1, g.tint(0.8, 0)); c.fillStyle = q; c.beginPath(); c.arc(o.gx, o.gy, r, 0, TAU); c.fill(); }      // a wide pupil glows past its own shape, so its edge stays soft
    const a = clamp(B.ap.x, 0, 1.2); if (a < 0.02) return; const R = o.size * mix(0.15, 0.60, Math.pow(a, 0.85)), al = smooth(0.02, 0.3, a), x = o.gx, y = o.gy, go = pulling ? pullK : D ? D.u : a, T = g.tint;
    c.save(); c.globalAlpha *= al; const rim = c.createRadialGradient(x, y, R * 0.92, x, y, R * 1.42); rim.addColorStop(0, T(1.15, 0.75)); rim.addColorStop(0.25, T(0.9, 0.28)); rim.addColorStop(1, T(0.8, 0)); c.fillStyle = rim; c.beginPath(); c.arc(x, y, R * 1.42, 0, TAU); c.fill();
    if (full()) { c.strokeStyle = T(1.2, 0.34); c.lineWidth = Math.max(0.8, o.size * 0.010); c.lineCap = 'round'; for (let i = 0; i < 11; i++) { const q = i / 11 * TAU + a * 1.5; c.beginPath(); c.moveTo(x + Math.cos(q) * R * 1.01, y + Math.sin(q) * R * 1.01); c.quadraticCurveTo(x + Math.cos(q + 0.24) * R * 1.16, y + Math.sin(q + 0.24) * R * 1.16, x + Math.cos(q + 0.60) * R * 1.27, y + Math.sin(q + 0.60) * R * 1.27); c.stroke(); } }      // the iris folds back from the opening
    c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip(); const v = c.createRadialGradient(x - R * 0.1, y - R * 0.12, 0, x, y, R); v.addColorStop(0, T(0.16, 1)); v.addColorStop(0.35, '#04060b'); v.addColorStop(0.8, '#020308'); v.addColorStop(1, T(0.22, 1)); c.fillStyle = v; c.fillRect(x - R, y - R, R * 2, R * 2);
    const dolly = go * 1.6; for (const [mx, my, z] of MOTES) { const d = z + 2.2 - dolly; if (d < 0.35) continue; const k = 2 / d; c.fillStyle = T(1.3, clamp(0.75 / d + 0.12)); c.beginPath(); c.arc(x + mx * R * k, y + my * R * k, Math.max(0.5, o.size * 0.011 * k), 0, TAU); c.fill(); }
    if (full() && (pulling || (D && D.dir > 0 && D.u < 0.4)) && stock.length) { const n = host.lite() ? 7 : 13; for (let i = Math.min(n, stock.length) - 1; i >= 0; i--) { const s = pic(stock[i]); if (!s) continue; const q = i * 2.39996 + 0.5 + go * 0.5, d = 2.0 + i * 0.17 - dolly * 0.62, k = 1.7 / Math.max(0.8, d), r = R * (0.30 + 0.058 * i), w = R * 0.27 * k; c.globalAlpha = al * clamp(1.25 - d * 0.22) * (D ? 1 - smooth(0.12, 0.4, D.u) : 1); c.drawImage(s.c, x + Math.cos(q) * r * k - w / 2, y + Math.sin(q) * r * k - w / 2, w, w); } }
    c.restore();
  }

  // ------------------------------------------------------------------ 5. letting an app go, and coming back
  let lastOut = null;
  function launched(item, p) { if (!item) return; const q = Q.find((q) => q.id === item.id && q.dir < 0); if (q) q.gone = true; if (p && Number.isFinite(p.x)) { lastOut = { x: p.x, y: p.y }; const s = pics.get(item.icon), rgb = (s && s.rgb) || [215, 215, 200]; addFx({ k: 'pulse', dur: 0.24, X: p.x, Y: p.y, rgb, over: host.panel() }); const [x, y] = toward(p.x, p.y); B.lx.to(x * 0.9, 30); B.ly.to(y * 0.9, 30); glance = 0.45; } }
  let glance = 0, rareAt = 0, returns = 0;
  let backAt = -1e9;
  function returned() {
    settle(); const n0 = performance.now(); if (n0 - backAt < 600) return; backAt = n0; if (!full() && !lastOut) return; let i = 0; for (const el of document.querySelectorAll('#dock .dock-app > :first-child, #homeApps .home-app > :first-child')) bounce(el, full() ? 0.90 : 0.97, 0, 0.02 + (i++ % 6) * 0.022);
    returns++; const n = Date.now(); if (full() && n - rareAt > 14 * 60000 && !(root.EyesGlass && EyesGlass.out) && (root.__livingRandom || Math.random)() < 0.16) { rareAt = n; pickSketch(); } lastOut = null;
  }
  function pickSketch(name) { const p = lastOut ? toward(lastOut.x, lastOut.y) : [0, 0.6], T = host.temper(); const k = name || (man.sleepy ? 'wake' : man.tease ? ['caught', 'innocent'][returns % 2] : T.curiosity > 0.6 ? 'curious' : ['curious', 'innocent', 'caught'][returns % 3]); sketch = { k, t: -0.85, p: { x: p[0] * 0.8, y: p[1] * 0.8 } }; }
  // small springs on real icons: only the picture inside the button moves, the button stays where your thumb expects it
  const bounces = [];
  function bounce(el, a, w, wait) { if (!el || bounces.length > 26) return; const s = new Spring(a, w || 24, man.z).to(1); el.style.scale = String(a); bounces.push({ el, s, wait: wait || 0 }); }
  function stepBounce(dt) { for (let i = bounces.length - 1; i >= 0; i--) { const b = bounces[i]; if (b.wait > 0) { b.wait -= dt; continue; } b.s.step(dt); if (b.s.busy && b.el.isConnected) b.el.style.scale = b.s.x.toFixed(3); else { b.el.style.scale = ''; bounces.splice(i, 1); } } }

  // ------------------------------------------------------------------ 6. carrying something
  let M = null;
  function dragEvent(kind, p) {
    if (kind === 'follow') { if (!M) { const gh = $('homeDragGhost'), im = gh.querySelector('img'); M = { gh, src: im && im.getAttribute('src'), x: p.x, y: p.y, x0: p.x, y0: p.y, vx: new Spring(0, 16, 0.55), lift: new Spring(0, 22, 0.6).to(1), ax: new Spring(0, 24, 0.75), ay: new Spring(0, 24, 0.75), near: [], hit: null, merge: false, cord: man.tease && full(), snap: 0 }; if (full()) for (const el of document.querySelectorAll('#homeApps .home-app, #dock .dock-app')) { const r = el.getBoundingClientRect(); M.near.push({ el: el.firstElementChild, x: r.left + r.width / 2, y: r.top + r.height * 0.4, sx: new Spring(0, 20, 0.8), sy: new Spring(0, 20, 0.8) }); } } M.dx = (M.dx || 0) + p.x - M.x; M.x = p.x; M.y = p.y; }
    else if (kind === 'merge' && M) M.merge = true;
    else if ((kind === 'place' || kind === 'release') && M) { const m = M, t = m.hit; endDrag(); if (kind === 'place' && t) { const el = document.elementFromPoint ? [...document.querySelectorAll('#homeApps .home-app, #dock .dock-app')].find((b) => { const r = b.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - t.x) < 26 && Math.abs(r.top + r.height / 2 - t.y) < 46; }) : null; if (el) bounce(el.firstElementChild, m.merge ? 0.5 : 1.2, 22); addFx({ k: 'land', dur: 0.34, X: t.x, Y: t.y - 6 }); if (m.merge) addFx({ k: 'fold', dur: 0.34, X: t.x, Y: t.y - 6, a: m.src, b: t.src, over: true }); } else if (kind === 'release' && m.src) addFx({ k: 'home', dur: 0.22, X: m.x, Y: m.y - 24, X1: m.x0, Y1: m.y0 - 8, a: m.src, over: true }); }
  }
  function endDrag() { if (!M) return; for (const n of M.near) if (n.el) n.el.style.translate = ''; M.gh.style.rotate = M.gh.style.translate = M.gh.style.scale = ''; M = null; }
  function stepDrag(dt) {
    if (!M) return; if ($('homeDragLayer').hidden) { endDrag(); return; } const v = clamp((M.dx || 0) / Math.max(dt, 0.008) / 1300, -1, 1); M.dx = 0; M.vx.to(v); M.vx.step(dt); M.lift.step(dt); let hit = null;
    const el = document.querySelector('.drop-target') || document.querySelector('.home-drop-target.highlighted'); if (el) { const r = el.getBoundingClientRect(), im = el.classList.contains('drop-target') ? el.querySelector('img') : null; hit = { x: r.left + r.width / 2, y: r.top + r.height / 2, app: el.classList.contains('drop-target'), src: im && im.getAttribute('src') }; hit.d = Math.hypot(M.x - hit.x, M.y - hit.y); hit.k = 1 - smooth(18, 92, hit.d); } M.hit = hit;
    const k = hit ? hit.k : 0, n = hit ? hit.d || 1 : 1; M.ax.to(hit ? (hit.x - M.x) / n * Math.min(9, n) * k * amp() : 0); M.ay.to(hit ? (hit.y - M.y) / n * Math.min(9, n) * k * amp() : 0); M.ax.step(dt); M.ay.step(dt);
    M.gh.style.rotate = (M.vx.x * 11 * amp()).toFixed(2) + 'deg'; M.gh.style.translate = `${(M.ax.x - M.vx.x * 6).toFixed(1)}px ${M.ay.x.toFixed(1)}px`; M.gh.style.scale = (0.90 + 0.10 * M.lift.x - (hit && hit.app ? 0.08 * k : 0)).toFixed(3);
    for (const q of M.near) { if (!q.el || !q.el.isConnected) continue; const dx = q.x - M.x, dy = q.y - (M.y - 20), d = Math.hypot(dx, dy) || 1, own = hit && hit.app && Math.hypot(q.x - hit.x, q.y - hit.y) < 24, f = d < 84 ? (1 - d / 84) * (own ? -5 : 6) : 0; q.sx.to(dx / d * f); q.sy.to(dy / d * f); q.sx.step(dt); q.sy.step(dt); q.el.style.translate = Math.abs(q.sx.x) + Math.abs(q.sy.x) > 0.05 ? `${q.sx.x.toFixed(1)}px ${q.sy.x.toFixed(1)}px` : ''; }
    if (M.cord) { const d = Math.hypot(M.x - g.cx, M.y - g.cy); if (!M.snap && d > g.size * 2.5) { M.snap = 1; M.sn = { x: M.x, y: M.y }; B.wob.kick(1.5); addFx({ k: 'blink', dur: 0.16 }); } if (M.snap > 0) M.snap = Math.max(-1, M.snap - dt / 0.16) || -1; }
  }
  function paintDrag(ctx) {
    if (!M) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (M.cord && M.snap >= 0) { const s = M.snap ? 1 - M.snap : 0, tx = mix(M.x, g.cx, s), ty = mix(M.y - 20, g.cy, s), a = Math.atan2(ty - g.cy, tx - g.cx), x0 = g.cx + Math.cos(a) * g.size * 0.98, y0 = g.cy + Math.sin(a) * g.size, d = Math.hypot(tx - x0, ty - y0), w = clamp(1 - d / (g.size * 2.2), 0.12, 1); if (d > 6) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, ty); ctx.lineWidth = 1 + w * 3; ctx.strokeStyle = g.tint(1.1, 0.42 * (1 - s)); ctx.stroke(); } }     // "mine." He lets go every time; it is only a drawing
    const t = M.hit; if (t && t.k > 0.02) { const a = Math.atan2(M.y - t.y, M.x - t.x); glow(ctx, t.x, t.y, 58, [225, 225, 200], 0.16 * t.k * amp()); if (full()) for (let i = 0; i < 4; i++) { const r = 34 + i * 9 * (1.25 - 0.55 * t.k), s = Math.min(10, t.d * 0.12) * (1 - i * 0.2); ctx.beginPath(); ctx.ellipse(t.x + Math.cos(a) * s, t.y + Math.sin(a) * s, r * (1 + 0.07 * t.k), r * (1 - 0.07 * t.k), a, 0, TAU); ctx.lineWidth = 1.1; ctx.strokeStyle = g.tint(1.1, (0.34 - i * 0.07) * t.k); ctx.stroke(); } }
    ctx.restore();
  }
  function unstick(row) { const im = row && row.querySelector('img'); if (!im) return; const r = im.getBoundingClientRect(); pic(im.getAttribute('src'), im); addFx({ k: 'peel', dur: 0.36, X: r.left + r.width / 2, Y: r.top + r.height / 2, w: r.width, a: im.getAttribute('src'), over: true }); }

  // ------------------------------------------------------------------ 7. the satellite and the wheel
  let lap = 0, lapAt = 0, chosen = null;
  const MARK = { vision: 'lens', weather: 'drop', pocket: 'swirl', phone: 'waves', fitness: 'arc', care: 'warm', playhub: 'pair', arcade: 'pair', slingshot: 'tail', library: 'shelf', journal: 'shelf', contacthub: 'pair' };
  /** Where the little light is drawn. Its button never leaves its place. */
  function satellite(p) { const hx = p.x - g.cx, hy = p.y - g.cy; if (lap > 0 && lap < 1) { const e = smooth(0, 1, lap), o = C.orbit(e * TAU, hx, hy, 0.30); return { x: g.cx + o.x, y: g.cy + o.y, z: o.z, scale: o.scale * 1.15 }; } return { x: p.x + clamp(B.ox.x, -8, 8), y: p.y + clamp(B.oy.x, -8, 8), z: 0, scale: 1 }; }
  function wheelItem(it, i, n, u, closing) {
    const dx = it.x - g.cx, dy = it.y - g.cy; if (chosen && chosen.id === it.ability.id && closing) { const k = 1 - clamp(u), e = smooth(0, 1, k); return { x: mix(it.x, g.px, e), y: mix(it.y, g.py, e), z: -1, scale: (1 + 0.42 * Math.sin(Math.PI * Math.min(1, k * 1.25))) * (1 - 0.72 * smooth(0.45, 1, k)), a: 1 - smooth(0.82, 1, k), lit: 1 }; }
    const S = 0.40, k = clamp(u * (1 + S) - (n > 1 ? i / (n - 1) : 0) * S), p = C.swing(k, dx, dy, g.size * 1.03, 22, (it.x < g.cx ? 1 : -1) * (full() ? 1.0 : 0.35)); return { x: g.cx + p.x, y: g.cy + p.y, z: p.z, scale: p.scale, a: smooth(0, 0.12, k), dim: p.dim, lit: 0 };
  }
  function wheelMark(c, id, x, y, r, a) {
    const k = MARK[id]; if (!k || a < 0.05) return; const T = g.tint; c.save(); c.lineCap = 'round'; c.lineWidth = 1.3; c.strokeStyle = T(1.35, 0.55 * a); c.fillStyle = T(1.4, 0.8 * a); const arc = (R, s, e) => { c.beginPath(); c.arc(x, y, R, s, e); c.stroke(); }, dot = (q, R, z) => { c.beginPath(); c.arc(x + Math.cos(q) * R, y + Math.sin(q) * R, z, 0, TAU); c.fill(); };
    if (k === 'lens') { arc(r + 4, -2.3, -1.3); arc(r + 4, 0.8, 1.8); } else if (k === 'drop') { dot(0.7, r + 4.5, 1.9); dot(1.05, r + 6, 1.2); } else if (k === 'swirl') for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x, y, r + 2.5 + i * 1.7, i * 2.1, i * 2.1 + 1.1); c.stroke(); } else if (k === 'waves') { arc(r + 3.5, -1.0, -0.2); arc(r + 7, -0.85, -0.35); } else if (k === 'arc') { c.lineWidth = 2.2; arc(r + 3.5, -1.57, 2.2); } else if (k === 'warm') glow(c, x, y, r * 1.7, [255, 205, 160], 0.20 * a); else if (k === 'pair') { dot(-2.3, r + 4.5, 2); dot(0.84, r + 4.5, 2); } else if (k === 'tail') { c.beginPath(); c.moveTo(x - r * 0.85, y + r * 0.75); c.quadraticCurveTo(x - r * 1.35, y + r * 1.0, x - r * 1.6, y + r * 1.5); c.stroke(); dot(2.45, r + 1, 1.6); } else for (let i = 0; i < 2; i++) { const q = r * (0.72 - i * 0.28); c.beginPath(); c.moveTo(x - q, y + r + 3.5 + i * 3.4); c.lineTo(x + q, y + r + 3.5 + i * 3.4); c.stroke(); } c.restore();
  }
  function wheelOpen() { B.brace.to(1, 30, 0.8); lap = 0; chosen = null; addFx({ k: 'seams', dur: 0.36, at: [-2.36] }); }
  function wheelClose(a) { B.brace.to(0, 20, man.z); chosen = a || null; if (a) { B.lx.to(0); B.ly.to(0); if (a.id === 'vision') { B.ap.to(0.5, 30, 1); setTimeout(() => { try { if (!F && !D) B.ap.to(0, 18, 1); } catch (e) {} }, 180); } } }
  function wheelTouch(it) { if (!it) return; const [x, y] = toward(it.x, it.y); B.lx.to(x * man.inspect); B.ly.to(y * man.inspect); glance = 0.5; }

  // ------------------------------------------------------------------ 8. what the phone is doing, felt
  let charging = null, noticeAt = 0;
  function charge(on) { if (charging !== null && on !== charging && on) { addFx({ k: 'rise', dur: full() ? 1.5 : 0.9 }); B.press.kick(4 * amp()); } charging = on; }
  function notify() { const n = performance.now(); if (n - noticeAt < 900) return; noticeAt = n; addFx({ k: 'rimglow', dur: 0.9, q: -Math.PI / 4 }); if (!glance) { B.lx.to(0.42 * amp()); B.ly.to(-0.42 * amp()); glance = 0.42; } }
  function torch() { addFx({ k: 'focus', dur: 0.42 }); }
  function opticOpen() { if (full()) addFx({ k: 'optic', dur: 0.36, over: true }); }
  function volume(v) { if (v == null) { vol = null; return; } if (vol != null && Math.abs(v - vol) > 0.004) { const d = clamp(Math.abs(v - vol) * 6, 0.25, 1); if (Math.abs(B.wob.v) < 3) B.wob.kick((v > vol ? 1 : -1) * 1.9 * d * amp()); if (!fx.some((f) => f.k === 'skin' && f.t < 0.09)) addFx({ k: 'skin', dur: 0.5, up: v > vol, a: 0.25 + 0.4 * v }); } vol = v; }

  // ------------------------------------------------------------------ each frame, in the launcher's own draw()
  /** Before he is painted. Bends this frame's pose and says what else of him changes; null means nothing at all does. */
  function shape(t, L) {
    const dt = clamp((t - last) / 1000, 0.001, 0.05); last = t; lastDt = dt; count++; const G = g; G.w = L.w; G.h = L.h; G.size = L.size; G.tint = L.tint; if (!G.px) { G.cx = G.px = L.w / 2; G.cy = G.py = L.h * 0.49; }
    if (t - manAt > 4000) { manAt = t; man = C.manner(host.temper(), host.mood()); if (!pics.size) warm(); }
    if (B.holding) B.hold = clamp(B.hold + dt / 0.46); else if (!quad) B.hold = Math.max(0, B.hold - dt / 0.16); B.glow.to(Math.max(quad ? 0.55 : 0, B.hold * 0.8));
    if (quad) { B.ap.to(0.0); if (finger) { const [x, y] = toward(finger.x, finger.y); B.lx.to(x * 0.35 * man.inspect, man.lookW); B.ly.to(y * 0.35 * man.inspect, man.lookW); } } else if (glance > 0) { glance -= dt; if (glance <= 0) { glance = 0; B.lx.to(0, man.lookW); B.ly.to(0, man.lookW); } } else if (!F && !D && !M && (B.lx.to_ || B.ly.to_) && !finger) { B.lx.to(0); B.ly.to(0); }
    for (const s of springs) s.step(dt); stepQuad(dt); stepFolder(dt); stepDrawer(dt); stepDrag(dt); stepBounce(dt); let blink = 0, rise = 0, focus = 0;
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; if (f.wait > 0) { f.wait -= dt; continue; } f.t += dt / f.dur; if (f.t >= 1) { fx.splice(i, 1); continue; } if (f.k === 'blink') blink = Math.sin(Math.PI * f.t); if (f.k === 'rise') rise = Math.sin(Math.PI * f.t); if (f.k === 'focus') focus = Math.sin(Math.PI * f.t); }
    // a lap: now and then, while all is quiet, his little moon goes once round behind him
    if (lap > 0) { lap += dt / 1.9; if (lap >= 1 || L.busy) lap = 0; } else if (full() && !L.busy && t - lapAt > 0) { if (lapAt) lap = 0.001; lapAt = t + 26000 + ((root.__livingRandom || Math.random)() * 26000); } if (L.busy && lapAt - t < 6000) lapAt = t + 6000;
    let sk = null; if (sketch) { if (L.touch) sketch = null; else { const S = C.SKETCH[sketch.k]; sketch.t += dt; if (sketch.t >= S.s) sketch = null; else if (sketch.t > 0) sk = S.at(sketch.t / S.s, sketch.p); } }
    const p = L.pose, k = L.quiet ? 0 : amp(), pr = B.press.x * k, br = B.brace.x * k, w = B.wob.x * 0.030, up = B.up.x;
    p.sx *= (1 + 0.030 * pr) * (1 + 0.014 * br) * (1 + w) * (1 - 0.035 * up); p.sy *= (1 - 0.052 * pr) * (1 - 0.020 * br) * (1 - w) * (1 + 0.05 * up); p.x += -B.cx * 2.2 * pr; p.y += (2.6 - B.cy * 2.0) * pr - 5 * up; p.tilt += B.cx * 0.022 * pr;
    moving = [...springs, ...(lap ? [] : [])].some((s) => s.busy) || Q.some((q) => !q.done || q.hx.busy || q.hy.busy || q.sel.busy) || !!F && (F.dir < 0 || F.t < 0.7) || !!D || !!M || fx.length || bounces.length || B.holding || sketch ? 2 : lap ? 1 : 0;
    const a = clamp(B.ap.x, 0, 1.1), wide = (1 + 0.42 * B.glow.x / 0.55 * (quad || B.hold ? 1 : 0.4) * k + 0.22 * pr) * (1 - 0.22 * br) * (sk ? sk.pupil : 1) * (1 - 0.45 * focus); dil = Math.max(0, wide - 1); return { gx: B.lx.x + B.cx * 0.62 * pr + (sk ? sk.gx : 0), gy: B.ly.x + B.cy * 0.62 * pr + (sk ? sk.gy : 0), gk: sk ? 0.25 : 1 - 0.65 * clamp(pr), pupil: wide, open: smooth(0.04, 0.30, a), iris: (1 + 0.10 * a) * (1 - 0.055 * br) * (1 - 0.12 * focus) * (1 + w * 1.6), light: 1 + 0.03 * B.glow.x + 0.14 * rise + 0.25 * focus, lid: Math.max(smooth(0, 0.4, a) * 0.92, 0.6 * clamp(pr) + (B.holding ? 0.3 : 0), quad ? 0.45 * k : 0, glance > 0 || pulling ? 0.75 : 0, 0.5 * up), up: sk ? sk.up : 0, blink };
  }
  /** Before the body: whatever is behind him. Then his outline is cut out of it, because he is solid and in the way. */
  function behind(ctx, o) {
    Object.assign(g, { cx: o.cx, cy: o.cy, rx: o.rx, ry: o.ry, pose: o.pose }); if (!Q.some((q) => !q.done || q.dir < 0) && !o.back) return false;
    ctx.save(); paintQuad(ctx, true); if (o.back) o.back(ctx); ctx.globalCompositeOperation = 'destination-out'; ctx.translate(o.cx, o.cy); ctx.rotate(o.pose.tilt); ctx.scale(o.pose.sx, o.pose.sy); ctx.beginPath(); ctx.ellipse(0, 0, o.rx * 0.995, o.ry * 0.995, 0, 0, TAU); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore(); return true;
  }
  /** After the body: light on his skin, then whatever is in front of him. */
  function front(ctx, o) {
    const P = o.pose, ct = Math.cos(P.tilt), si = Math.sin(P.tilt), G = g; Object.assign(G, { cx: o.cx, cy: o.cy, rx: o.rx, ry: o.ry, pose: P }); const ex = (o.gx || 0) * P.sx, ey = (o.gy || 0) * P.sy; G.px = o.cx + ex * ct - ey * si; G.py = o.cy + ex * si + ey * ct; if (o.away) { G.px = G.w / 2; G.py = G.h * 0.49; }
    // the moon keeps up with him, a moment late
    if (!G.sx0) { G.sx0 = o.cx; G.sy0 = o.cy; } B.ox.kick(-(o.cx - G.sx0) * 9).to(0).step(lastDt); B.oy.kick(-(o.cy - G.sy0) * 9).to(0).step(lastDt); G.sx0 = o.cx; G.sy0 = o.cy;
    const rx = o.rx, ry = o.ry, T = G.tint, pr = clamp(B.press.x), gl = B.glow.x * amp(), refl = [];
    for (const q of Q) { const k = q.done && q.dir > 0 ? 1 : smooth(0.45, 1, q.u); if (k > 0.05) refl.push([Math.atan2(q.dy, q.dx), q.k.rgb, k * (0.13 + 0.34 * clamp(q.sel.x)) * amp()]); }
    if (F && F.t < 0.7) refl.push([F.o ? Math.atan2(F.o.y - o.cy, F.o.x - o.cx) : -1.57, F.rgb, 0.4 * (F.dir > 0 ? 1 - smooth(0.3, 0.7, F.t) : smooth(0, 0.1, F.t)) * amp()]);
    if (M) { const d = Math.hypot(M.x - o.cx, M.y - o.cy), s = M.src && pics.get(M.src); refl.push([Math.atan2(M.y - o.cy, M.x - o.cx), (s && s.rgb) || [210, 210, 200], 0.42 * (1 - smooth(G.size * 1.1, G.size * 2.6, d)) * amp()]); }
    if (o.sat) refl.push([Math.atan2(o.sat.y - o.cy, o.sat.x - o.cx), null, 0.10 + (o.sat.z < 0 ? 0.1 : 0), o.sat.z < -0.2 ? Math.hypot(o.sat.x - o.cx, o.sat.y - o.cy) / rx : 0]);
    const skin = fx.some((f) => /rise|skin|rimglow|optic/.test(f.k)); if (!o.away && (pr > 0.01 || gl > 0.01 || refl.length || skin || o.rain)) {
      ctx.save(); ctx.translate(o.cx, o.cy); ctx.rotate(P.tilt); ctx.scale(P.sx, P.sy); ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.985, ry * 0.985, 0, 0, TAU); ctx.clip();
      if (pr > 0.01 && B.press.x > 0) { const x = B.cx * rx * 0.82, y = B.cy * ry * 0.82, r = rx * 0.46, d = ctx.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(0.62, `rgba(0,0,0,${0.24 * pr * amp()})`); d.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = d; ctx.fillRect(-rx, -ry, rx * 2, ry * 2); ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.arc(x, y, r * 0.80, 0.35, 2.4); ctx.lineWidth = rx * 0.045; ctx.strokeStyle = T(1.2, 0.15 * pr * amp()); ctx.stroke(); }     // the dent, and the light caught on its far lip
      ctx.globalCompositeOperation = 'lighter';
      if (gl > 0.01) { const q = ctx.createRadialGradient(0, 0, rx * 0.30, 0, 0, rx); q.addColorStop(0, T(1, 0)); q.addColorStop(0.78, T(1.0, 0.06 * gl)); q.addColorStop(1, T(1.25, 0.34 * gl)); ctx.fillStyle = q; ctx.fillRect(-rx, -ry, rx * 2, ry * 2); }
      for (const [q, rgb, a, dist] of refl) { if (a < 0.012) continue; const D0 = dist || 0.90, x = Math.cos(q) * rx * D0, y = Math.sin(q) * ry * D0, r = rx * (dist ? 0.34 : 0.62), h = ctx.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, rgb ? css(rgb, a) : T(1.2, a)); h.addColorStop(1, rgb ? css(rgb, 0) : T(1, 0)); ctx.fillStyle = h; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      for (const f of fx) { if (f.wait > 0) continue; const s = Math.sin(Math.PI * f.t);
        if (f.k === 'rise') for (let i = 0; i < (full() ? 3 : 1); i++) { const y = mix(ry * 1.2, -ry * 1.3, clamp(f.t * 1.25 - i * 0.12)), h = ry * 0.42, q = ctx.createLinearGradient(0, y - h * 0.35, 0, y + h); q.addColorStop(0, T(1.2, 0)); q.addColorStop(0.25, T(1.25, (0.50 - i * 0.11) * s)); q.addColorStop(1, T(1, 0)); ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(-rx, y + h); ctx.lineTo(-rx, y + ry * 0.16); ctx.quadraticCurveTo(0, y - ry * 0.16, rx, y + ry * 0.16); ctx.lineTo(rx, y + h); ctx.fill(); }
        else if (f.k === 'skin') for (let i = 0; i < 3; i++) { const k = clamp((f.up ? f.t : 1 - f.t) * 0.9 + i * 0.09), R = mix(0.62, 1, k); ctx.beginPath(); for (let j = 0; j <= 48; j++) { const q = j / 48 * TAU, w = 1 + 0.018 * Math.sin(q * 9 + i * 2 + f.t * 16) * (1 - f.t); ctx.lineTo(Math.cos(q) * rx * R * w, Math.sin(q) * ry * R * w); } ctx.lineWidth = 1.5; ctx.strokeStyle = T(1.2, f.a * 0.5 * s * (1 - i * 0.25)); ctx.stroke(); }
        else if (f.k === 'rimglow') glow(ctx, Math.cos(f.q) * rx * 0.94, Math.sin(f.q) * ry * 0.94, rx * 0.55, [255, 238, 205], 0.42 * s * amp()); }
      if (o.rain && full()) drops(ctx, rx, ry, o.t); ctx.restore(); }
    paintQuad(ctx, false); paintFolder(ctx); paintDrag(ctx); paintFx(ctx, false);
    // seams gather light while you hold: he is about to open there, and when
    if (B.hold > 0.02 && !quad && host.quick().length) seams(ctx, host.quick(), B.hold, B.hold * 0.85);
    overlay();
  }
  function seams(ctx, list, k, a) { const o = g; ctx.save(); ctx.translate(o.cx, o.cy); ctx.rotate(o.pose.tilt); ctx.scale(o.pose.sx, o.pose.sy); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; for (const q of list) { const s = 0.03 + 0.17 * k; for (const [w, b] of [[7, 0.16], [2, 0.8]]) { ctx.beginPath(); ctx.ellipse(0, 0, o.rx * 1.005, o.ry * 1.005, 0, q - s, q + s); ctx.lineWidth = w; ctx.strokeStyle = o.tint(1.45, a * b * amp()); ctx.stroke(); } } ctx.restore(); }
  /** Weather on the glass of him: a few drops, only where the place already says it is raining. */
  function drops(c, rx, ry, t) { for (let i = 0; i < 6; i++) { const s = t / 1000 * (0.035 + i * 0.006) + i * 0.37, k = s % 1, a = -2.5 + i * 0.36, x = Math.cos(a) * rx * 0.72 + Math.sin(k * 7 + i) * 2, y = mix(-ry * 0.8, ry * 0.7, k * k), r = 1.7 + (i % 3) * 0.7, f = Math.sin(Math.PI * k); c.fillStyle = `rgba(215,235,245,${0.30 * f})`; c.beginPath(); c.ellipse(x, y, r, r * 1.35, 0, 0, TAU); c.fill(); c.fillStyle = `rgba(255,255,255,${0.7 * f})`; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.5, r * 0.35, 0, TAU); c.fill(); } }
  function paintFx(c, over) {
    for (const f of fx) { if (f.wait > 0 || !!f.over !== over) continue; const t = f.t, e = out3(t), T = g.tint; c.save();
      if (f.k === 'seams') seams(c, f.at, 1 + t * 0.5, (1 - t) * 1.0);
      else if (f.k === 'ring') { c.globalCompositeOperation = 'lighter'; c.beginPath(); c.ellipse(g.cx, g.cy, g.rx * mix(f.r0, f.r1, e), g.ry * mix(f.r0, f.r1, e), 0, 0, TAU); c.lineWidth = 2.4 * (1 - t) + 0.4; c.strokeStyle = f.rgb ? css(f.rgb, f.a * (1 - t)) : T(1.2, f.a * (1 - t)); c.stroke(); }
      else if (f.k === 'spark') { c.globalCompositeOperation = 'lighter'; glow(c, f.X, f.Y, 34 * (0.6 + e * 0.5), f.rgb, 0.55 * (1 - t)); }
      else if (f.k === 'pulse') { c.globalCompositeOperation = 'lighter'; const k = clamp(t / 0.45), x = mix(g.px, f.X, k), y = mix(g.py, f.Y, k); if (k < 1) { c.beginPath(); c.moveTo(mix(g.px, f.X, Math.max(0, k - 0.35)), mix(g.py, f.Y, Math.max(0, k - 0.35))); c.lineTo(x, y); c.lineWidth = 2.4; c.lineCap = 'round'; c.strokeStyle = T(1.3, 0.6); c.stroke(); glow(c, x, y, 15, f.rgb, 0.9); } else { const q = (t - 0.45) / 0.55; glow(c, f.X, f.Y, 46, f.rgb, 0.55 * (1 - q)); c.beginPath(); c.arc(f.X, f.Y, 22 + 20 * out3(q), 0, TAU); c.lineWidth = 2 * (1 - q); c.strokeStyle = css(f.rgb, 0.8 * (1 - q)); c.stroke(); } }
      else if (f.k === 'land') { c.globalCompositeOperation = 'lighter'; c.beginPath(); c.ellipse(f.X, f.Y, 26 + 22 * e, 24 + 20 * e, 0, 0, TAU); c.lineWidth = 2.4 * (1 - t); c.strokeStyle = T(1.2, 0.55 * (1 - t) * amp()); c.stroke(); }
      else if (f.k === 'fold') { const k = smooth(0, 0.62, t); for (const [s, q] of [[f.a, 0], [f.b, Math.PI]]) { const p = pic(s); if (!p || k >= 1) continue; const r = 24 * (1 - k), a = q + k * 4.2, w = 44 * (1 - 0.75 * k); c.globalAlpha = 1 - k * 0.5; c.drawImage(p.c, f.X + Math.cos(a) * r - w / 2, f.Y + Math.sin(a) * r - w / 2, w, w); } c.globalAlpha = 1; c.globalCompositeOperation = 'lighter'; glow(c, f.X, f.Y, 16 + 40 * k * (1 - t), [235, 235, 215], 0.8 * k * (1 - t)); for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(f.X, f.Y, mix(52, 8, k) + i * 6, 0, TAU); c.lineWidth = 1.2; c.strokeStyle = T(1.2, 0.4 * (1 - k)); c.stroke(); } }
      else if (f.k === 'home') { const p = pic(f.a); if (p) { const w = 50 * (1 - 0.15 * e); c.globalAlpha = 1 - smooth(0.7, 1, t); c.drawImage(p.c, mix(f.X, f.X1, e) - w / 2, mix(f.Y, f.Y1, e) - w / 2, w, w); } }
      else if (f.k === 'peel') { const p = pic(f.a), k = smooth(0, 0.55, t), q = smooth(0.55, 1, t), x = f.X + 46 * k + 26 * q, r = f.w; c.strokeStyle = c.fillStyle = T(0.9, 0.30 * (1 - q)); if (q < 1) { const s = 46 * k * (1 - q * 1.7); c.beginPath(); c.moveTo(f.X - 4, f.Y - r); c.quadraticCurveTo(f.X + Math.max(-9, s) * 1.75, f.Y, f.X - 4, f.Y + r); c.fill(); c.lineWidth = 1.4; c.strokeStyle = T(1.25, 0.7 * (1 - q)); c.stroke(); } if (p) { c.globalAlpha = 1 - q; const w = r * (1 + 0.12 * k), h = r * (1 - 0.10 * k * (1 - q)); c.drawImage(p.c, x - w / 2, f.Y - h / 2, w, h); } }
      else if (f.k === 'optic') { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { const k = clamp(t * 1.35 - i * 0.07), R = mix(g.size * (0.22 + i * 0.13), g.size * (0.9 + i * 0.85), out3(k)), a = Math.sin(Math.PI * k) * 0.5, s = (i % 2 ? 1 : -1) * (1 - out3(k)) * 1.6; c.lineWidth = 1.6; for (let j = 0; j < 3 + i; j++) { const q = s + j / (3 + i) * TAU; c.beginPath(); c.arc(g.px, g.py, R, q, q + TAU / (3 + i) * 0.72); c.strokeStyle = T(1.15, a); c.stroke(); } } }
      c.restore(); }
  }
  /** What must pass in front of the drawer or a card. One surface, shown only for as long as something is on it. */
  let O = null;
  function overlay() { const on = !!D || fx.some((f) => f.over); if (!on) { if (O && !O.c.hidden) { O.c.hidden = true; O.x.setTransform(1, 0, 0, 1, 0, 0); O.x.clearRect(0, 0, O.c.width, O.c.height); } return; } if (!O) { const c = document.createElement('canvas'); c.id = 'livingFx'; c.setAttribute('aria-hidden', 'true'); document.body.append(c); O = { c, x: c.getContext('2d') }; } const d = Math.min(devicePixelRatio || 1, host.lite() ? 1.1 : 2), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d); if (O.c.width !== W || O.c.height !== H) { O.c.width = W; O.c.height = H; } O.c.hidden = false; O.x.setTransform(d, 0, 0, d, 0, 0); O.x.clearRect(0, 0, innerWidth, innerHeight); paintDrawer(O.x); paintFx(O.x, true); }

  const fps = () => (!moving ? 0 : moving === 1 ? 30 : host.lite() ? 45 : 60), needs = () => !!D || fx.some((f) => f.k === 'optic' || f.over);
  // ------------------------------------------------------------------ always ending well
  let timer = 0; function later(n) { clearTimeout(timer); timer = setTimeout(() => { try { reveal(); } catch (e) { fail(e); } }, n); }
  /** Every real button is visible and in place, whatever the pictures were doing. */
  function reveal() { for (const q of Q) if (q.b) { q.b.style.opacity = ''; if (q.dir > 0) { q.u = 1; q.done = true; } } if (F && F.dir > 0) for (const n of F.n) { if (n.b) n.b.style.opacity = ''; n.u = 1; n.done = true; } if (D && D.dir > 0) settleDrawer(); }
  function settle() { reveal(); if (D) settleDrawer(); if (F && F.dir < 0) F = null; Q = Q.filter((q) => q.dir > 0); fx = []; endDrag(); for (const b of bounces) b.el.style.scale = ''; bounces.length = 0; if (!Q.length) quad = false; pulling = false; pullK = 0; B.holding = false; B.hold = 0; finger = null; sketch = null; lap = 0; for (const s of springs) s.set(s === B.glow && quad ? 0.55 : 0); if (O) O.c.hidden = true; }
  function reset() { try { settle(); } catch (e) {} for (const q of Q) if (q.b) q.b.style.opacity = q.b.style.translate = q.b.style.scale = ''; Q = []; quad = false; F = null; D = null; moving = 0; try { for (const e of document.querySelectorAll('#irisReach button,#livingConstellation button,#drawer')) e.style.opacity = ''; const d = $('drawer'); if (d) { d.classList.remove('li-flying'); } if (O) O.c.hidden = true; } catch (e) {} }

  // ------------------------------------------------------------------ The Optic
  function set(m) { if (!LEVELS.includes(m)) return; want = m; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, mode: m })); } catch (e) {} failed = ''; reset(); level(true); syncRow(); if (lvl) warm(); if (host) host.schedule(); }
  let rowEl = null, noteEl = null;
  function syncRow() { if (!rowEl) return; for (const b of rowEl.querySelectorAll('button')) { const on = b.dataset.m === want; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } const glass = root.EyesGlass && EyesGlass.running; noteEl.textContent = failed ? 'It stopped, so the original animations are back. Choose again to retry.' : !glass ? 'Works with the Glass home. Classic keeps its own animations.' : want === 'original' ? 'The animations from before 8.6.' : host && !host.motion() ? 'Motion is off, so nothing moves.' : lvl === 1 && want === 'living' ? 'Calm for now: reduced motion or battery saving is on.' : want === 'subtle' ? 'He feels your touch, with fewer effects.' : 'He holds your apps, and feels your touch.'; }
  function mount() {
    if ($('livingChoice')) return; const st = $('settings'), rows = st && st.querySelectorAll('.glass-row'), h2 = st && st.querySelectorAll('h2.optic-group'); if (!h2 || !h2.length) return; const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
    const h = el('h2', 'optic-group', 'Living Interface'), r = el('div', 'setting li-row'), s = el('span', '', 'How he responds'), box = el('div', 'li-choice'); noteEl = el('small'); noteEl.setAttribute('aria-live', 'polite'); s.append(noteEl); box.id = 'livingChoice'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Living Interface');
    for (const [m, t] of [['original', 'Original'], ['subtle', 'Subtle'], ['living', 'Living']]) { const b = el('button', '', t); b.type = 'button'; b.dataset.m = m; b.setAttribute('role', 'radio'); b.onclick = () => set(m); box.append(b); }
    box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); set(LEVELS[(LEVELS.indexOf(want) + d + 3) % 3]); box.querySelector('[aria-checked="true"]').focus(); });
    r.append(s, box); const last = rows && rows[rows.length - 1]; if (last) last.after(h, r); else h2[0].before(h, r); rowEl = r; syncRow(); try { new MutationObserver(() => { if (!st.hidden) { level(true); syncRow(); } }).observe(st, { attributes: true, attributeFilter: ['hidden'] }); } catch (e) {}
  }
  function init(h) { host = h; mount(); const d = $('drawer'); if (d) for (const k of ['pointerdown', 'input', 'wheel']) d.addEventListener(k, () => root.EyesLivingUI.drawerTouched(), { capture: true, passive: true }); level(true); syncRow(); if (lvl) warm(); }

  root.EyesLivingUI = {
    init, set, warm: safe(warm), get mode() { return want; }, level: () => (host ? level() : 0), get chosen() { return chosen; },
    press: event(press), lift: event(lift), reachOpen: event(reachOpen), reachMove: event(reachMove), reachClose: event(reachClose),
    folderFrom: event(folderFrom), folderOpen: event(folderOpen), folderNodes: event(folderNodes), folderClose: event(folderClose), folderOwns: safe(folderOwns, false),
    pull: event(pull), pullEnd: event(pullEnd), drawerOpen: event(drawerOpen, false), drawerClose: event(drawerClose, false), drawerTouched: event(() => { if (D && D.dir > 0) settleDrawer(); }),
    launched: event(launched), returned: event(returned), drag: event(dragEvent), unstick: event(unstick),
    satellite: safe(satellite, null), wheelItem: safe(wheelItem, null), wheelMark: safe(wheelMark), wheelOpen: event(wheelOpen), wheelClose: event(wheelClose), wheelTouch: event(wheelTouch),
    charge: safe(charge), notify: event(notify), torch: event(torch), opticOpen: event(opticOpen), volume: safe(volume),
    shape: safe(shape, null), behind: safe(behind, false), front: safe(front), inside: safe(inside), fps: () => (host && lvl ? fps() : 0), needs: () => !!(host && lvl && needs()), settle: safe(settle),
    diagnostics: () => ({ want, level: LEVELS[lvl], failed, moving, frames: count, pics: pics.size, quad: Q.length, folder: !!F, drawer: D ? D.dir : 0, fx: fx.length, drag: !!M, lap, manner: man, overlay: !!(O && !O.c.hidden) }),
    debug: { fail, sketch: (k) => { pickSketch(k); sketch.t = -0.05; }, lap: () => { lap = 0.001; }, state: () => ({ B, Q, F, D, g, fx }), manner: (m) => { manAt = 1e12; man = Object.assign({}, man, m); } }
  };
})(window);
