/* EYES 9.1 · BREACH, the stage: where things stand on your home screen, and painting one moment of it.

   One stage exists while something is happening and none otherwise. It measures the real icons (never moves them, never
   writes a style on them) and plays with pictures of them on a canvas of its own that lets every touch through. A real icon
   whose picture is out of place is covered with a copy of the background that is behind it, so nothing is seen twice.

   Two canvases: the launcher's own (#world, under the icons) gets the tear; #breachFx (over the icons) gets everybody.
   The Eye is always painted by the launcher's own painter, with the launcher's own numbers: breach.js says only where. */
'use strict';
(function (root) {
  const C = root.EyesBreachCore, A = root.EyesBreachArt, P = root.EyesBreachProps; if (!C || !A || !P) return;
  const { clamp, mix, smooth, Spring, TAU } = C, $ = (id) => document.getElementById(id), rgba = A.rgba;

  // ------------------------------------------------------------------ measuring
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 ? r : null; };
  function measure(st) {
    const W = innerWidth, H = innerHeight, css = getComputedStyle(document.documentElement), inset = (k) => parseFloat(css.getPropertyValue(k)) || 0, L = { W, H, top: inset('--native-inset-top'), bottom: inset('--native-inset-bottom'), size: Math.min(W * 0.235, 101, H * 0.125), hx: W / 2, hy: H * 0.49 };
    L.U = clamp(Math.min(W * 0.085, H * 0.0395), 19, 50);                                                       // the size everybody is measured in
    const old = new Map((st.icons || []).map((i) => [i.key, i])), icons = [], solid = [], seen = {};
    for (const b of document.querySelectorAll('#homeApps .home-app, #dock .dock-app')) {
      const r = shown(b), im = b.querySelector(':scope > img, :scope > .folder-preview'), q = im && shown(im); if (!r || !q) continue; const dock = b.classList.contains('dock-app'); let key = (dock ? 'd:' : 'h:') + b.dataset.id; if (seen[key]) key += '#' + icons.length; seen[key] = 1;
      const o = old.get(key) || { key, ox: new Spring(0, 21, 0.30), oy: new Spring(0, 21, 0.30), rot: new Spring(0, 19, 0.24), sc: new Spring(0, 24, 0.34), lit: 0 };
      Object.assign(o, { el: b, dock, folder: !!im.classList.contains('folder-preview'), x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width, h: q.height, src: im }); o.R = o.w / 2; icons.push(o); solid.push([r.left, r.top, r.right, r.bottom]);
    }
    for (const e of document.querySelectorAll('#home > header, #clock, #nextAlarm, #drawerOpen, #irisGlint, #irisMode, #abilitySatellite, #notice, #dock .dock-empty, .weather-chip, .ej-chip, #home > button:not([hidden])')) { if (e.closest('#breachUi')) continue; const r = shown(e); if (r) solid.push([r.left, r.top, r.right, r.bottom]); }
    st.icons = icons; L.dock = icons.filter((i) => i.dock).sort((a, b) => a.x - b.x); L.homes = icons.filter((i) => !i.dock); L.solid = solid;
    const foot = $('drawerOpen') && shown($('drawerOpen')), dk = $('dock') && shown($('dock')); L.ground = L.dock.length ? Math.min(...L.dock.map((i) => i.y - i.h / 2)) + 1 : dk ? dk.top + 4 : foot ? foot.top - 26 : H * 0.84; L.ground = clamp(L.ground, H * 0.5, H - 30); const tb = $('timeBlock') && shown($('timeBlock')); L.under = tb ? tb.bottom : L.top + 60;
    // short screens: never so tall that his head is over the clock
    L.U = Math.min(L.U, Math.max(15, (L.ground - (L.top + H * 0.10)) / 7.2)); return L;
  }
  /** Is a round spot free of everything the launcher owns? His own place in the middle counts as taken. */
  function free(L, x, y, r, core = true) {
    if (x - r < 4 || x + r > L.W - 4 || y - r < L.top + 56 || y + r > L.H - L.bottom - 8) return false; if (core && Math.hypot(x - L.hx, y - L.hy) < r + (L.H <= 650 ? 88 : 110)) return false;
    for (const [a, b, c, d] of L.solid) { const nx = clamp(x, a, c), ny = clamp(y, b, d); if (Math.hypot(x - nx, y - ny) < r) return false; } return true;
  }

  // ------------------------------------------------------------------ pictures of icons
  function picture(i) {
    if (i.pic) return i.pic; try {
      const s = 2.5, pad = 2, c = document.createElement('canvas'); c.width = (i.w + pad * 2) * s; c.height = (i.h + pad * 2) * s; const x = c.getContext('2d'); x.scale(s, s); x.translate(pad, pad); const st = getComputedStyle(i.src); if (st.filter && st.filter !== 'none') try { x.filter = st.filter; } catch (e) {} x.globalAlpha = +st.opacity || 1;
      if (!i.folder) { if (!i.src.complete || !i.src.naturalWidth) return null; const k = Math.min(i.w / i.src.naturalWidth, i.h / i.src.naturalHeight), w = i.src.naturalWidth * k, h = i.src.naturalHeight * k; x.drawImage(i.src, (i.w - w) / 2, (i.h - h) / 2, w, h); }
      else { const box = i.src.getBoundingClientRect(), pane = (r, rad, f, l) => { x.beginPath(); if (x.roundRect) x.roundRect(r.left - box.left, r.top - box.top, r.width, r.height, rad); else x.rect(r.left - box.left, r.top - box.top, r.width, r.height); if (f) { x.fillStyle = f; x.fill(); } if (l) { x.strokeStyle = l; x.lineWidth = 1; x.stroke(); } }; pane(box, parseFloat(st.borderRadius) || 12, st.backgroundColor, null); pane(box, parseFloat(st.borderRadius) || 12, 'rgba(140,165,170,.14)', st.borderColor); for (const m of i.src.querySelectorAll('img')) { const q = m.getBoundingClientRect(); if (m.complete && m.naturalWidth) x.drawImage(m, q.left - box.left, q.top - box.top, q.width, q.height); } }
      return (i.pic = { c, w: i.w + pad * 2, h: i.h + pad * 2 });
    } catch (e) { return null; }
  }
  /** the edge of it that faces the light, as a thin bright line */
  function rim(i, lx, ly) {
    const d = Math.round(Math.atan2(ly, lx) / (TAU / 16)), p = picture(i); if (!p) return null; if (i.rim && i.rimD === d) return i.rim; const c = document.createElement('canvas'); c.width = p.c.width; c.height = p.c.height; const x = c.getContext('2d'), a = d * TAU / 16, k = 4.4; x.drawImage(p.c, 0, 0); x.drawImage(p.c, 0, 0); x.globalCompositeOperation = 'destination-out'; for (let n = 0; n < 3; n++) x.drawImage(p.c, -Math.cos(a) * k, -Math.sin(a) * k); x.globalCompositeOperation = 'source-in'; x.fillStyle = rgba(A.tone(A.MINT, 0.35), 1); x.fillRect(0, 0, c.width, c.height); i.rim = c; i.rimD = d; return c;
  }
  const moved = (i) => i.held || Math.abs(i.ox.x) > 0.25 || Math.abs(i.oy.x) > 0.25 || Math.abs(i.rot.x) > 0.006 || Math.abs(i.sc.x) > 0.006;

  // ------------------------------------------------------------------ one stage
  function create(o) {
    const st = { icons: [], T: 0, dt: 0.016, r: C.rng(o.seed), low: !!o.low, calm: !!o.calm, K: null, crack: { grow: 0, open: 0, light: 0, bulge: 0, seal: null }, parts: [], fx: [], X: null, speck: null, under: [], over: [], stop: 0, buzz: o.buzz || (() => {}), warm: 1 };
    let L = (st.L = measure(st)), cv = document.createElement('canvas'), g = cv.getContext('2d'), dpr = 0; cv.id = 'breachFx'; cv.setAttribute('aria-hidden', 'true'); const home = $('home'); home.append(cv);
    let patch = null, px = null; const D3 = root.EyesDepth ? EyesDepth.stage(() => (o.gentle() ? 'gentle' : 'on')) : null;
    const E = (st.E = { x: L.hx, y: L.hy, k: 1, rot: 0, sx: 1, sy: 1, m: 0, gx: 0, gy: 0, tx: 0, ty: 0, track: null, up: 0, low: 0, blink: 0, blinkAt: 1.4, pupil: 1, tp: 1, glow: 1, tg: 1, tup: 0, tlow: 0, sq: new Spring(0, 17, 0.30), on: false });
    function size() { const cap = st.low ? 1.15 : o.lite() > 1 ? 1.1 : o.lite() ? 1.4 : 1.75, d = Math.min(root.devicePixelRatio || 1, cap); if (cv.width !== Math.round(L.W * d) || cv.height !== Math.round(L.H * d)) { cv.width = Math.round(L.W * d); cv.height = Math.round(L.H * d); } dpr = d; }
    size();
    st.measure = () => { L = st.L = measure(st); size(); return L; };
    st.free = (x, y, r, core) => free(L, x, y, r, core);
    st.max = () => (st.low || o.lite() > 1 ? 26 : o.lite() ? 60 : 110);

    // ---------------------------------------------------------------- small makers
    st.spark = (x, y, n, p = {}) => { const m = st.max(); if (st.low) n = Math.ceil(n * 0.4); while (n-- > 0 && st.parts.length < m) { const a = p.a != null ? p.a + (st.r() - 0.5) * (p.fan || 1) : st.r() * TAU, v = (p.v || 160) * st.r.in(0.35, 1); st.parts.push({ k: p.k || 'spark', x: x + (st.r() - 0.5) * (p.box || 4), y: y + (st.r() - 0.5) * (p.box || 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (p.up || 0), g: p.g == null ? 420 : p.g, r: st.r.in(0.6, 1.2) * (p.r || 2), c: p.c || A.WHITE, life: 0, max: st.r.in(0.6, 1.1) * (p.life || 0.6), rot: st.r() * TAU, vr: st.r.in(-7, 7), drag: p.drag || 0.985 }); } };
    st.add = (f) => { f.t = 0; if (st.fx.length > 16) st.fx.shift(); st.fx.push(f); return f; };
    st.kick = (i, vx, vy, vr = 0, vs = 0) => { if (!i || i.star) return; i.ox.v += vx; i.oy.v += vy; i.rot.v += vr; i.sc.v += vs; };
    /** weight coming down at x: the dock gives, most of all right there */
    st.press = (x, p) => { for (const i of L.dock) { const d = Math.abs(i.x - x), k = Math.exp(-d * d / 9000); if (k > 0.04) st.kick(i, (i.x - x) * 0.35 * p * k, 330 * p * k, (i.x - x) * 0.018 * p * k, -2.2 * p * k); } };
    st.hitEye = (ux, uy, k, c) => { if (D3) D3.hit(E, ux, uy, k, c); };
    st.pause = (s) => { if (!st.calm) st.stop = Math.max(st.stop, s); };
    
    st.nearest = (x, y, dir, not) => { let b = null, bd = 1e9; for (const i of st.icons) { if (i === not || (dir && (i.x - x) * dir < 22)) continue; const d = Math.hypot(i.x - x, (i.y - y) * 0.8); if (d < bd) { bd = d; b = i; } } return b; };

    // ---------------------------------------------------------------- time
    st.step = (dt, run) => {
      let q = dt; if (st.stop > 0) { const u = Math.min(st.stop, dt); st.stop -= u; q = dt - u * 0.94; } st.dt = q; st.T += q; run(q);
      // his face
      E.blinkAt -= q; if (E.blinkAt < 0) { E.blinkAt = st.r.in(1.8, 4.2); E.blinkT = 0; } if (E.blinkT != null) { E.blinkT += dt; const u = E.blinkT / 0.17; E.blink = u >= 1 ? 0 : Math.sin(Math.PI * u); if (u >= 1) E.blinkT = null; }
      if (E.track) { const p = typeof E.track === 'function' ? E.track() : E.track; if (p) { const dx = p.x - E.x, dy = p.y - E.y, d = Math.max(70, Math.hypot(dx, dy)); E.tx = clamp(dx / d, -1, 1); E.ty = clamp(dy / d, -1, 1); } }
      const f = 1 - Math.exp(-q * 13), s = 1 - Math.exp(-q * 10); E.gx = mix(E.gx, E.tx, f); E.gy = mix(E.gy, E.ty, f); E.pupil = mix(E.pupil, E.tp, s); E.glow = mix(E.glow, E.tg, s); E.up = mix(E.up, E.tup, s); E.low = mix(E.low, E.tlow, s);
      for (const i of st.icons) if (!i.held) { i.ox.step(q); i.oy.step(q); i.rot.step(q); i.sc.step(q); }
      // he is a ball of light: squashed he is wide, stretched he is tall, and on the dock he keeps touching it
      E.sq.step(q); { const v = clamp(E.sq.x, -0.32, 0.38); E.sx = 1 + v * 0.72; E.sy = 1 - v; if (E.on) E.y = L.ground - L.size * E.k * E.sy; }
      if (D3) D3.step(E, Math.min(0.03, q));
      if (st.X && st.X.step) st.X.step(q);
      st.parts = st.parts.filter((p) => { p.life += q; if (p.life >= p.max) return false; const d = Math.pow(p.drag, q * 60); p.vx *= d; p.vy = p.vy * d + p.g * q; p.x += p.vx * q; p.y += p.vy * q; p.rot += p.vr * q; if (p.g > 0 && p.y > L.ground && p.vy > 0) { p.y = L.ground; p.vy *= -0.35; p.vx *= 0.6; } return true; });
      st.fx = st.fx.filter((f) => (f.t += q) < f.d);
    };

    // ---------------------------------------------------------------- one picture
    const K = () => st.K, lightAt = () => (st.K ? st.crack.light : 0);
    function litFor(x, y) { const k = st.K; if (!k) return null; const dx = k.x - x, dy = k.y - y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d, k: lightAt() * (0.35 + st.crack.open * 0.65) * clamp(1.5 - d / (Math.max(L.W, 360) * 0.95)), c: A.MINT }; }
    st.litFor = litFor;
    function cover(i) {      // a copy of what is behind the icon, so that only its picture is seen
      const m = 3, X = i.x - i.w / 2 - m, Y = i.y - i.h / 2 - m, w = i.w + m * 2, h = i.h + m * 2, d = dpr; if (!patch) { patch = document.createElement('canvas'); px = patch.getContext('2d'); } const pw = Math.ceil(w * d), ph = Math.ceil(h * d); if (patch.width < pw || patch.height < ph) { patch.width = Math.max(patch.width, pw); patch.height = Math.max(patch.height, ph); }
      px.setTransform(1, 0, 0, 1, 0, 0); px.globalCompositeOperation = 'source-over'; px.clearRect(0, 0, patch.width, patch.height); px.setTransform(d, 0, 0, d, -X * d, -Y * d); backdrop(px, X, Y, w, h, i.dock);
      px.setTransform(d, 0, 0, d, 0, 0); px.globalCompositeOperation = 'destination-in'; px.shadowColor = '#000'; px.fillStyle = '#000'; px.beginPath(); if (px.roundRect) px.roundRect(1.5, 1.5, w - 3, h - 3, i.w * 0.3); else px.rect(1.5, 1.5, w - 3, h - 3); px.shadowBlur = 2 * d; px.fill(); px.shadowBlur = 0; g.drawImage(patch, 0, 0, pw, ph, X, Y, w, h);
    }
    let bg = null;
    function backdrop(c, X, Y, w, h, dock) {
      const gw = document.getElementById('glassWorld'), root_ = document.documentElement;
      if (gw && root_.dataset.glass === 'on' && gw.width) { c.fillStyle = '#070d18'; c.fillRect(X, Y, w, h); const kx = gw.width / L.W, ky = gw.height / L.H; c.drawImage(gw, X * kx, Y * ky, w * kx, h * ky, X, Y, w, h); }
      else { // Classic: the same two soft gradients its style sheet paints
        const skin = root_.dataset.skin || 'original', rgb = (getComputedStyle(root_).getPropertyValue('--eye-rgb') || '111, 193, 202').trim(), key = skin + rgb + L.W + 'x' + L.H; if (!bg || bg.key !== key) { const el = (rx, ry, y, stops) => { const G = c.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([o, q]) => G.addColorStop(o, q)); return { rx, ry, y, G }; }, far = Math.SQRT2, T = { ember: ['#211207', '#150c05', '#0f0904'], frost: ['#0f181e', '#0a1013', '#070b0e'], nebula: ['#110821', '#0b0515', '#08040f'], gloop: ['#09201a', '#061411', '#050e0c'] }[skin]; bg = { key, l: T ? [el(0.5 * L.W * far, 0.51 * L.H * far, 0.49, [[0, T[0]], [0.64, T[1]], [1, T[2]]])] : [el(1.2 * L.W, 0.9 * L.H, 0.46, [[0, '#101317'], [0.52, '#0a0c0e'], [1, '#060708']]), el(0.62 * L.W, 0.40 * L.H, 0.49, [[0, `rgba(${rgb}, 0.055)`], [0.72, `rgba(${rgb}, 0)`]])] }; }
        c.save(); c.beginPath(); c.rect(X, Y, w, h); c.clip(); for (const q of bg.l) { c.save(); c.translate(L.W / 2, L.H * q.y); c.scale(q.rx, q.ry); c.fillStyle = q.G; c.fillRect(-4, -4, 8, 8); c.restore(); } c.restore();
      }
      const wc = document.getElementById('world'); if (wc && wc.width) { const kx = wc.width / L.W, ky = wc.height / L.H; c.drawImage(wc, X * kx, Y * ky, w * kx, h * ky, X, Y, w, h); }
      if (dock && root_.dataset.glass === 'on') { const gd = parseFloat(root_.style.getPropertyValue('--gd')) || 0; c.fillStyle = `rgba(5,10,18,${0.14 + 0.34 * gd})`; c.fillRect(X, Y, w, h); }
    }
    function drawIcon(i) { const p = picture(i); if (!p) return; const s = 1 + i.sc.x; g.save(); g.translate(i.x + i.ox.x, i.y + i.oy.x); g.rotate(i.rot.x); g.scale(s * (1 + Math.max(-0.2, -i.sc.x) * 0.5), s); g.drawImage(p.c, -p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
    function starStone(i) { g.save(); g.translate(i.x + i.ox.x, i.y + i.oy.x); g.rotate(i.rot.x + st.T * 0.2); g.globalCompositeOperation = 'lighter'; A.glow(g, 0, 0, i.R * 1.7, A.MOON, 0.4); g.fillStyle = rgba(A.tone(A.MOON, 0.4), 0.95); A.star(g, 0, 0, i.R * 0.8, 0, 5, 0.52); g.restore(); }
    st.starStone = starStone;
    function shadow(x, r, h) { const n = 1 / (1 + Math.max(0, h) / (r * 1.5)); g.save(); g.translate(x, L.ground + 2); g.scale(1, 0.2); const G = g.createRadialGradient(0, 0, 0, 0, 0, r * (1.5 - 0.4 * n)); G.addColorStop(0, `rgba(0,0,0,${0.62 * n})`); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(-r * 2, -r * 2, r * 4, r * 4); g.restore(); }
    /** Called once at the end of the launcher's own frame. wc: its canvas. paintEye(ctx, extra): him, by the usual painter. */
    st.render = (wc, paintEye) => {
      size(); const T = st.T, c = st.crack, k = st.K, X = st.X; const S = { t: T, open: c.open, grow: c.grow, light: c.light * st.warm, low: st.low, px: k ? clamp((E.x - k.x) / L.W, -1, 1) * -1 : 0, py: k ? clamp((E.y - k.y) / L.H, -1, 1) * -1 : 0 };
      // under the icons
      if (k) { A.beyond(wc, k, S); if (X && X.inside && X.draw) { wc.save(); A.lips(wc, k, Math.max(0.02, c.open)); wc.clip(); X.draw(wc, X); wc.restore(); } A.edges(wc, k, S); if (c.bulge > 0.01) { wc.save(); wc.globalCompositeOperation = 'lighter'; A.glow(wc, k.x, k.y, 26 + 60 * c.bulge, A.WHITE, 0.5 * c.bulge); wc.strokeStyle = rgba(A.MINT, 0.5 * c.bulge); wc.lineWidth = 1; for (const q of [0.5, 0.8, 1.15]) { A.oval(wc, k.x, k.y, 60 * q * c.bulge + 4, 52 * q * c.bulge + 4); wc.stroke(); } wc.restore(); } }
      // over them
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const i of st.icons) if (moved(i) && picture(i)) { cover(i); i.out = true; } else i.out = false;
      for (const i of st.icons) if (i.out && !i.eaten) drawIcon(i);
      if (k && S.light > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const reach = k.len * (1.25 + c.open * 0.9); for (const i of st.icons) { const dx = k.x - i.x, dy = k.y - i.y, d = Math.hypot(dx, dy); if (d > reach || i.eaten) continue; const m = rim(i, dx, dy); if (!m) continue; const p = i.pic; g.globalAlpha = clamp(1.25 * (1 - d / reach) * S.light * (0.55 + 0.45 * c.open) * (0.92 + 0.08 * Math.sin(T * 17 + i.x))); g.save(); g.translate(i.x + i.ox.x, i.y + i.oy.x); g.rotate(i.rot.x); g.scale(1 + i.sc.x, 1 + i.sc.x); g.drawImage(m, -p.w / 2, -p.h / 2, p.w, p.h); g.restore(); } g.restore(); }
      for (const q of st.under) q(g, T);
      if (D3) D3.begin(); if (D3 && k && S.light > 0.05) { D3.glow(k.x, k.y, k.len * 0.6, A.MINT, 0.62 * S.light); D3.glow(k.x + 16, k.y + 12, k.len * 0.35, A.ROSE, 0.45 * S.light * c.open); }
      if (E.k < 0.95 && E.k > 0.1 && E.m > 0.5) shadow(E.x, L.size * E.k * 0.9, L.ground - E.y - L.size * E.k); if (X && !X.inside && X.shadow) shadow(X.x, X.R * 1.05, Math.max(0, L.ground - X.y - X.R));
      if (X && !X.inside && X.draw && !X.front) X.draw(g, X);
      for (const f of st.fx) if (f.back) paintFx(f);
      if (X && X.lamp && D3) D3.glow(X.x, X.y, X.R, X.lamp, 0.4); if (st.speck && D3) D3.glow(st.speck.x, st.speck.y, 20, st.speck.c, 0.7);
      // him
      const lit = D3 && D3.on ? D3.feel(E, { x: E.x, y: E.y, R: L.size * E.k, rot: E.rot }, { gain: 0.8 }) : null; paintEye(g, lit);
      if (X && !X.inside && X.draw && X.front) { X.draw(g, X); for (const i of st.icons) if (i.held && i.pic) { g.save(); g.globalAlpha = 0.72; drawIcon(i); g.restore(); } }
      if (st.speck) { const q = st.speck; g.save(); g.globalCompositeOperation = 'lighter'; A.glow(g, q.x, q.y, 26 * q.s, q.c, 0.9); g.fillStyle = '#fffef4'; A.star(g, q.x, q.y, 8.5 * q.s, T * 2); g.restore(); }
      for (const p of st.parts) paintPart(p); for (const f of st.fx) if (!f.back) paintFx(f);
      for (const q of st.over) q(g, T);
    };
    function paintPart(p) { const a = 1 - smooth(p.life / p.max); g.save(); if (p.k === 'dust') { g.globalAlpha = a * 0.4; A.glow(g, p.x, p.y, p.r * (1.5 + p.life * 5), p.c, 0.7); } else { g.globalCompositeOperation = 'lighter'; if (p.k === 'spark') { g.strokeStyle = rgba(p.c, a); g.lineWidth = p.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.lineTo(p.x, p.y); g.stroke(); } else if (p.k === 'star') { g.fillStyle = rgba(p.c, a); A.star(g, p.x, p.y, p.r * 2.2, p.rot); } else if (p.k === 'glass') { g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.abs(Math.cos(p.life * 9 + p.rot)) + 0.15); g.fillStyle = rgba(p.c, a * 0.85); g.beginPath(); g.moveTo(0, -p.r * 1.7); g.lineTo(p.r, p.r); g.lineTo(-p.r, p.r * 0.5); g.closePath(); g.fill(); } } g.restore(); }
    function paintFx(f) { const u = clamp(f.t / f.d); g.save(); if (f.k === 'bang') P.bang(g, f.x, f.y, f.R, u, f.c); else if (f.k === 'shock') A.shock(g, f.x, f.y, f.R, u, f.c, f.flat); else if (f.k === 'pop') { g.globalCompositeOperation = 'lighter'; A.glow(g, f.x, f.y, f.R * (0.5 + u * 0.6), f.c, (1 - u) * (f.a || 0.8)); } else if (f.draw) f.draw(g, u, f); g.restore(); }

    st.dispose = () => { cv.remove(); cv.width = cv.height = 0; for (const c of [patch]) if (c) c.width = c.height = 0; for (const i of st.icons) { i.pic = i.rim = i.el = i.src = null; } st.icons = []; st.parts = []; st.fx = []; st.under = []; st.over = []; patch = bg = null; };
    st.canvas = cv; return st;
  }
  root.EyesBreachStage = { create, measure, free };
})(window);
