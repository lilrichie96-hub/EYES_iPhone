/* EYES 4.4.8: the charging heartbeat (concept: David · direction: Richie).
   Plugging EYES in makes a heartbeat that was always there visible. It lives INSIDE the iris:
   an EKG-shaped electrical impulse rises from deep beside the pupil, splits, and runs up both
   sides of the iris along its own curvature, lighting the fibres it passes, until the two arms
   meet at the top. Each beat is a double beat (lub · dub): a soft radial swell of internal light,
   a tiny iris expansion and a slight pupil tighten. No graph, no widget, no numbers.

   Restraint: prominent for the first few beats after the charger connects, then only an
   occasional quiet beat every 15–45 s. At 100 % one fuller surge, then it settles.
   It asks for frames only while a beat is actually moving (fps() is 0 between beats), reads the
   real battery state the launcher already receives (no polling, no permissions), and stops
   within a fraction of a second when power disconnects.

   Battery personality (an artistic rhythm, not a measurement):
     low   weak, slow, delicate     mid   steady, healthy     near full   fuller, brighter
   The tempo changes only a little with charge: brighter, not faster. */
'use strict';
(function (root) {
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const outCubic = (x) => { x = clamp(x); return 1 - (1 - x) * (1 - x) * (1 - x); };
  const g = (x, c, w) => Math.exp(-((x - c) / w) * ((x - c) / w));
  // One EKG complex laid along the trail. x = 0 is the travelling head (newest), 1 the tail (oldest):
  // T wave just behind the head, then S, the sharp R spike, Q, and a small P wave furthest back.
  const ekg = (x) =>
    0.17 * g(x, 0.12, 0.07) - 0.17 * g(x, 0.335, 0.024) + g(x, 0.4, 0.021) - 0.13 * g(x, 0.462, 0.02) + 0.11 * g(x, 0.68, 0.05);
  // A beat's push on the body: a quick rise, a soft biological decay (ms).
  const kick = (ms) => (ms < 0 ? 0 : ms < 70 ? ms / 70 : Math.exp(-(ms - 70) / 280));

  // Fixed fibre angles (not random per frame): a gently irregular ring, like stroma.
  const FIBRES = Array.from({ length: 30 }, (_, i) => (i / 30) * TAU + 0.09 * Math.sin(i * 2.39) + 0.05 * Math.sin(i * 5.1));

  root.createEyesHeartbeat = function createEyesHeartbeat({ random = Math.random } = {}) {
    let known = false, charging = false, battery = 60, saver = false;
    let session = null;          // one charging session: { at, arrivalEnd, surged }
    let beats = [];              // { at, dur, k, kind: 'lub' | 'dub' | 'surge' }
    let nextAt = Infinity, lastTick = -Infinity, fadeAt = -Infinity, attend = null;
    const rand = (a, b) => a + (b - a) * random();

    // The heartbeat's character at this charge. e: 0 nearly empty … 1 full.
    function character(b = battery) {
      const e = clamp((b - 8) / 87);
      return {
        amp: mix(0.46, 1, e),                       // how much the impulse lifts out of the iris
        bright: mix(0.55, 1.08, ease(e)),           // how much light it carries
        width: mix(0.72, 1.22, e),                  // thin and delicate when tired, fuller near full
        beat: mix(1480, 1080, e),                   // time between heartbeats in the opening run
        split: mix(330, 250, e),                    // lub → dub gap
        travel: mix(1350, 1050, e)                  // bottom → top
      };
    }
    function heartbeatAt(at, k, c = character()) {
      const j = rand(-40, 40);                      // never metronomic
      beats.push({ at: at + j, dur: c.travel, k, kind: 'lub' });
      beats.push({ at: at + j + c.split, dur: c.travel * 0.9, k: k * 0.6, kind: 'dub' });
      return at + j + c.split + c.travel * 0.9;
    }
    function endOf() { return beats.reduce((e, b) => Math.max(e, b.at + b.dur), -Infinity); }
    function occasional(t, first) {
      const c = session || {};
      if (c.surged) return t + rand(48000, 75000);                      // settled at full
      const long = session && t - session.at > 10 * 60000 ? 1.45 : 1;   // a long charge grows quieter
      const tired = battery <= 20 ? 1.2 : 1;
      return t + (first ? rand(9000, 15000) : rand(16000, 30000)) * long * tired * (saver ? 1.4 : 1);
    }
    function surge(t) {
      if (!session || session.surged) return;
      session.surged = true;
      const at = Math.max(t + 500, endOf() + 450);
      beats.push({ at, dur: 1700, k: 1.25, kind: 'surge' });
      nextAt = occasional(at + 1700);
    }

    // Fed from the launcher's 'system' message (Android's own BATTERY_CHANGED broadcast).
    function update({ charging: on, battery: b, known: k, saver: s, asleep = false, gentle = false }, t) {
      const was = charging, wasKnown = known, before = battery;
      known = !!k; charging = known && !!on; saver = !!s;
      battery = Number.isFinite(b) ? b : battery;
      if (!charging) {
        if (was) { fadeAt = t; session = null; nextAt = Infinity; attend = null; }
        return;
      }
      if (!was) {
        session = { at: t, surged: false };
        fadeAt = -Infinity;
        beats = [];
        if (!wasKnown) {
          // The app just opened on a phone that was already charging: no ceremony, just let it be there.
          nextAt = t + rand(4000, 9000);
          return;
        }
        // Charging begins. Attention leads (the existing charge reaction looks down toward the power),
        // the pupil tightens, then the first impulse wakes deep in the iris.
        const c = character(), quiet = saver || asleep;
        const n = quiet ? 2 : gentle ? 3 : 4;
        attend = { at: t, hold: 0 };
        let at = t + 380, end = at;
        for (let i = 0; i < n; i++) {
          end = heartbeatAt(at, (asleep ? 0.55 : 1) * (1 - 0.13 * i), c);
          at += c.beat * (1 + 0.05 * i);           // the run relaxes as it goes
        }
        attend.hold = end;
        session.arrivalEnd = end;
        if (battery >= 100) surge(t);
        else nextAt = occasional(end, true);
        return;
      }
      if (before < 100 && battery >= 100) surge(t);
    }
    // Lazily schedule the occasional beat; never replay a backlog after the screen was off.
    function tick(t, { asleep = false } = {}) {
      if (t - lastTick > 2000) {
        beats = beats.filter((b) => b.at + b.dur > t && b.at > t - 200);
        if (attend && t > attend.hold) attend = null;
        if (charging && nextAt < t) nextAt = t + rand(2500, 6000);
      }
      lastTick = t;
      beats = beats.filter((b) => b.at + b.dur > t);
      if (charging && t >= nextAt && !beats.length) {
        const settled = session && session.surged;
        heartbeatAt(t, (settled ? 0.2 : 0.34) * (asleep ? 0.6 : 1));
        nextAt = asleep ? t + rand(35000, 55000) : occasional(t);
      }
    }
    function fade(t) { return charging ? 1 : 1 - clamp((t - fadeAt) / 220); }
    function attention(t) {
      if (!attend) return 0;
      const inA = ease((t - attend.at) / 350), out = 1 - ease((t - attend.hold) / 1500);
      if (t - attend.hold > 1500) { attend = null; return 0; }
      return inA * out;
    }
    function active(t) {
      if (!charging && t - fadeAt > 220) return false;
      return !!attend || beats.some((b) => t >= b.at - 40 && t < b.at + b.dur);
    }
    // The loop asks for frames only while something is actually moving.
    function fps(t, { lowPower = false, asleep = false } = {}) {
      tick(t, { asleep });
      return active(t) ? (lowPower ? 24 : 40) : 0;
    }
    // Body response: multipliers for the renderer's pupil and iris scale (all 1 when idle).
    function shape(t, { gentle = false } = {}) {
      const f = fade(t);
      if (f <= 0) return { pupil: 1, iris: 1 };
      let pupil = 1 - 0.09 * attention(t), iris = 1;
      for (const b of beats) {
        const k = kick(t - b.at) * b.k;
        if (b.kind === 'dub') { iris += 0.007 * k; continue; }
        iris += (b.kind === 'surge' ? 0.022 : 0.013) * k;
        pupil -= (b.kind === 'surge' ? 0.05 : 0.022) * k;
      }
      const soft = gentle ? 0.4 : 1;
      return { pupil: 1 + (pupil - 1) * soft * f, iris: 1 + (iris - 1) * soft * f };
    }

    // Painted from eye-render's paintMaterial hook: after the iris and its DNA pattern, before the pupil,
    // so the waveform sits under the glass and the pupil and centre always stay clear.
    function paint(ctx, { gx, gy, irisRadius: R, pupilR, t, tint, lowPower = false, alpha = 1 }) {
      const f = fade(t) * alpha;
      if (f <= 0.01 || !beats.length) return;
      const c = character();
      const p0 = Math.max(pupilR * 1.22, R * 0.3), ringR = mix(p0, R * 0.9, 0.5);
      ctx.save();
      ctx.beginPath(); ctx.arc(gx, gy, R * 0.97, 0, TAU); ctx.clip();
      ctx.globalCompositeOperation = 'screen';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const N = lowPower ? 16 : 30, L = 1.2;
      const ORIGIN = Math.PI / 2;                   // the bottom of the iris, where the power comes in
      for (const b of beats) {
        const ms = t - b.at;
        if (ms < 0 || ms >= b.dur) continue;
        const u = ms / b.dur, surgeK = b.kind === 'surge' ? 1 : 0;
        const life = Math.min(1, u / 0.07) * (1 - ease((u - 0.78) / 0.22)) * f;
        const k = b.k * life, light = c.bright * k;
        if (light < 0.01) continue;
        const travelled = Math.PI * outCubic(u * 1.06);            // bottom → top on each side
        const depth = ease(u / 0.2);                               // born deep, beside the pupil
        const r = mix(p0 * 0.98, ringR, depth);
        // 1) a soft swell of internal light from the pupil outward (the radial beat)
        if (b.kind !== 'dub' || !lowPower) {
          const sw = ease(u / (0.5 + 0.2 * surgeK)), rr = mix(p0, R * (0.92 + 0.08 * surgeK), sw);
          const ring = ctx.createRadialGradient(gx, gy, Math.max(0, rr - R * 0.2), gx, gy, rr + R * 0.08);
          const a = (b.kind === 'dub' ? 0.08 : 0.15 + 0.1 * surgeK) * light * (1 - sw);
          ring.addColorStop(0, tint(1.1, 0)); ring.addColorStop(0.7, tint(1.3, a)); ring.addColorStop(1, tint(1.1, 0));
          const rb = Math.min(R, rr + R * 0.08); ctx.fillStyle = ring; ctx.fillRect(gx - rb, gy - rb, rb * 2, rb * 2);
        }
        for (const side of [1, -1]) {
          const head = ORIGIN - side * travelled;
          const hx = gx + Math.cos(head) * r, hy = gy + Math.sin(head) * r;
          // 2) the light it carries brightens whatever DNA structure lies beneath it
          const pr = R * (0.3 + 0.12 * surgeK), pool = ctx.createRadialGradient(hx, hy, 0, hx, hy, pr);
          pool.addColorStop(0, tint(1.55, 0.3 * light)); pool.addColorStop(1, tint(1.1, 0));
          ctx.fillStyle = pool; ctx.fillRect(hx - pr, hy - pr, pr * 2, pr * 2);   // only its own footprint
          // 3) the fibres it passes light up and linger for a moment
          if (!lowPower || b.kind !== 'dub') {
            ctx.lineWidth = Math.max(0.6, R * 0.012 * c.width);
            for (const a0 of FIBRES) {
              // how far behind the head this fibre sits, along this arm's direction of travel
              let behind = (a0 - head) * side;
              behind = ((behind % TAU) + TAU) % TAU; if (behind > Math.PI) behind -= TAU;
              if (behind < -0.18 || behind > Math.min(0.75, travelled + 0.1)) continue;
              const lit = (behind < 0 ? g(behind, 0, 0.12) : Math.exp(-behind / 0.32)) * light;
              if (lit < 0.03) continue;
              const r0 = p0 * 1.02, r1 = R * 0.9, bend = 0.14 * side;
              ctx.strokeStyle = tint(1.6, 0.34 * lit);
              ctx.beginPath();
              ctx.moveTo(gx + Math.cos(a0) * r0, gy + Math.sin(a0) * r0);
              ctx.quadraticCurveTo(gx + Math.cos(a0 + bend) * (r0 + r1) * 0.5, gy + Math.sin(a0 + bend) * (r0 + r1) * 0.5,
                gx + Math.cos(a0 + bend * 0.6) * r1, gy + Math.sin(a0 + bend * 0.6) * r1);
              ctx.stroke();
            }
          }
          // 4) the impulse itself: an EKG complex bent along the iris, under the glass
          const span = Math.min(L, travelled + 0.0001), amp = R * 0.15 * c.amp * Math.min(1, b.k) * (1 + 0.25 * surgeK) * depth;
          const pts = [];
          for (let i = 0; i <= N; i++) {
            const x = i / N, s = x * span, ang = head + side * s;
            const rad = r + ekg(s / L) * amp;          // a young impulse shows only its leading edge
            pts.push(gx + Math.cos(ang) * rad, gy + Math.sin(ang) * rad);
          }
          // three alpha bands (head bright → tail faint) keep it to a handful of strokes
          const bands = [[0, 0.34, 1], [0.32, 0.67, 0.55], [0.65, 1, 0.2]];
          for (const [wide, core] of [[R * 0.085 * c.width * (0.6 + 0.4 * light), false], [R * 0.022 * c.width, true]]) {
            ctx.lineWidth = Math.max(core ? 0.8 : 2, wide);
            for (const [a, z, w] of bands) {
              const i0 = Math.floor(a * N), i1 = Math.ceil(z * N);
              ctx.strokeStyle = core ? `rgba(240,255,252,${clamp(0.9 * light * w)})` : tint(1.5, 0.3 * light * w);
              ctx.beginPath(); ctx.moveTo(pts[i0 * 2], pts[i0 * 2 + 1]);
              for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
              ctx.stroke();
            }
          }
        }
        // 5) the two arms meet at the top: a brief soft bloom (fuller at the 100 % surge)
        const meet = clamp((u - 0.7) / 0.3);
        if (meet > 0) {
          const mx = gx, my = gy - r, bloomR = R * (0.22 + 0.2 * surgeK);
          const m = ctx.createRadialGradient(mx, my, 0, mx, my, bloomR);
          m.addColorStop(0, tint(1.5, (0.26 + 0.2 * surgeK) * light * Math.sin(Math.PI * meet)));
          m.addColorStop(1, tint(1.1, 0));
          ctx.fillStyle = m; ctx.fillRect(mx - bloomR, my - bloomR, bloomR * 2, bloomR * 2);
        }
        if (surgeK && u > 0.55) {                    // the surge closes the circuit all the way round
          const k2 = Math.sin(Math.PI * clamp((u - 0.55) / 0.45));
          ctx.lineWidth = R * 0.03 * c.width;
          ctx.strokeStyle = tint(1.35, 0.13 * k2 * f);
          ctx.beginPath(); ctx.arc(gx, gy, ringR, 0, TAU); ctx.stroke();
        }
      }
      ctx.restore();
    }
    function diagnostics() {
      return { charging, battery, active: beats.length > 0, surged: !!(session && session.surged), nextIn: Number.isFinite(nextAt) ? Math.round(nextAt - lastTick) : null };
    }
    return { update, tick, fps, busy: active, shape, paint, diagnostics };
  };
})(typeof window === 'undefined' ? globalThis : window);
