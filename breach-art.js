/* EYES 9.0 · BREACH, the tear in the glass, the light that comes through it, and what flies about. The Strays: breach-beasts.js.
   Drawn with paths on whatever canvas is handed over. No pictures, no state, no page.

   A Stray is drawn round (0,0) with its feet on y = +1 (Wraith and Mote float), one unit is its body's radius:
     { x, y, R, rot, sx, sy, dir (1 faces right), look:{x,y}, lid 0..1, wide 0..1, mouth -1..1, walk (radians), t,
       lit:{x,y,k,c} light from the tear, a (alpha) } and whatever is its own (claw, speck, hands…). */
'use strict';
(function (root) {
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k, smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a)})`, tone = (c, k) => (k < 0 ? c.map((v) => v * (1 + k)) : c.map((v) => mix(v, 255, k)));
  const MINT = [176, 255, 228], ROSE = [255, 158, 214], DEEP = [20, 11, 46], WHITE = [255, 255, 255];

  // a soft round glow, one small picture for each colour
  const glows = new Map();
  function glow(g, x, y, r, c, a) {
    if (a <= 0.004 || !(r > 0.5)) return; const key = (c[0] >> 3) + '.' + (c[1] >> 3) + '.' + (c[2] >> 3); let s = glows.get(key);
    if (!s) { s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), G = q.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, rgba(c, 1)); G.addColorStop(0.25, rgba(c, 0.55)); G.addColorStop(0.6, rgba(c, 0.13)); G.addColorStop(1, rgba(c, 0)); q.fillStyle = G; q.fillRect(0, 0, 64, 64); if (glows.size > 40) glows.clear(); glows.set(key, s); }
    const was = g.globalAlpha; g.globalAlpha = was * clamp(a); g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = was;
  }
  const oval = (g, x, y, rx, ry, rot) => { g.beginPath(); g.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), rot || 0, 0, TAU); };
  function star(g, x, y, r, rot = 0, n = 4, k = 0.34) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  /** Round shading for the path that is set now: lit from upper left, dark underneath, a thin bright edge toward the tear. */
  function skin(g, c, x, y, r, P, flat) {
    const G = g.createRadialGradient(x - r * 0.35, y - r * 0.55, r * 0.08, x, y, r * 1.25); G.addColorStop(0, rgba(tone(c, 0.34), 1)); G.addColorStop(0.42, rgba(c, 1)); G.addColorStop(1, rgba(tone(c, -0.55), 1)); g.fillStyle = G; g.fill();
    if (flat) return; const L = P && P.lit; if (L && L.k > 0.02) { const d = P.dir || 1, lx = L.x * d, ly = L.y; g.save(); g.clip(); g.globalCompositeOperation = 'lighter'; const E = g.createLinearGradient(x + lx * r, y + ly * r, x + lx * r * 0.25, y + ly * r * 0.25); E.addColorStop(0, rgba(L.c || MINT, 0.62 * L.k)); E.addColorStop(1, rgba(L.c || MINT, 0)); g.fillStyle = E; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); g.restore(); }
  }
  function begin(g, P) { g.save(); g.translate(P.x, P.y); g.globalAlpha *= P.a == null ? 1 : clamp(P.a); g.translate(0, P.R); g.rotate(P.rot || 0); g.scale(P.R * (P.dir || 1) * (P.sx || 1), P.R * (P.sy || 1)); g.translate(0, -1); }
  // ------------------------------------------------------------------ the outline of something that pours
  const JELLY = [120, 240, 214], COPPER = [255, 150, 104], MOON = [226, 232, 255];
  /** Between two places: a: {x,y,r} b: {x,y,r}, sag. Alone when b is missing. o: wobble, bubbles, face at a 0 … 1 b */
  function gloopPath(g, a, b, wob, t) {
    g.beginPath(); if (!b) { for (let i = 0; i <= 40; i++) { const q = i / 40 * TAU, s = Math.sin(q), r = a.r * (1 + 0.045 * wob * Math.sin(q * 3 + t * 6) + 0.03 * wob * Math.sin(q * 5 - t * 8)); g.lineTo(a.x + Math.cos(q) * r * (1.04 + 0.10 * Math.max(0, s)), a.y + (s > 0 ? Math.min(s * r, a.r * 0.86) : s * r)); } g.closePath(); return; }
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, nx = -uy, ny = ux, thin = clamp(1.25 - d / ((a.r + b.r) * 3.4), 0.24, 0.92) * Math.min(a.r, b.r), sag = Math.min(34, d * 0.10), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + sag + Math.sin(t * 5) * 2 * wob;
    const cap = (c, from) => { for (let i = 0; i <= 18; i++) { const q = from + i / 18 * Math.PI, r = c.r * (1 + 0.04 * wob * Math.sin(q * 4 + t * 7)); g.lineTo(c.x + Math.cos(q) * r, c.y + Math.sin(q) * r); } }, base = Math.atan2(uy, ux);
    const h = d * 0.27, ax = a.x + nx * a.r, ay = a.y + ny * a.r, bx = b.x - nx * b.r, by = b.y - ny * b.r;
    cap(a, base + Math.PI / 2); let X = mx - nx * thin, Y = my - ny * thin; g.bezierCurveTo(a.x - nx * a.r + ux * h, a.y - ny * a.r + uy * h, X - ux * h, Y - uy * h, X, Y); g.bezierCurveTo(X + ux * h, Y + uy * h, bx - ux * h, by - uy * h, bx, by);
    cap(b, base - Math.PI / 2); X = mx + nx * thin; Y = my + ny * thin; g.bezierCurveTo(b.x + nx * b.r - ux * h, b.y + ny * b.r - uy * h, X + ux * h, Y + uy * h, X, Y); g.bezierCurveTo(X - ux * h, Y - uy * h, ax + ux * h, ay + uy * h, ax, ay); g.closePath();
  }
  // ------------------------------------------------------------------ the tear
  /** where the jagged mouth is, as a path: open 0..1, along how much of the spine */
  function lips(g, K, open, inset = 0) { const o = open; g.beginPath(); K.spine.forEach((p, i) => { const w = Math.max(0, p.a * o - inset); g[i ? 'lineTo' : 'moveTo'](p.x - K.nx * w, p.y - K.ny * w); }); for (let i = K.spine.length - 1; i >= 0; i--) { const p = K.spine[i], w = Math.max(0, p.b * o - inset); g.lineTo(p.x + K.nx * w, p.y + K.ny * w); } g.closePath(); }
  /** The other side: deep, a little hazy, with a few stars and hills that move against you as he moves. */
  function beyond(g, K, S) {
    if (S.open <= 0.01) return; g.save(); lips(g, K, S.open); g.fillStyle = rgba(DEEP, 1); g.fill(); g.clip(); const R = K.len * 0.62, px = (S.px || 0) * 14, py = (S.py || 0) * 10, t = S.t;
    // a night with more in it than ours: haze low down, threads of light turning slowly, stars at three depths
    let G = g.createRadialGradient(K.x + px * 0.6, K.y + R * 0.75 + py * 0.6, 2, K.x + px * 0.6, K.y + R * 0.6 + py, R * 1.5); G.addColorStop(0, 'rgba(255,138,190,.85)'); G.addColorStop(0.22, 'rgba(158,78,214,.72)'); G.addColorStop(0.6, 'rgba(52,30,124,.62)'); G.addColorStop(1, 'rgba(12,7,34,0)'); g.fillStyle = G; g.fillRect(K.x - R * 2, K.y - R * 2, R * 4, R * 4);
    g.save(); g.globalCompositeOperation = 'lighter'; const cx = K.x + px * 0.5, cy = K.y - R * 0.15 + py * 0.5; g.beginPath(); for (let i = 0; i < (S.low ? 16 : 44); i++) { const q = i * 0.61 + t * 0.10, r0 = R * (0.10 + (i % 11) * 0.085), w = 0.9 + (i % 5) * 0.28; for (let j = 0; j <= 8; j++) { const v = q + j / 8 * w, r = r0 * (1 + j * 0.035); g[j ? 'lineTo' : 'moveTo'](cx + Math.cos(v) * r, cy + Math.sin(v) * r * 0.62); } } G = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.05); G.addColorStop(0, 'rgba(255,255,255,.85)'); G.addColorStop(0.25, rgba(MINT, 0.50)); G.addColorStop(0.6, rgba([150, 120, 255], 0.34)); G.addColorStop(1, 'rgba(120,80,255,0)'); g.strokeStyle = G; g.lineWidth = 0.9; g.stroke(); glow(g, cx, cy, R * 0.34, WHITE, 0.55); g.restore();
    g.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const d = 0.3 + (i % 3) * 0.45, x = K.x + Math.sin(i * 12.9) * R * 0.95 + px * d, y = K.y + Math.cos(i * 7.7) * R * 0.95 + py * d; g.globalAlpha = 0.3 + 0.65 * Math.abs(Math.sin(t * 1.6 + i)); star(g, x, y, 1 + (i % 3) * 1.1, i); } g.globalAlpha = 1;
    for (const [d, c, h] of [[0.7, 'rgba(58,28,116,.92)', 0.44], [1.3, 'rgba(20,10,52,.97)', 0.64]]) { g.fillStyle = c; g.beginPath(); g.moveTo(K.x - R * 1.6, K.y + R * 1.6); for (let i = 0; i <= 14; i++) { const x = K.x - R * 1.6 + i * R * 0.235; g.lineTo(x + px * d, K.y + R * h - Math.abs(Math.sin(i * 1.9 + d * 4)) * R * 0.22 + py * d); } g.lineTo(K.x + R * 1.7, K.y + R * 1.6); g.closePath(); g.fill(); }
    g.restore();
  }
  function trace(g, p, u) { const n = (p.length - 1) * clamp(u); if (n <= 0) return false; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) { if (i <= n) g.lineTo(p[i][0], p[i][1]); else { const k = n - (i - 1); if (k > 0) g.lineTo(mix(p[i - 1][0], p[i][0], k), mix(p[i - 1][1], p[i][1], k)); break; } } return true; }
  /** Edges of the glass and the hairlines. S: { grow 0..1.6, open, light 0..1, t, low } */
  function edges(g, K, S) {
    const L = clamp(S.light), o = S.open; if (S.grow <= 0) return; g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    if (!S.low) { g.globalCompositeOperation = 'lighter'; glow(g, K.x, K.y, K.len * (0.5 + o * 0.45), ROSE, 0.20 * L); glow(g, K.x, K.y, K.len * (0.95 + o * 0.5), MINT, 0.16 * L); }
    if (o > 0.02) { g.save(); lips(g, K, o); g.rect(K.x - 3000, K.y - 3000, 6000, 6000); g.clip('evenodd'); } for (const h of K.hairs) { const u = (S.grow - h.at) / 0.6; if (u <= 0) continue; g.globalCompositeOperation = 'source-over'; if (trace(g, h.p, u)) { g.strokeStyle = 'rgba(4,2,12,.55)'; g.lineWidth = 2.6; g.save(); g.translate(0.9, 1.1); g.stroke(); g.restore(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(MINT, 0.20 * L); g.lineWidth = 4.5; if (!S.low) g.stroke(); g.strokeStyle = rgba(tone(MINT, 0.4), 0.30 + 0.62 * L); g.lineWidth = 1.15; g.stroke(); } const r = u * 1.0; if (r < 1.25 && !S.low) { const i = Math.min(h.p.length - 1, Math.floor((h.p.length - 1) * clamp(r))); glow(g, h.p[i][0], h.p[i][1], 13, WHITE, 0.8 * (1.25 - r)); } } if (o > 0.02) g.restore();
    const m = clamp(S.grow / 0.55); g.globalCompositeOperation = 'source-over';
    if (o > 0.02) { // the thickness of the glass: a bright lip, a dark one behind it
      lips(g, K, o); g.strokeStyle = 'rgba(5,2,16,.8)'; g.lineWidth = 5; g.save(); g.translate(1.4, 1.8); g.stroke(); g.restore(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(ROSE, 0.42 * L); g.lineWidth = 7; if (!S.low) g.stroke(); g.strokeStyle = rgba(MINT, 0.75 + 0.25 * L); g.lineWidth = 2.1; g.stroke(); lips(g, K, o, 3.2); g.strokeStyle = rgba(WHITE, 0.38); g.lineWidth = 0.8; g.stroke();
    } else if (trace(g, K.spine.map((p) => [p.x, p.y]), m)) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(MINT, 0.34 * L); g.lineWidth = 6; if (!S.low) g.stroke(); g.strokeStyle = rgba(WHITE, 0.95 * Math.max(L, 0.35)); g.lineWidth = 1.7; g.stroke(); }
    g.restore();
  }

  // ------------------------------------------------------------------ rings that run out from a bang
  function shock(g, x, y, R, u, c, flat = 0.3) { const a = 1 - smooth(u); if (a <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(c, a * 0.8); g.lineWidth = Math.max(0.6, 5 * (1 - u)); oval(g, x, y, R * (0.15 + 0.85 * (1 - Math.pow(1 - u, 3))), R * flat * (0.15 + 0.85 * (1 - Math.pow(1 - u, 3)))); g.stroke(); g.restore(); }

  root.EyesBreachArt = { MINT, ROSE, WHITE, MOON, COPPER, JELLY, rgba, tone, glow, star, oval, skin, gloopPath, lips, beyond, edges, shock };
})(window);
