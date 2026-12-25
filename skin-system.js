/* HAVEN skins — one glass-marble creature in different light.
   Every skin keeps the same shape, lids, rim, glow and dance; only colour and material change.
   Skins are built from a few soft gradients and points, never per-pixel textures, to spare the battery. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const materials = Object.freeze({
    original: Object.freeze({
      id: 'original',
      name: 'Your Eye',
      description: 'Its own colors, from its DNA.',
      accent: [111, 193, 202],
      link: [131, 237, 243],
      resonance: [195, 165, 255],
      rim: 1,
      caustic: 1,
      catch: 1,
      halo: 1,
      material: 'glass'
    }),
    ember: Object.freeze({
      id: 'ember',
      name: 'Ember',
      description: 'Warm amber glass with a softly glowing coal for a pupil.',
      accent: [236, 150, 82],
      link: [255, 178, 112],
      resonance: [255, 214, 150],
      rim: 0.85,
      caustic: 1.4,
      catch: 0.85,
      halo: 1.2,
      material: 'ember'
    }),
    frost: Object.freeze({
      id: 'frost',
      name: 'Frost',
      description: 'Clear, cold glass with a crisp white rim and an icy pupil.',
      accent: [196, 232, 250],
      link: [214, 242, 255],
      resonance: [190, 215, 255],
      rim: 1.75,
      caustic: 0.7,
      catch: 1.25,
      halo: 0.9,
      material: 'frost'
    }),
    nebula: Object.freeze({
      id: 'nebula',
      name: 'Nebula',
      description: 'Deep violet glass with slow, drifting specks of starlight.',
      accent: [170, 140, 250],
      link: [196, 172, 255],
      resonance: [240, 160, 230],
      rim: 1,
      caustic: 1.1,
      catch: 0.9,
      halo: 1.1,
      material: 'nebula'
    }),
    // 9.2: earned, not given. The first Gloop he deals with leaves this behind (breach.js keeps whether it has)
    gloop: Object.freeze({
      id: 'gloop',
      name: 'Gloop',
      description: 'A spilled pupil: dark jelly, an oil-slick edge, and ripples when it thinks.',
      accent: [104, 236, 212],
      link: [140, 246, 224],
      resonance: [255, 130, 196],
      rim: 0.45,
      caustic: 0.5,
      catch: 1.25,
      halo: 1.15,
      material: 'gloop'
    })
  });
  const nameKey = 'haven.skin.material.v1';
  const valid = (id) => Object.prototype.hasOwnProperty.call(materials, id);
  function rand(seed) {
    let s = seed >>> 0;
    return () => {
      s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0;
      s = Math.imul(s ^ (s >>> 13), 3266489909) >>> 0;
      return ((s ^= s >>> 16) >>> 0) / 4294967296;
    };
  }
  // Fixed point sets, made once: starlight for Nebula, frost grains for Frost.
  const stars = (() => {
    const r = rand(0x5ea7);
    return Array.from({ length: 24 }, () => {
      const a = r() * TAU,
        d = Math.sqrt(r()) * 0.92;
      return {
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        size: 0.6 + r() * 1.2,
        phase: r() * TAU,
        speed: 0.6 + r() * 1.2,
        depth: 0.4 + r() * 0.6
      };
    });
  })();
  const grains = (() => {
    const r = rand(0xf205);
    return Array.from({ length: 70 }, () => {
      const a = r() * TAU,
        d = 0.8 + r() * 0.2;
      return {
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        size: 0.4 + r() * 0.9,
        alpha: 0.05 + r() * 0.12
      };
    });
  })();
  function createHavenSkins({ read, save, draw, now }) {
    let id = read(nameKey, 'original');
    if (!valid(id)) id = 'original';
    let chosen = id; // what is saved; a look being tried on is not
    let lastChanged = 0,
      clock = 0,
      lastT = 0;
    function apply() {
      if (typeof document === 'undefined') return;
      document.documentElement.dataset.skin = id;
      const picker = document.getElementById('skinStyle'),
        small = document.getElementById('skinDescription');
      if (picker) picker.value = id;
      if (small) small.textContent = materials[id].description;
    }
    function set(value) {
      if (!valid(value)) return false;
      if (value !== chosen || value !== id) {
        id = chosen = value;
        lastChanged = now();
        save(nameKey, id);
      }
      apply();
      draw(now());
      return true;
    }
    /** Tried on for a moment: nothing is saved and nothing on the page changes. preview(null) takes it off. */
    function preview(value) {
      id = valid(value) ? value : chosen;
    }
    // Each skin maps HAVEN's mood colours into its own hue, so night, charge and alert still read differently.
    function color(v, mult, alpha, alternate = false, musicTone = null, musicMorph = 0) {
      const k = (musicTone?.strength || 0) * HavenPresence.ease(musicMorph);
      const target = alternate ? musicTone?.secondary : musicTone?.primary;
      let [r, g, b] = [v.r, v.g, v.b];
      if (id === 'ember') {
        [r, g, b] = [g * 0.9 + 66, g * 0.6 + 34, b * 0.25 + 30];
      } else if (id === 'frost') {
        [r, g, b] = [g * 0.5 + 108, g * 0.45 + 148, b * 0.4 + 170];
      } else if (id === 'nebula') {
        [r, g, b] = alternate
          ? [b * 0.75 + 60, r * 0.3 + 90, b * 0.5 + 120]
          : [b * 0.5 + 64, r * 0.4 + 96, b * 0.6 + 129];
      } else if (id === 'gloop') {
        [r, g, b] = alternate ? [b * 0.45 + 150, r * 0.4 + 70, b * 0.5 + 95] : [r * 0.6 + 34, g * 0.72 + 92, b * 0.7 + 68];
      }
      // Your HAVEN: the eye's DNA colour takes the place of the original teal.
      if (id === 'original' && root.HavenDNA && root.HavenDNA.active()) [r, g, b] = root.HavenDNA.mapColor(r, g, b);
      if (target) {
        r += k * (target[0] - r);
        g += k * (target[1] - g);
        b += k * (target[2] - b);
      }
      return (
        'rgba(' +
        [r, g, b].map((x) => clamp(Math.round(x * mult), 0, 255)).join(',') +
        ',' +
        clamp(alpha) +
        ')'
      );
    }
    // A private clock that stops with Motion Off.
    function tick(t, motion) {
      const dt = lastT ? clamp(t - lastT, 0, 90) : 0;
      lastT = t;
      if (motion) clock += dt;
      return clock;
    }
    function flicker(c) {
      return (
        0.5 +
        0.5 *
          (Math.sin(c * 0.0047) * 0.5 +
            Math.sin(c * 0.0113 + 1) * 0.3 +
            Math.sin(c * 0.023 + 2) * 0.2)
      );
    }
    function paintBody(ctx, { rx, ry, size, gx, gy, t, motion, lowPower }) {
      const c = tick(t, motion);
      if (id === 'original') return;
      ctx.save();
      if (id === 'gloop') goo(ctx, { rx, ry, size, gx, gy, c, lowPower });
      else if (id === 'ember') {
        // Smoked amber: a warm core fading into deep brown glass.
        const g = ctx.createRadialGradient(gx * 0.3, gy * 0.3, size * 0.2, 0, 0, rx * 1.1);
        g.addColorStop(0, 'rgba(60,20,4,0)');
        g.addColorStop(0.7, 'rgba(28,8,2,.42)');
        g.addColorStop(1, 'rgba(12,3,1,.8)');
        ctx.fillStyle = g;
        ctx.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
        // Two slow embers drift low in the glass.
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < 2; i++) {
          const x = Math.sin(c * 0.00027 + i * 2.4) * rx * 0.42 - gx * 0.25,
            y = ry * (0.38 + 0.12 * Math.sin(c * 0.00019 + i)) - gy * 0.2;
          const f = flicker(c + i * 900),
            e = ctx.createRadialGradient(x, y, 0, x, y, size * 0.42);
          e.addColorStop(0, `rgba(255,130,50,${0.16 * f})`);
          e.addColorStop(1, 'rgba(255,90,30,0)');
          ctx.fillStyle = e;
          ctx.beginPath();
          ctx.arc(x, y, size * 0.42, 0, TAU);
          ctx.fill();
        }
      } else if (id === 'frost') {
        // Frosted glass is lighter at the edge, the opposite of the other skins.
        const g = ctx.createRadialGradient(-size * 0.15, -size * 0.2, size * 0.1, 0, 0, rx * 1.08);
        g.addColorStop(0, 'rgba(225,245,255,.07)');
        g.addColorStop(0.72, 'rgba(190,225,245,.05)');
        g.addColorStop(1, 'rgba(205,235,255,.22)');
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = g;
        ctx.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
        for (const p of grains) {
          ctx.fillStyle = `rgba(235,250,255,${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x * rx, p.y * ry, p.size, 0, TAU);
          ctx.fill();
        }
      } else if (id === 'nebula') {
        const g = ctx.createRadialGradient(0, 0, size * 0.25, 0, 0, rx * 1.1);
        g.addColorStop(0, 'rgba(20,8,50,0)');
        g.addColorStop(0.7, 'rgba(14,5,38,.4)');
        g.addColorStop(1, 'rgba(6,2,20,.82)');
        ctx.fillStyle = g;
        ctx.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
        ctx.globalCompositeOperation = 'screen';
        // Two soft clouds sit deep in the glass; they shift against the gaze for depth.
        const clouds = [
          [220, 90, 200, -0.35, 0.25],
          [90, 120, 255, 0.38, -0.2]
        ];
        clouds.forEach(([r, g2, b, ox, oy], i) => {
          const x = rx * (ox + 0.08 * Math.sin(c * 0.00016 + i * 3)) - gx * 0.4,
            y = ry * (oy + 0.08 * Math.cos(c * 0.00013 + i)) - gy * 0.4;
          const cl = ctx.createRadialGradient(x, y, 0, x, y, size * 0.62);
          cl.addColorStop(0, `rgba(${r},${g2},${b},.17)`);
          cl.addColorStop(1, `rgba(${r},${g2},${b},0)`);
          ctx.fillStyle = cl;
          ctx.beginPath();
          ctx.arc(x, y, size * 0.62, 0, TAU);
          ctx.fill();
        });
        // Starlight: slowly turning, twinkling, with deeper stars shifting more.
        const turn = c * 0.000025,
          co = Math.cos(turn),
          si = Math.sin(turn);
        for (let i = 0; i < stars.length; i += lowPower ? 2 : 1) {
          const s = stars[i];
          const x = (s.x * co - s.y * si) * rx - gx * 0.6 * s.depth,
            y = (s.x * si + s.y * co) * ry - gy * 0.6 * s.depth;
          const tw = motion
            ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(c * 0.0016 * s.speed + s.phase))
            : 0.7;
          ctx.fillStyle = `rgba(235,225,255,${0.75 * tw})`;
          ctx.beginPath();
          ctx.arc(x, y, s.size, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    // ---- Gloop
    const OIL = [[255, 92, 168], [255, 190, 110], [120, 255, 190], [92, 190, 255], [168, 122, 255]];
    function oil(ctx, turn, r, a) {
      if (!ctx.createConicGradient) {
        const l = ctx.createLinearGradient(-r, -r, r, r);
        OIL.forEach((q, i) => l.addColorStop(i / 4, `rgba(${q},${a})`));
        return l;
      }
      const g = ctx.createConicGradient(turn, 0, 0);
      for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(${OIL[i % 5]},${a * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7)))})`);
      return g;
    }
    // Where its edge is just now, as a share of his own outline: never quite round, and heavier underneath.
    const edge = (q, s) => 1 + 0.018 * Math.sin(q * 3 + s * 1.7) + 0.013 * Math.sin(q * 5 - s * 2.3) + 0.010 * Math.sin(q * 2 + s * 1.1);
    function blob(ctx, rx, ry, k, s) {
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const q = (i / 48) * TAU, e = edge(q, s) * k;
        ctx.lineTo(Math.cos(q) * rx * e, Math.sin(q) * ry * e);
      }
      ctx.closePath();
    }
    function goo(ctx, { rx, ry, size, gx, gy, c, lowPower }) {
      const s = c / 1000;
      ctx.fillStyle = 'rgba(3,2,14,.93)';
      ctx.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round';
      // oil on the dark: bands that follow the edge inward and lose their colour as they go
      const n = lowPower ? 4 : 7;
      for (let k = 0; k < n; k++) {
        const u = k / n;
        blob(ctx, rx, ry, 0.99 - u * 0.36, s * (k % 2 ? 1 : -1) * 0.6 + k * 0.4);
        ctx.strokeStyle = oil(ctx, s * 0.5 * (k % 2 ? 1 : -1) + k, rx, 0.50 * (1 - u) + 0.03);
        ctx.lineWidth = size * (0.034 - 0.014 * u);
        ctx.stroke();
        if (k < 3) {
          ctx.globalAlpha = 0.20;
          ctx.lineWidth = size * (0.20 + 0.10 * k);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      const deep = ctx.createRadialGradient(gx, gy, 0, gx, gy, size * 0.86);
      deep.addColorStop(0, 'rgba(92,240,214,.42)');
      deep.addColorStop(0.45, 'rgba(70,170,220,.13)');
      deep.addColorStop(1, 'rgba(120,90,255,0)');
      ctx.fillStyle = deep;
      ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
      for (let i = 0; i < stars.length; i += lowPower ? 3 : 2) {
        const p = stars[i];
        ctx.fillStyle = `rgba(226,232,255,${0.2 + 0.6 * Math.abs(Math.sin(s * 1.5 * p.speed + p.phase))})`;
        ctx.beginPath();
        ctx.arc(p.x * rx * 0.86 - gx * 0.4 * p.depth, p.y * ry * 0.86 - gy * 0.4 * p.depth, p.size * size * 0.008, 0, TAU);
        ctx.fill();
      }
    }
    // What it is thinking about: rings running out from his pupil, as if something had just been dropped in.
    function ripples(ctx, { gx, gy, size, motion }) {
      const s = clock / 1000;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const u = motion ? (s * 0.42 + i / 5) % 1 : (i + 0.5) / 5, r = size * (0.12 + u * 0.70);
        ctx.strokeStyle = i % 2 ? `rgba(92,240,214,${0.7 * (1 - u)})` : `rgba(226,232,255,${0.6 * (1 - u)})`;
        ctx.lineWidth = size * 0.028 * (1 - u * 0.6);
        ctx.beginPath();
        ctx.ellipse(gx, gy, r, r * 0.86, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    // His lids are the same stuff: dark jelly you can nearly see through, with the oily edge, sagging a little and slow to settle.
    const sagged = { upper: 0, lower: 0, vu: 0, at: 0 };
    function gooLids(ctx, { rx, ry, lids }) {
      const s = clock / 1000, dt = clamp(s - sagged.at, 0, 0.05);
      sagged.at = s;
      // the lower edge lags behind the lid itself, so a blink wobbles
      sagged.vu += ((lids.upper - sagged.upper) * 420 - sagged.vu * 20) * dt;
      sagged.upper += sagged.vu * dt;
      const lag = clamp(lids.upper - sagged.upper, -0.25, 0.25), N = 40;
      const line = (up, v) => (i) => {
        const q = (i / N) * 2 - 1, arch = Math.sqrt(Math.max(0, 1 - q * q));
        const drip = 0.030 * Math.sin(q * 5.2 + s * 0.7) + 0.022 * Math.sin(q * 9.1 - s * 0.9) + 0.055 * Math.exp(-Math.pow((q - 0.34 - 0.05 * Math.sin(s * 0.3)) / 0.13, 2)) + 0.035 * Math.exp(-Math.pow((q + 0.46) / 0.11, 2));
        const open = 1 - v * 2.0, y = (up ? -arch * open : arch * open) + (up ? 1 : -0.4) * (drip * (0.5 + v) - lag * 0.35 * arch) * Math.min(1, v * 6) * arch;
        return [q * rx, y * ry];
      };
      for (const [up, v] of [[true, clamp(lids.upper)], [false, clamp(lids.lower)]]) {
        if (v < 0.012) continue;
        // the two meet in the middle: the upper one does most of the way
        const at = line(up, up ? v * 0.75 : v * 0.40), k = up ? -1 : 1, shape = () => {
          ctx.beginPath();
          for (let i = 0; i <= N; i++) ctx.lineTo(...at(i));
          for (let i = N; i >= 0; i--) { const q = (i / N) * 2 - 1; ctx.lineTo(q * rx * 1.01, k * Math.sqrt(Math.max(0, 1 - q * q)) * ry * 1.01); }
          ctx.closePath();
        };
        ctx.globalCompositeOperation = 'source-over';
        shape();
        const y = at(N / 2)[1], g = ctx.createLinearGradient(0, k * ry, 0, y);
        g.addColorStop(0, 'rgba(8,5,26,.84)');
        g.addColorStop(0.65, 'rgba(12,8,38,.76)');
        g.addColorStop(1, 'rgba(24,18,58,.62)');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.save();
        shape();
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        for (const [d, a, w] of [[0.17, 0.30, 0.10], [0.10, 0.34, 0.016], [0.24, 0.20, 0.013], [0.38, 0.12, 0.012]]) {
          ctx.beginPath();
          for (let i = 0; i <= N; i++) { const p = at(i), q = (i / N) * 2 - 1; ctx.lineTo(p[0] * (1 - d * 0.1), p[1] + k * d * ry * Math.sqrt(Math.max(0, 1 - q * q))); }
          ctx.strokeStyle = oil(ctx, s * 0.4 + d * 9, rx, a);
          ctx.lineWidth = rx * w;
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
        const fade = Math.min(1, v * 8);
        for (const [w, a] of [[0.075, 0.28], [0.026, 0.95]]) {
          ctx.beginPath();
          for (let i = 0; i <= N; i++) ctx.lineTo(...at(i));
          ctx.strokeStyle = oil(ctx, -s * 0.9 + (up ? 0 : 2), rx, a * fade);
          ctx.lineWidth = rx * w;
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(255,255,255,${0.45 * fade})`;
        ctx.lineWidth = Math.max(0.5, rx * 0.008);
        ctx.stroke();
      }
    }
    // Outside him, painted last: the edge that will not hold still, and a few drops that will not stay.
    function paintAround(ctx, { cx, cy, rx, ry, m, pose, motion, lowPower, lids, alpha = 1 }) {
      if (id !== 'gloop' || !(alpha > 0.02) || rx < 6) return;
      const s = clock / 1000, p = pose || { tilt: 0, sx: 1, sy: 1 };
      void motion;
      ctx.save();
      ctx.globalAlpha *= clamp(alpha);
      ctx.translate(cx, cy);
      if (m) ctx.transform(m[0], m[2], m[1], m[3], 0, 0);
      else {
        ctx.rotate(p.tilt);
        ctx.scale(p.sx, p.sy);
      }
      ctx.lineJoin = 'round';
      if (lids) gooLids(ctx, { rx, ry, lids });
      ctx.globalCompositeOperation = 'source-over';
      blob(ctx, rx, ry, 1.012, s);
      ctx.strokeStyle = 'rgba(3,2,14,.95)';
      ctx.lineWidth = rx * 0.085;
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (const [w, a, t] of [[0.13, 0.34, -1], [0.045, 1, -1.2]]) {
        blob(ctx, rx, ry, 1.03, s);
        ctx.strokeStyle = oil(ctx, s * t, rx, a);
        ctx.lineWidth = rx * w;
        ctx.stroke();
      }
      blob(ctx, rx, ry, 1.03, s);
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = Math.max(0.6, rx * 0.011);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineCap = 'round';
      ctx.lineWidth = rx * 0.045;
      for (const [a, b] of [[-2.45, -1.98], [-1.80, -1.74]]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.86, ry * 0.86, 0, a, b);
        ctx.stroke();
      }
      for (let i = 0; i < (lowPower ? 3 : 5); i++) {
        const q = s * (0.34 + 0.05 * i) + (i * TAU) / 5, d = 1.24 + 0.07 * Math.sin(s * 1.3 + i * 2), x = Math.cos(q) * rx * d, y = Math.sin(q) * ry * d * 0.94, r = rx * (0.034 + 0.018 * ((i * 7) % 3));
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#030210';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(${OIL[i]},.95)`;
        ctx.lineWidth = r * 0.42;
        ctx.stroke();
      }
      ctx.restore();
    }
    // Drawn just before the pupil: Ember's pupil is a coal that breathes unevenly.
    function paintIris(ctx, { gx, gy, size, t, motion }) {
      if (id === 'gloop') return ripples(ctx, { gx, gy, size, motion });
      if (id !== 'ember') return;
      const f = motion ? flicker(clock * 1.6) : 0.6;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, size * 0.36);
      g.addColorStop(0, `rgba(255,190,110,${0.22 + 0.2 * f})`);
      g.addColorStop(0.5, `rgba(255,120,50,${0.08 + 0.08 * f})`);
      g.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, size * 0.36, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    function palette() {
      return materials[id];
    }
    apply();
    return {
      get value() {
        return id;
      },
      materials,
      available: () => Object.values(materials),
      set,
      apply,
      palette,
      color,
      paintBody,
      paintIris,
      paintAround,
      get gooey() {
        return id === 'gloop';
      },
      lidColor: () => (id === 'gloop' ? [62, 74, 128] : null),
      preview,
      get chosen() {
        return chosen;
      },
      get changedAt() {
        return lastChanged;
      },
      diagnostics: () => ({
        id,
        material: materials[id].material,
        materialTime: Math.round(clock),
        renderer: 'glass-' + materials[id].material
      })
    };
  }
  root.createHavenSkins = createHavenSkins;
  if (typeof module !== 'undefined') module.exports = { createHavenSkins, materials };
})(typeof window === 'undefined' ? globalThis : window);
