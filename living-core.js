/* EYES 8.6 · Living Interface, the part that knows nothing about Android, the page or the launcher.
   Springs, depth, the paths things take around a round body, and how a temperament colours them. Numbers in, numbers out,
   so the desktop companion and the iPhone version can use the same movement later. */
'use strict';
(function (root) {
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a || 1e-6)); return k * k * (3 - 2 * k); };
  const out3 = (k) => 1 - Math.pow(1 - clamp(k), 3);

  /** A damped spring. w: how quick (rad/s), z: 1 settles without overshoot, lower wobbles. Stable at any frame rate. */
  class Spring {
    constructor(x = 0, w = 24, z = 1) { this.x = this.to_ = x; this.v = 0; this.w = w; this.z = z; }
    to(t, w, z) { this.to_ = t; if (w) this.w = w; if (z) this.z = z; return this; }
    set(x) { this.x = this.to_ = x; this.v = 0; return this; }
    kick(v) { this.v += v; return this; }
    step(dt) { let n = Math.max(1, Math.ceil(dt * this.w / 0.18)); const h = dt / n; while (n--) { this.v += (this.w * this.w * (this.to_ - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } if (!this.busy) { this.x = this.to_; this.v = 0; } return this.x; }
    get busy() { return Math.abs(this.to_ - this.x) > 0.0015 * Math.max(1, Math.abs(this.to_)) || Math.abs(this.v) > 0.02 * Math.max(1, Math.abs(this.to_)); }
  }

  /** Something kept behind the body swings out round its edge and comes to rest beside it.
      u 0..1; (dx, dy) where it rests, from the centre; R the body's radius; reach: half the thing's own size;
      turn: how far round it travels. z > 0 is behind the body, z < 0 is nearer to you than the glass. */
  function swing(u, dx, dy, R, reach, turn) {
    u = clamp(u); const r1 = Math.hypot(dx, dy) || 1, a1 = Math.atan2(dy, dx), clear = Math.max(r1, R + reach) * 1.05, e = out3(u);
    const a = a1 + turn * Math.pow(1 - u, 1.6), r = u < 0.55 ? mix(R * 0.42, clear, out3(u / 0.55)) : mix(clear, r1, smooth(0.55, 1, u));
    const z = u < 0.5 ? mix(1.5, 0.12, u / 0.5) : -0.42 * Math.sin(Math.PI * clamp((u - 0.5) / 0.5)), k = 4 / (4 + z);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: u < 0.5 ? z : z - 1e-6, scale: k * mix(0.5, 1, e), dim: clamp(z * 0.62, 0, 0.85), lean: (1 - e) * 1.05 * (turn < 0 ? -1 : 1) };
  }
  /** Out of the pupil: far away inside him, then up to the glass. (dx, dy): from the pupil to the place it rests. */
  function pour(u, dx, dy, side) {
    u = clamp(u); const e = out3(u), z = 9 * Math.pow(1 - u, 2.5), k = 1 / (1 + z), s = Math.sin(Math.PI * smooth(0.12, 1, k)), n = Math.hypot(dx, dy) || 1, b = side * Math.min(34, n * 0.14) * s;
    const f = mix(k, e, 0.16); return { x: dx * f - (dy / n) * b, y: dy * f + (dx / n) * b, scale: k * (1 + 0.10 * Math.sin(Math.PI * smooth(0.55, 1, u))), alpha: smooth(0, 0.14, u), z };
  }
  /** A moon on a tilted orbit through its resting place h. phi 0..2pi, behind him for the first half. */
  function orbit(phi, hx, hy, wide) { const c = Math.cos(phi), s = Math.sin(phi), mx = -hy * wide, my = hx * wide; return { x: hx * c + mx * s, y: hy * c + my * s, z: s, scale: 1 / (1 + s * 0.26) }; }

  /** Temperament changes how something is expressed and never whether, or how soon, it works. */
  function manner(T, mood) {
    T = Object.assign({ curiosity: 0.5, shyness: 0.5, energy: 0.5, grump: 0.5, drama: 0.5 }, T); mood = mood || {}; const sure = clamp(1 - T.shyness * 0.7 - T.drama * 0.3);
    return { z: clamp(mix(0.80, 0.50, T.energy) + (sure > 0.6 ? 0.10 : 0), 0.45, 0.95),    // settling: lively ones wobble a little more, sure ones land once
      inspect: mix(0.55, 1, T.curiosity), lookW: mix(13, 22, sure), sleepy: (mood.sleepiness || 0) > 0.55, tease: T.drama * 0.6 + T.grump * 0.2 + T.energy * 0.3 > 0.62 };
  }

  /** Little silent sketches for coming home. Each returns { gx, gy, up (lids), pupil } at k 0..1 and knows its length. */
  const hold = (k, keys) => { let i = 0; while (i < keys.length - 2 && k >= keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], e = smooth(a[0], b[0], k); return { gx: mix(a[1], b[1], e), gy: mix(a[2], b[2], e), up: mix(a[3], b[3], e), pupil: mix(a[4], b[4], e) }; };
  const SKETCH = {
    wake: { s: 1.5, at: (k) => hold(k, [[0, 0, 0.25, 0.75, 0.9], [0.35, 0.05, 0.3, 0.82, 0.85], [0.44, 0, -0.1, -0.35, 1.45], [0.7, 0, 0, -0.2, 1.2], [1, 0, 0, 0, 1]]) },
    caught: { s: 1.7, at: (k) => hold(k, [[0, 0.8, 0.35, 0.1, 1.1], [0.32, 0.85, 0.4, 0.1, 1.15], [0.38, 0, 0, -0.35, 0.72], [0.62, 0, 0, -0.3, 0.75], [1, 0, 0, 0, 1]]) },
    innocent: { s: 2.4, at: (k) => hold(k, [[0, 0, 0, -0.2, 0.8], [0.14, -0.55, -0.65, 0, 1], [0.5, 0.5, -0.7, 0, 1], [0.62, 0.45, -0.6, 0.1, 1], [0.7, 0, 0, 0.05, 1], [1, 0, 0, 0, 1]]) },
    curious: { s: 1.5, at: (k, p) => hold(k, [[0, 0, 0, 0, 1], [0.18, p.x, p.y, -0.15, 1.2], [0.6, p.x, p.y, -0.1, 1.2], [1, 0, 0, 0, 1]]) }
  };
  const api = { clamp, mix, smooth, out3, Spring, swing, pour, orbit, manner, SKETCH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.EyesLivingCore = api;
})(typeof window === 'undefined' ? globalThis : window);
