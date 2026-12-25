/* EYES 9.0 · BREACH, the Strays: what an Eye would be if it were made of missing light.

   An Eye is a round body, a light inside it, and a pattern that looks at you. A Stray is the hole that leaves: a small eclipse.
   None of them has eyes or a face. What they attend to is a bead of light that slides round the rim of the dark to that side
   (like the diamond on a real eclipse), and what they feel is the phase: a thin even ring is calm, a crescent underneath is
   pleased, a crescent on top is cross, a ring blown wide is surprise. Four ways to be a hole:
     mote      a new moon with a moth's veils          scrapper  a broken iris, walking on its own blades
     gloop     a pupil that spilled                    wraith    a total eclipse, and the aurora it drags behind it
   Threads are gathered into a few long paths painted with one gradient, so hundreds of them cost a handful of strokes. */
'use strict';
(function (root) {
  const A = root.EyesBreachArt; if (!A) return;
  const TAU = Math.PI * 2, { sin, cos, max, min, abs } = Math, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k, smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const rgba = A.rgba, tone = A.tone, rnd = (i) => { const s = sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (a, t, s) => sin(a * 3 + s + t * 0.7) * 0.5 + sin(a * 5 - s * 2 - t * 1.1) * 0.3 + sin(a * 9 + s * 3 + t * 0.5) * 0.2;
  const FROST = [150, 214, 255], EMBER = [255, 112, 84], ROSE = [255, 92, 168], VIOLET = [168, 122, 255], SILVER = [226, 232, 255], SEA = [92, 240, 214], GOLD = [255, 214, 130];
  const begin = (g, P) => { g.save(); g.translate(P.x, P.y + P.R); g.globalAlpha *= P.a == null ? 1 : clamp(P.a); g.rotate((P.rot || 0) + (P.tilt || 0) * (P.dir || 1)); g.scale(P.R * (P.sx || 1), P.R * (P.sy || 1)); g.translate(0, -1); };
  const fade = (g, x, y, r0, r1, stops) => { const G = g.createRadialGradient(x, y, r0, x, y, r1); for (const [o, c, a] of stops) G.addColorStop(o, rgba(c, a)); return G; };
  const lit = (g, f) => { g.save(); g.globalCompositeOperation = 'lighter'; f(); g.restore(); };
  /** where it is attending, as an angle on the rim, and how much */
  const heed = (P) => { const l = P.look || { x: 0, y: 0 }; return { a: Math.atan2(l.y, l.x || 1e-6), k: clamp(Math.hypot(l.x, l.y) * 1.4) }; };

  /** Light combed outward from a rim: n threads from r0, reaching about `reach`, leaning by `curl`. */
  function corona(g, x, y, r0, reach, n, t, s, c, a, w, curl, bias) {
    g.beginPath(); for (let i = 0; i < n; i++) { const q = i / n * TAU + (rnd(i + s) - 0.5) * 0.09, m = 0.5 + 0.5 * noise(q, t, s), b = bias ? bias(q) : 1, L = reach * (0.16 + 0.84 * m * m) * (0.45 + 0.75 * rnd(i * 3 + s)) * b; if (L < 0.01) continue; const e = q + curl * (0.6 + rnd(i * 7)) * L + 0.05 * sin(t * 1.3 + i), h = q + curl * 0.2 * L; g.moveTo(x + cos(q) * r0, y + sin(q) * r0); g.quadraticCurveTo(x + cos(h) * (r0 + L * 0.55), y + sin(h) * (r0 + L * 0.55), x + cos(e) * (r0 + L), y + sin(e) * (r0 + L)); }
    g.strokeStyle = fade(g, x, y, r0 * 0.96, r0 + reach, [[0, tone(c, 0.5), a], [0.22, c, a * 0.62], [0.6, c, a * 0.20], [1, c, 0]]); g.lineWidth = w; g.stroke();
  }
  /** The hole. r: its size. phase -1 cross (light above) … 0 even … 1 pleased (light below). power: how bright its rim is */
  function hole(g, x, y, r, P, c, c2, power = 1) {
    const h = heed(P), w = P.wide || 0, lid = clamp(P.lid || 0), ph = P.phase != null ? P.phase : (P.happy ? 0.9 * P.happy : 0) - (P.brow > 0 ? P.brow * 0.8 : 0), k = power * (1 - 0.8 * lid) * (1 + 0.3 * w), R = r * (1 + 0.10 * w), t = P.t;
    g.fillStyle = fade(g, x, y, R * 0.7, R * 1.5, [[0, [2, 1, 8], 0.96], [0.36, [2, 1, 8], 0.66], [1, [2, 1, 8], 0]]); A.oval(g, x, y, R * 1.5, R * 1.5); g.fill();      // it dims what is behind it
    lit(g, () => { A.glow(g, x, y, R * 2.5, c, 0.30 * k); A.glow(g, x - r * 0.05, y, R * 1.62, c2, 0.36 * k); });
    A.oval(g, x, y, R, R); g.fillStyle = '#010006'; g.fill();
    // light that got too close: thin arcs bent round the inside of the rim
    g.save(); g.clip(); lit(g, () => { for (let i = 0; i < 7; i++) { const a = i * 1.7 + t * (0.25 + i * 0.05) * (i % 2 ? 1 : -1), q = R * (0.93 - i * 0.055); g.strokeStyle = rgba(i % 2 ? c2 : c, 0.34 * k * (1 - i / 8)); g.lineWidth = r * 0.016; g.beginPath(); g.ellipse(x, y, q, q * (1 - 0.02 * i), a, 0, 1.5 + 0.5 * sin(t + i)); g.stroke(); } const G = fade(g, x + cos(h.a) * R * 0.75 * h.k, y + sin(h.a) * R * 0.75 * h.k, 0, R * 0.95, [[0, c, (P.thin ? 0.09 : 0.20) * k * h.k], [1, c, 0]]); g.fillStyle = G; g.fillRect(x - R, y - R, R * 2, R * 2); }); g.restore();
    // the ring, split a little into its colours, as light is when it bends
    lit(g, () => { const seg = 60, thin = P.thin || 0.05; for (const [d, col, a, th] of [[1.022, c2, 0.62, thin * 1.5], [0.994, c, 0.80, thin], [1.0, [255, 255, 255], 0.95, thin * 0.36]]) { g.beginPath(); for (let j = 0; j <= seg; j++) { const q = j / seg * TAU, v = clamp(1 + ph * sin(q) * 2.1 + 0.18 * noise(q, t * 1.4, 2), 0.05, 3), e = R * d + r * th * v * (1 + w * 0.7); g[j ? 'lineTo' : 'moveTo'](x + cos(q) * e, y + sin(q) * e); } for (let j = seg; j >= 0; j--) { const q = j / seg * TAU, v = clamp(1 + ph * sin(q) * 2.1, 0.05, 3), e = R * d - r * th * 0.35 * v; g.lineTo(x + cos(q) * e, y + sin(q) * e); } g.closePath(); g.fillStyle = rgba(col, a * k * (1 - 0.65 * lid)); g.fill(); }
      if (h.k > 0.05 && lid < 0.9) { const bx = x + cos(h.a) * R, by = y + sin(h.a) * R, s = r * (0.34 + 0.16 * w) * h.k * k; A.glow(g, bx, by, s * (P.thin ? 1.7 : 3.4), c, 0.75); A.glow(g, bx, by, s * 1.3, [255, 255, 255], 1); g.fillStyle = 'rgba(255,255,255,.95)'; g.save(); g.translate(bx, by); g.rotate(h.a); A.oval(g, 0, 0, s * 0.16, s * 0.52); g.fill(); g.globalAlpha *= 0.55; for (const [l, q] of [[s * 1.25, s * 0.035], [s * 0.035, s * 1.7]]) { A.oval(g, 0, 0, l, q); g.fill(); } g.restore(); } });
  }
  /** a wing or a veil: threads from a root, fanned between two edges. f(u, v) → point; u along, v across */
  function veil(g, f, n, m, stroke, w, fill) {
    if (fill) { g.beginPath(); for (let i = 0; i <= m; i++) { const p = f(i / m, 0); g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } for (let j = 1; j <= n; j += 2) { const p = f(1, j / n); g.lineTo(p[0], p[1]); } for (let i = m; i >= 0; i--) { const p = f(i / m, 1); g.lineTo(p[0], p[1]); } g.closePath(); g.fillStyle = fill; g.fill(); }
    g.beginPath(); for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const p = f(i / m, j / n); g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } g.strokeStyle = stroke; g.lineWidth = w; g.stroke();
  }

  // ------------------------------------------------------------------ MOTE: a new moon the size of a thumbnail, and its veils
  function mote(g, P) {
    begin(g, P); const t = P.t, d = P.dir || 1, beat = sin(t * 7) * 0.5 + sin(t * 14) * 0.12, ear = P.ear || 0, bob = sin(t * 2.6) * 0.05; g.translate(0, bob); g.lineCap = 'round';
    lit(g, () => {
      // ribbons it trails, always a little late
      for (let k = 0; k < 5; k++) { const s = (k - 2) * 0.13, G = g.createLinearGradient(0, 0, -d * 2.3, 0.9); G.addColorStop(0, rgba(FROST, 0.75)); G.addColorStop(0.5, rgba(VIOLET, 0.30)); G.addColorStop(1, rgba(ROSE, 0)); g.strokeStyle = G; g.lineWidth = k === 2 ? 0.045 : 0.022; g.beginPath(); for (let i = 0; i <= 16; i++) { const u = i / 16; g.lineTo(-d * (0.15 + u * (1.8 + 0.3 * sin(k))), 0.18 + s * (1 + u * 2.6) + u * 0.62 + sin(t * 3.4 - u * 4.6 + k * 0.7) * 0.20 * u); } g.stroke(); }
      // two pairs of wings: nothing but fibres, like an iris that was combed open
      for (const s of [-1, 1]) for (const [ln, a0, a1, op] of [[1.95, -0.92 - 0.34 * beat - ear * 0.3, 0.02 - 0.12 * beat, 1], [1.18, 0.30 + 0.20 * beat, 1.12 + 0.12 * beat, 0.8]]) { const f = (u, v) => { const a = mix(a0, a1, v), L = ln * (0.60 + 0.40 * sin(Math.PI * clamp(v * 0.9 + 0.10))) * (1 + 0.03 * sin(v * 26 + t * 3)), r = 0.30 + u * L, b = a + (u * u) * 0.34 * (v - 0.75) + 0.03 * sin(t * 4 + u * 5); return [s * cos(b) * r * (0.92 + 0.08 * beat), sin(b) * r - 0.05]; };
        veil(g, f, 34, 7, fade(g, 0, 0, 0.25, 0.3 + ln, [[0, tone(FROST, 0.7), 0.62 * op], [0.4, FROST, 0.34 * op], [0.78, VIOLET, 0.34 * op], [1, ROSE, 0.62 * op]]), 0.011, fade(g, 0, 0, 0.3, 0.3 + ln, [[0, FROST, 0.17 * op], [0.6, VIOLET, 0.07 * op], [1, ROSE, 0.20 * op]]));
        g.beginPath(); for (let j = 0; j <= 34; j++) { const p = f(1, j / 34); g[j ? 'lineTo' : 'moveTo'](p[0], p[1]); } g.strokeStyle = rgba(tone(ROSE, 0.55), 0.70 * op); g.lineWidth = 0.022; g.stroke(); for (const v of [0.24, 0.5, 0.76]) { const p = f(0.72, v); A.glow(g, p[0], p[1], 0.17, FROST, 0.55 * op); } }
      for (const s of [-1, 1]) { g.strokeStyle = rgba(FROST, 0.9); g.lineWidth = 0.022; g.beginPath(); g.moveTo(s * 0.12, -0.36); g.quadraticCurveTo(s * 0.20, -0.95, s * (0.62 + ear * 0.3), -1.18 + 0.06 * sin(t * 3 + s)); g.stroke(); A.glow(g, s * (0.62 + ear * 0.3), -1.18 + 0.06 * sin(t * 3 + s), 0.16, [255, 255, 255], 0.9); }
      corona(g, 0, 0, 0.42, 0.55, 70, t, 3, FROST, 0.6, 0.014, 0.5);
    });
    hole(g, 0, 0, 0.42, P, FROST, VIOLET, 1); if (P.speck > 0.01) lit(g, () => { const c = P.speckC || GOLD; A.glow(g, 0, 0.02, 0.85 * P.speck, c, 0.9); g.fillStyle = '#fffdf0'; A.star(g, 0, 0.02, 0.25 * P.speck, t * 1.2); corona(g, 0, 0.02, 0.04, 0.36 * P.speck, 36, t * 2, 9, c, 0.8, 0.012, 1.2); }); g.restore();
  }

  // ------------------------------------------------------------------ SCRAPPER: an iris that shattered and got up anyway
  /** one blade: smoked glass, lit along its cutting edge. From the origin, out along +x, hooking over. */
  function blade(g, L, w, hook, c, a, t, i) {
    const p = () => { g.beginPath(); g.moveTo(0, -w * 0.30); g.bezierCurveTo(L * 0.22, -w * 1.25, L * 0.72, -w * 1.05, L, hook); g.bezierCurveTo(L * 0.76, -w * 0.12, L * 0.42, w * 0.46, 0, w * 0.40); g.closePath(); }; p(); let G = g.createLinearGradient(0, -w, L * 0.5, w); G.addColorStop(0, rgba([92, 74, 128], 0.90 * a)); G.addColorStop(0.45, rgba([24, 16, 44], 0.92 * a)); G.addColorStop(1, rgba([10, 5, 22], 0.94 * a)); g.fillStyle = G; g.fill();
    g.save(); p(); g.clip(); lit(g, () => { g.beginPath(); for (let k = 0; k < 13; k++) { const v = k / 12; g.moveTo(0, mix(-w * 0.3, w * 0.4, v)); g.bezierCurveTo(L * 0.22, mix(-w * 1.2, w * 0.45, v), L * 0.72, mix(-w, w * 0.0, v), L, hook); } G = g.createLinearGradient(0, 0, L, 0); G.addColorStop(0, rgba(tone(c, 0.35), 0.85 * a)); G.addColorStop(0.35, rgba(c, 0.42 * a)); G.addColorStop(1, rgba(VIOLET, 0.16 * a)); g.strokeStyle = G; g.lineWidth = 0.012; g.stroke(); A.glow(g, 0, 0, L * 0.62, c, 0.50 * a); }); g.restore();
    lit(g, () => { G = g.createLinearGradient(0, 0, L, 0); G.addColorStop(0, rgba(c, 0.35 * a)); G.addColorStop(0.6, rgba(tone(c, 0.45), 0.9 * a)); G.addColorStop(1, rgba([255, 255, 255], a)); g.strokeStyle = G; g.lineWidth = 0.028; g.beginPath(); g.moveTo(0, -w * 0.30); g.bezierCurveTo(L * 0.22, -w * 1.25, L * 0.72, -w * 1.05, L, hook); g.stroke(); g.strokeStyle = rgba(SILVER, 0.30 * a); g.lineWidth = 0.012; g.beginPath(); g.moveTo(L, hook); g.bezierCurveTo(L * 0.76, -w * 0.12, L * 0.42, w * 0.46, 0, w * 0.40); g.stroke(); A.glow(g, L, hook, 0.13, [255, 255, 255], 0.75 * a * (0.7 + 0.3 * sin(t * 5 + i))); });
  }
  function scrapper(g, P) {
    begin(g, P); g.scale(P.dir || 1, 1); const t = P.t, w = P.walk || 0, run = P.run == null ? 1 : P.run, arm = P.arm || 0, open = P.claw == null ? 0.3 : P.claw, sp = P.splay || 0, bob = abs(sin(w)) * 0.05 * run + sin(t * 2.2) * 0.02, spin = P.spin || 0, cy = -0.10 - bob, Q = Object.assign({}, P, { look: P.look ? { x: P.look.x * (P.dir || 1), y: P.look.y } : null }); g.lineCap = 'round';
    lit(g, () => { A.glow(g, 0, cy, 1.7, EMBER, 0.24); corona(g, 0, cy, 0.50, 1.15, 110, t, 5, EMBER, 0.42, 0.012, 0.9); });
    const at = (a, r, turn, f) => { g.save(); g.translate(cos(a) * r, cy + sin(a) * r); g.rotate(a + turn); f(); g.restore(); };
    // what is left of the iris: sickles swept back off it, no two alike, with a gap where some are gone
    for (const [a, L, w, h, lean, c, k] of [[-2.92, 1.02, 0.15, 0.30, 0.30, ROSE, 0.7], [-2.60, 1.46, 0.19, 0.44, 0.42, EMBER, 1], [-2.22, 1.70, 0.21, 0.52, 0.10, EMBER, 1], [-1.86, 1.16, 0.15, 0.34, -0.18, ROSE, 0.85], [-1.50, 1.34, 0.17, 0.40, -0.46, EMBER, 1], [-0.86, 0.74, 0.12, 0.20, -0.62, ROSE, 0.8]]) at(a + 0.04 * sin(t * 1.5 + a * 5) + spin, 0.47 + 0.05 * open, lean - 0.10 * open + 0.03 * sin(t * 2.3 + a), () => { g.scale(1, -1); blade(g, L * (1 + 0.03 * sin(t * 2.1 + a * 3)), w, h, c, k, t, a); });
    // splinters that never landed
    for (let i = 0; i < 7; i++) { const q = -2.3 + i * 0.42 + 0.12 * sin(t * 0.8 + i), d = 1.02 + 0.34 * rnd(i) + 0.05 * sin(t * 1.7 + i * 2); at(q, d, 1.1 + 0.6 * sin(t * 0.6 + i), () => { g.beginPath(); g.moveTo(-0.13, 0); g.lineTo(0.02, -0.05); g.lineTo(0.16, 0.01); g.lineTo(0.0, 0.045); g.closePath(); g.fillStyle = 'rgba(22,12,40,.95)'; g.fill(); lit(g, () => { g.strokeStyle = rgba(i % 2 ? ROSE : tone(EMBER, 0.3), 0.9); g.lineWidth = 0.014; g.stroke(); }); }); }
    // it walks on four that are left: up from the hip, a bright joint, then straight down to a point
    const foot = 1.0; for (const [x, ph, far] of [[-0.62, 2.5, 1], [0.44, 3.7, 1], [-0.92, 0, 0], [0.76, 1.2, 0]]) { const st = sin(w + ph) * run, up = max(0, cos(w + ph)) * run * 0.24, hx = x * 0.42, hy = cy + 0.34, fx = x * (1.12 + sp * 0.6) + st * 0.20, fy = foot - up, kx = mix(hx, fx, 0.62) + Math.sign(x) * 0.20, ky = mix(hy, fy, 0.22) - 0.22 - up * 0.5, al = far ? 0.62 : 1; for (const [x0, y0, x1, y1, w0] of [[hx, hy, kx, ky, 0.11], [kx, ky, fx, fy, 0.13]]) { g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0)); if (x < 0) g.scale(1, -1); blade(g, Math.hypot(x1 - x0, y1 - y0), w0, 0, x0 === hx ? ROSE : EMBER, al, t, x); g.restore(); } lit(g, () => { A.glow(g, kx, ky, 0.20, EMBER, 0.9 * al); A.glow(g, kx, ky, 0.07, [255, 255, 255], al); }); }
    hole(g, 0, cy, 0.50, Q, EMBER, ROSE, 1.05);
    // the ring came apart in three places and is held there out of spite
    for (const [a, l, o] of [[-2.35, 0.62, 0.15], [0.62, 0.50, 0.11], [2.25, 0.40, 0.17]]) { const q = a + 0.10 * sin(t * 0.9 + a), d = 0.50 + o + 0.02 * sin(t * 3 + a); lit(g, () => { for (const [wd, c, al] of [[0.085, EMBER, 0.45], [0.030, [255, 230, 210], 1]]) { g.strokeStyle = rgba(c, al); g.lineWidth = wd; g.lineCap = 'butt'; g.beginPath(); g.arc(0, cy, d, q, q + l); g.stroke(); } }); }
    // the big hook: two blades that shut on each other
    if (!P.lost) { const a = mix(0.36, -0.98, arm) + (P.flail ? sin(t * 26) * 0.3 : 0); at(a, 0.50, 0, () => hook(g, open, t, P.wrist || 0)); } else at(0.36, 0.52, 0, () => lit(g, () => { A.glow(g, 0, 0, 0.3, EMBER, 1); }));
    lit(g, () => { for (let i = 0; i < 9; i++) { const u = (t * 0.32 + rnd(i)) % 1, a = rnd(i + 20) * TAU + t * 0.4, r = 0.6 + u * 1.1; g.fillStyle = rgba(i % 2 ? ROSE : EMBER, 0.9 * (1 - u)); A.star(g, cos(a) * r, cy + sin(a) * r - u * 0.3, 0.05 * (1 - u * 0.6), t * 2 + i, 3, 0.5); } }); g.restore();
  }
  function hook(g, o, t, wrist) { lit(g, () => { const G = g.createLinearGradient(0, 0, 0.5, 0); G.addColorStop(0, rgba(EMBER, 0.95)); G.addColorStop(1, rgba(tone(EMBER, 0.5), 0.95)); g.strokeStyle = G; for (const q of [-0.05, 0, 0.05]) { g.lineWidth = q ? 0.02 : 0.05; g.beginPath(); g.moveTo(-0.02, q); g.quadraticCurveTo(0.24, q + 0.10 * sin(t * 4), 0.48, q * 0.4); g.stroke(); } }); g.translate(0.46, 0); g.rotate(wrist); g.save(); g.rotate(-0.20 - 0.62 * o); blade(g, 1.46, 0.27, 0.62, EMBER, 1, t, 1); g.restore(); g.save(); g.scale(1, -1); g.rotate(-0.12 - 0.50 * o); blade(g, 1.10, 0.21, 0.46, ROSE, 1, t, 2); g.restore(); lit(g, () => { A.glow(g, 0, 0, 0.34, EMBER, 0.95); A.glow(g, 0, 0, 0.12, [255, 255, 255], 1); }); }
  /** the hook on its own: it gets left behind in the door */
  function claw(g, o, P, s = 1) { g.save(); g.scale(s, s); g.translate(-0.5, 0); hook(g, o, P.t || 0, P.wrist || 0); g.restore(); }

  // ------------------------------------------------------------------ GLOOP: a pupil that spilled
  function film(g, x, y, t, a) { const S = [[255, 92, 168], [255, 190, 110], [120, 255, 190], [92, 190, 255], [168, 122, 255]]; if (!g.createConicGradient) { const G = g.createLinearGradient(x - 60, y - 60, x + 60, y + 60); S.forEach((c, i) => G.addColorStop(i / 4, rgba(c, a))); return G; } const G = g.createConicGradient(t * 0.5, x, y); for (let i = 0; i <= 10; i++) G.addColorStop(i / 10, rgba(S[i % 5], a * (0.55 + 0.45 * abs(sin(i * 1.7))))); return G; }
  function gloop(g, P) {
    const a = P.p, b = P.q, t = P.t, f = P.face || a, wob = P.wob == null ? 1 : P.wob, r = f.r, h = heed(P), all = b ? [a, b] : [a], path = () => A.gloopPath(g, a, b, wob, t); g.save(); g.globalAlpha *= P.a == null ? 1 : P.a; g.lineJoin = g.lineCap = 'round';
    lit(g, () => { for (const c of all) { A.glow(g, c.x, c.y, c.r * 2.1, VIOLET, 0.26); A.glow(g, c.x + c.r * 0.5, c.y + c.r * 0.4, c.r * 1.5, SEA, 0.16); } });
    path(); g.fillStyle = P.clear ? 'rgba(3,2,14,.50)' : 'rgba(3,2,12,.93)'; g.fill(); g.save(); path(); g.clip();
    // oil on the dark: thin bands of colour that follow the edge inward and break up
    lit(g, () => { for (let k = 0; k < 7; k++) { const q = 1 - k * 0.085; g.save(); if (b) { path(); g.strokeStyle = film(g, f.x, f.y, t * (k % 2 ? 1 : -1) + k, 0.42 * (1 - k / 7)); g.lineWidth = r * (0.10 + k * 0.17); g.globalAlpha *= 0.34; g.stroke(); } else { g.translate(a.x, a.y); g.scale(q, q); g.rotate(sin(t * 0.6 + k) * 0.10); g.translate(-a.x, -a.y); path(); g.strokeStyle = film(g, a.x, a.y, t * (k % 2 ? 1 : -1) + k, 0.62 * (1 - k / 7)); g.lineWidth = r * 0.055; g.stroke(); } g.restore(); }
      for (const c of all) for (let i = 0; i < 10; i++) { const q = i * 2.4 + t * 0.3, d = c.r * 0.8 * Math.sqrt(rnd(i + 3)); g.fillStyle = rgba(SILVER, 0.25 + 0.6 * abs(sin(t * 1.5 + i))); A.star(g, c.x + cos(q) * d, c.y + sin(q) * d, c.r * (0.016 + 0.02 * rnd(i)), i); }
      // what it is thinking about: rings running out from there, as if something had just been dropped in
      const fx = f.x + (h.k ? cos(h.a) * r * 0.34 * h.k : 0), fy = f.y + (h.k ? sin(h.a) * r * 0.30 * h.k : 0), hap = P.happy || 0, wide = P.wide || 0; for (let i = 0; i < 5; i++) { const u = ((t * (0.45 + wide) + i / 5) % 1), R = r * (0.10 + u * 0.72); g.strokeStyle = rgba(i % 2 ? SEA : SILVER, 0.75 * (1 - u) * (1 - (P.lid || 0))); g.lineWidth = r * 0.032 * (1 - u * 0.6); A.oval(g, fx, fy, R, R * mix(0.62, 0.86, wide)); g.stroke(); } A.glow(g, fx, fy, r * (0.42 + 0.3 * wide + 0.2 * hap), SEA, 0.75); A.glow(g, fx, fy, r * 0.16, [255, 255, 255], 1); }); g.restore();
    lit(g, () => { path(); g.strokeStyle = film(g, f.x, f.y, -t, 0.55); g.lineWidth = r * 0.13; g.stroke(); path(); g.strokeStyle = film(g, f.x, f.y, -t * 1.2 + 1, 1); g.lineWidth = r * 0.045; g.stroke(); path(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = r * 0.012; g.stroke(); for (const c of all) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = c.r * 0.055; g.beginPath(); g.arc(c.x, c.y, c.r * 0.82, -2.45, -1.95); g.stroke(); g.beginPath(); g.arc(c.x, c.y, c.r * 0.82, -1.78, -1.72); g.stroke(); } });
    // drops that will not stay
    for (let i = 0; i < 5; i++) { const c = all[i % all.length], q = t * (0.7 + 0.1 * i) + i * TAU / 5, d = c.r * (1.32 + 0.12 * sin(t * 2 + i)), x = c.x + cos(q) * d, y = c.y - c.r * 0.1 + sin(q) * d * 0.72, s = c.r * (0.05 + 0.05 * rnd(i)); A.oval(g, x, y, s, s); g.fillStyle = '#030210'; g.fill(); lit(g, () => { g.strokeStyle = film(g, x, y, t + i, 1); g.lineWidth = s * 0.34; g.stroke(); }); } g.restore();
  }

  // ------------------------------------------------------------------ WRAITH: totality
  function wraith(g, P) {
    begin(g, P); const t = P.t, k = P.crown || 0, op = clamp(P.slit || 0), y0 = -0.18, R = 0.78; g.lineCap = 'round';
    lit(g, () => {
      A.glow(g, 0, y0, 2.9, VIOLET, 0.30); A.glow(g, 0.2, y0 - 0.1, 2.0, ROSE, 0.18);
      // the aurora it drags: three curtains, one behind another
      for (const [n, wd, len, c, a, s] of [[90, 1.75, 2.0, ROSE, 0.30, 1.7], [110, 1.35, 1.75, VIOLET, 0.46, 4.1], [80, 0.95, 1.5, FROST, 0.50, 0.4]]) { const f = (u, v) => { const q = v * 2 - 1, x = q * mix(0.72, wd, smooth(u)) + 0.16 * sin(q * 5 + t * 0.8 + u * 3 + s) * u, y = y0 + sqrt(max(0, 1 - q * q * 0.9)) * R * 0.9 + u * len * (0.72 + 0.28 * noise(q * 2, t * 0.6, s)); return [x, y]; }, G = g.createLinearGradient(0, y0 + 0.2, 0, y0 + 0.7 + len); G.addColorStop(0, rgba(tone(c, 0.35), a)); G.addColorStop(0.35, rgba(c, a * 0.62)); G.addColorStop(1, rgba(c, 0)); veil(g, f, n, 8, G, 0.0105); }
      // the crown: long streamers, the way they are on the day
      const st = (q) => { const v = pow(abs(cos(q * 3 + 0.4 * sin(t * 0.3))), 7); return 0.42 + 1.05 * v * (sin(q) < 0.35 ? 1 : 0.35) * (1 + k); }; corona(g, 0, y0, R, 1.55, 320, t * 0.5, 2, VIOLET, 0.60, 0.010, 0.16, st); corona(g, 0, y0, R, 1.10, 260, t * 0.6, 7, ROSE, 0.44, 0.009, -0.14, st); corona(g, 0, y0, R, 0.62, 260, t * 0.8, 4, SILVER, 0.62, 0.008, 0.10);
    });
    hole(g, 0, y0, R, Object.assign({ thin: 0.028 }, P), SILVER, VIOLET, 1.0);
    // a lid of light across the dark; it opens once
    lit(g, () => { const H = 0.42 * op, n = 26, a = 0.20 + 0.75 * op; if (op > 0.02) { g.save(); g.beginPath(); g.moveTo(-0.62, y0); g.quadraticCurveTo(0, y0 - H * 2, 0.62, y0); g.quadraticCurveTo(0, y0 + H * 2, -0.62, y0); g.clip(); A.glow(g, 0, y0, 0.75, GOLD, 0.85 * op); corona(g, 0, y0, 0.10, 0.46, 150, t, 6, GOLD, 0.9, 0.010, 0.9); for (let i = 0; i < 20; i++) { g.fillStyle = rgba([255, 255, 255], abs(sin(t * 2 + i)) * op); A.star(g, (rnd(i) - 0.5) * 1.1, y0 + (rnd(i + 9) - 0.5) * 0.7, 0.018, i); } g.restore(); } g.strokeStyle = fade(g, 0, y0, 0, 0.62, [[0, [255, 255, 255], a], [0.5, op > 0.1 ? GOLD : VIOLET, a * 0.7], [1, VIOLET, 0]]); g.lineWidth = 0.014 + 0.010 * op; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-0.62, y0); g.quadraticCurveTo(0, y0 + s * H * 2 + 0.04, 0.62, y0); g.stroke(); } void n; for (let i = 0; i < 14; i++) { const q = i * TAU / 14 + t * 0.10, d = R * (1.35 + 0.35 * sin(i * 2.7)); A.glow(g, cos(q) * d, y0 + sin(q) * d, 0.05, i % 3 ? SILVER : GOLD, 0.8 * abs(sin(t * 0.9 + i))); } }); g.restore();
  }
  const { sqrt, pow } = Math;
  /** A hand made of the same threads: they gather at the wrist, part into fingers, and end in small dark beads. curl 0 open … 1 shut */
  function hand(g, P, x, y, s, rot, curl, side) {
    const t = P.t; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s * (side || 1)); g.lineCap = 'round'; const F = [[-0.62, 1.15], [-0.26, 1.42], [0.08, 1.46], [0.42, 1.28], [1.10, 0.86]];
    lit(g, () => { A.glow(g, 0.2, 0, 1.4, VIOLET, 0.42); for (const [j, [a, L]] of F.entries()) { const ln = L * mix(1, 0.62, curl), b = a * mix(1, 0.55, curl) + curl * 0.75 * (j < 4 ? 1 : -1) + 0.04 * sin(t * 1.4 + j), ex = cos(b) * (0.36 + ln), ey = sin(b) * (0.36 + ln), mx = cos(a) * (0.42 + ln * 0.42), my = sin(a) * (0.42 + ln * 0.42), G = g.createLinearGradient(-1.5, 0, ex, ey); G.addColorStop(0, rgba(ROSE, 0)); G.addColorStop(0.35, rgba(VIOLET, 0.55)); G.addColorStop(0.8, rgba(FROST, 0.70)); G.addColorStop(1, rgba([255, 255, 255], 0.95)); g.strokeStyle = G; g.beginPath(); for (let i = 0; i < 17; i++) { const q = (i / 16 - 0.5) * 2, o = 0.13 * sin(t * 1.1 + i + j); g.moveTo(-1.6 - 0.3 * rnd(i), q * 0.55 + o); g.bezierCurveTo(-0.7, q * 0.16, mx * 0.2, my * 0.2 + q * 0.34, mx + -sin(a) * q * 0.13, my + cos(a) * q * 0.13); g.quadraticCurveTo(mix(mx, ex, 0.5) - sin(b) * q * 0.12, mix(my, ey, 0.5) + cos(b) * q * 0.12, ex, ey); } g.lineWidth = 0.013; g.stroke(); } });
    for (const [j, [a, L]] of F.entries()) { const ln = L * mix(1, 0.62, curl), b = a * mix(1, 0.55, curl) + curl * 0.75 * (j < 4 ? 1 : -1) + 0.04 * sin(t * 1.4 + j), ex = cos(b) * (0.36 + ln), ey = sin(b) * (0.36 + ln); lit(g, () => A.glow(g, ex, ey, 0.26, FROST, 0.8)); A.oval(g, ex, ey, 0.062, 0.062); g.fillStyle = '#020008'; g.fill(); lit(g, () => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 0.02; g.stroke(); }); }
    A.oval(g, 0.06, 0, 0.20, 0.20); g.fillStyle = '#020008'; g.fill(); lit(g, () => { g.strokeStyle = rgba(SILVER, 0.95); g.lineWidth = 0.028; g.stroke(); A.glow(g, 0.06, 0, 0.5, VIOLET, 0.6); }); g.restore();
  }

  Object.assign(A, { scrapper, mote, gloop, wraith, claw, hand, EMBER, FROST, VIOLET, SEA, GOLD, SILVER, ROSE2: ROSE, DRAW: { mote, scrapper, gloop, wraith } });
  root.EyesBreachBeasts = { hole, corona, veil, blade };
})(window);
