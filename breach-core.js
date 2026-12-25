/* EYES 9.2 · BREACH, the part that knows nothing about the page, Android or the launcher.
   Numbers in, numbers out: seeded chance, springs, the shape of a crack, when a visitor may come by itself, and the one
   line that goes in the journal afterwards. Works in Node, so its rules can be tested without a phone.

   What it stores, on this phone only and never sent anywhere:
     eyes.breach.v1       { v:1, mode:'off'|'summon'|'rare'|'living', day:'2026-12-24', n, last, boss }
     eyes.breach.book.v1  { v:1, eyes:{ <eye>:[ { id, at, text } ] } }      at most 40 lines an Eye, 8 Eyes
   Removing both keys forgets BREACH and nothing else. */
'use strict';
(function (root) {
  const TAU = Math.PI * 2, KEY = 'eyes.breach.v1', BOOK = 'eyes.breach.book.v1', KEEP = 40, EYES = 8;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k;
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, out3 = (x) => 1 - Math.pow(1 - clamp(x), 3), in2 = (x) => { x = clamp(x); return x * x; }, in3 = (x) => Math.pow(clamp(x), 3);
  const back = (x, c = 1.9) => { x = clamp(x); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  /** The same seed always tells the same story. */
  function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.in = (lo, hi) => lo + (hi - lo) * f(); f.pick = (l) => l[Math.min(l.length - 1, Math.floor(f() * l.length))]; f.sign = () => (f() < 0.5 ? -1 : 1); return f; }

  /** A damped spring that stays sound at any frame rate. */
  class Spring {
    constructor(x = 0, w = 18, z = 0.5) { this.x = this.to = x; this.v = 0; this.w = w; this.z = z; }
    step(dt) { let n = Math.max(1, Math.ceil(dt * this.w / 0.2)); const h = dt / n; while (n--) { this.v += (this.w * this.w * (this.to - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } if (Math.abs(this.to - this.x) < 0.0008 && Math.abs(this.v) < 0.01) { this.x = this.to; this.v = 0; } return this.x; }
    set(x) { this.x = this.to = x; this.v = 0; return this; }
    get still() { return this.x === this.to && !this.v; }
  }

  /** The tear itself: a jagged spine with a mouth that can open, and hairlines that run out from it.
      (x, y) is its middle, len its length, tilt its direction, wide how far the middle can open.
      reach: points the long hairlines should run toward (the icons beside it). */
  function crack(seed, x, y, len, tilt, wide, reach) {
    const r = rng(seed), big = wide > 100, n = big ? 15 : 9, rough = big ? 0.045 : 0.11, lo = big ? 0.93 : 0.82, hi = big ? 1.07 : 1.18, dx = Math.cos(tilt), dy = Math.sin(tilt), nx = -dy, ny = dx, spine = [];
    for (let i = 0; i <= n; i++) { const u = i / n, s = (u - 0.5) * len, j = i === 0 || i === n ? 0 : (r() - 0.5) * len * rough * (i % 2 ? 1 : -1.1), w = Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.72) * wide; spine.push({ x: x + dx * s + nx * j, y: y + dy * s + ny * j, a: w * r.in(lo, hi), b: w * r.in(lo, hi) }); }
    const hair = (x0, y0, x1, y1, jag, at) => { const L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(3, Math.round(L / 19)), p = [[x0, y0]], ux = (x1 - x0) / (L || 1), uy = (y1 - y0) / (L || 1); for (let i = 1; i <= k; i++) { const u = i / k, o = i === k ? 0 : (r() - 0.5) * jag; p.push([mix(x0, x1, u) - uy * o, mix(y0, y1, u) + ux * o]); } return { p, at, L }; };
    const hairs = [];
    (reach || []).slice(0, 4).forEach((t, i) => { const s = spine[2 + ((i * 3 + 1) % (n - 3))], d = Math.hypot(t.x - s.x, t.y - s.y) || 1, go = Math.min(d + 10, len * 1.9); hairs.push(hair(s.x, s.y, s.x + (t.x - s.x) / d * go, s.y + (t.y - s.y) / d * go, 15, 0.25 + i * 0.12)); });
    for (let i = 1; i < n; i += 2) { const s = spine[i], side = r.sign(), a = tilt + side * r.in(0.8, 1.7), L = len * r.in(0.10, 0.26); hairs.push(hair(s.x, s.y, s.x + Math.cos(a) * L, s.y + Math.sin(a) * L, 9, 0.35 + r() * 0.4)); }
    for (const e of [spine[0], spine[n]]) { const s = e === spine[0] ? -1 : 1, a = tilt + (s < 0 ? Math.PI : 0) + r.in(-0.35, 0.35); hairs.push(hair(e.x, e.y, e.x + Math.cos(a) * len * 0.28, e.y + Math.sin(a) * len * 0.28, 10, 0.55)); }
    return { x, y, len, tilt, wide, nx, ny, dx, dy, spine, hairs };
  }

  // ------------------------------------------------------------------ when may one come by itself
  const MODES = ['off', 'summon', 'rare', 'living'], CAP = { off: 0, summon: 0, rare: 1, living: 3 }, GAP = { rare: 0, living: 2 * 3600e3 }, IDLE = 8, BOSS_GAP = 10 * 86400e3, CHANCE = { rare: 0.34, living: 0.6 };
  const dayOf = (at) => { const d = new Date(at), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const num = (x) => (Number.isFinite(+x) && +x > 0 ? +x : 0);
  function clean(s) { s = s && s.v === 1 ? s : {}; return { v: 1, mode: MODES.includes(s.mode) ? s.mode : 'summon', day: typeof s.day === 'string' ? s.day.slice(0, 10) : '', n: Math.min(99, num(s.n) | 0), last: num(s.last), boss: num(s.boss) }; }
  /** '' when one may come, otherwise why not. A clock that was set back never locks the door for ever. */
  function mayCome(s, at) {
    s = clean(s); const cap = CAP[s.mode]; if (!cap) return s.mode; if (s.day === dayOf(at) && s.n >= cap) return 'cap';
    const since = at - s.last; if (GAP[s.mode] && s.last && since >= 0 && since < GAP[s.mode]) return 'gap'; return '';
  }
  function came(s, at, boss) { s = clean(s); const d = dayOf(at); s.n = s.day === d ? s.n + 1 : 1; s.day = d; s.last = at; if (boss) s.boss = at; return s; }
  /** Who comes by itself. The big one is rare: never the first, and never twice in ten days. */
  function whoComes(s, at, r) {
    s = clean(s); const k = r(); if (k < 0.04 && s.last && !(s.boss && at - s.boss < BOSS_GAP && at >= s.boss)) return { kind: 'fight', stray: 'wraith' };
    return { kind: 'fight', stray: k < 0.38 ? 'mote' : k < 0.70 ? 'scrapper' : 'gloop' };
  }

  // ------------------------------------------------------------------ the one line afterwards
  /** Only things that happened. L: what the scene wrote down while it ran.
      { stray, place, name, gag, help:[], bump, tidy, gulp, sneeze, claw } */
  const NOUN = { mote: 'A Mote', scrapper: 'A Scrapper', gloop: 'A Gloop', wraith: 'A Wraith' };
  function memory(L, r) {
    const n = L.name || 'Your Eye', has = (k) => (L.help && L.help.indexOf ? L.help.indexOf(k) >= 0 : false), one = [], two = [], end = [];
    const via = L.place ? ' ' + L.place : '';
    if (L.stray === 'mote') { one.push(`A Mote slipped in${via} and borrowed a speck of light.`, `A Mote came through${via} and helped itself to a sparkle.`); }
    else if (L.stray === 'scrapper') one.push(`A Scrapper came through${via}.`, `A Scrapper fell in${via} and landed badly.`);
    else if (L.stray === 'gloop') one.push(L.gulp ? `A Gloop oozed in${via} and tried on ${L.gulp}.` : `A Gloop oozed in${via}.`);
    else one.push(`A Wraith leaned in${via} and the whole screen went quiet.`, `A Wraith put one enormous hand through the glass${via}.`);
    // you, if you did anything
    if (has('tap')) two.push(L.stray === 'mote' ? 'You poked it and it dropped everything.' : L.stray === 'wraith' ? 'You poked it, which was brave.' : 'You poked it, which it did not expect.');
    // and the joke, whichever it was
    const J = { door: [`${n} drew a door on the glass. It believed the door.`, `${n} drew a door. It worked for ${n} and not for it.`], present: [`${n} gave it a present. There was a glove in it.`, `${n} was very polite and gave it a present. It should not have opened it.`], pinball: [`It knocked ${n} into ${L.bump || 'the wall'}, and ${n} came all the way back.`], net: has('tap') ? [] : [`${n} went after it with a net and caught ${n}.`], lamp: has('tap') ? [] : [`${n} hung up a lamp, and let it keep the lamp.`], feather: [`${n} had a feather. It never stood a chance.`], plunger: [`${n} used a plunger.`, `${n} got everything back with a plunger.`], stare: [`${n} put on the special glasses and won a staring contest.`, `It blinked first. ${n} has mentioned this several times.`],
      cape: [`${n} had a red cape. It ran at it three times.`], peel: [`It stepped right over the banana peel, and then it stepped back.`], balloons: [`${n} gave it a balloon, and then three more. It has gone up in the world.`],
      bubble: has('tap') ? [] : [`${n} blew a bubble round it and they played ball.`], cups: has('tap') ? [] : [`It hid the light under a cup. It was on ${n}'s head the whole time.`], mirror: has('tap') ? [] : [`It met somebody very good looking in a mirror.`], nap: has('tap') ? [] : [`${n} hung up a moon and it fell asleep in it.`],
      straw: [`${n} used a straw and regretted it.`], pepper: [`It ate the pepper. It should not have eaten the pepper.`], freeze: [`${n} made it into an ice cube and kicked it home.`], cake: [`${n} went fishing with a cake and caught it.`],
      tickle: [`It turns out it is ticklish.`], hands: [`They played rock, paper, scissors, and ${n} won two to one.`], lights: [`They argued about the light switch, and then ${n} sat on it.`], teddy: [`It only wanted something to hold. ${n} gave it a bear.`], dandy: [`${n} drew a moustache and a hat on it. It kept the hat.`] }[L.gag] || [];
    if (J.length) two.push(J[Math.min(J.length - 1, Math.floor(r() * J.length))]);
    if (L.look) two.push(`It left some of itself behind, and it suits ${n}.`);
    if (has('pinch')) two.push('Then you pinched the hole shut.');
    if (L.claw) end.push('It left a claw in the door and had to come back for it.');
    if (L.tidy) end.push(`Afterwards ${n} straightened ${L.tidy} twice.`);
    if (L.sneeze) end.push('It sneezed. Everyone was very polite about it.');
    const pick = (l) => (l.length ? l[Math.min(l.length - 1, Math.floor(r() * l.length))] : ''), told = [pick(one), ...two.slice(0, 3)]; if (told.length < 3 && end.length) told.push(pick(end));
    return told.filter(Boolean).join(' ').slice(0, 240);
  }

  // ------------------------------------------------------------------ the small book
  const eyeKey = (dna) => (dna ? (dna.seed >>> 0).toString(36) + '-' + (+dna.born || 0).toString(36) : '');
  function readBook(store) { try { const b = JSON.parse(store.getItem(BOOK)); if (b && b.v === 1 && b.eyes && typeof b.eyes === 'object') return b; } catch (e) {} return { v: 1, eyes: {} }; }
  /** id is the scene's own: writing the same one twice changes nothing. */
  function note(store, dna, id, at, text) {
    const k = eyeKey(dna); if (!k || !text || !id) return false; const b = readBook(store), l = Array.isArray(b.eyes[k]) ? b.eyes[k].filter((e) => e && typeof e.text === 'string') : []; if (l.some((e) => e.id === id)) return false;
    l.push({ id: String(id).slice(0, 40), at, text: String(text).slice(0, 240) }); b.eyes[k] = l.slice(-KEEP);
    const ks = Object.keys(b.eyes); if (ks.length > EYES) { const newest = (q) => Math.max(0, ...(b.eyes[q] || []).map((e) => +e.at || 0)); ks.filter((q) => q !== k).sort((p, q) => newest(p) - newest(q)).slice(0, ks.length - EYES).forEach((q) => delete b.eyes[q]); }
    try { store.setItem(BOOK, JSON.stringify(b)); return true; } catch (e) { return false; }
  }
  function journal(store, dna) { const l = readBook(store).eyes[eyeKey(dna)]; return Array.isArray(l) ? l.filter((e) => e && typeof e.text === 'string' && +e.at > 0).map((e) => ({ at: +e.at, text: e.text.slice(0, 240), kind: 'visit', device: 'through a crack' })) : []; }

  const api = { TAU, KEY, BOOK, KEEP, MODES, CAP, GAP, IDLE, CHANCE, BOSS_GAP, NOUN, clamp, mix, smooth, out3, in2, in3, back, rng, Spring, crack, clean, mayCome, came, whoComes, dayOf, memory, note, journal, eyeKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.EyesBreachCore = api;
})(typeof window === 'undefined' ? globalThis : window);
