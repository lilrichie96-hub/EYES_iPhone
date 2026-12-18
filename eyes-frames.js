/* EYES 7.0 · Frames on phones. A Frame is an official transformation with one identity everywhere (Behind the Iris,
   docs/FRAMES.md "Frame contract"): the same four ids, names and bodies. Godot doesn't run here, so the real Frames were
   filmed there with an empty socket, and this draws the owner's own living Eye inside it, lit in its own colour.

   Ownership ("eyes.frames.v1" on this phone) is only ever copied from the world that awards it: {v:1, own:{id:{src, at}}, worn}.
   It is a set: learning the same Frame twice changes nothing, and nothing here can unlock one. Practice lends all four
   without writing anything. Combat numbers belong to each game and are not part of this. */
'use strict';
(function (root) {
  const IDS = ['vanguard', 'titan', 'wisp', 'strider'], KEY = 'eyes.frames.v1', TAU = Math.PI * 2;
  const INFO = {
    vanguard: { name: 'Vanguard', title: 'The Light Knight', line: 'A steady blade and a shield that answers back.', acc: [140, 204, 255],
      glare: ['Slash', 'a clean cut'], blink: ['Parry', 'guard, and strike back'], charge: ['Charge', 'gather · +2 charge'] },
    titan: { name: 'Titan', title: 'The Ancient Colossus', line: 'Slow, enormous and very hard to move.', acc: [255, 148, 107],
      glare: ['Cross', 'a fist like a door'], blink: ['Brace', 'a wall · +1 charge'], charge: ['Charge', 'gather · +1 charge'] },
    wisp: { name: 'Wisp', title: 'The Astral Mage', line: 'Throws stars around a guard and mends as it gathers.', acc: [230, 158, 255],
      glare: ['Comet', 'finds a way past a guard'], blink: ['Veil', 'guard · +1 charge'], charge: ['Gather', '+2 charge, mends a little'] },
    strider: { name: 'Strider', title: 'The Wild Runner', line: 'Four legs, no patience. A single blow will not find it.', acc: [115, 242, 217],
      glare: ['Rake', 'quick and sharp'], blink: ['Slip', 'evades one blow · +2 charge'], charge: ['Charge', 'gather · +2 charge'] }
  };
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a)})`;

  // ---------------------------------------------------------------- ownership
  function read() {
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    const own = {}; if (s && s.v === 1 && s.own) for (const id of IDS) if (s.own[id] && typeof s.own[id].src === 'string') own[id] = { src: s.own[id].src.slice(0, 32), at: Number(s.own[id].at) || 0 };
    return { v: 1, own, worn: s && (own[s.worn] ? s.worn : '') || '' };
  }
  const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  /** Frames awarded elsewhere, told by the owner's own companion. Returns the new ones. */
  function learn(list, src) {
    if (!Array.isArray(list)) return [];
    const s = read(), fresh = IDS.filter((id) => list.includes(id) && !s.own[id]); if (!fresh.length) return [];
    fresh.forEach((id) => { s.own[id] = { src: String(src || 'behind-the-iris'), at: Date.now() }; }); if (!s.worn) s.worn = fresh[0];
    write(s); return fresh;
  }
  const owned = () => Object.keys(read().own), worn = () => read().worn;
  function wear(id) { const s = read(); s.worn = s.own[id] ? id : ''; write(s); return s.worn; }

  // ---------------------------------------------------------------- pictures
  const sheets = {};
  // The app lives at file:///android_asset (no fetch there) and its content policy admits pictures only as blob: or data:.
  // So each Frame's two pictures travel inside a small script of the app's own, loaded the first time it is needed.
  function art(id) {
    const A = root.EyesFramesArt || (root.EyesFramesArt = {}); if (A[id]) return Promise.resolve(A[id]);
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'frames/' + id + '.js'; s.onload = () => { s.remove(); A[id] ? ok(A[id]) : no(Error(id)); }; s.onerror = () => { s.remove(); no(Error(id)); }; document.head.append(s); });
  }
  async function image(b64) {
    const raw = atob(b64), u8 = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u8], { type: 'image/webp' }));
    try { return await new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = no; i.src = url; }); }
    finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
  }
  function load(id) {
    if (!IDS.includes(id) || !root.EyesFramesData) return Promise.resolve(null);
    const s = sheets[id] || (sheets[id] = { meta: root.EyesFramesData[id], tints: {} });
    return s.p || (s.p = art(id).then((x) => Promise.all(x.map(image))).then(([a, b]) => { delete root.EyesFramesArt[id]; s.img = a; s.glow = b; return s; }, () => { s.p = null; return null; }));
  }
  function tinted(s, c) {
    const key = c.map((v) => v >> 4).join(); if (s.tints[key]) return s.tints[key];
    const cv = document.createElement('canvas'); cv.width = s.glow.width; cv.height = s.glow.height; const g = cv.getContext('2d');
    g.drawImage(s.glow, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rgba(c.map((v) => mix(v, 255, .2)), 1); g.fillRect(0, 0, cv.width, cv.height);
    const ks = Object.keys(s.tints); if (ks.length > 2) delete s.tints[ks[0]];
    return (s.tints[key] = cv);
  }
  function drop(keep) { for (const id of IDS) if (sheets[id] && !(keep || []).includes(id)) delete sheets[id]; }

  /** One worn Frame. k: how much of the Eye's place it has taken (0 bare .. 1 standing in the Frame). */
  class Player {
    constructor(id, color, flip) { this.id = id; this.color = color; this.flip = flip; this.sheet = null; this.clip = 'idle'; this.t0 = 0; this.k = 0; this.goal = 0; this.gone = false; this.energy = 0; load(id).then((s) => { this.sheet = s; }); }
    play(clip, t, hold) { this.clip = clip; this.t0 = t; this.hold = !!hold; if (clip === 'summon') { this.goal = 1; this.k = Math.max(this.k, .02); } if (clip === 'dismiss') this.goal = 0; }
    stand() { this.clip = 'idle'; this.goal = this.k = 1; }
    step(t, dt) {
      const a = this.goal - this.k; this.k += a * Math.min(1, dt * (this.goal ? 7 : 5)); if (Math.abs(a) < .01) this.k = this.goal;
      this.energy = Math.max(0, this.energy - dt * 2.2);
      if (this.clip === 'dismiss' && this.over(t)) this.gone = true;
    }
    len(c) { const m = root.EyesFramesData[this.id].clips[c]; return m.f.length / m.fps; }
    over(t) { return t - this.t0 >= this.len(this.clip); }
    cell(t) {
      let c = this.clip, m = root.EyesFramesData[this.id].clips[c], i = Math.floor((t - this.t0) * m.fps);
      if (c !== 'idle' && i >= m.f.length) { if (this.hold || c === 'dismiss') i = m.f.length - 1; else { this.clip = c = 'idle'; this.t0 = t; m = root.EyesFramesData[this.id].clips.idle; i = 0; } }
      if (c === 'idle') { const n = m.f.length * 2 - 2; i = ((i % n) + n) % n; if (i >= m.f.length) i = n - i; }
      return m.f[Math.max(0, i)];
    }
    /** Draws the body so that its socket sits exactly on the Eye at (x, y) with radius r. */
    draw(g, x, y, r, t, alpha, sx) {
      const s = this.sheet; if (!s || this.gone) return;
      const f = this.cell(t), [fx, fy, w, h, ox, oy, ex, ey, er] = f, k = r / er, dir = this.flip ? -1 : 1;
      if (w <= 0 || h <= 0) return;
      g.save(); g.translate(x, y); g.scale(dir * (sx || 1), 1); g.globalAlpha = clamp(alpha);
      const dx = (ox - ex) * k, dy = (oy - ey) * k;
      g.drawImage(s.img, fx, fy, w, h, dx, dy, w * k, h * k);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(alpha * (.85 + .12 * Math.sin(t * 3)));
      const L = tinted(s, this.color); g.drawImage(L, fx / 2, fy / 2, w / 2, h / 2, dx, dy, w * k, h * k);
      if (this.energy > .02) { g.globalAlpha = clamp(alpha * this.energy); g.drawImage(L, fx / 2, fy / 2, w / 2, h / 2, dx, dy, w * k, h * k); }
      g.restore();
    }
  }

  // ---------------------------------------------------------------- what their moves look like in the arena
  function star(g, x, y, r, rot, n = 4) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * .34 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  const FX = {
    // a crescent of light that crosses the target (big: the Vanguard's Sweeping Light, all the way round)
    'fr-slash'(g, f, u) {
      const k = clamp(u / f.dur), x = f.to.px, y = f.to.py, R = f.to.s * (f.big ? .72 : .5), d = f.to.px > f.from.px ? 1 : -1, sweep = f.big ? TAU * .95 : 2.5, head = -2.2 + sweep * Math.min(1, k * 1.9), tail = -2.2 + sweep * clamp(k * 1.9 - .55), a = 1 - clamp((k - .55) / .45);
      g.save(); g.translate(x, y); g.scale(d, 1); g.rotate(f.big ? -.25 : f.tilt || 0); g.scale(1, f.big ? .42 : .9); g.lineCap = 'round';
      for (const [w, c, q] of [[22, f.c, .18], [10, f.c, .5], [3.4, [255, 255, 255], .95]]) { g.strokeStyle = rgba(c, q * a); g.lineWidth = w * (f.big ? 1.3 : 1); g.beginPath(); g.arc(0, 0, R, tail, Math.max(tail + .02, head)); g.stroke(); }
      g.restore();
    },
    // three wandering stars that arrive together
    'fr-stars'(g, f, u) {
      const k = clamp(u / f.travel), x0 = f.from.px, y0 = f.from.py, x1 = f.to.px, y1 = f.to.py; if (u > f.travel) return;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) {
        const q = clamp(k - j * .035), b = Math.sin(q * Math.PI) * (i - 1) * f.from.s * .42, L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
        g.fillStyle = rgba(j ? f.c : [255, 255, 255], j ? .5 - j * .06 : 1); star(g, mix(x0, x1, q) + nx * b, mix(y0, y1, q) + ny * b, (j ? 7 - j * .7 : 11) * (f.from.s / 170), u * 9 + i);
      }
    },
    // Lumen Bloom: petals of light open under the target
    'fr-bloom'(g, f, u) {
      const k = clamp(u / f.dur), o = k < .35 ? k / .35 : 1, a = 1 - clamp((k - .5) / .5), x = f.to.px, y = f.to.py + f.to.s * .42, R = f.to.s * .78 * (1 - Math.pow(1 - o, 3));
      g.save(); g.translate(x, y); g.scale(1, .55);
      for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8 + r * .39 + k * .5); const q = R * (r ? .62 : 1), gr = g.createRadialGradient(0, -q * .5, 2, 0, -q * .5, q * .6); gr.addColorStop(0, rgba([255, 250, 255], .75 * a)); gr.addColorStop(1, rgba(f.c, 0)); g.fillStyle = gr; g.beginPath(); g.ellipse(0, -q * .52, q * .2, q * .5, 0, 0, TAU); g.fill(); g.restore(); }
      g.restore();
      for (let i = 0; i < 9; i++) { const q = (k * 1.4 + i * .11) % 1; g.fillStyle = rgba(f.c, a * (1 - q)); star(g, x + Math.sin(i * 2.4 + k * 3) * R * .7, y - q * f.to.s * 1.1, 5, k * 5 + i); }
    },
    // a fist's blow, and Quake: the floor itself rolls from one to the other
    'fr-quake'(g, f, u) {
      const k = clamp(u / f.dur), a = 1 - clamp((k - .45) / .55), y0 = f.from.y + f.from.s * .5, y1 = f.to.y + f.to.s * .5;
      for (let i = 0; i < (f.big ? 6 : 2); i++) {
        const q = f.big ? clamp(k * 2.1 - i * .16) : 1, x = f.big ? mix(f.from.px, f.to.px, (i + 1) / 6) : f.to.px, y = f.big ? mix(y0, y1, (i + 1) / 6) : y1; if (q <= 0) continue;
        g.strokeStyle = rgba(f.c, a * .8); g.lineWidth = 4 * (1 - q * .6); g.beginPath(); g.ellipse(x, y, f.to.s * (.12 + q * .42), f.to.s * (.04 + q * .13), 0, 0, TAU); g.stroke();
        for (let j = 0; j < 5; j++) { const h = Math.sin(clamp(q * 1.2) * Math.PI) * f.to.s * (.16 + .09 * ((i * 3 + j) % 4)); g.fillStyle = rgba(j % 2 ? f.c : [255, 238, 214], a); const s = 3 + (j + i) % 4; g.save(); g.translate(x + (j - 2) * f.to.s * .09, y - h); g.rotate(q * 4 + j); g.fillRect(-s, -s, s * 2, s * 2); g.restore(); }
      }
    },
    // the Strider's claws: three parallel cuts (big: again and again from new sides)
    'fr-rake'(g, f, u) {
      const k = clamp(u / f.dur), h = clamp(k * 2.6), a = 1 - clamp((k - .4) / .6), R = f.to.s * .46, d = f.to.px > f.from.px ? 1 : -1;
      g.save(); g.translate(f.to.px, f.to.py); g.scale(d, 1); g.rotate(f.tilt || 0); g.lineCap = 'round';
      for (let i = -1; i <= 1; i++) for (const [w, c, q] of [[9, f.c, .4], [2.6, [255, 255, 255], .95]]) { g.strokeStyle = rgba(c, q * a); g.lineWidth = w; g.beginPath(); g.moveTo(-R, -R * .7 + i * R * .34); g.quadraticCurveTo(0, i * R * .3 - R * .05, mix(-R, R, h), mix(-R * .7, R * .6, h) + i * R * .34); g.stroke(); }
      g.restore();
    },
    'fr-dash'(g, f, u) {
      const k = clamp(u / f.dur), a = 1 - k, x0 = f.from.x, y0 = f.from.y; g.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const o = (i - 4) * f.from.s * .07; g.strokeStyle = rgba(i % 3 ? f.c : [255, 255, 255], a * .6); g.lineWidth = 1 + i % 3; g.beginPath(); g.moveTo(mix(x0, f.to.x, clamp(k * 1.6 - .5)), mix(y0, f.to.y, clamp(k * 1.6 - .5)) + o); g.lineTo(mix(x0, f.to.x, clamp(k * 1.8)), mix(y0, f.to.y, clamp(k * 1.8)) + o * .6); g.stroke(); }
    },
    // the summoning glyph: an iris on the floor, opening
    'fr-glyph'(g, f, u) {
      const k = clamp(u / f.dur), b = f.b, o = 1 - Math.pow(1 - clamp(k * 1.8), 3), a = 1 - clamp((k - .6) / .4), R = b.s * .72 * o, t = u * 1.6;
      g.save(); g.translate(b.x, b.y + b.s * .5); g.scale(1, .3);
      g.strokeStyle = rgba(f.c, a * .9); g.lineWidth = 3; for (const q of [1, .74, .3]) { g.beginPath(); g.arc(0, 0, Math.max(0, R * q), 0, TAU); g.stroke(); }
      g.lineWidth = 2; for (let i = 0; i < 24; i++) { const n = i * TAU / 24 + t; g.strokeStyle = rgba(i % 3 ? f.c : [255, 255, 255], a * .7); g.beginPath(); g.moveTo(Math.cos(n) * R * .34, Math.sin(n) * R * .34); g.lineTo(Math.cos(n + .1) * R * (i % 3 ? .7 : .95), Math.sin(n + .1) * R * (i % 3 ? .7 : .95)); g.stroke(); }
      g.restore();
g.save(); g.translate(b.x, b.y + b.s * .5); g.scale(.42, 1); const gr = g.createRadialGradient(0, 0, 2, 0, 0, b.s * 1.5 * o + 3); gr.addColorStop(0, rgba(f.c, .5 * a)); gr.addColorStop(1, rgba(f.c, 0)); g.fillStyle = gr; g.fillRect(-b.s * 2, -b.s * 1.6, b.s * 4, b.s * 1.6); g.restore();
    },
    // the Vanguard's answer, and a Strider that is simply not there
    'fr-parry'(g, f, u) { const k = clamp(u / f.dur), a = 1 - k, b = f.b, d = f.o.px > b.px ? 1 : -1, x = b.px + d * b.s * .34, y = b.py + b.s * .2; g.strokeStyle = rgba([255, 244, 214], a); g.lineWidth = 3; for (let i = 0; i < 10; i++) { const n = i * TAU / 10 + .2; g.beginPath(); g.moveTo(x + Math.cos(n) * b.s * .08, y + Math.sin(n) * b.s * .08); g.lineTo(x + Math.cos(n) * b.s * (.1 + k * .3), y + Math.sin(n) * b.s * (.1 + k * .3)); g.stroke(); } }
  };
  function fx(g, f, u) { const h = FX[f.type]; if (!h) return false; if (u > f.dur) return false; h(g, f, u); return true; }

  root.EyesFrames = { IDS, INFO, KEY, read, learn, owned, worn, wear, load, drop, Player, fx, isFx: (t) => !!FX[t] };
})(window);
