/* EYES 8.7 · Contact with depth. Eye Contact draws its beams, sparks, balls and fireflies on flat layers around two Eyes. This file is what
   lets the Eyes know: whatever glows on the stage lights both of them from where it really is, a hit presses into the ball and
   rolls it back, and they stand on something. Looks only. It reads the picture that is already being drawn; it never touches
   rules, plans, messages, timing or what an Eye is. With 3D Eyes off, in Classic and with Motion off it does nothing at all. */
'use strict';
(function (root) {
  const Solid = root.EyesSolid; if (!Solid) return;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), N = 4;
  const fresh = () => ({ dent: 0, dv: 0, dir: [0, 0, 1], w: 0.6, rip: 0, ph: 0, yaw: 0, pit: 0, yv: 0, pv: 0, imp: 0, ix: 0, iy: 0, ic: [255, 255, 255], aura: [0, 0, 0] });
  /** one stage: {motion()} → 'on' | 'gentle' | 'off' */
  function stage(motion) {
    let cur = [], prev = [], live = false, mute = false, amp = 1; const bodies = new WeakMap();
    const of = (b) => { let d = bodies.get(b); if (!d) bodies.set(b, (d = fresh())); return d; };
    return {
      get on() { return live; }, get lights() { return prev; }, state: of,
      begin() { const m = motion(); live = m !== 'off' && Solid.on(); amp = m === 'gentle' ? 0.45 : 1; prev = cur; cur = []; mute = false; return live; },
      quiet(v) { mute = v; },
      // everything the stage paints as a glow passes here; neighbours melt into one lamp
      glow(x, y, r, c, a, own) {
        if (!live || mute || a < 0.02 || r < 1.5) return; const e = Math.min(1, a) * r; if (e < 0.35) return;
        for (const l of cur) if (l.own === own && Math.abs(l.x - x) + Math.abs(l.y - y) < 14 && (l.r > 60) === (r > 60)) { const s = l.e + e; for (let i = 0; i < 3; i++) l.c[i] = (l.c[i] * l.e + c[i] * e) / s; l.r = Math.max(l.r, r); l.a = 1 - (1 - l.a) * (1 - Math.min(0.95, a)); l.e = s; return; }
        if (cur.length < 48) cur.push({ x, y, r, c: [c[0], c[1], c[2]], a: Math.min(0.95, a), e, own });
      },
      // struck from direction (ux, uy) on the screen: k 0..1.5
      hit(b, ux, uy, k, c, light, side) {
        if (!live) return; const d = of(b), L = Math.hypot(ux, uy) || 1, s = side == null ? 0.72 + 0.06 * Math.min(1, k) : side; ux /= L; uy /= L;
        d.dir = [ux * s, uy * s, Math.sqrt(1 - s * s)]; d.w = 0.58 + 0.12 * clamp(k); d.dent = Math.max(d.dent, Math.min(0.35, 0.30 * k) * amp); d.dv = 0; d.rip = 0.07 * Math.min(1.4, k) * amp * amp; d.ph = 0;
        d.yv -= ux * 5.2 * k * amp; d.pv -= uy * 4.4 * k * amp; if (light !== 0) { d.imp = Math.min(1.5, (light == null ? 0.55 + 0.6 * k : light)) * (amp < 1 ? 0.6 : 1); d.ix = ux * 0.72; d.iy = uy * 0.72; d.ic = c || [255, 255, 255]; }
      },
      glint(b, ux, uy, k, c) { if (!live) return; const d = of(b), L = Math.hypot(ux, uy) || 1; d.imp = Math.max(d.imp, k); d.ix = (ux / L) * 1.05; d.iy = (uy / L) * 1.05; d.ic = c; },
      roll(b, x, y) { if (!live) return; const d = of(b); d.yv += x * amp; d.pv += y * amp; },
      step(b, dt) {
        const d = bodies.get(b); if (!d || !(dt > 0)) return; for (let n = Math.ceil(dt / 0.012), h = dt / n; n--;) {
          d.dv += (-210 * d.dent - 9.5 * d.dv) * h; d.dent += d.dv * h; d.yv += (-75 * d.yaw - 10.5 * d.yv) * h; d.yaw += d.yv * h; d.pv += (-75 * d.pit - 10.5 * d.pv) * h; d.pit += d.pv * h; }
        d.ph += dt * 19; d.rip *= Math.exp(-dt * 4.6); d.imp *= Math.exp(-dt * 7); d.yaw = clamp(d.yaw, -0.42, 0.42); d.pit = clamp(d.pit, -0.36, 0.36);
        if (Math.abs(d.dent) < 0.002 && Math.abs(d.dv) < 0.02) d.dent = d.dv = 0; if (d.rip < 0.0015) d.rip = 0; if (d.imp < 0.01) d.imp = 0;
      },
      // what one Eye feels right now, in its own round space. at: {x, y, R, rot}
      feel(b, at, o = {}) {
        if (!live || !(at.R > 6)) return null; const d = of(b), cs = Math.cos(-(at.rot || 0)), sn = Math.sin(-(at.rot || 0)), out = [], au = d.aura; au[0] = au[1] = au[2] = 0; const gain = (amp < 1 ? 1.4 : 2.3) * (o.gain || 1);
        const turn = (x, y) => [x * cs - y * sn, x * sn + y * cs];
        for (const l of cur) {
          if (l.own === b) continue; const x = (l.x - at.x) / at.R, y = (l.y - at.y) / at.R, q = x * x + y * y; if (q > 40) continue; const sz = l.r / at.R;
          if (sz > 1.05 && q < 0.25) { for (let i = 0; i < 3; i++) au[i] += (l.c[i] / 255) * l.a * 1.5; continue; }      // a glow all round him is not a lamp: it burns on his edge
          const p = turn(x, y), z = Math.sqrt(Math.max(0, 1 - q)) * 1.02 + 0.36, w = l.a * Math.sqrt(clamp(sz, 0.02, 1.4)) * gain; out.push({ p: [p[0], p[1], z], w, k: w / (1 + q * 0.7), c: l.c });
        }
        if (d.imp > 0) { const p = turn(d.ix, d.iy), q = d.ix * d.ix + d.iy * d.iy; out.push({ p: [p[0], p[1], Math.sqrt(Math.max(0, 1 - q)) + 0.42], w: d.imp * 1.7, k: d.imp * 2, c: d.ic }); }
        out.sort((a, z) => z.k - a.k); const cut = out.length > N ? out[N].k : 0; if (out.length > N) out.length = N; let sum = 0; for (const l of out) { l.w *= (l.k - cut) / l.k; sum += l.k; } const cap = sum > 4 ? 4 / sum : 1; for (const l of out) l.w *= cap;
        const g = turn(d.dir[0], d.dir[1]), t = turn(d.yaw, d.pit);
        return { n: out.length, l: out, aura: au.map((v) => Math.min(1.2, v)), dim: o.dim || 0, dent: d.dent || d.rip ? [g[0], g[1], d.dir[2], d.dent, d.w, d.rip, d.ph] : null, yaw: t[0], pit: t[1] };
      },
      // the ground under him. c: a canvas, blob(x, y, r, color, alpha): a soft round spot on it. h: how far he is off the ground, in radii
      ground(c, blob, b, x, y, R, h, color, alpha, o = {}) {
        const near = 1 / (1 + Math.max(0, h) * 1.1), sq = o.flat || 0.22; c.save(); c.translate(x, y); c.scale(1, sq);
        // light that falls past him lands here
        for (const l of prev) { if (l.own) continue; const dx = l.x - x, up = (y - l.y) / R; if (up < -0.4 || Math.abs(dx) > R * 3.2 || l.r > R * 2.2) continue; const rr = R * (0.55 + 0.30 * Math.max(0, up)), a = l.a * Math.sqrt(clamp(l.r / R, 0.03, 1.2)) * 0.52 * (o.pool == null ? 1 : o.pool) / (1 + up * up * 0.55) * alpha * (amp < 1 ? 0.6 : 1); if (a > 0.01) blob(dx, 0, rr * 1.25, l.c, Math.min(0.55, a)); }
        if (color) blob(0, 0, R * 1.75, color, 0.30 * alpha * (0.6 + 0.4 * near));
        // his shadow: soft and thin when he is up, tight and dark when he is down; a bright light pushes it away
        let sx = 0, w = 0; for (const l of prev) { if (l.own) continue; const dx = (l.x - x) / R, e = l.a * Math.min(1, l.r / R) / (1 + dx * dx * 0.15); if (Math.abs(dx) > 0.5 && l.r < R * 2.2) { sx -= Math.sign(dx) * e; w += e; } } sx = clamp(sx, -1, 1) * 0.55;
        if (Math.abs(sx) > 0.04) { c.save(); c.translate(sx * R, 0); c.scale(1 + Math.abs(sx) * 0.9, 1); blob(0, 0, R * 1.15, [0, 0, 0], 0.55 * Math.min(1, w * 1.6) * alpha * near); c.restore(); }
        blob(0, 0, R * (1.12 + 0.35 * (1 - near)), [0, 0, 0], 0.62 * near * alpha); blob(0, 0, R * 0.62, [0, 0, 0], 0.75 * near * near * alpha); c.restore();
      }
    };
  }
  root.EyesDepth = { stage };
})(window);
