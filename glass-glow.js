/* EYES 8.3 experiment · Through the Glass: Glow.

   Five of the places are painted now instead of built: dark, soft, few things, and light that mostly comes from him.
   Each painting is made here, once, from numbers (nothing is downloaded and nothing is stored), and made twice: how it
   looks in the dark, and what his light brings out of it. The engine mixes the two by how near he is, and draws him behind
   the ones that stand in front of him.

   What he does in these places has not been touched. The floors he lands on, the bridge, the stones in the pond, the fish
   and all the stories still come from glass-dims*.js; this file only changes what is around them, and adds Simple, a place
   with almost nothing in it. Take this file out of index.html and the 8.2 places come back as they were. */
'use strict';
(function (root) {
  const Dims = root.EyesGlassDims, LIST = Dims.list, { S, day, rng, mix, mix3, clamp, ease, TAU, NEON, lookFrom } = Dims.kit, Land = root.EyesGlassLand, { fb, sm, level } = Land;

  // ================================================================ paint
  const rgba = (c, a) => 'rgba(' + c.map((v) => Math.round(clamp(v) * 255)).join(',') + ',' + a.toFixed(3) + ')';
  const dot = (x, px, py, r, c, a, sy = 1) => { x.save(); x.translate(px, py); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); for (let i = 0; i <= 6; i++) { const u = i / 6; g.addColorStop(u, rgba(c, a * Math.pow(1 - u, 2.2))); } x.fillStyle = g; x.fillRect(-r, -r, 2 * r, 2 * r); x.restore(); };
  const glow = (x, px, py, r, c, a, sy) => { x.globalCompositeOperation = 'lighter'; dot(x, px, py, r, c, a, sy); x.globalCompositeOperation = 'source-over'; };
  /** Fades a painting out towards an edge, so nothing ends in a line. */
  const fade = (x, w, h, x0, y0, x1, y1) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; };
  /** Out of focus, for what is almost touching the glass. */
  const soften = (x, r) => { const c = x.canvas, k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.filter = 'blur(' + (c.width * r).toFixed(1) + 'px)'; x.drawImage(k, 0, 0); x.restore(); k.width = k.height = 1; };
  /** Something that grows: tapering, wandering, forking. Returns where the ends are. */
  function bough(R, x0, y0, a0, len, w0, depth, o = {}) {
    const segs = [], tips = [];
    (function grow(px, py, a, L, w, d) {
      const n = Math.max(6, Math.round(L / (o.step || 0.16))), pts = [[px, py, w]]; let q = a, bend = (R() - 0.5) * 0.1;
      for (let i = 1; i <= n; i++) { const u = i / n; if (R() < 0.22) bend = (R() - 0.5) * (o.wander || 0.34); q += bend * 0.6 + (o.pull || 0) * Math.sin(-Math.PI / 2 - q) * 0.1; px += Math.cos(q) * L / n; py += Math.sin(q) * L / n; const ww = w * (1 - u * (d ? 0.62 : 0.92)); if (o.box && (px < o.box[0] || px > o.box[1] || py < o.box[2])) { pts.push([px, py, ww * 0.1]); break; } pts.push([px, py, ww]); if (d > 0 && i > 1 && u > (d === depth ? o.bare || 0.25 : 0) && R() < (o.fork || 0.4)) grow(px, py, q + (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.75), L * (0.32 + R() * 0.36), ww * 0.62, d - 1); if (d < 2 && R() < 0.55) tips.push([px, py, d]); }
      segs.push(pts); tips.push([px, py, d]);
    })(x0, y0, a0, len, w0, depth); return { segs, tips };
  }
  function wood(x, b, col, edge, side = 1, ew = 0.12) {
    for (const p of b.segs) {
      const L = [], Q = []; p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, ny = (c[0] - a[0]) / l, w = q[2] / 2; L.push([q[0] + nx * w, q[1] + ny * w]); Q.push([q[0] - nx * w, q[1] - ny * w]); });
      if (col) { x.fillStyle = col; x.beginPath(); L.concat(Q.slice().reverse()).forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fill(); }
      if (edge) { x.strokeStyle = edge; x.lineWidth = Math.max(0.012, p[0][2] * ew); x.beginPath(); (side > 0 ? L : Q).forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); }
    }
  }
  /** Five-petalled flowers, drawn a few times big and then only copied. */
  function flowers(R, c0, c1, heart, n = 7) {
    return Array.from({ length: n }, () => { const c = document.createElement('canvas'); c.width = c.height = 72; const x = c.getContext('2d'); x.translate(36, 36); x.rotate(R() * TAU); x.scale(1, 0.5 + R() * 0.5); const r = 33;
      for (let i = 0; i < 5; i++) { x.save(); x.rotate(i / 5 * TAU); const g = x.createLinearGradient(0, 0, r, 0); g.addColorStop(0, rgba(c1, 1)); g.addColorStop(1, rgba(c0, 1)); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * 0.25, -r * 0.62, r * 0.95, -r * 0.55, r * 0.92, -r * 0.08); x.lineTo(r * 0.84, 0); x.lineTo(r * 0.92, r * 0.08); x.bezierCurveTo(r * 0.95, r * 0.55, r * 0.25, r * 0.62, 0, 0); x.fill(); x.restore(); }
      if (heart) { x.fillStyle = rgba(heart, 1); x.beginPath(); x.arc(0, 0, r * 0.16, 0, TAU); x.fill(); } return c; });
  }
  const stamp = (x, img, px, py, r, a) => { x.globalAlpha = a; x.drawImage(img, px - r, py - r, 2 * r, 2 * r); x.globalAlpha = 1; };

  // ---- things that can be painted for more than one place
  /** A tree in flower. c: what colour its light is. */
  const blossom = (seed, o = {}) => (d, l, w, h) => {
    const R = rng(seed), c = o.c || [0.95, 0.42, 0.64], b = bough(R, w * (o.at || 0.55), h * 1.01, -Math.PI / 2 + (o.lean || 0), h * 0.60, h * 0.050, 4, { fork: 0.40, wander: 0.42, step: h / 34, bare: 0.30, box: [w * 0.05, w * 0.95, h * 0.05] }), inside = (q) => q[0] > w * 0.07 && q[0] < w * 0.93 && q[1] > h * 0.06;
    wood(d, b, rgba(mix3([0.055, 0.035, 0.09], c, 0.10), 1)); wood(l, b, null, rgba(mix3(c, [1, 0.8, 0.6], 0.25), 0.55), o.side || 1);
    const D1 = flowers(R, mix3([0.10, 0.06, 0.17], c, 0.30), mix3([0.07, 0.04, 0.13], c, 0.20), null), L1 = flowers(R, c, mix3(c, [1, 0.95, 0.9], 0.5), [1, 0.95, 0.75]), u = h / 100;
    for (const t of b.tips) { if (!inside(t) || t[1] > h * 0.80 || fb(t[0] / h * 8.5 + seed, t[1] / h * 8.5) < (o.thin || 0.47)) continue; glow(l, t[0], t[1], u * (3.6 + R() * 3), c, 0.16);
      for (let i = 0; i < 4; i++) { const px = t[0] + (R() - 0.5) * u * 5.4, py = t[1] + (R() - 0.5) * u * 4.8, r = u * (0.75 + R() * 0.85), k = Math.floor(R() * 7), a = 0.45 + 0.55 * R(); stamp(d, D1[k], px, py, r, 0.95); stamp(l, L1[k], px, py, r, a); } }
  };
  /** A strip of grass, a few of the blades ending in light. */
  const grass = (seed, o = {}) => (d, l, w, h) => {
    const R = rng(seed), c = o.c || [0.75, 0.42, 0.72], tip = o.tip || [1, 0.78, 0.82], n = o.n || 210, c0 = o.dark || [0.045, 0.03, 0.075];
    const g = d.createLinearGradient(0, h * 0.70, 0, h); g.addColorStop(0, rgba(c0, 0)); g.addColorStop(1, rgba(c0, 0.9)); d.fillStyle = g; d.fillRect(0, h * 0.7, w, h * 0.3);
    for (let i = 0; i < n; i++) { const px = R() * w, e = Math.sin(Math.PI * px / w), py = h * (0.99 - 0.12 * R() * R()), H = h * (0.18 + 0.62 * R() * R()) * (0.35 + 0.65 * e), k = (R() - 0.5) * H * 0.7, near = R(); const blade = (x, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + k * 0.15, py - H * 0.6, px + k, py - H); x.stroke(); };
      blade(d, rgba(mix3(c0, c, 0.10 + 0.10 * near), 1), h * (0.014 + 0.012 * near)); blade(l, rgba(c, 0.10 + 0.30 * near), h * 0.012); if (R() < (o.lights == null ? 0.13 : o.lights)) { glow(l, px + k, py - H, h * 0.13, tip, 0.42); l.fillStyle = rgba(mix3(tip, [1, 1, 1], 0.5), 1); l.beginPath(); l.arc(px + k, py - H, h * 0.014, 0, TAU); l.fill(); } }
    for (const x of [d, l]) { fade(x, w, h, w * 0.14, 0, 0, 0); fade(x, w, h, w * 0.86, 0, w, 0); }
  };
  /** Fog with no edges: it only ever looks like depth. */
  const mist = (seed) => (d, l, w, h) => { const W2 = 96, H2 = 40, k = document.createElement('canvas'); k.width = W2; k.height = H2; const q = k.getContext('2d'), I = q.createImageData(W2, H2); for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { const u = i / W2, v = j / H2, n = fb(u * 3.2 + seed + fb(u * 3, v * 3 + seed), v * 2.6 + seed * 3), p = (j * W2 + i) * 4; I.data[p] = I.data[p + 1] = I.data[p + 2] = 255; I.data[p + 3] = 255 * sm(0.22, 0.75, n) * Math.pow(Math.sin(Math.PI * v), 1.5) * sm(0, 0.25, u) * sm(1, 0.75, u); } q.putImageData(I, 0, 0); l.imageSmoothingQuality = 'high'; l.drawImage(k, 0, 0, w, h); void d; };
  /** Far country: a soft edge against the light, fading downwards into it. */
  const ridge = (seed, col, rim, o = {}) => (d, l, w, h) => { const y = (x) => h * (0.62 - (o.amp || 0.9) * (fb(x / w * (o.f || 5) + seed, seed) - 0.30) * (0.35 + 0.65 * Math.sin(Math.PI * x / w))), n = 160; const path = (x) => { x.beginPath(); for (let i = 0; i <= n; i++) { const px = i / n * w; if (i) x.lineTo(px, y(px)); else x.moveTo(px, y(px)); } }; path(d); d.lineTo(w, h); d.lineTo(0, h); const g = d.createLinearGradient(0, h * 0.15, 0, h); g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.55, rgba(col, 0.92)); g.addColorStop(1, rgba(col, 0)); d.fillStyle = g; d.fill(); for (const [lw, a] of [[0.05, 0.10], [0.018, 0.22], [0.006, 0.6]]) { path(l); l.strokeStyle = rgba(rim, a); l.lineWidth = h * lw; l.stroke(); } for (const x of [d, l]) { fade(x, w, h, w * 0.12, 0, 0, 0); fade(x, w, h, w * 0.88, 0, w, 0); } };
  const boulders = (seed, col, rim) => (d, l, w, h) => { const R = rng(seed); for (let i = 0; i < 5; i++) { const px = w * (0.18 + 0.64 * R()), r = h * (0.22 + 0.5 * R()) * (i ? 0.7 : 1), ph = R() * 6, P = (x) => { x.beginPath(); for (let k = 0; k <= 30; k++) { const a = Math.PI + k / 30 * Math.PI, q = r * (1 + 0.12 * Math.sin(a * 3 + ph) + 0.06 * Math.sin(a * 7 + ph * 2)); const X = px + Math.cos(a) * q * 1.25, Y = h * 0.98 + Math.sin(a) * q; if (k) x.lineTo(X, Y); else x.moveTo(X, Y); } }; const g = d.createLinearGradient(px - r, h - r, px + r * 0.7, h); g.addColorStop(0, rgba(mix3(col, rim, 0.12), 1)); g.addColorStop(1, rgba(col, 1)); P(d); d.fillStyle = g; d.fill(); l.save(); P(l); l.clip(); dot(l, px - r * 0.7, h - r * 0.8, r * 1.5, rim, 0.45); l.restore(); } fade(d, w, h, 0, h * 0.86, 0, h); fade(l, w, h, 0, h * 0.8, 0, h); };

  // ================================================================ sky, shared: deep colour, slow cloud, a pool of light where the world is
  const CLOUD = `
vec3 deep(vec2 p,float y,vec3 a,vec3 b,float t){vec3 c=mix(uLow,uMid,smoothstep(.16,.52,y));c=mix(c,uTop,smoothstep(.44,.98,y));c=mix(c,uTop*.55,smoothstep(.24,.02,y));
 vec2 q=vec2(fbm(p*vec2(1.7,2.1)+vec2(t*.9,1.)),fbm(p*vec2(1.9,2.4)+vec2(4.,-t)));float n=fbm(p*vec2(2.1,2.7)+q*1.5+vec2(-t,t*.4)),m=fbm(p*vec2(3.1,3.6)-q*1.2+7.);
 c+=a*smoothstep(.38,.82,n)*.34*smoothstep(1.02,.45,y)*smoothstep(.02,.30,y);c+=b*smoothstep(.42,.86,m)*.26*smoothstep(1.05,.5,y)*smoothstep(.12,.42,y);c*=.82+.30*smoothstep(.25,.7,m);return c;}
float star(vec2 p,float k,float th){vec2 g=p*k,id=floor(g);float h=h21(id);vec2 o=(vec2(h21(id+3.),h21(id+5.))-.5)*.6;float d=length(fract(g)-.5-o);return step(th,h)*exp(-d*d*70.)*(.55+.45*sin(uT*(.6+h*2.)+h*40.));}
`;

  // ================================================================ how a place becomes a painting of itself
  function repaint(id, o) {
    const def = Dims.get(id), make = def.make; Object.assign(def, o.def); const { hide, shapes = {}, drop = [], ground } = o;
    def.make = function (K0) {
      const at = {}, K = Object.create(K0, { mesh: { value: (n, f) => (n === 'land' && ground !== false ? n : drop.includes(n) ? n : K0.mesh(n, shapes[n] ? () => shapes[n](f) : f)) }, land: { value: (ny) => { const y = K0.land(ny); at.y = y; return y; } } }); let D = null;
      for (const f of ['set', 'put']) Object.defineProperty(K, f, { value: (n, ...a) => { const p = K0[f](n, ...a); at[n] = p; if (hide && hide.test(n)) p.hide = true; if (o.floors && o.floors.test(n)) p.soft = 3; if (o.smooth && o.smooth.test(n)) p.soft = 2; return p; } });
      D = make.call(this, K); if (D.ground && ground !== false) K0.mesh('land', () => Land.smooth(D.ground, o.fine || {})); const lay = D.lay, G = { K: K0, D, at, y: (x, z) => at.y + D.ground(x, z), add: (a, x, z, w, q = {}) => K0.sprite(a, x, (q.y != null ? q.y : G.y(x, z)) - (q.sink == null ? 0.03 * w : q.sink), z, w, q) };
      o.paint(K0, G); D.lay = function () { lay.call(D); o.lay(G, K0); }; if (o.life) o.life(D, G); return D;
    };
  }
  root.EyesGlassGlow = { repaint, rgba, dot, glow, fade, bough, wood, flowers, stamp, blossom, grass, mist, ridge, boulders, soften, CLOUD };
})(typeof window === 'undefined' ? globalThis : window);
