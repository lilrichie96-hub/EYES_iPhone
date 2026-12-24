/* EYES 8.1 experiment · Through the Glass: his body, and the stories that work anywhere.
   Bigger ones (toys, inventions, weather, each dimension's own) are in glass-acts.js. Which one he picks is glass-mind.js.

   A body and a director. The body is a soft ball with weight: it leans into speed, squashes when it lands, spreads flat
   against the glass because it really is cut by the plane z = 0, and turns to look with the pupil going first.
   The director only starts something while he is at home with nothing to do. Every act is one small story, written as a
   generator: a reason, a wind-up, the thing itself, how he feels about it, and the way back. Most of them branch.

   Rules for anything added here (Manifest and the powers will want to):
     · an act may be dropped between any two frames. Keep nothing that needs undoing.
     · move only through go / chase / hold; look only through see(); touch the glass only through W.pane, ripple, crack, beam.
     · things come from T.add() (glass-props.js) and are let go of for you when the story ends, however it ends.
     · places and creatures come from W.dim. Ask for what you need by name; if it is missing, do something else.
     · a story returns how it went: 'ok', 'fail', 'cut' or nothing. That is all the mind is told.
     · store nothing here. What he did changes nothing about who he is; the mind keeps only his tastes. */
'use strict';
(function (root) {
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, inn = (x) => { x = clamp(x); return x * x * x; }, out = (x) => 1 - Math.pow(1 - clamp(x), 3), soft = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

  function createLife(W, env) {
    const V = W.V, rnd = env.random || Math.random, between = (a, b) => a + (b - a) * rnd(), chance = (p) => rnd() < p, one = (l) => l[Math.floor(rnd() * l.length)];
    const B = { x: 0, y: 0, z: W.HOME_Z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0, q: 0, qv: 0, anchor: 1, solid: 0, alpha: 1, side: 0, ghost: 0, gx: 0, gy: 0, dizzy: 0, fx: [0, 0, 0, 0], fxc: null, spin: 0, lean: 0, deep: 0 };
    const F = { up: null, low: null, pupil: 1, glow: 1, gaze: { x: 0, y: 0 }, blink: 0, auto: 0, stare: 0 };        // his face, over what he already feels
    let dt = 0, gen = null, name = '', look = null, away = false, nextAt = between(2.6, 4.2), clock = 0, sinceTouch = 99, recent = [], finger = null, sum = null, seen = 0, busyWith = '';
    const say = (s, v) => env.sound && env.sound(s, v), gentle = () => !!env.gentle(), slow = () => (gentle() ? 1.7 : 1);
    const temper = () => env.temper(), mood = () => env.mood(), mind = env.mind, T = env.props, ph = () => W.def.phys;
    const homeXY = () => W.px(V.w / 2 + (env.home.dx || 0), V.h * V.home + (env.home.dy || 0), W.HOME_Z);
    const you = { x: 0, y: 0.2, z: -W.D }, P = () => ({ x: B.x, y: B.y, z: B.z });
    const on = (fx, fy, z) => W.px(V.w * fx, V.h * fy, z);            // a place by where it is on the screen (0..1)

    // ---------------------------------------------------------------- moving
    function* wait(ms) { let t = 0; while (t < ms) { t += dt * 1000; yield; } }
    function* go(to, ms, o = {}) {
      const a = P(), arc = o.arc || 0, sw = o.sway || 0, e = o.e || soft; let u = 0; ms *= o.exact ? 1 : slow() * (ph().glide || 1);
      while (u < 1) { u = Math.min(1, u + dt * 1000 / ms); const b = typeof to === 'function' ? to() : to, k = e(u), m = 4 * k * (1 - k); place(mix(a.x, b.x, k) + sw * Math.sin(u * TAU) * m, mix(a.y, b.y, k) + arc * m, mix(a.z, b.z, k)); if (o.each) o.each(u); if (u < 1) yield; }
    }
    /** A trip: in this place's own way when there is one (glass-travel.js), plainly when motion is reduced. */
    function* trip(to, ms, o = {}) { if (K.travel && !gentle()) yield* K.travel(to, ms, o); else yield* go(to, ms, o); }
    function place(x, y, z) { if (dt > 0) { const k = 1 - Math.exp(-dt * 14); B.vx += ((x - B.x) / dt - B.vx) * k; B.vy += ((y - B.y) / dt - B.vy) * k; B.vz += ((z - B.z) / dt - B.vz) * k; } B.x = x; B.y = y; B.z = z; moved = true; }
    let moved = false;
    function chase(p, stiff = 26, damp = 7) { const ax = (p.x - B.x) * stiff - B.vx * damp, ay = (p.y - B.y) * stiff - B.vy * damp, az = (p.z - B.z) * stiff - B.vz * damp; B.vx += ax * dt; B.vy += ay * dt; B.vz += az * dt; B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; if (B.z < 0.55) { B.z = 0.55; if (B.vz < 0) B.vz = 0; } moved = true; }
    /** Stay about here, alive: a slow drift, never a freeze. */
    function* hold(ms, o = {}) { const a = P(), p0 = rnd() * TAU, amp = o.amp == null ? 0.07 : o.amp; let t = 0; while (t < ms) { t += dt * 1000; const k = ease(t / 500), at = o.at ? o.at() : a, s = clock; chase({ x: at.x + amp * k * Math.sin(s * 0.9 + p0), y: at.y + amp * k * Math.sin(s * 1.35 + p0 * 2), z: at.z }, 34, 9); if (o.each) o.each(t); if (o.until && o.until()) return true; yield; } return false; }
    const see = (p) => { look = p; }, kick = (v) => { B.qv += clamp(v, -5, 5) * 0.62; };
    function* gather(ms = 260) { const t0 = B.q; let u = 0; ms *= slow(); while (u < 1) { u = Math.min(1, u + dt * 1000 / ms); B.q = mix(t0, -0.12, ease(u)); B.qv = 0; still(); yield; } kick(2.0); }
    const still = () => { B.vx *= 0.8; B.vy *= 0.8; B.vz *= 0.8; moved = true; };
    function* blink(n = 1, ms = 130) { for (let i = 0; i < n; i++) { let u = 0; while (u < 1) { u += dt * 1000 / ms; F.blink = Math.sin(Math.PI * clamp(u)); still(); yield; } F.blink = 0; if (i < n - 1) yield* wait(90); } }
    function* lids(up, low, ms = 240) { const a = F.up == null ? 0.1 : F.up, b = F.low == null ? 0.05 : F.low; let u = 0; while (u < 1) { u = Math.min(1, u + dt * 1000 / ms); F.up = mix(a, up, ease(u)); F.low = mix(b, low, ease(u)); still(); yield; } }
    const face = () => { F.up = F.low = null; F.pupil = 1; F.glow = 1; F.blink = 0; F.stare = 0; };
    const trail = () => { const v = Math.hypot(B.vx, B.vy, B.vz); if (ph().wet) { if (v > 2.5 && chance(dt * 14)) bubbles(1); } else if (v > 6 && chance(dt * 40)) W.burst(P(), 1, { v: 0.4, s: 0.11, life: 0.9, c: env.accent(), a: 0.55, r: 0.5 }); };
    const bubbles = (n, o = {}) => W.burst(P(), n, Object.assign({ v: 0.7, s: 0.13, life: 2.2, c: [0.8, 0.97, 1], a: 0.8, r: 0.7, g: -1.5, drag: 0.7, k: 1 }, o));
    /** One hop to a place, as high and as long as gravity here says. */
    function* hop(to, h = 1.2, o = {}) { const end = typeof to === 'function' ? to() : to, g = ph().g, up = Math.max(0.2, h + Math.max(0, end.y - B.y)), dn = Math.max(0.05, up - (end.y - B.y)), ms = (Math.sqrt(2 * up / g) + Math.sqrt(2 * dn / g)) * 1000; if (o.wind !== false) yield* gather(o.wind || 150); const a = P(), v = Math.sqrt(2 * g * up); let t = 0; const tot = ms / 1000; while (t < tot) { t = Math.min(tot, t + dt); const k = t / tot, b = typeof to === 'function' ? to() : to; place(mix(a.x, b.x, k), Math.max(-90, a.y + v * t - g * t * t / 2 + (b.y - end.y) * k), mix(a.z, b.z, k)); if (o.turn) B.roll = o.turn * TAU * soft(k); if (o.each) o.each(k); if (t < tot) yield; } if (o.turn) B.roll = 0; if (o.land !== 0) land(o.land || 0.7); }
    const touchGlass = (amp = 1) => { const s = W.screen(P(), B.anchor); W.ripple(s.x, s.y, amp); return s; };

    // ---------------------------------------------------------------- leaving and coming home
    function* leave(hint) {
      busyWith = 'leaving'; if (hint) see(hint); yield* wait(gentle() ? 500 : between(260, 520));
      const h = homeXY(); let u = 0; const t0 = 300 * slow(); away = true;
      while (u < 1) { u = Math.min(1, u + dt * 1000 / t0); B.anchor = 1 - ease(u); B.q = -0.13 * Math.sin(Math.PI * u); const p = homeXY(); place(p.x, p.y, p.z); yield; }
      kick(2.4); void h; busyWith = '';
    }
    function* home(ms = 950, o = {}) {
      for (const p of T.all) if (p.wear && !p.keepOn && !p.wear.mate) { if (p.body) { p.wear = null; p.held = false; } else doff(p); } if (B.fx[0] > 0.05) yield* shake();
      see(o.look === undefined ? you : o.look); face(); if (o.wind !== false && !gentle()) yield* gather(150);
      const far = B.z > 5.5 && ms >= 800 && !o.e && !gentle() && chance(0.7);      // often he comes back in the manner of the place
      yield* (far ? trip : go)(homeXY, ms, { coming: true, arc: o.arc == null ? 0.35 : o.arc, e: o.e || soft, sway: o.sway, each: (u) => { B.anchor = ease((u - 0.55) / 0.45); trail(); } });
      settle(o.bump == null ? 1.6 : o.bump);
    }
    /** Off comes the soot, the frost, whatever it was. */
    function* shake() { const f = B.fx.slice(); see(null); for (let i = 0; i < 6; i++) { const a = B.x, d = i % 2 ? 1 : -1; yield* go({ x: a + d * 0.15, y: B.y, z: B.z }, 80, { exact: true, e: (x) => x }); B.roll = d * 0.2; if (f[0] > 0.05) W.burst(P(), 3, { v: 1.8, s: 0.16, life: 0.8, c: [0.10, 0.10, 0.11], a: 0.8, k: 2, r: 0.8 }); if (f[2] > 0.05) W.burst(P(), 3, { v: 1.6, s: 0.10, c: [0.9, 0.96, 1], a: 0.9, k: 2, r: 0.8 }); for (let j = 0; j < 4; j++) B.fx[j] = f[j] * (1 - (i + 1) / 6); } B.roll = 0; }
    function settle(k = 1.2) { B.anchor = 1; const p = homeXY(); B.x = p.x; B.y = p.y; B.z = p.z; away = false; look = null; B.roll = 0; B.lean = 0; B.turn = 0; B.deep = 0; B.alpha = 1; B.ghost = 0; B.side = 0; B.dizzy = 0; B.fx.fill(0); mote.on = 0; face(); if (!gentle()) kick(-k); env.landed(); }
    const mote = { on: 0, x: 0, y: 0, z: 4, s: 1 };          // the one he chases

    // ---------------------------------------------------------------- the acts
    const A = {};
    A.stroll = { w: () => 0.8 + temper().curiosity, gentle: true, *run() {
      const n = 2 + Math.floor(rnd() * 2); let first = true;
      for (let i = 0; i < n; i++) { const p = on(between(0.24, 0.76), between(0.34, 0.66), between(4.5, 13)); if (first) { yield* leave(p); first = false; } see(p); yield* trip(p, 1500 + 90 * Math.abs(p.z - B.z), { arc: between(-0.6, 0.9), sway: between(-0.5, 0.5) }); see(chance(0.25) ? you : W.dim.sights()); yield* hold(between(900, 2100)); }
      yield* home(1300); } };
    A.perch = { w: () => 1.1, gentle: true, *run() {
      const id = one(W.dim.perches), top = () => W.stand(id); yield* leave(top());
      see(top()); if (!gentle()) yield* gather(); yield* trip(top, 1500 + 28 * top().z, { arc: 2.2, each: (u) => { if (u > 0.85) see(you); } }); land();
      for (let i = 0; i < 3; i++) { see(one([W.dim.sights(), you, W.dim.sights(), { x: B.x + 2, y: B.y - 2, z: B.z - 1 }])); if (yield* hold(between(1100, 2300), { at: top, amp: 0.015, until: () => sinceTouch < 0.3 })) break; if (chance(0.35)) yield* blink(); }
      if (chance(0.55) && !gentle()) { see(you); for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) { yield* gather(170); const t = top(); yield* go(top, 430, { arc: 1.1, e: (x) => x }); void t; land(0.7); yield* wait(120); } }
      yield* home(1500, { arc: 1.4 }); } };
    const land = (k = 1) => { kick(-4.2 * k); say('land', k); W.burst({ x: B.x, y: B.y - 0.95, z: B.z }, Math.round(10 * k), { v: 1.6, flat: true, r: 0.6, s: 0.10, life: 0.8, c: [0.6, 0.95, 0.88], a: 0.5, up: 0.3 }); };
    A.farOut = { w: () => 0.55 + temper().energy * 0.6, *run() {
      const p = W.dim.far(), eyeUp = W.dim.watcher; yield* leave(p); see(p); yield* gather(300); say('whoosh', 0.6);
      yield* go(p, 2700, { e: (x) => soft(Math.pow(x, 0.8)), arc: 3, sway: 2 });
      see(eyeUp ? eyeUp.at() : W.dim.sights()); yield* hold(1500, { amp: 0.6 }); if (eyeUp) { eyeUp.look(-0.6); if (chance(0.6)) eyeUp.blink(); } yield* hold(1700, { amp: 0.6 });
      see(you); if (eyeUp) eyeUp.look(0); yield* hold(650, { amp: 0.3 }); W.burst(P(), 14, { v: 9, s: 0.7, life: 0.7, c: env.accent() });
      if (chance(0.34)) { yield* rushAtGlass(); return; }
      yield* go(on(between(0.36, 0.64), between(0.42, 0.56), 1.5), 1350, { e: inn, exact: true, sway: 0.8, each: trail }); B.vz = 0; kick(-3); yield* brake(); yield* home(800); } };
    function* brake() { let u = 0; const a = P(); while (u < 1) { u = Math.min(1, u + dt / 0.5); place(a.x, a.y, a.z - 0.45 * Math.sin(Math.PI * u)); yield; } }
    /** Comes in far too fast and has forgotten about the glass. */
    function* rushAtGlass(at) { const p = at || on(between(0.35, 0.65), between(0.36, 0.5), 0.72); see(you); yield* go(p, 1150, { e: inn, exact: true, each: trail }); yield* bonk(); }
    function* bonk() {
      const s = W.screen(P(), 0); say('bonk', 1); W.ripple(s.x, s.y, 1.9, 1.7); W.ripple(s.x, s.y, 1.0, 1.1); W.crack(s.x, s.y, Math.min(V.w, V.h) * 0.42); W.burst({ x: B.x, y: B.y, z: 0.3 }, 16, { v: 3.4, s: 0.07, life: 0.9, g: 3, c: [0.9, 1, 1] });
      env.buzz(14); B.vx = B.vy = B.vz = 0; F.up = 0.02; F.low = 0.0; F.pupil = 0.55; kick(-3.5); see(null); F.gaze = { x: 0, y: 0 };
      yield* go({ x: B.x, y: B.y, z: 0.60 }, 80, { exact: true }); yield* hold(520, { amp: 0 });
      // and then the slow part
      B.dizzy = 1; F.up = 0.46; F.low = 0.16; F.pupil = 1; const y0 = B.y, x0 = B.x, end = on(0.5, 0.70, 0.6).y; let u = 0; say('squeak', 1);
      while (u < 1) { u = Math.min(1, u + dt / 2.7); const jerk = u + 0.028 * Math.sin(u * 34) * (1 - u), k = ease(jerk); place(x0 + 0.05 * Math.sin(u * 9), mix(y0, end, k), mix(0.62, 0.84, u)); B.roll = 0.30 * Math.sin(u * 5) * u; const q = W.screen(P(), 0); W.pane.smear(q.x, q.y - q.k * 0.25, q.k * 0.62, 0.7 * (1 - u * 0.4)); yield; }
      yield* go({ x: B.x, y: B.y - 0.1, z: 1.7 }, 420); yield* lids(0.3, 0.1);
      // shake it off
      see(null); for (let i = 0; i < 5; i++) { const a = B.x, dir = i % 2 ? 1 : -1; yield* go({ x: a + dir * 0.16, y: B.y, z: B.z }, 85, { exact: true, e: (x) => x }); B.roll = dir * 0.2; } B.roll = 0; B.dizzy = 0; F.up = 0.06; F.low = 0.05; yield* blink(2, 110);
      see(you); yield* wait(520); F.pupil = 1.1;
      if (temper().shyness > 0.5 || chance(0.35)) { see({ x: B.x + (chance(0.5) ? 5 : -5), y: B.y + 1.5, z: -1 }); F.up = 0.2; yield* hold(900); see(you); yield* wait(260); see({ x: B.x - 4, y: B.y + 2, z: 0 }); }      // nobody saw that
      else { const s2 = W.screen(P(), 0); void s2; yield* go({ x: B.x, y: B.y, z: 1.0 }, 500); touchGlass(0.5); say('tap', 0.6); yield* hold(500, { amp: 0.02 }); }                                              // …is that always there?
      yield* home(1100); }
    A.chaseBonk = { w: () => 0.6 + temper().energy * 0.7, *run() {
      const m = mote; m.on = 0.01; m.s = 1; const a = on(0.78, 0.36, 3.2); m.x = a.x; m.y = a.y; m.z = a.z; let t = 0; see(m); while (m.on < 1) { m.on = Math.min(1, m.on + dt * 2); m.x = a.x + Math.sin(clock * 3) * 0.2; m.y = a.y + Math.cos(clock * 2.3) * 0.2; yield; }
      yield* leave(m); F.pupil = 1.25; const path = (q) => ({ x: Math.sin(q * 1.9) * W.half(4) * 0.62, y: on(0.5, 0.46, 4).y + Math.sin(q * 2.7 + 1) * 0.9, z: 4.2 + 2.2 * Math.sin(q * 1.3 + 2) }), len = between(3.4, 5.2);
      const p0 = P0(m, path(0)); while (t < len) { t += dt; const p = path(t), k = ease(t / 0.8); m.x = mix(p0.x, p.x, k); m.y = mix(p0.y, p.y, k); m.z = mix(p0.z, p.z, k); chase({ x: m.x * 0.93, y: m.y * 0.93, z: m.z + 0.8 }, 17, 5.2); trail(); yield; }
      // it stops, right in front of you
      const q = on(between(0.4, 0.6), between(0.38, 0.48), 1.2); { const a2 = { x: m.x, y: m.y, z: m.z }; let u = 0; while (u < 1) { u = Math.min(1, u + dt / 0.6); const k = ease(u); m.x = mix(a2.x, q.x, k); m.y = mix(a2.y, q.y, k); m.z = mix(a2.z, q.z, k); chase({ x: m.x * 0.8, y: m.y, z: 5.4 }, 14, 6); yield; } }
      see(m); F.up = 0.24; F.low = 0.16; yield* hold(620, { amp: 0.03 }); yield* wiggle(); 
      let gone = false; const pass = () => { if (!gone) { gone = true; } };
      yield* go({ x: q.x, y: q.y, z: 0.72 }, 330, { e: inn, exact: true, each: (u) => { if (u > 0.45) { pass(); m.z = Math.max(-3, m.z - dt * 11); m.on = clamp(1 + (m.z + 0.6) / 2.4); } trail(); } }); m.on = 0; yield* bonk(); } };
    const P0 = (m) => ({ x: m.x, y: m.y, z: m.z });
    /** The bit cats do. */
    function* wiggle() { for (let i = 0; i < 6; i++) { const d = i % 2 ? 1 : -1, x = B.x; yield* go({ x: x + d * 0.10, y: B.y - 0.02, z: B.z + 0.05 }, 90, { exact: true }); B.roll = d * 0.09; } B.roll = 0; kick(-1.6); yield* wait(110); }
    A.nose = { w: () => 1.15 + (1 - temper().shyness) * 0.5, gentle: true, *run() { const p = on(between(0.33, 0.67), between(0.40, 0.58), 1.6); yield* leave(p); yield* noseAt(p, chance(0.62) && !gentle()); } };
    function* noseAt(p, draws) {
      see(you); yield* go(p, 1300, { arc: 0.2 }); yield* hold(420); yield* go({ x: p.x, y: p.y, z: 0.74 }, 620, { e: ease }); const s = touchGlass(0.55); say('tap', 0.4); F.pupil = 1.22; F.up = 0.02; yield* hold(1100, { amp: 0.012 });
      if (chance(0.5)) { see({ x: B.x + 3, y: B.y - 2, z: -1.5 }); yield* hold(650, { amp: 0.01 }); see({ x: B.x - 3, y: B.y + 1, z: -1.5 }); yield* hold(650, { amp: 0.01 }); see(you); }
      yield* breathe(s, 2, 1); if (draws && !gentle()) { yield* doodle(s); return; }
      yield* hold(900, { amp: 0.012 }); yield* blink(); yield* go({ x: B.x, y: B.y, z: 1.35 }, 460); say('pop', 0.5); kick(2.2); yield* hold(400); yield* home(900); }
    function* breathe(s, n, amt) { for (let i = 0; i < n; i++) { F.up = 0.05; let u = 0; while (u < 1) { u = Math.min(1, u + dt / 0.7); B.q = 0.05 * Math.sin(Math.PI * u); still(); yield; } say('breath', 0.6); u = 0; while (u < 1) { u = Math.min(1, u + dt / 1.15); F.up = 0.05 + 0.20 * Math.sin(Math.PI * u); W.pane.breathe(s.x, s.y, s.k * (1.15 + 0.75 * u), amt * dt * 1.7); still(); yield; } } }
    // ---- drawing on it, from his side
    const ring = (cx, cy, r, n = 18, a0 = 0, a1 = TAU) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
    const ART = {
      heart: () => [Array.from({ length: 30 }, (_, i) => { const a = -Math.PI / 2 + i / 29 * TAU, t = a + Math.PI; return [0.055 * 16 * Math.pow(Math.sin(t), 3), -0.055 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; })],
      you: () => [ring(0, 0, 0.82, 26, -1.4, TAU - 1.4), [[-0.3, -0.2], [-0.3, -0.05]], [[0.3, -0.2], [0.3, -0.05]], ring(0, 0.02, 0.45, 9, 0.5, Math.PI - 0.5).reverse()],
      eye: () => [Array.from({ length: 13 }, (_, i) => [-0.9 + i / 12 * 1.8, -0.5 * Math.sin(i / 12 * Math.PI)]), Array.from({ length: 13 }, (_, i) => [0.9 - i / 12 * 1.8, 0.5 * Math.sin(i / 12 * Math.PI)]), ring(0, 0, 0.27, 14)],
      star: () => [Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * TAU * 2 / 5; return [Math.cos(a) * 0.9, Math.sin(a) * 0.9]; })],
      fish: () => [Array.from({ length: 25 }, (_, i) => { const t = i / 24 * TAU; return [Math.cos(t) * 0.85 - 0.15 * 0, 0.45 * Math.sin(t) * (1 - 0.2 * Math.cos(t)) + (0)]; }).slice(0, 24), [[-0.8, 0.0], [-1.1, -0.35], [-1.1, 0.35], [-0.8, 0]], [[0.42, -0.12], [0.46, -0.1]]],
      spiral: () => [Array.from({ length: 46 }, (_, i) => { const a = i / 45 * TAU * 2.6; return [Math.cos(a) * 0.9 * i / 45, Math.sin(a) * 0.9 * i / 45]; })]
    };
    const HAIR = [[[-0.35, -0.72], [-0.5, -1.12]], [[-0.02, -0.82], [0, -1.25]], [[0.33, -0.74], [0.52, -1.1]]];
    /** A thin light from his pupil to the glass, and the fog clears where it lands. */
    function* stroke(path, c, r, speed = 300) {
      const T = (p) => ({ x: c.x + p[0] * r, y: c.y + p[1] * r }); let last = T(path[0]); see(W.px(last.x, last.y, 0)); yield* wait(130);
      for (let i = 1; i < path.length; i++) { const b = T(path[i]), l = Math.max(1, Math.hypot(b.x - last.x, b.y - last.y)); let d = 0; const a = last; while (d < l) { d = Math.min(l, d + speed * dt); const x = mix(a.x, b.x, d / l), y = mix(a.y, b.y, d / l), e = W.screen(P(), 0); W.pane.line(last.x, last.y, x, y, (u, v) => { W.pane.wipe(u, v, 7.5, 1); W.pane.glow(u, v, 7, 0.75); }, 3); W.beam(e.x + F.gaze.x * e.k * 0.2, e.y + F.gaze.y * e.k * 0.2, x, y, 0.55 + 0.2 * Math.sin(clock * 40), 4.5); last = { x, y }; see(W.px(x, y, 0)); chase(spot, 20, 8); yield; } last = b; }
    }
    let spot = { x: 0, y: 0, z: 3 };
    function* doodle(s, what) {
      const r = Math.min(62, V.w * 0.16), c = { x: clamp(s.x, r * 1.7, V.w - r * 1.7), y: clamp(s.y - 12, V.h * 0.37, V.h * 0.52) }; W.pane.breathe(c.x, c.y, r * 2.1, 0.75);
      const right = c.x < V.w / 2; spot = W.px(clamp(c.x + (right ? 1 : -1) * r * 1.7, 60, V.w - 60), c.y + r * 1.95, 4.2); see({ x: W.px(c.x, c.y, 0).x, y: W.px(c.x, c.y, 0).y, z: 0 }); face(); yield* go(spot, 900, { arc: -0.3 }); F.up = 0.12; F.low = 0.08;
      const id = what || one(['heart', 'you', 'you', 'eye', 'star', 'fish', 'spiral']); busyWith = 'drawing';
      for (const p of ART[id]()) { yield* stroke(p, c, r, 330); if (interrupted()) { yield* hideIt(c, r); return; } yield* wait(90); }
      busyWith = ''; F.up = 0.05; see(you); yield* hold(700, { amp: 0.03 });
      if (id === 'you') { see(W.px(c.x, c.y, 0)); yield* hold(420, { amp: 0.03 }); see(you); B.roll = 0.16; yield* hold(620, { amp: 0.03 }); see(W.px(c.x, c.y, 0)); B.roll = -0.1; yield* hold(380, { amp: 0.03 }); for (const h of HAIR) yield* stroke(h, c, r, 260); B.roll = 0; see(you); F.pupil = 1.25; kick(2.6); say('happy', 0.7); yield* hold(900); }      // better
      else if (id === 'spiral') { B.dizzy = 0.7; see(W.px(c.x, c.y, 0)); yield* hold(1100); B.dizzy = 0; yield* blink(2); }
      else { kick(2.2); F.pupil = 1.2; say('happy', 0.6); yield* hold(700); if (id === 'heart') yield* blink(1, 420); }
      yield* home(900); }
    let poked = 0; const interrupted = () => poked && clock - poked < 0.4;
    /** Caught in the act. He covers it with himself. */
    function* hideIt(c, r) { busyWith = ''; F.up = 0; F.low = 0; F.pupil = 0.6; see(you); kick(3); yield* hold(480, { amp: 0 }); const p = W.px(c.x, c.y, 0.7); yield* go(p, 300, { exact: true }); touchGlass(0.7); say('tap', 0.7); W.pane.wipe(c.x, c.y, r * 1.5, 1); F.pupil = 1; F.up = 0.12; F.low = 0.1; yield* hold(700, { amp: 0.01 }); see({ x: B.x + 4, y: B.y + 3, z: -1 }); for (let i = 0; i < 2; i++) { yield* go({ x: p.x + 0.12, y: p.y, z: 0.72 }, 180); yield* go({ x: p.x - 0.12, y: p.y, z: 0.72 }, 180); W.pane.smear(c.x, c.y, r * 1.5, 0.5); } see(you); yield* hold(600, { amp: 0.01 }); yield* home(900); }
    A.edge = { w: () => 0.7 + temper().curiosity * 0.5, *run() {
      const L = chance(0.5), d = L ? -1 : 1, z = 1.25, k = W.D / (W.D + z) * V.unit, wall = W.px(L ? 0 : V.w, V.h * between(0.42, 0.56), z), stop = { x: wall.x - d * 0.93, y: wall.y, z }; yield* leave(wall); see(wall); yield* go(stop, 1300, { arc: 0.3 }); void k;
      yield* hold(420, { amp: 0.02 }); say('tap', 0.4); { const s = W.screen(P(), 0); W.ripple(L ? 2 : V.w - 2, s.y, 0.7); } B.side = 0.3; kick(1); yield* hold(320, { amp: 0 }); B.side = 0;
      see({ x: wall.x, y: B.y + 5, z: 1 }); yield* go({ x: stop.x, y: stop.y + 0.8, z }, 900); see({ x: wall.x, y: B.y - 5, z: 1 }); yield* go({ x: stop.x, y: stop.y - 0.5, z }, 1000); see(wall); yield* hold(300);
      for (let i = 0; i < 2; i++) { yield* go({ x: stop.x - d * 0.7, y: B.y, z }, 380); yield* go({ x: stop.x + d * 0.12, y: B.y, z }, 190, { e: inn, exact: true }); B.side = 1; const s = W.screen(P(), 0); W.ripple(L ? 0 : V.w, s.y, 1.1); say('bonk', 0.4); let u = 0; while (u < 1) { u = Math.min(1, u + dt / 0.5); squeeze = 0.15 * Math.sin(Math.PI * u) * (1 - u * 0.3); still(); yield; } squeeze = 0; B.side = 0; }
      if (chance(0.55)) { see(you); yield* hold(500); yield* go({ x: wall.x + d * 1.5, y: B.y, z }, 700, { e: inn }); yield* wait(between(1100, 2300)); see(you); F.up = 0; yield* go({ x: wall.x + d * 0.18, y: B.y, z }, 900); yield* hold(1000, { amp: 0.015 }); yield* blink(1, 260); kick(1.5); yield* home(1000); return; }     // he went round the side. there he is
      see({ x: B.x - d * 2, y: B.y + 2, z: 5 }); F.up = 0.3; yield* hold(700); yield* home(1100); } };
    let squeeze = 0;
    A.peek = { w: () => 0.6 + temper().shyness * 0.9, *run() {
      const st = W.dim.hide(), sd = st.flip ? -1 : 1, behind = () => ({ x: st.x + 0.62 * sd, y: st.y + 0.2, z: st.z + 2.0 }); yield* leave(st); see(st); yield* go(behind, 1700, { arc: 0.5 }); see(you); yield* wait(between(700, 1300));
      for (let i = 0, n = 2 + Math.floor(rnd() * 2); i < n; i++) { const out_ = { x: st.x - sd * between(0.75, 1.15) * st.r * 1.25, y: st.y + between(-0.1, 1.1), z: st.z + 2.0 }; F.up = 0.02; F.pupil = 1.2; yield* go(out_, i ? 520 : 1000); B.roll = -0.14 * sd; const t = yield* hold(between(700, 1600), { amp: 0.02, until: () => sinceTouch < 0.25 }); B.roll = 0; if (t) { F.pupil = 0.6; kick(3); say('peep', 0.6); yield* go(behind(), 210, { exact: true }); W.burst(P(), 6, { v: 2, c: env.accent() }); yield* wait(1100); F.pupil = 1.3; yield* go({ x: st.x - sd * 1.3 * st.r, y: st.y + 0.5, z: st.z + 2 }, 420); kick(3); say('happy', 0.7); yield* hold(700); break; } yield* go(behind, 300, { exact: true }); yield* wait(between(350, 900)); }
      yield* home(1200); } };
    A.jelly = { w: () => 0.7 + temper().curiosity * 0.4, gentle: true, *run() {
      const j = W.dim.friend(), by = () => ({ x: j.x - 1.35, y: j.y - 0.2 + 0.18 * Math.sin(j.fl || 0), z: Math.max(2, j.z - 0.3) }); yield* leave(j); see(j); yield* go(by, 2300, { arc: 1 }); let t = 0, flash = 0; while (t < 4.6) { t += dt; chase(by(), 22, 7); B.roll = 0.10 * Math.sin(j.fl || 0); if (t > 1.6 && flash === 0) { flash = 1; F.glow = 1.7; say('chirp', 0.4); } if (t > 2.3 && flash === 1) { flash = 2; F.glow = 1; W.dim.hello(); W.burst(j, 10, { v: 1.4, s: 0.12, c: [0.6, 1, 0.95] }); } if (t > 3.3 && flash === 2) { flash = 3; kick(2.6); W.dim.hello(); F.glow = 1.6; } yield; } B.roll = 0; face(); see(you); yield* hold(500, { at: by }); yield* home(1500, { arc: 0.8 }); } };
    A.knock = { w: () => 0.55 + (1 - temper().shyness) * 0.5, *run() { yield* leave(you); yield* tapGlass(on(between(0.4, 0.6), between(0.42, 0.52), 1.3), 3, true); } };
    function* tapGlass(p, n, waits) {
      see(you); yield* go(p, 700, { arc: 0.2 }); yield* wait(180); for (let i = 0; i < n; i++) { yield* go({ x: p.x, y: p.y, z: 0.86 }, 110, { e: inn, exact: true }); touchGlass(0.95); say('tap', 0.8); kick(-1.4); yield* go(p, 170, { exact: true }); yield* wait(60); }
      if (!waits) return; heard = 0; listening = true; F.up = 0.02; F.pupil = 1.2; B.roll = 0.14; const y = yield* hold(4200, { amp: 0.02, until: () => heard > 0 }); B.roll = 0; listening = false;
      if (y) { yield* joy(); yield* home(900); } else { see({ x: B.x + 3, y: B.y - 3, z: 0 }); F.up = 0.28; yield* hold(700); yield* blink(); yield* home(1000); } }
    let heard = 0, listening = false;
    function* joy() { say('happy', 1); F.pupil = 1.35; W.burst(P(), 18, { v: 3, s: 0.13, c: env.accent(), life: 1.1 }); if (gentle()) { yield* hold(600); return; } const a = P(); let u = 0; while (u < 1) { u = Math.min(1, u + dt / 0.85); place(a.x + 0.35 * Math.sin(u * TAU), a.y + 0.55 * Math.sin(u * Math.PI), a.z + 0.3 * Math.sin(u * TAU)); B.roll = TAU * soft(u); yield; } B.roll = 0; kick(-3); yield* wait(220); }
    A.mirror = { w: () => 0.3, rare: true, *run() {
      const p = on(0.46, 0.47, 1.9); yield* leave(you); see({ x: p.x + 0.8, y: p.y, z: 0 }); yield* go(p, 1200); B.gx = 26; B.gy = -10; let u = 0; while (u < 1) { u = Math.min(1, u + dt / 1.2); B.ghost = u; chase(p, 24, 8); yield; }
      F.pupil = 1.2; yield* hold(700, { amp: 0.01 }); for (const d of [1, -1, 1]) { B.roll = 0.2 * d; yield* hold(430, { amp: 0.01 }); } B.roll = 0; yield* go({ x: p.x, y: p.y, z: 1.25 }, 700); yield* hold(900, { amp: 0.005 });
      wink = 1; yield* wait(300); wink = 0; F.pupil = 0.55; F.up = 0; F.low = 0; kick(3.4); say('peep', 0.8); yield* go({ x: p.x - 0.3, y: p.y + 0.1, z: 5.5 }, 380, { e: out, exact: true }); u = 0; while (u < 1) { u = Math.min(1, u + dt / 0.6); B.ghost = 1 - u; still(); yield; } see({ x: B.x + 4, y: B.y, z: 0 }); yield* hold(700); see(you); yield* hold(800); yield* home(900); } };       // he did not blink
    let wink = 0;
    A.nap = { w: () => Math.max(0, mood().sleepiness - 0.35) * 2.2, gentle: true, *run() {
      const p = on(between(0.36, 0.64), 0.56, 0.7); yield* leave(p); see(you); F.up = 0.3; yield* go({ ...p, z: 1.4 }, 1800); yield* lids(0.55, 0.12, 700); yield* go(p, 900); const s = touchGlass(0.3); B.roll = 0.12; yield* lids(0.97, 0.12, 1100); see(null); let t = 0; const T = between(9, 16); while (t < T && sinceTouch > 0.25) { t += dt; const b = Math.sin(t * 1.5); B.q = 0.018 * b; if (b < -0.2) W.pane.breathe(s.x + s.k * 0.35, s.y + s.k * 0.55, s.k * 0.85, dt * 0.35); else W.pane.wipe(s.x + s.k * 0.35, s.y + s.k * 0.55, s.k * 0.4, dt * 0.2); place(p.x, p.y - 0.12 * ease(t / T), p.z + 0.01 * b); F.glow = 0.6; yield; }
      const woke = sinceTouch <= 0.4; F.glow = 1; B.roll = 0; if (woke) { F.up = 0; F.pupil = 0.6; kick(3); say('pop', 0.6); yield* go({ ...p, z: 2 }, 260, { exact: true }); see(you); yield* hold(500); } else { yield* lids(0.5, 0.1, 900); yield* go({ ...p, z: 1.6 }, 700); } yield* blink(2, 220); yield* home(1200); } };
    /** Something enormous goes by, far behind everything. */
    A.great = { w: () => 0.22, rare: true, gentle: true, *run() {
      const G = W.dim.giant, g = G.start(), eyeOn = () => G.at(), p = on((g.dir || 1) > 0 ? 0.36 : 0.64, 0.52, 7), long = g.dur > 20; if (long) yield* wait(5200); yield* leave(eyeOn()); see(eyeOn()); yield* go(p, 1500); let t = 0; F.pupil = 1.3; F.up = 0; while (t < (long ? 15 : 5)) { t += dt; see(eyeOn()); chase({ x: p.x, y: p.y + 0.05 * Math.sin(clock), z: 7 }, 24, 8); yield; if (sinceTouch < 0.2) break; } see(you); F.up = 0.02; yield* hold(900); see(eyeOn()); yield* hold(700); see(you); yield* home(900); } };

    // ---------------------------------------------------------------- answers
    const R = {
      /** You knocked. n times, there. He comes and gives you the same number back. */
      *knock(o) { const p = W.px(o.x, clamp(o.y, V.h * 0.27, V.h * 0.72), 1.35); if (!away) yield* leave(p); else { see(p); yield* wait(140); } yield* tapGlass(p, clamp(o.n, 1, 5), false); see(you); F.pupil = 1.2; B.roll = 0.12; heard = 0; listening = true; const y = yield* hold(1500, { amp: 0.02, until: () => heard > 0 }); B.roll = 0; listening = false; if (y) yield* joy(); yield* home(900); },
      /** One tap on the glass while he is out: he looks, and if he is near enough and bold enough he comes to see. */
      *tap(o) { const p = W.px(o.x, clamp(o.y, V.h * 0.27, V.h * 0.72), 1.5); see(p); kick(1.6); yield* wait(260); if (chance(0.45 + 0.4 * temper().curiosity)) { yield* go(p, 700 + 25 * Math.abs(B.z), { arc: 0.3, e: out }); yield* go({ ...p, z: 0.84 }, 300); touchGlass(0.6); F.pupil = 1.2; see(you); yield* hold(1100, { amp: 0.012 }); } else yield* hold(700); yield* home(900); },
      /** Your finger is moving on the glass, so he is too. */
      *follow() { if (!away) yield* leave(W.px(finger.x, finger.y, 0)); F.pupil = 1.25; let idle = 0; while (idle < 0.75) { if (!finger || clock - finger.t > 0.12) idle += dt; else idle = 0; const f = finger || { x: V.w / 2, y: V.h / 2 }, p = W.px(clamp(f.x, 40, V.w - 40), clamp(f.y, V.h * 0.2, V.h * 0.8), 1.12); see(W.px(f.x, f.y, -0.4)); chase(p, 42, 9.5); trail(); yield; }
        const d = finger && finger.box; finger = null; if (d && d.len > 420) { const c = { x: (d.x0 + d.x1) / 2, y: (d.y0 + d.y1) / 2 }, q = W.px(c.x, c.y, 0); see(q); yield* go(W.px(clamp(c.x + 40, 60, V.w - 60), clamp(c.y + 90, V.h * 0.3, V.h * 0.72), 2.8), 600); B.roll = 0.2; yield* hold(620, { amp: 0.02 }); B.roll = -0.16; yield* hold(520, { amp: 0.02 }); B.roll = 0; see(you); kick(2.6); F.pupil = 1.3; say('happy', 0.6); yield* hold(620); } else { see(you); yield* hold(450); } yield* home(850); },
      /** You put a finger on him. */
      *poke(o) { if (B.z < 3.4) { kick(-3.4); say('boop', 0.8); F.up = 0.62; F.low = 0.34; touchGlass(0.6); yield* hold(260, { amp: 0 }); F.up = 0.05; F.low = 0.12; F.pupil = 1.25; see(you); kick(2); yield* hold(700, { amp: 0.03 }); if (chance(0.5)) { yield* go({ x: B.x, y: B.y, z: 0.78 }, 260); touchGlass(0.6); say('tap', 0.6); yield* hold(700, { amp: 0.01 }); } } else { see(you); kick(2.4); F.pupil = 0.8; yield* hold(420); } yield* home(820); },
      /** You came back. o.from says where you found him. */
      *rush() { see({ x: B.x + 3, y: B.y + 1, z: B.z + 6 }); yield* hold(between(420, 900)); see(you); F.pupil = 1.35; kick(3.4); say('peep', 0.6); yield* hold(330, { amp: 0 }); if (gentle()) { yield* home(1700); return; } yield* gather(190); if (!ph().wet && chance(0.22 + 0.2 * temper().drama)) { yield* rushAtGlass(on(between(0.42, 0.58), 0.44, 0.72)); return; } yield* go(on(0.5, 0.47, 1.15), 850 + 7 * B.z, { e: (x) => mix(inn(x), soft(x), 0.55), each: trail, exact: true, arc: 0.6 }); touchGlass(0.7); say('tap', 0.5); kick(-2.5); yield* hold(520, { amp: 0.02 }); yield* joy(); yield* home(750); },
      *asleepOnGlass() { F.up = 0.97; F.low = 0.12; B.roll = 0.12; const s = W.screen(P(), 0); W.pane.breathe(s.x, s.y, s.k * 1.9, 0.8); see(null); yield* hold(900, { amp: 0 }); yield* lids(0.5, 0.1, 700); see(you); yield* hold(260, { amp: 0 }); F.up = 0; F.low = 0; F.pupil = 0.6; B.roll = 0; kick(3.6); say('pop', 0.7); yield* go({ x: B.x, y: B.y, z: 2.2 }, 300, { exact: true, e: out }); yield* blink(2, 120); F.pupil = 1.25; yield* hold(420); W.pane.wipe(s.x, s.y, s.k * 0.9, 0.6); yield* home(850); },
      *caughtDrawing() { const s = { x: V.w * 0.45, y: V.h * 0.45, k: 100 }, r = Math.min(62, V.w * 0.16), c = { x: s.x, y: s.y - 12 }; W.pane.breathe(c.x, c.y, r * 2.2, 0.95); W.pane.breathe(c.x, c.y, r * 2.2, 0.6); const h = ART.heart()[0], T = (p) => [c.x + p[0] * r, c.y + p[1] * r]; for (let i = 1; i < 17; i++) { const a = T(h[i - 1]), b = T(h[i]); W.pane.line(a[0], a[1], b[0], b[1], (x, y) => W.pane.wipe(x, y, 7.5, 1), 3); } spot = P(); F.up = 0.1; yield* stroke(h.slice(16, 23), c, r, 240); see(you); F.up = 0; F.pupil = 0.6; yield* hold(760, { amp: 0 }); if (temper().shyness > 0.55) { yield* hideIt(c, r); return; } F.pupil = 1.2; yield* stroke(h.slice(22), c, r, 420); see(you); kick(2.6); say('happy', 0.7); yield* hold(900); yield* home(900); },
      *fold(o) { if (!away) yield* leave(you); const k = o.open ? 1 : -1; kick(6 * k); say('pop', 0.7); F.pupil = o.open ? 1.3 : 0.7; W.burst(P(), 10, { v: 3, c: env.accent() }); yield* go(on(0.5, V.home, 1.7), 420, { e: out }); see(on(o.open ? 0.05 : 0.5, 0.4, 0)); yield* hold(600); see(you); yield* hold(600); yield* home(800); },
    };
    function* summonRun(ms) { see(you); const a = P(), k0 = B.anchor; let u = 0; F.up = F.low = null; while (u < 1) { u = Math.min(1, u + dt * 1000 / ms); const k = out(u), h = homeXY(); place(mix(a.x, h.x, k), mix(a.y, h.y, k), mix(a.z, h.z, k)); B.anchor = Math.max(k0, k); B.roll *= 1 - k; B.ghost *= 1 - k; B.alpha = Math.max(B.alpha, k); if (K.dash && u < 0.8) K.dash(); else trail(); yield; } settle(1.4); }

    // ---------------------------------------------------------------- everything a story may use
    const level = () => ({ little: 0, some: 1, lots: 2 })[env.roam()];
    const K = { W, V, B, F, T, A, R, you, mote, mind, env, TAU, clamp, mix, ease, soft, inn, out, rnd, between, chance, one, wait, go, hop, hold, chase, place, see, kick, gather, still, blink, lids, face, trail, bubbles, land, touchGlass, leave, home, settle, shake, bonk, rushAtGlass, brake, breathe, doodle, stroke, hideIt, tapGlass, joy, wiggle, noseAt, ring, on, P, say, gentle, slow, temper, mood, ph, level, ART,
      get dt() { return dt; }, get clock() { return clock; }, get touchedAgo() { return sinceTouch; }, get away() { return away; }, get poked() { return !!poked && clock - poked < 0.4; }, get heard() { return heard; }, listen(v) { heard = 0; listening = v; }, get finger() { return finger; }, set spot(p) { spot = p; }, set busy(v) { busyWith = v; }, set wink(v) { wink = v; } };
    if (root.EyesGlassActs) root.EyesGlassActs.install(K);

    // ---------------------------------------------------------------- the director
    let story = ''; const faults = [];
    /** A story is over, or was dropped half way: everything borrowed goes back. */
    function tidy(cut) { T.close(cut); if (env.lamps) env.lamps.length = 0; if (W.dim.rest) W.dim.rest(); }
    function begin(g, n) { listening = false; B.alpha = 1; B.deep = 0; B.turn = 0; F.stare = 0; tidy(!!gen); T.open(); gen = g; name = n; story = A[n] ? n : ''; if (n !== 'summon') { recent.push(n); if (recent.length > 8) recent.shift(); } env.wake(); }
    /** Everything the mind needs to choose with: who he is, where he is, what is around, what just happened. */
    const around = () => ({ dim: W.id, level: level(), gentle: gentle(), sleepy: mood().sleepiness || 0, recent, now: env.now(), W, stage: !!W.spots[W.dim.stage], T: temper() });
    /** Two big things in a row are enough: then he would rather sit and look at something. */
    const choose = () => mind.pick(A, Object.assign(around(), { hush: recent.slice(-2).filter((n) => A[n] && A[n].level > 0).length > 1 }));
    const GAP = { little: [70, 150], some: [14, 34], lots: [3, 9] };
    const rest = (k = 1) => { const g = GAP[env.roam()] || GAP.some; nextAt = clock + between(g[0], g[1]) * (1 + (mood().sleepiness || 0) * 0.6) * k; };
    /** ok: '' when nothing else needs him. Called once a frame, before he is painted. */
    function update(d, ok) {
      dt = clamp(d, 0, 0.05); clock += dt; W.pan.quick = !away || name === 'summon'; sinceTouch += dt; moved = false; const p = env.pose || {};
      if (!gen && !away) { const h = homeXY(); B.x = h.x; B.y = h.y; B.z = h.z; if (ok) { nextAt = Math.max(nextAt, clock + 2.5); } else if (clock >= nextAt) { pick = pick && A[pick] ? pick : choose(); if (pick) { const n = pick; mind.start(n, around()); begin(A[n].run(), n); } else rest(); } }
      if (gen) { let r; try { r = gen.next(); } catch (e) { const n = story || name; gen = null; pick = null; story = name = ''; settle(0); tidy(true); faults.push(n + ': ' + ((e && e.message) || e)); if (A[n]) delete A[n]; rest(); if (faults.length > 3) throw e; return away; } /* one bad story is not a reason to lose the world */ if (r.done) { const v = r.value, how = typeof v === 'string' ? v : v && v.how, n = story; gen = null; pick = null; name = ''; story = ''; busyWith = ''; if (away) settle(0.6); tidy(false); if (n) { mind.done(n, how || 'ok', around(), v && v.tale); pick = v && v.then && A[v.then] ? v.then : null; } rest(pick ? 0.2 : 1); } }
      if (!moved && away) still();
      // weight: it rings when it is hit, and leans into speed
      B.qv += (-210 * B.q - 14.5 * B.qv) * dt; B.q = clamp(B.q + B.qv * dt, -0.17, 0.15);
      B.lean += ((away ? clamp(-B.vx * 0.030, -0.20, 0.20) * (1 - B.anchor) : 0) - B.lean) * (1 - Math.exp(-dt * 5)); ground();
      B.solid = ease((1 - B.anchor) * 1.7); void p;
      // the pupil gets there first, then the rest of him
      let ty = 0, tp = 0; if (look && away) { const dx = look.x - B.x, dy = (look.y == null ? 0 : look.y) - B.y, dz = look.z - B.z; ty = Math.atan2(dx, -dz); tp = Math.atan2(-dy, Math.hypot(dx, dz));
        // 8.2: the pupil does the looking and the head only helps, so there is nearly always a face to read. He may really turn
        // his back to look at something behind him, but he gets about a second of that before he is over his shoulder again.
        const behind = Math.abs(ty) > 1.9; back = clamp(back + (behind ? dt : -dt * 0.35), 0, 3); const m = B.turn || (behind && back < 1.05 ? 0.95 : 0.46), n = B.turn ? 0.5 : 0.34; ty = clamp(ty, -m, m); tp = clamp(tp, -n, n); const q = glance(); ty *= 1 - 0.8 * q; tp *= 1 - 0.8 * q; }
      const body = 1 - Math.exp(-dt * 5.2), head = 1 - Math.exp(-dt * 26), ry = wrap(ty - B.yaw), rp = tp - B.pitch;
      if (away) { B.yaw += ry * body * (look ? 0.92 : 1); B.pitch += rp * body; const f = 1 - B.anchor; B.yaw *= mix(0.9, 1, clamp(f * 3)); B.pitch *= mix(0.9, 1, clamp(f * 3)); let gx = clamp(ry / 0.75, -1, 1) * 0.6 + clamp(B.yaw / 0.55, -1, 1) * 0.85, gy = clamp(rp / 0.75, -1, 1) * 0.6 + clamp(B.pitch / 0.42, -1, 1) * 0.55; if (peekK > 0) { gx = mix(gx, -B.yaw * 0.6, peekK); gy = mix(gy, -B.pitch * 0.6, peekK); } gx += jig.x; gy += jig.y; if (B.dizzy) { gx = mix(gx, 0.62 * Math.cos(clock * 7.5), B.dizzy); gy = mix(gy, 0.62 * Math.sin(clock * 7.5), B.dizzy); } F.gaze.x += (clamp(gx, -1, 1) - F.gaze.x) * head; F.gaze.y += (clamp(gy, -1, 1) - F.gaze.y) * head; } else { B.yaw = B.pitch = 0; }
      if (away) { alive(); mark(); } else F.auto = 0; T.step(dt); wearing(); if (B.fxc == null) B.fxc = env.accent();
      return away;
    }
    let pick = null, back = 0, peekK = 0, peekAt = 3, peekFor = 0, blinkAt = 2.5, blinkU = 0; const jig = { x: 0, y: 0, at: 0 };
    /** Small signs of life that no story has to ask for: blinks, tiny darts of the eye, and a look at you now and then. */
    function glance() {
      const you_ = look === you, busy = F.up != null && F.up > 0.6; peekAt -= dt; if (peekAt < 0 && !peekFor && !you_ && !busy && !gentle()) { peekFor = between(0.45, 0.8); peekAt = between(3.6, 8.5) * (1.35 - 0.6 * (temper().drama || 0.5)); } if (you_) peekAt = Math.max(peekAt, 2.4);
      if (peekFor > 0) peekFor = Math.max(0, peekFor - dt); peekK += ((peekFor > 0 && !you_ ? 1 : 0) - peekK) * (1 - Math.exp(-dt * 16)); return peekK;
    }
    function alive() {
      blinkAt -= dt; if (blinkAt < 0 && blinkU === 0 && !F.stare && !(F.up > 0.6)) { blinkU = 1e-3; blinkAt = chance(0.18) ? 0.22 : between(2.4, 6.2); } if (blinkU > 0) { blinkU += dt / 0.15; F.auto = blinkU < 1 ? Math.sin(Math.PI * blinkU) : 0; if (blinkU >= 1) blinkU = 0; }
      jig.at -= dt; if (jig.at < 0) { jig.at = between(0.4, 1.7); const k = gentle() ? 0.02 : 0.055; jig.x = between(-k, k); jig.y = between(-k, k); }
    }
    /** What the ground remembers: a skate line, a trough in the snow, a rolled track in moon dust; and what he kicks up. */
    function mark() {
      const t = away && W.dim.tracks && !B.deep && B.anchor < 0.05 && B.z > 2.4 ? W.dim.tracks(B.x, B.z) : null; if (!t) return; const f = W.floor(B.x, B.z, B.y - 0.5); if (f == null || B.y - 0.97 - f > 0.14) return;
      W.track('he', B.x, B.z, t); const v = Math.hypot(B.vx, B.vz); if (t.puff && v > 1.6 && chance(dt * Math.min(22, v * 4))) W.burst({ x: B.x - B.vx * 0.06, y: f + 0.06, z: B.z - B.vz * 0.06 }, 1, { v: 0.6, s: 0.15 + 0.02 * v, life: 1.3, g: W.def.phys.g * 0.12, up: 0.5, c: t.puff, a: 0.5, k: 2 });
    }
    /** Where there is ground he cannot sink into it. B.deep lets a story put him under on purpose. */
    function ground() { const g = away && !B.deep && W.dim.ground ? W.ground(B.x, B.z) : null; if (g == null || B.z < 2.6 || B.anchor > 0.3) return; const y = g + 0.97; if (B.y < y) { const v = -B.vy; B.y = y; if (B.vy < 0) B.vy = 0; if (v > 5) land(clamp(v / 12, 0.3, 1)); } }
    /** Hats sit on him, blankets hold him: anything with wear follows his body. */
    function wearing() {
      for (const p of T.all) { const w = p.wear; if (!w) continue; if (w.mate && !w.mate.wear) { p.wear = null; p.aim = 0; p.each = w.mate.each; continue; }
        w.t = (w.t || 0) + dt; const u = clamp(w.t / 0.42), v = 1 - u, e = 1 - v * v * (1 - 1.9 * u), lift = 1 - e;      // it drops on, squeezes, and settles
        const c = Math.cos(B.roll + B.lean), n = Math.sin(B.roll + B.lean), x = (w.x || 0) * (1 - B.q * 0.5), y = (w.y || 0) * (1 + B.q) + lift * (w.face ? 0 : 0.8); p.x = B.x + c * x + n * y; p.y = B.y - n * x + c * y; p.z = B.z + (w.z == null ? -0.62 : w.z) - lift * (w.face ? 0.7 : 0); p.roll = -(B.roll + B.lean) + (w.roll || 0); p.rot = (w.rot || 0) - B.yaw * (w.turn == null ? 0.8 : w.turn); if (w.face) p.pitch = -B.pitch + (w.open || 0) * 1.15; p.r = (w.r || p.r) * (1 + lift * 0.18); }
    }
    /** Off again: it lifts, turns over once and is gone. */
    function doff(p) { p.wear = null; p.held = true; p.aim = 0; let v = 1.2; p.each = (o, d) => { v += d * 2; o.y += v * d; o.roll += d * 2.2; }; }
    /** What the renderer needs to know about his body. L: how the launcher has him this frame. */
    function shape(L) {
      const s = W.screen(P(), B.anchor), a = B.anchor, k = s.k / L.size, z = B.z, press = clamp((1 - z) / 0.45), cut = z < 1 ? Math.sqrt(1 - z * z) : 0, grow = 1 + 0.10 * press;
      const v = Math.hypot(B.vx, B.vy), st = clamp((v - 3) * 0.008, 0, 0.075) * (1 - a), ang = Math.atan2(-B.vy, B.vx), c = Math.cos(ang), n = Math.sin(ang), e = 1 + st, i = 1 / (1 + st * 0.8);
      const S = [c * c * e + n * n * i, c * n * (e - i), c * n * (e - i), n * n * e + c * c * i], r = B.roll + B.lean + L.pose.tilt * (a + 0.4 * (1 - a)), vol = 1 / Math.sqrt(Math.max(0.5, 1 + B.q)), cr = Math.cos(r), sr = Math.sin(r), px = L.pose.sx * vol * grow * (1 - squeeze), py = L.pose.sy * (1 + B.q) * grow * (1 + squeeze * 0.6);
      const N = [cr * px, -sr * py, sr * px, cr * py], m = [S[0] * N[0] + S[1] * N[2], S[0] * N[1] + S[1] * N[3], S[2] * N[0] + S[3] * N[2], S[2] * N[1] + S[3] * N[3]];
      const w = L.look || { x: 0, y: 0 }, lim = mix(0.62, 2.4, clamp((z - 3.6) / 9)), y = lim * Math.tanh(B.yaw / lim) * (1 - a) + clamp(w.x * 0.48, -0.5, 0.5) * a, q = B.pitch * (1 - a) + clamp(w.y * 0.38, -0.36, 0.36) * a, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(q), sp = Math.sin(q), Fv = [sy * cp, sp, cy * cp], Rv = [cy, 0, -sy], Dv = [Fv[1] * Rv[2] - Fv[2] * Rv[1], Fv[2] * Rv[0] - Fv[0] * Rv[2], Fv[0] * Rv[1] - Fv[1] * Rv[0]];
      return { x: B.x, y: B.y, z, sx: s.x + L.dx * a, sy: s.y + L.dy * a, rx: L.rx * k, ry: L.ry * k, k: s.k, m, R: [Rv[0], Dv[0], Fv[0], Rv[1], Dv[1], Fv[1], Rv[2], Dv[2], Fv[2]], solid: L.sol, cut, alpha: B.alpha, halo: L.halo * mix(1, 0.75, L.sol) * F.glow, far: clamp((z - 16) / 60, 0, 0.85) * F.glow, ghost: B.ghost, gx: B.gx, gy: B.gy, side: B.side, base: L.base, lock: a, fx: B.fx, fxc: B.fxc, iris: L.iris };
    }
    return {
      B, F, update, shape, faults, acts: Object.keys(A), A, R, toolkit: K, mote, get name() { return name; }, get away() { return away; }, get act() { return gen ? name : ''; }, get wink() { return wink; }, get clock() { return clock; }, get drawing() { return busyWith === 'drawing'; }, get listening() { return listening && !!gen; },
      play(n, o) { const g = A[n] ? A[n].run() : R[n] ? R[n](o || {}) : null; if (!g) return false; if (away && A[n]) settle(0); begin(g, n); return true; },
      /** Something happened that he should answer, whatever he was doing. */
      react(n, o) { if (!R[n]) return false; if (away) { B.anchor = Math.min(B.anchor, 0.35); squeeze = 0; B.side = 0; mote.on = 0; B.ghost = 0; B.dizzy = 0; face(); } if (story) mind.done(story, 'cut', around()); pick = null; begin(R[n](o || {}), n); return true; },
      /** Straight home, now. He is back and answering inside a third of a second. */
      summon(ms = 280) { if (!away) { if (gen) { gen = null; name = ''; story = ''; look = null; mote.on = 0; tidy(true); rest(); } return false; } if (name === 'summon') return true; squeeze = 0; B.side = 0; B.dizzy = 0; mote.on = 0; if (story) mind.done(story, 'cut', around()); pick = null; for (const p of T.all) p.wear = null; B.fx.fill(0); begin(summonRun(gentle() ? 420 : ms), 'summon'); return true; },
      /** Let go of him this instant; the launcher carries on from exactly where he was. */
      release() { const was = away; if (story) mind.done(story, 'cut', around()); gen = null; name = ''; story = ''; pick = null; for (const p of T.all) p.wear = null; tidy(true); busyWith = ''; squeeze = 0; wink = 0; const p = P(); if (was) settle(0); B.q = B.qv = 0; rest(); return was ? p : null; },
      /** Put him somewhere before anybody is looking (you were away). */
      found(where, act) { const p = typeof where === 'string' ? W.stand(where) : where; B.x = p.x; B.y = p.y; B.z = p.z; B.vx = B.vy = B.vz = 0; B.anchor = 0; away = true; B.yaw = act === 'rush' ? 2 : 0; begin(R[act]({}), act); },
      touched() { sinceTouch = 0; }, poked() { poked = clock; }, hear(n) { heard = n; }, finger(f) { finger = f ? Object.assign(finger && f.on ? finger : {}, f, { t: clock }) : null; }, soon(s) { nextAt = clock + s; }, later: rest,
      on: (x, y, z) => on(x, y, z)
    };
  }
  root.EyesGlassLife = { create: createLife };
})(typeof window === 'undefined' ? globalThis : window);
