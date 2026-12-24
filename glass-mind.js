/* EYES 8.1 experiment · Through the Glass: why he does what he does.

   Not a playlist. Six drives rise and fall while he lives in there (curiosity, energy, boredom, mischief, confidence,
   company). Every story carries a few tags; each tag feeds some drives and pleases some tastes. When he has nothing to do
   he weighs every story that is possible right now, here, for him, and usually takes one of the best.

   Who he is comes from his existing DNA temperament and seed, so two Eyes start out liking different things and always
   will. What he becomes comes from what happens to him: things that go well get more likely, stubborn Eyes go back to
   things that did not, and anything overdone gets dull.

   Stored on this phone only, apart from everything else he is, as glass.v1.life:
     { v:1, eyes:{ '<seed>-<born>': { at, acts:{ id:[tries, went well, last] }, dims:{ id:[visits, minutes] }, met:{}, book:[{ id, at, text }], n } } }
   At most six Eyes and sixty lines each. Deleting it makes him forget what he did behind the glass and nothing more. */
'use strict';
(function (root) {
  const KEY = 'glass.v1.life', clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), DAY = 86400000;
  const hash = (n, s) => { let h = (n ^ 0x9e3779b9) >>> 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  // what each kind of thing gives him
  const FEED = { explore: { curiosity: 1, energy: 0.3 }, creature: { curiosity: 0.8, company: 0.4 }, toy: { boredom: 0.9, energy: 0.6 }, trick: { boredom: 0.7, energy: 0.8, confidence: 0.5 }, build: { boredom: 0.8, curiosity: 0.4, confidence: 0.4 }, invent: { boredom: 1, mischief: 0.7, energy: 0.5, confidence: 0.4 }, mischief: { mischief: 1.2, boredom: 0.4 }, glass: { company: 1, curiosity: 0.2 }, social: { company: 1.2 }, magic: { boredom: 0.6, mischief: 0.4 }, music: { boredom: 0.6, company: 0.3 }, quiet: { tired: 0.8 }, rest: { tired: 1.6 }, brave: { confidence: 0.9, energy: 0.6 }, weather: { curiosity: 0.6 }, silly: { mischief: 0.5, company: 0.4 } };
  const TAGS = Object.keys(FEED), COST = { toy: 0.10, trick: 0.14, build: 0.10, invent: 0.15, brave: 0.15, explore: 0.07, creature: 0.05, rest: -0.45, quiet: -0.12 };
  // small things that are only true of some Eyes
  const FEARS = ['reflection', 'giant', 'thunder', 'crab'], PARTY = ['spin', 'bow', 'fireworks', 'bounce', 'wink', 'glow'], SECRET = ['juggle', 'shadow', 'headstand', 'orbitals'], SPOTS = ['stage', 'glass', 'perch', 'air'];

  function read() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.v === 1 && v.eyes && typeof v.eyes === 'object' ? v : { v: 1, eyes: {} }; } catch (e) { return { v: 1, eyes: {} }; } }
  /** who(): { seed, born, name, T }. All of it read, none of it touched. */
  function create({ who, random, now }) {
    const rnd = random || Math.random, t = now || Date.now; let id = '', me = null, saveAt = 0, soul = null, db = read(), wrote = 0;
    const D = { curiosity: 0.5, energy: 0.8, boredom: 0.4, mischief: 0.3, confidence: 0.5, company: 0.4 };
    function load() {
      const w = who() || {}, k = (w.seed >>> 0).toString(36) + '-' + (+w.born || 0).toString(36); if (k === id && me) return me; id = k; db = read(); me = db.eyes[k] || null;
      if (!me || typeof me !== 'object') me = {}; me.at = +me.at || t(); for (const f of ['acts', 'dims', 'met']) if (!me[f] || typeof me[f] !== 'object') me[f] = {}; if (!Array.isArray(me.book)) me.book = []; me.n = +me.n || 0; db.eyes[k] = me;
      const s = w.seed >>> 0, T = Object.assign({ curiosity: 0.5, shyness: 0.5, energy: 0.5, grump: 0.5, drama: 0.5 }, w.T), like = {}; for (const g of TAGS) like[g] = 0.45 + 1.1 * hash(s, 'like' + g);
      like.explore *= 0.7 + 0.6 * T.curiosity; like.creature *= 0.75 + 0.5 * T.curiosity; like.glass *= 1.25 - 0.5 * T.shyness; like.social *= 1.2 - 0.5 * T.shyness; like.trick *= 0.7 + 0.6 * T.drama; like.invent *= 0.7 + 0.5 * T.drama; like.brave *= 1.3 - 0.7 * T.shyness; like.rest *= 1.25 - 0.5 * T.energy; like.quiet *= 1.2 - 0.4 * T.energy + 0.2 * T.shyness; like.toy *= 0.8 + 0.4 * T.energy; like.mischief *= 0.7 + 0.35 * T.drama + 0.3 * T.grump;
      const top = TAGS.filter((g) => !['weather', 'rest', 'quiet'].includes(g)).sort((a, b) => like[b] - like[a]); like[top[0]] *= 1.35;      // one great love
      soul = { T, like, love: top[0], also: top[1], cool: top[top.length - 1], stubborn: hash(s, 'stubborn'), fear: FEARS[Math.floor(hash(s, 'fear') * FEARS.length)], party: PARTY[Math.floor(hash(s, 'party') * PARTY.length)], secret: SECRET[Math.floor(hash(s, 'secret') * SECRET.length)], place: SPOTS[Math.floor(hash(s, 'place') * SPOTS.length)], knocks: 2 + Math.floor(hash(s, 'knock') * 4), home: Math.floor(hash(s, 'home') * 997), name: String(w.name || 'He').slice(0, 24) };
      D.energy = 0.6 + 0.4 * T.energy; D.mischief = 0.2 + 0.3 * hash(s, 'mis'); D.confidence = 0.65 - 0.35 * T.shyness; return me;
    }
    const later = () => { if (!saveAt) saveAt = t() + 4000; };
    function save(force) { if (!saveAt || (!force && t() < saveAt)) return; saveAt = 0; try { const ids = Object.keys(db.eyes); if (ids.length > 6) ids.filter((k) => k !== id).sort((a, b) => (db.eyes[a].at || 0) - (db.eyes[b].at || 0)).slice(0, ids.length - 6).forEach((k) => delete db.eyes[k]); me.at = t(); localStorage.setItem(KEY, JSON.stringify(db)); wrote++; } catch (e) {} }
    /** Life goes on between stories. dt in seconds. */
    function tick(dt, o = {}) { load(); const T = soul.T, e = T.energy; D.boredom = clamp(D.boredom + dt * (0.006 + 0.006 * e) * (o.away ? 0.2 : 1)); D.curiosity = clamp(D.curiosity + dt * 0.005 * (0.6 + T.curiosity)); D.energy = clamp(D.energy + dt * (o.asleep ? 0.03 : 0.0022) + (o.charging ? dt * 0.004 : 0)); D.mischief = clamp(D.mischief + dt * 0.003 * (0.5 + T.drama)); D.company = clamp(D.company + dt * (o.idle > 30 ? 0.006 : 0.002) * (1.2 - 0.5 * T.shyness)); D.confidence += (0.65 - 0.35 * T.shyness - D.confidence) * dt * 0.002; save(); }
    function score(k, a, c) {
      if (a.not && a.not(c)) return 0; if (a.dims && !a.dims.includes(c.dim)) return 0; if (a.stage && !c.stage) return 0; if (c.gentle && !a.gentle) return 0; if ((a.level || 0) > c.level) return 0;
      let v = typeof a.w === 'function' ? a.w(c) : a.w == null ? 1 : a.w; if (!(v > 0)) return 0; const tags = a.tags || ['explore']; let like = 0, need = 0, cost = 0;
      for (const g of tags) { like += soul.like[g] || 1; const f = FEED[g] || {}; for (const d in f) need += f[d] * (d === 'tired' ? 1 - D.energy : D[d]); cost += COST[g] || 0; } like /= tags.length; need = 0.35 + need / tags.length * 1.5; v *= like * need;
      if (cost > 0) v *= clamp(D.energy * 1.7, 0.15, 1); if (c.sleepy > 0.4) v *= tags.includes('rest') || tags.includes('quiet') ? 1 + c.sleepy * 2.5 : 1 - c.sleepy * 0.65;
      const h = me.acts[k]; if (h) { const good = h[1] / Math.max(1, h[0]), miss = h[0] - h[1]; v *= 0.85 + 0.4 * good; if (miss > h[1] && h[0] < 12) v *= 1 + soul.stubborn * 0.9; const age = (c.now - h[2]) / 60000; if (age < 40) v *= 0.35 + 0.65 * age / 40; } else v *= 1.45;      // never tried it
      if (c.hush) v *= tags.includes('quiet') || tags.includes('rest') ? 2.4 : (a.level || 0) > 0 ? 0.3 : 1;
      if (a.dims) v *= 1.5; if (a.rare) v *= a.rare === true ? 0.35 : a.rare; const i = c.recent.lastIndexOf(k); if (i >= 0) v *= i === c.recent.length - 1 ? 0.02 : 0.10 + 0.10 * (c.recent.length - 1 - i); if (a.secret) v *= a.secret === soul.secret ? 1.3 : 0; return v;
    }
    function pick(acts, c) { load(); const list = Object.keys(acts).map((k) => [k, score(k, acts[k], c)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]); if (!list.length) return null; const few = list.slice(0, Math.min(list.length, 9)), sum = few.reduce((n, x) => n + Math.pow(x[1], 1.5), 0); let r = rnd() * sum; for (const x of few) if ((r -= Math.pow(x[1], 1.5)) <= 0) return x[0]; return few[0][0]; }
    let cur = null;
    function start(k, c) { load(); cur = { k, a: null, at: c.now, dim: c.dim }; }
    function done(k, how, c, tale) {
      load(); const a = root.EyesGlassActs && root.EyesGlassActs.meta ? root.EyesGlassActs.meta(k) : null, tags = (a && a.tags) || ['explore'], h = me.acts[k] || (me.acts[k] = [0, 0, 0]); if (how === 'cut') { D.boredom = clamp(D.boredom + 0.05); h[2] = c.now - 30 * 60000; later(); return; }
      h[0] = Math.min(999, h[0] + 1); if (how === 'ok') h[1] = Math.min(999, h[1] + 1); h[2] = c.now; for (const g of tags) { const f = FEED[g] || {}; for (const d in f) if (d !== 'tired') D[d] = clamp(D[d] - f[d] * 0.42 / tags.length); D.energy = clamp(D.energy - (COST[g] || 0)); } D.confidence = clamp(D.confidence + (how === 'ok' ? 0.09 : how === 'fail' ? -0.11 : 0)); if (how === 'fail') D.mischief = clamp(D.mischief + 0.05);
      if (tale) write(tale, c.now); later(); cur = null;
    }
    // ---------------------------------------------------------------- the little book: only things that happened, at most three a day, never the same line twice in a month
    function write(text, at) { load(); const s = String(text).replace(/\{name\}/g, soul.name).slice(0, 200), day = new Date(at).toDateString(); if (me.book.filter((b) => new Date(b.at).toDateString() === day).length >= 3 || me.book.some((b) => b.text === s && at - b.at < 30 * DAY)) return false; me.book.push({ id: 'g' + (++me.n), at, text: s }); me.book = me.book.slice(-60); later(); return true; }
    const visit = (d, min = 0) => { load(); const v = me.dims[d] || (me.dims[d] = [0, 0]); if (!min) v[0]++; else v[1] = Math.min(99999, Math.round((v[1] + min) * 10) / 10); later(); };
    return { tick, pick, start, done, write, visit, save: () => { if (me) { saveAt = saveAt || 1; save(true); } }, drives: D, get soul() { load(); return soul; }, get memory() { load(); return me; }, met(k) { load(); const n = me.met[k] = Math.min(999, (me.met[k] || 0) + 1); later(); return n; }, been: (k) => { load(); return me.acts[k] ? me.acts[k][0] : 0; }, reload() { id = ''; me = null; load(); }, get writes() { return wrote; }, scoreOf: (acts, c) => { load(); return Object.fromEntries(Object.keys(acts).map((k) => [k, +score(k, acts[k], c).toFixed(3)])); } };
  }
  /** The journal page asks this: his own lines, shaped like the rest of Lately. */
  function journal(dna) { try { if (!dna) return []; const pre = (dna.seed >>> 0).toString(36) + '-', db = read(), out = []; for (const k in db.eyes) if (k.startsWith(pre) && (!dna.born || k === pre + (+dna.born).toString(36))) for (const b of db.eyes[k].book || []) if (b && typeof b.text === 'string' && b.at > 0) out.push({ at: b.at, text: b.text.slice(0, 240), kind: 'play', device: 'behind the glass' }); return out; } catch (e) { return []; } }
  root.EyesGlassMind = { KEY, create, journal, hash, TAGS };
})(typeof window === 'undefined' ? globalThis : window);
