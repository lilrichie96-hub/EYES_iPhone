/* EYES 8.2 · Through the Glass: land. A dimension that has ground says how high it is at every x, z, and what colour it is
   there; this file turns that into one mesh, finest close to the glass. Nothing here runs per frame except the marks. */
'use strict';
(function (root) {
  const D = 4, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
  const fb = (x, z) => vn(x, z) * 0.55 + vn(x * 2.1 + 7, z * 2.1) * 0.28 + vn(x * 4.3, z * 4.3 + 3) * 0.17;
  /** A soft hill (or, with h below 0, a hollow). */
  const bump = (x, z, cx, cz, rx, rz, h) => { const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2; return d >= 1 ? 0 : h * (1 - d) * (1 - d) * (1 + 2 * d) / 1; };
  /** A crater of radius r: a bowl, a rim, and a little thrown out all round. */
  const crater = (x, z, cx, cz, r) => { const d = Math.hypot(x - cx, z - cz) / r; if (d > 1.7) return 0; return r * (d < 1 ? -0.34 * (1 - d * d) + 0.13 : 0.13 * (1.7 - d) * (1.7 - d) / 0.49); };
  /** Level places in otherwise uneven country: [x, z, radius, how softly it joins, height]. */
  const level = (h, pads) => (x, z) => { let y = h(x, z); for (const p of pads) { const d = Math.hypot(x - p[0], z - p[1]); if (d < p[2] + p[3]) { const k = 1 - sm(p[2], p[2] + p[3], d); y += (p[4] - y) * k; } } return y; };
  function mesh(B, ground, colour, o = {}) {
    const NZ = (o.rows || 84) + 14, NX = o.cols || 56, w0 = 2.1, w1 = o.far || 100, X = (u) => 0.36 * u + 0.62 * u * u * u, P = [];
    for (let j = 0; j <= NZ; j++) { const w = w0 * Math.pow(w1 / w0, j / NZ), z = w - D, row = []; for (let i = 0; i <= NX; i++) { const jx = (h2(i * 3 + 1, j) - 0.5) * 0.5, u = clamp((i + (i && i < NX ? jx : 0)) / NX * 2 - 1, -1, 1), x = w * X(u); row.push([x, ground(x, z), z]); } P.push(row); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], d = P[j + 1][i], x = (a[0] + c[0]) / 2, z = (a[2] + c[2]) / 2, y = (a[1] + b[1] + c[1] + d[1]) / 4, slope = Math.hypot((b[1] - a[1]) / (b[0] - a[0] || 1), (d[1] - a[1]) / (d[2] - a[2] || 1)); const [col, m] = colour(x, z, y, slope, h2(i, j)); if ((i + j) & 1) { B.tri(a, b, c, col, m); B.tri(a, c, d, col, m); } else { B.tri(a, b, d, col, m); B.tri(b, c, d, col, m); } }
    return new Float32Array(B.d);
  }
  /** The same land with nothing blocky about it: each corner carries which way the ground really faces, and the shader does the rest. */
  function smooth(ground, o = {}) {
    const NZ = (o.rows || 70), NX = o.cols || 44, w0 = 2.1, w1 = o.far || 100, X = (u) => 0.36 * u + 0.62 * u * u * u, P = [], d = new Float32Array(NZ * NX * 54); let k = 0;
    for (let j = 0; j <= NZ; j++) { const w = w0 * Math.pow(w1 / w0, j / NZ), z = w - D, e = 0.03 + w * 0.012, row = []; for (let i = 0; i <= NX; i++) { const x = w * X(i / NX * 2 - 1), y = ground(x, z); row.push([x, y, z, ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)]); } P.push(row); }
    const put = (p) => { for (let q = 0; q < 6; q++) d[k++] = p[q]; k += 3; };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], e = P[j + 1][i]; put(a); put(b); put(c); put(a); put(c); put(e); }
    return d;
  }
  root.EyesGlassLand = { smooth, vn, fb, h2, sm, bump, crater, level, mesh };
})(typeof window === 'undefined' ? globalThis : window);
