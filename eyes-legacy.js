/* EYES 4.6 · Legacy — one Eye with you at a time, and every Eye you have raised kept forever.
   Shared by Android and iPhone. Loads BEFORE haven-dna.js: the first half (boot) only touches localStorage,
   so it can finish an interrupted awakening or switch before any creature module reads its keys.

   How a creature is stored
   - The Eye with you lives in the keys every module already uses (LIVE below). Nothing else in EYES changed.
   - Every Eye you have raised has a record in eyes.legacy.v1. A resting Eye's record holds an exact copy
     (snap) of its LIVE keys as they were when it went to rest. A resting Eye is never run, so it cannot grow,
     forget or change: its days only count while it is with you (haven.growth.v1 counts days it was opened).
   - The record of the Eye with you is refreshed from the LIVE keys (checkpoint) while you use EYES.
   - eyes.legacy.v1 starts with "eyes.", so the Eye Passport carries the whole collection with no changes.
   - fray.legacy.mirror.v1 is a second copy of the collection that a restore never removes (it is outside
     haven.* / eyes.*), so restoring an older single-Eye passport or backup can never drop a raised Eye.

   Switching and awakening are journaled (fray.legacy.journal.v1) and finished at the next page start:
     phase 0  requested by the running page (nothing changed yet)
     phase 1  the outgoing Eye's LIVE keys captured into the journal (one write)
     phase 2  the collection updated (one write: outgoing snap saved, new active Eye chosen)
     then     the LIVE keys rewritten from the incoming Eye's snap (or cleared for an awakening), journal removed
   Every step can be repeated, so a crash or a closed app at any point finishes correctly next time.
   Doing the swap on a fresh page (a reload) means no running module can write the old Eye's mood or memory
   into the new Eye's keys (eyes-mind.js would otherwise wipe a mind whose seed did not match). */
'use strict';
(function (root) {
  const STORE = 'eyes.legacy.v1', MIRROR = 'fray.legacy.mirror.v1', JOURNAL = 'fray.legacy.journal.v1', BROKEN = 'fray.legacy.broken.v1';
  const UNDO = 'eyes.restore.undo.v1', ARRIVE = 'eyes.legacy.arrive';
  const LIVE = ['haven.growth.v1', 'haven.personality.v1', 'eyes.mind.v1', 'haven.dna.v1'];   // dna last: it decides identity
  const GEN = 1, ELDER = 3, LOG_MAX = 80;
  const LS = (() => { try { return root.localStorage; } catch (e) { return null; } })();
  const get = (k) => { try { return LS ? LS.getItem(k) : null; } catch (e) { return null; } };
  const set = (k, v) => { LS.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); };
  const del = (k) => { try { LS.removeItem(k); } catch (e) {} };
  const parse = (v) => { if (v == null) return null; try { return JSON.parse(v); } catch (e) { return undefined; } };
  const now = () => Date.now();
  const problems = [];
  const note = (m) => { problems.push({ at: now(), m }); if (problems.length > 20) problems.shift(); try { console.warn('[EYES Legacy]', m); } catch (e) {} };

  // ---------- identity ----------
  function dnaOf(snap) {
    const d = snap && parse(snap['haven.dna.v1']);
    return d && Number.isFinite(Number(d.seed)) ? d : null;
  }
  const idFor = (d) => 'e' + (Number(d.seed) >>> 0).toString(16).padStart(8, '0') + '-' + Math.max(0, Math.floor(Number(d.born) || 0)).toString(36);
  function capture() {
    const s = {};
    for (const k of LIVE) { const v = get(k); if (v != null) s[k] = v; }
    return s;
  }
  function growthOf(snap) { const g = snap && parse(snap['haven.growth.v1']); return g && typeof g === 'object' ? g : null; }

  // ---------- the collection ----------
  const blank = () => ({ v: 1, active: null, order: [], eyes: {}, awakening: null, announced: null, mergedUndoAt: 0, updated: 0 });
  function cleanRec(r, id) {
    if (!r || typeof r !== 'object' || !r.snap || typeof r.snap !== 'object') return null;
    const snap = {};
    for (const k of LIVE) if (typeof r.snap[k] === 'string') snap[k] = r.snap[k];
    const d = dnaOf(snap); if (!d) return null;
    if (idFor(d) !== id) return null;                                   // a record is always named by its own Eye
    const g = growthOf(snap);
    return {
      id, seed: Number(d.seed) >>> 0, born: Number(d.born) || 0, gen: Number(r.gen) || GEN, fp: typeof r.fp === 'string' ? r.fp : null, drift: !!r.drift,
      name: String(d.name || r.name || '').slice(0, 14), snap, snapAt: Number(r.snapAt) || 0,
      stage: g ? Math.max(0, Math.min(3, g.stage | 0)) : 0, matured: Number(r.matured) || (g && g.stage >= ELDER ? now() : null),
      awakenedAt: Number(r.awakenedAt) || Number(d.born) || 0, since: Number(r.since) || 0,
      origin: ['migrated', 'awakened', 'restored', 'imported', 'traded'].includes(r.origin) ? r.origin : 'awakened',
      // 4.9: an Eye that went to live with someone else through Eye Exchange. Its record stays (EYES never deletes
      // an Eye), but it can't be summoned: it isn't here any more.
      departed: r.departed && typeof r.departed === 'object' ? { tid: String(r.departed.tid || '').slice(0, 24), at: Number(r.departed.at) || 0, to: String(r.departed.to || '').slice(0, 24) } : null,
      counts: { summons: 0, battles: 0, hangouts: 0, ...(r.counts && typeof r.counts === 'object' ? r.counts : {}) },
      firsts: r.firsts && typeof r.firsts === 'object' ? r.firsts : {},
      log: Array.isArray(r.log) ? r.log.filter((x) => x && typeof x.k === 'string' && Number.isFinite(x.at)).slice(-LOG_MAX) : []
    };
  }
  function clean(s) {
    if (!s || typeof s !== 'object' || s.v !== 1 || !s.eyes || typeof s.eyes !== 'object') return null;
    const out = blank();
    for (const [id, r] of Object.entries(s.eyes)) { const c = cleanRec(r, id); if (c) out.eyes[id] = c; }
    // duplicates: the same creature (seed) under two ids keeps the record that has lived longest
    const bySeed = {};
    for (const r of Object.values(out.eyes)) {
      const o = bySeed[r.seed];
      if (!o) { bySeed[r.seed] = r; continue; }
      const days = (x) => { const g = growthOf(x.snap); return g ? (g.days || 0) + (g.skip || 0) : 0; };
      const keep = days(r) > days(o) || (days(r) === days(o) && r.snapAt > o.snapAt) ? r : o, drop = keep === r ? o : r;
      if (s.active === drop.id) s.active = keep.id;
      delete out.eyes[drop.id]; bySeed[r.seed] = keep; note('duplicate record ' + drop.id + ' folded into ' + keep.id);
    }
    out.order = Object.values(out.eyes).sort((a, b) => a.awakenedAt - b.awakenedAt || a.born - b.born).map((r) => r.id);
    out.active = out.eyes[s.active] ? s.active : null;
    out.awakening = s.awakening && typeof s.awakening === 'object' ? { from: out.eyes[s.awakening.from] ? s.awakening.from : null, at: Number(s.awakening.at) || now() } : null;
    out.announced = typeof s.announced === 'number' ? s.announced : null;
    out.mergedUndoAt = Number(s.mergedUndoAt) || 0;
    out.updated = Number(s.updated) || 0;
    return out;
  }
  function load() {
    const raw = get(STORE), a = clean(parse(raw)), m = clean(parse(get(MIRROR)));
    if (a) return a;
    if (raw != null) { try { set(BROKEN, raw); } catch (e) {} note('collection unreadable; recovered from ' + (m ? 'mirror' : 'the Eye with you')); }
    return m || blank();
  }
  function save(st) {
    st.updated = now();
    const json = JSON.stringify(st);
    set(STORE, json);                                   // throws if the phone is full: callers decide
    // the mirror only ever grows (EYES never deletes an Eye): a restore, an undo or an older backup that
    // shrinks eyes.legacy.v1 can't shrink the mirror, so the next start puts the missing Eyes back
    try {
      const m = clean(parse(get(MIRROR)));
      if (m && Object.keys(m.eyes).some((id) => !st.eyes[id])) {
        const u = JSON.parse(json), keep = clean(u) || u;
        for (const [id, r] of Object.entries(m.eyes)) if (!keep.eyes[id] && !Object.values(keep.eyes).some((x) => x.seed === r.seed)) keep.eyes[id] = r;
        set(MIRROR, JSON.stringify(keep));
      } else set(MIRROR, json);
    } catch (e) { note('mirror not written'); }
  }
  function log(rec, k, extra) { if (!rec) return; rec.log.push({ k, at: now(), ...(extra || {}) }); if (rec.log.length > LOG_MAX) rec.log.splice(1, rec.log.length - LOG_MAX); }
  function recFrom(snap, origin) {
    const d = dnaOf(snap); if (!d) return null;
    const id = idFor(d), r = cleanRec({ snap, origin, awakenedAt: Number(d.born) || now(), snapAt: now() }, id);
    if (r) log(r, origin === 'migrated' ? 'first' : origin, {});
    return r;
  }
  function refresh(rec, snap) {           // take a fresh copy of a record's creature keys
    rec.snap = snap; rec.snapAt = now();
    const d = dnaOf(snap), g = growthOf(snap);
    if (d) rec.name = String(d.name || rec.name).slice(0, 14);
    if (g) {
      const stage = Math.max(0, Math.min(3, g.stage | 0));
      if (stage > rec.stage) log(rec, 'stage', { stage });
      rec.stage = Math.max(rec.stage, stage);
      if (stage >= ELDER && !rec.matured) { rec.matured = now(); log(rec, 'matured'); }
    }
  }
  function writeLive(snap) {
    for (const k of LIVE) { if (snap && typeof snap[k] === 'string') set(k, snap[k]); else del(k); }
  }
  function mergeInto(st, other, why) {
    if (!other) return 0;
    let n = 0;
    for (const r of Object.values(other.eyes)) {
      if (st.eyes[r.id]) continue;
      if (Object.values(st.eyes).some((x) => x.seed === r.seed)) continue;
      st.eyes[r.id] = r; log(r, 'kept', { why }); n++;
    }
    if (n) st.order = Object.values(st.eyes).sort((a, b) => a.awakenedAt - b.awakenedAt || a.born - b.born).map((r) => r.id);
    return n;
  }

  function sig(o) { const t = JSON.stringify(LIVE.map((k) => (o && o[k]) || null)); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }

  // ---------- the journal ----------
  function runJournal(st) {
    const raw = get(JOURNAL); if (raw == null) return null;
    const j = parse(raw);
    if (!j || !['switch', 'awaken', 'exchange'].includes(j.op) || ![0, 1, 2].includes(j.phase)) { del(JOURNAL); note('unreadable journal dropped'); return null; }
    try {
      if (j.phase === 0) {
        const snap = capture(), d = dnaOf(snap);
        j.fromSnap = d ? snap : null; j.fromId = d ? idFor(d) : null; j.phase = 1; set(JOURNAL, j);
      }
      if (j.phase === 1 && j.op === 'exchange') {
        // 4.9 Eye Exchange. Written only after the server committed the trade, so it is always finished, never
        // dropped: if the phone is full the journal stays and the next start tries again.
        const d = dnaOf(j.inSnap);
        if (!d || idFor(d) !== j.to) { del(JOURNAL); note('exchange: the arriving Eye was unreadable; nothing changed'); return { op: j.op, ok: false }; }
        if (j.fromId && j.fromSnap) {
          let from = st.eyes[j.fromId];
          if (!from) { from = recFrom(j.fromSnap, Object.keys(st.eyes).length ? 'restored' : 'migrated'); if (from) st.eyes[from.id] = from; }
          if (from) { refresh(from, j.fromSnap); from.since = now(); }
        }
        const out = st.eyes[j.out];
        if (out && !(out.departed && out.departed.tid === String(j.tid || '').slice(0, 24))) { out.departed = { tid: String(j.tid || '').slice(0, 24), at: now(), to: String(j.toLabel || '').slice(0, 24) }; log(out, 'traded', { to: out.departed.to }); }
        let inn = st.eyes[j.to];
        if (inn) {                                       // it lived here before: it comes home, and its habits with you come back
          const mind = inn.snap['eyes.mind.v1'], snap = { ...j.inSnap };
          if (mind) snap['eyes.mind.v1'] = mind; else delete snap['eyes.mind.v1'];
          if (inn.departed) log(inn, 'returned', {});
          refresh(inn, snap); inn.departed = null;
        } else {
          // Preserve a returning Eye's person-specific habits from pre-Legacy iPhone exchanges.
          const oldMind = parse(get('eyes.exchange.v1'))?.minds?.['ey-' + j.to.slice(1)];
          const incoming = { ...j.inSnap };
          if (typeof oldMind === 'string') incoming['eyes.mind.v1'] = oldMind;
          inn = cleanRec({ snap: incoming, origin: 'traded', awakenedAt: now(), snapAt: now() }, j.to);
          if (!inn) { del(JOURNAL); note('exchange: the arriving Eye was rejected'); return { op: j.op, ok: false }; }
          log(inn, 'arrived', {}); st.eyes[j.to] = inn;
        }
        inn.since = now(); st.active = j.to; st.awakening = null;
        st.order = Object.values(st.eyes).sort((a, b) => a.awakenedAt - b.awakenedAt || a.born - b.born).map((r) => r.id);
        try { save(st); } catch (e) { note('phone storage full: the arriving Eye will be put in place at the next start'); return { op: j.op, ok: false, pending: true, full: true }; }
        j.phase = 2; j.fromSnap = null; set(JOURNAL, j);
      }
      if (j.phase === 1 && j.op !== 'exchange') {
        if (j.op === 'switch' && (!st.eyes[j.to] || !dnaOf(st.eyes[j.to].snap))) { del(JOURNAL); note('switch target missing; nothing changed'); return { op: j.op, ok: false }; }
        if (j.fromId && j.fromSnap) {
          let from = st.eyes[j.fromId];
          if (!from) { from = recFrom(j.fromSnap, Object.keys(st.eyes).length ? 'restored' : 'migrated'); if (from) st.eyes[from.id] = from; }
          if (from) { refresh(from, j.fromSnap); from.since = now(); log(from, 'rested'); }
        }
        if (j.op === 'switch') {
          const to = st.eyes[j.to];
          st.active = j.to; st.awakening = null; to.since = now(); to.counts.summons++; log(to, 'summoned');
        } else {
          st.awakening = { from: j.fromId || st.active, at: now() }; st.active = null;
        }
        st.order = Object.values(st.eyes).sort((a, b) => a.awakenedAt - b.awakenedAt || a.born - b.born).map((r) => r.id);
        try { save(st); } catch (e) { del(JOURNAL); note('phone storage full: the switch was not made'); return { op: j.op, ok: false, full: true }; }
        j.phase = 2; j.fromSnap = null; set(JOURNAL, j);
      }
      if (j.phase === 2) {
        if (j.op === 'switch' || j.op === 'exchange') writeLive(st.eyes[j.to] && st.eyes[j.to].snap);
        else writeLive(null);
        del(JOURNAL);
      }
      return { op: j.op, ok: true, to: j.to || null, sig: j.op === 'switch' && st.eyes[j.to] ? sig(st.eyes[j.to].snap) : null };
    } catch (e) {
      note('journal step failed (' + (e && e.message) + '); it will be finished next start');
      return { op: j.op, ok: false, pending: true };
    }
  }

  // ---------- boot: runs before any creature module ----------
  let st = blank(), bootResult = null;
  function reconcile() {
    const live = capture(), d = dnaOf(live);
    if (d) {
      const id = idFor(d);
      let rec = st.eyes[id];
      if (!rec) {
        const origin = st.awakening ? 'awakened' : Object.keys(st.eyes).length ? 'restored' : 'migrated';
        rec = recFrom(live, origin);
        if (rec) { st.eyes[id] = rec; rec.since = now(); st.order.push(id); if (origin === 'migrated') st.announced = rec.seed; }
      }
      if (rec) {
        // 4.9: an Eye that was traded away is back in the live keys (an older backup was restored): it is here again.
        // Eye Exchange checks with the server whether it is still registered to this home.
        if (rec.departed) { rec.departed = null; log(rec, 'back', { why: 'restore' }); }
        if (st.active !== id && st.active && st.eyes[st.active]) { log(st.eyes[st.active], 'rested', { why: 'restore' }); st.eyes[st.active].since = now(); }
        st.active = id; st.awakening = null; refresh(rec, live);
      }
    } else if (!st.awakening && st.active && st.eyes[st.active]) {
      // the Eye with you vanished from its keys without an awakening (a damaged write, an outside tool):
      // bring it back exactly as it was last seen. Never leave someone without their companion.
      try { writeLive(st.eyes[st.active].snap); log(st.eyes[st.active], 'recovered'); note('the Eye with you was restored from its record'); } catch (e) { note('could not restore the Eye with you'); }
    }
  }
  function mergeOutside() {
    // 1) a restore just happened on this phone: its undo copy holds the collection and Eye from before
    const u = parse(get(UNDO));
    if (u && u.data && Number(u.at) > (st.mergedUndoAt || 0)) {
      const prev = clean(parse(u.data[STORE])) || blank(), prevLive = {};
      for (const k of LIVE) if (typeof u.data[k] === 'string') prevLive[k] = u.data[k];
      const pd = dnaOf(prevLive);
      if (pd) { const pid = idFor(pd); if (prev.eyes[pid]) refresh(prev.eyes[pid], prevLive); else { const r = recFrom(prevLive, 'restored'); if (r) prev.eyes[pid] = r; } }
      // the Eye that was with you before the restore keeps its exact last state (not just its last checkpoint)
      const liveNow = dnaOf(capture());
      if (pd) { const pid = idFor(pd); if (st.eyes[pid] && (!liveNow || idFor(liveNow) !== pid)) refresh(st.eyes[pid], prevLive); }
      const n = mergeInto(st, prev, 'restore');
      if (n) note(n + ' raised Eye(s) kept through a restore');
      st.mergedUndoAt = Number(u.at);
    }
    // 2) the mirror: anything a restore removed from eyes.legacy.v1
    const m = clean(parse(get(MIRROR)));
    if (m) { const n = mergeInto(st, m, 'mirror'); if (n) note(n + ' raised Eye(s) recovered from the mirror'); }
  }
  function boot() {
    if (!LS) return;
    try {
      st = load();
      bootResult = runJournal(st);
      st = load();                                       // re-read: the journal may have written it
      mergeOutside();
      reconcile();
      save(st);
      if (bootResult && bootResult.ok && bootResult.op === 'switch') { try { sessionStorage.setItem(ARRIVE, String(now())); } catch (e) {} }
    } catch (e) { note('boot: ' + (e && e.message)); }
  }
  // Let the old iPhone trade recovery finish before enabling Legacy. On the next load we migrate the current Eye.
  if (get('fray.exchange.journal.v1') != null) return;
  boot();
  if (bootResult && bootResult.ok && bootResult.op === 'switch') { try { document.documentElement.classList.add('lg-arrive'); } catch (e) {} }
  // awakening.js catches every input on the window (capture) while it is open. This listener is registered
  // first (this file loads before awakening.js), so the "Not now" button still hears its tap.
  try {
    root.addEventListener('click', (e) => {
      const b = e.target && e.target.closest && e.target.closest('#lgNotNow');
      if (!b) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (root.EyesLegacy && EyesLegacy.cancelAwaken().ok) EyesLegacy.reload();
    }, { capture: true });
  } catch (e) {}

  // ---------- running page ----------
  const has = () => !!(root.HavenDNA && HavenDNA.has());
  function checkpoint() {
    if (!LS || get(JOURNAL) != null) return;
    const live = capture(), d = dnaOf(live);
    try {
      st = load();
      if (d) {
        const id = idFor(d);
        if (!st.eyes[id]) { reconcile(); }
        else { st.active = id; st.awakening = null; refresh(st.eyes[id], live); }
      }
      save(st);
    } catch (e) { note('checkpoint not saved'); }
  }
  const list = () => st.order.map((id) => st.eyes[id]).filter((r) => r && !r.departed);   // 4.9: traded Eyes live elsewhere now
  const active = () => (st.active ? st.eyes[st.active] : null);
  const newest = () => list().slice().sort((a, b) => b.awakenedAt - a.awakenedAt || b.born - a.born)[0] || null;
  function canAwaken() {
    if (st.awakening || get(JOURNAL) != null) return false;
    const n = newest(); return !!(n && n.matured);
  }
  function blocked() {
    try {
      if (root.EyesRoam?.cached?.()?.away || root.EyesParty?.state?.()?.live) return 'away';
      const pending = root.EyesRoam?.cached?.()?.pending;
      if (pending && now() - Number(pending.at) < 60000) return 'away';
      if (root.EyesExchange?.diagnostics?.()?.pending) return 'exchange';
      if (get(JOURNAL) != null) return 'busy';
      if (st.awakening) return 'awakening';
      if (root.HavenAwakening && HavenAwakening.open) return has() ? 'moment' : 'awakening';   // an evolution or Eye.D. card is showing
      if (root.EyesDuel && ((EyesDuel.isOpen && EyesDuel.isOpen()) || (EyesDuel._debug && EyesDuel._debug.call && EyesDuel._debug.call()))) return 'battle';
      if (root.EyesHangout && EyesHangout.busy && EyesHangout.busy()) return 'hangout';
      if (root.EyesContact && EyesContact.isOpen && EyesContact.isOpen()) return 'contact';
      if (root.EyesExchange && EyesExchange.busy && EyesExchange.busy()) return 'exchange';
      if (root.Haven && Haven.debug && Haven.debug.play) { const p = Haven.debug.play(); if (p && p.busy && p.busy()) return 'play'; }
    } catch (e) {}
    return '';
  }
  const WHY = { away: 'Call your Eye home and finish any transfer before changing Eyes.', network: 'Connect to EYES and let its memories finish syncing before changing Eyes.', ownership: 'This resting Eye could not be confirmed as yours. Nothing changed.', moment: 'Your Eye is in the middle of something. Try again in a moment.', busy: 'One moment: EYES is still settling the last change.', awakening: 'An awakening is in progress.', battle: 'Not during a battle. Finish it first.',
    hangout: 'Not while your Eyes are hanging out.', contact: 'Close Eye Contact first.', play: 'Finish the game first.', exchange: 'Finish the trade first.' };
  function request(j) {
    checkpoint();
    set(JOURNAL, { ...j, phase: 0, at: now() });
    return true;
  }
  let permit = null;
  function requestSwitch(toId) {
    if (root.EYES_WEB && permit !== 'switch:' + toId) return { ok: false, why: 'network' };
    permit = null;
    const b = blocked(); if (b) return { ok: false, why: b };
    if (!st.eyes[toId] || st.eyes[toId].departed) return { ok: false, why: 'missing' };
    if (toId === st.active) return { ok: false, why: 'already' };
    try { request({ op: 'switch', to: toId }); } catch (e) { return { ok: false, why: 'full' }; }
    return { ok: true };
  }
  function requestAwaken() {
    if (root.EYES_WEB && permit !== 'awaken') return { ok: false, why: 'network' };
    permit = null;
    const b = blocked(); if (b) return { ok: false, why: b };
    if (!canAwaken()) return { ok: false, why: 'locked' };
    try { request({ op: 'awaken' }); } catch (e) { return { ok: false, why: 'full' }; }
    return { ok: true };
  }
  function cancelAwaken() {
    if (!st.awakening || has()) return { ok: false };
    const to = st.awakening.from && st.eyes[st.awakening.from] ? st.awakening.from : (newest() && newest().id);
    if (!to) return { ok: false };
    try { set(JOURNAL, { op: 'switch', to, phase: 0, at: now() }); } catch (e) { return { ok: false, why: 'full' }; }
    return { ok: true };
  }
  // 4.9 Eye Exchange: the server committed a trade; the arriving Eye is written into place at the next start
  function requestExchange(x) {
    const d = x && x.inSnap && dnaOf(x.inSnap);
    if (!d || typeof x.to !== 'string' || idFor(d) !== x.to) return { ok: false, why: 'missing' };
    const existing = parse(get(JOURNAL));
    if (existing && existing.op === 'exchange' && existing.tid === x.tid && existing.to === x.to) return { ok: true, pending: true };
    if (get(JOURNAL) != null) return { ok: false, why: 'busy' };
    try { request({ op: 'exchange', to: x.to, out: x.out || null, inSnap: x.inSnap, tid: x.tid || '', toLabel: x.toLabel || '' }); } catch (e) { return { ok: false, why: 'full' }; }
    return { ok: true };
  }
  const reload = () => { try { location.reload(); } catch (e) {} };

  // the real, grown creature from a record (the same rules haven-dna.js applies to the Eye with you)
  const dnaCache = new Map();
  function grown(rec) {
    if (!rec || !root.HavenDNA) return null;
    if (rec.id === st.active && HavenDNA.dna && HavenDNA.dna() && HavenDNA.dna().seed === rec.seed) return HavenDNA.dna();
    const key = rec.id + '@' + rec.snapAt; if (dnaCache.has(key)) return dnaCache.get(key);
    const s = dnaOf(rec.snap), g = growthOf(rec.snap) || { stage: 0, branch: null, mutations: [], days: 1, skip: 0 };
    const d = HavenDNA.friendDNA({ seed: s.seed, name: s.name, stage: g.stage, branch: g.branch, mutations: (g.mutations || []).map((m) => m.id), born: s.born, lean: s.lean || null });
    if (d && (g.stage | 0) === 0) {                     // a hatchling's pattern fills in over its first week, exactly as at home
      const L = HavenDNA.lib, hatch = L.clamp(((g.days || 1) + (g.skip || 0) - 1) / 6);
      d.growthPattern = L.mix(0.45, 0.85, hatch);
    }
    if (d) d.legacyDays = (g.days || 1) + (g.skip || 0);
    dnaCache.set(key, d); return d;
  }
  // appearance fingerprint: recorded once per Eye with its generation version, so a future change to the
  // procedural generator can be detected (and must branch on rec.gen) instead of silently redrawing old Eyes
  function fingerprint(rec) {
    try {
      const s = dnaOf(rec.snap), d = HavenDNA.lib.makeDNA(Number(s.seed) >>> 0, s.lean);
      const pick = JSON.stringify([d.pal && d.pal.id, d.pattern && d.pattern.name, d.pupil && d.pupil.name, (d.rare || []).map((t) => t.id), d.accent, d.accent2, d.words, d.firstWord]);
      let h = 2166136261; for (let i = 0; i < pick.length; i++) { h ^= pick.charCodeAt(i); h = Math.imul(h, 16777619); }
      return 'g' + GEN + ':' + (h >>> 0).toString(16);
    } catch (e) { return null; }
  }
  function verifyAppearance() {
    let changed = false;
    for (const r of list()) {
      const fp = fingerprint(r); if (!fp) continue;
      if (!r.fp) { r.fp = fp; r.gen = r.gen || GEN; changed = true; }
      else if (r.fp !== fp && !r.drift) { r.drift = true; changed = true; note(r.name + ': its procedural appearance no longer matches generation ' + r.gen); }
    }
    if (changed) { try { save(st); } catch (e) {} }
  }
  function stats(rec) {
    const g = growthOf(rec.snap) || {};
    return { days: (g.days || 1) + (g.skip || 0), history: Array.isArray(g.history) ? g.history : [], branch: g.branch || null, mutations: (g.mutations || []).map((m) => m.id) };
  }
  function bump(kind) {
    const r = active(); if (!r) return;
    try {
      st = load(); const rec = st.eyes[r.id]; if (!rec) return;
      rec.counts[kind] = (rec.counts[kind] || 0) + 1;
      if (!rec.firsts[kind]) { rec.firsts[kind] = now(); log(rec, 'first-' + kind); }
      save(st);
    } catch (e) {}
  }

  const API = {
    GEN, LIVE, STORE,
    list: () => list().slice(), active, newest, canAwaken, blocked, why: (b) => WHY[b] || '',
    awakening: () => st.awakening, requestSwitch, requestAwaken, cancelAwaken, requestExchange, reload, grown, stats, checkpoint,
    owns: (seed) => list().some((r) => r.seed === (Number(seed) >>> 0)),
    diagnostics: () => ({ eyes: list().length, active: st.active, awakening: st.awakening, journal: get(JOURNAL) != null, boot: bootResult, problems: problems.slice(),
      records: list().map((r) => ({ id: r.id, name: r.name, stage: r.stage, matured: !!r.matured, gen: r.gen, drift: r.drift, snapAt: r.snapAt })) }),
    _debug: { sig, store: () => JSON.parse(JSON.stringify(st)), load: () => (st = load()), boot, capture, idFor, JOURNAL, MIRROR }
  };
  root.EyesLegacy = API;

  // ======================================================================================
  //  Interface (after every other module has loaded)
  // ======================================================================================
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const day = (ms) => { try { return new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return ''; } };
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const motionState = () => { try { const d = Haven.diagnostics(); return { on: d.motion !== false, gentle: !!d.gentle }; } catch (e) { return { on: true, gentle: false }; } };

  // ---------- one eye, drawn anywhere (same parameters HavenEye.draw uses, at any position and size) ----------
  function drawEye(ctx, e, cx, cy, size, alpha, t) {
    if (!root.HavenRender || alpha <= 0.005) return;
    const D = root.HavenDNA, d = e.dna, blink = e.blink || 0, lk = e.lidK == null ? 1 : e.lidK;
    const rest = clamp(0.1 + (D ? D.lid(d) : 0) + e.mood.squint * 0.45 - e.mood.wide * 0.25, 0, 0.8) * lk;
    const follow = clamp(e.gaze.y * 0.1, -0.05, 0.1) * lk;
    const upper = clamp(mix(rest + follow, 1, blink)), lower = clamp(mix((0.02 + e.mood.squint * 0.18) * lk, 1, blink));
    const jt = t * d.motion.jitterRate, j = d.motion.jitter * 3;
    const jx = (Math.sin(jt * 2.1) + Math.sin(jt * 3.7 + 1.3) * 0.5) * j, jy = (Math.sin(jt * 2.9 + 0.4) + Math.sin(jt * 4.3) * 0.5) * j;
    const look = D ? D.looks(d) : { pupil: 1 };
    const rv = e.rv ? (k) => clamp(e.rv[k]) : null;
    ctx.save(); ctx.globalAlpha = alpha;
    HavenRender.paintEye(ctx, {
      dna: d, cx, cy, size, gaze: { x: e.gaze.x + jx, y: e.gaze.y + jy }, lids: { upper, lower },
      pupilScale: look.pupil * e.pupil, t: t * 1000, light: 1, breathing: Math.sin((t * TAU) / 4.6),
      reveal: rv ? { body: rv('body'), iris: rv('iris'), pupil: rv('pupil'), pattern: rv('pattern'), glass: rv('glass'), rare: rv('rare') } : null,
      sweep: e.sweep == null ? -1 : e.sweep
    });
    ctx.restore();
  }
  // while a summoning plays, the home screen keeps running but leaves its Eye to the overlay
  let hideHome = false;
  function wrapRenderer() {
    if (!root.HavenRender || HavenRender._legacy) return;
    const orig = HavenRender.paintEye, scratch = document.createElement('canvas'); scratch.width = scratch.height = 2;
    const sctx = scratch.getContext('2d');
    HavenRender.paintEye = function (ctx, P) {
      if (hideHome && ctx && ctx.canvas && ctx.canvas.id === 'world') return orig.call(this, sctx, P);   // same result, drawn nowhere
      return orig.call(this, ctx, P);
    };
    HavenRender._legacy = true;
  }
  const kick = () => { try { if (root.Haven && Haven.holdHome) Haven.holdHome(false); } catch (e) {} };

  // ---------- each temperament says hello its own way ----------
  function greet(e, toward, gentle) {
    const k = e.dna.firstWord, T = e.dna.T || {}, t = performance.now() / 1000;
    const look = () => e.setTarget(toward.x * 0.85, toward.y * 0.6);
    e.reactUntil = t + 99; look();
    const later = (ms, f) => setTimeout(f, ms * (gentle ? 1.3 : 1));
    if (k === 'shy') { e.setTarget(-toward.x * 0.7, 0.45); e.moodGoal.squint = 0.35; later(650, () => { look(); e.blinkT = performance.now() / 1000; e.slowBlink = true; }); later(1500, () => (e.moodGoal.squint = 0.1)); }
    else if (k === 'grumpy' || k === 'smug') { e.moodGoal.squint = 0.42; later(500, () => { e.blinkT = performance.now() / 1000; }); later(1300, () => (e.moodGoal.squint = 0.12)); }
    else if (k === 'hyper' && !gentle) { e.hop = 1; e.pupilV += 2; later(220, look); later(420, () => e.setTarget(toward.x, toward.y * 0.2)); later(640, look); }
    else if (k === 'curious') { e.pupilGoal = 1.35; e.moodGoal.wide = 0.4; later(1400, () => { e.pupilGoal = 1.05; e.moodGoal.wide = 0; }); }
    else if (k === 'dramatic') { e.moodGoal.wide = gentle ? 0.3 : 0.6; e.pupilGoal = 1.3; e.blinkT = t; e.blinkQueue = 1; later(1400, () => { e.moodGoal.wide = 0; e.pupilGoal = 1; }); }
    else if (k === 'sleepy') { e.moodGoal.squint = 0.4; e.blinkT = t; e.slowBlink = true; later(1000, () => (e.moodGoal.squint = 0.15)); }
    else { e.blinkT = t; e.pupilGoal = 1.12; later(1200, () => (e.pupilGoal = 1)); }
    if (!gentle && (T.energy || 0) > 0.62 && k !== 'sleepy') e.hop = Math.max(e.hop || 0, 0.7);
  }

  // ---------- the summoning ----------
  let playing = null;
  function homeGeom() {
    const w = innerWidth, h = innerHeight;
    return { w, h, cx: w * 0.5, cy: h * 0.49, S: Math.min(w * 0.235, 101, h * 0.125) };
  }
  function overlay() {
    const el = document.createElement('div'); el.id = 'lgSummon';
    el.innerHTML = '<canvas></canvas>';
    document.body.appendChild(el);
    const cv = el.querySelector('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'click'].forEach((n) => el.addEventListener(n, (ev) => { ev.stopPropagation(); if (ev.cancelable) ev.preventDefault(); }, { passive: false }));
    return { el, ctx };
  }
  function makeEye(dna) {
    const dummy = document.createElement('canvas'); dummy.width = dummy.height = 4;
    const e = new HavenEye(dna, dummy); e.auto = false; e.gaze = { x: 0, y: 0, vx: 0, vy: 0 }; e.target = { x: 0, y: 0 }; e.hop = 0; return e;
  }
  /* mode 'switch': outgoing notices a light → incoming forms → hello → outgoing retreats → incoming settles home
     mode 'awaken': outgoing notices a light → hello to the light → outgoing retreats (the awakening takes over) */
  function playSummon(fromDna, toDna, mode, done) {
    if (playing) return;
    wrapRenderer();
    const { on, gentle } = motionState(), G = homeGeom(), { cx, cy, S, w } = G;
    const O = overlay(), ctx = O.ctx, K = gentle ? 1.4 : 1;
    const out = fromDna ? makeEye(fromDna) : null, inn = toDna ? makeEye(toDna) : null;
    const accent = (toDna && toDna.accent) || [210, 240, 255];
    const F = { x: Math.min(cx + 1.35 * S, w - 0.72 * S), y: cy - 1.3 * S };          // clear of the outgoing Eye
    const L0 = { x: Math.min(cx + 1.9 * S, w - 0.35 * S), y: Math.max(40, cy - 2.7 * S) };
    const R = { x: cx - 1.9 * S, y: cy + 0.95 * S };
    const motes = [];
    if (inn) { inn.rv = { body: 0, iris: 0, pupil: 0, pattern: 0, glass: 0, rare: 0 }; inn.lidK = 0; inn.sweep = -1; }
    const t0 = performance.now() / 1000; let last = t0, raf = 0, ended = false, cues = {};
    const cue = (name, at, f) => { if (!cues[name] && el() >= at * K) { cues[name] = 1; f(); } };
    const el = () => performance.now() / 1000 - t0;
    const END = (mode === 'awaken' ? 4.2 : 6.1) * K;
    hideHome = true; kick();
    playing = { stop: () => finish() };
    function finish() {
      if (ended) return; ended = true; cancelAnimationFrame(raf);
      playing = null;
      try { if (navigator.vibrate && !root.EYES_WEB) navigator.vibrate(10); } catch (e) {}
      done && done();                    // the page reloads here; the overlay stays until it does
    }
    if (!on) {                            // Motion Off: no movement at all, only a short crossfade in place
      const T0 = performance.now() / 1000;
      (function still() {
        const u = clamp((performance.now() / 1000 - T0) / 0.6), t = performance.now() / 1000;
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        if (out) drawEye(ctx, out, cx, cy, S, 1 - u, t);
        if (inn) { inn.rv = null; inn.lidK = 1; drawEye(ctx, inn, cx, cy, S, u, t); }
        if (u < 1) raf = requestAnimationFrame(still); else finish();
      })();
      return;
    }
    function lightAt(t) {                 // the small incoming light
      const u = ease(el() / (1.3 * K));
      return { x: mix(L0.x, F.x, u), y: mix(L0.y, F.y, u) + Math.sin(t * 2.3) * 3 * (1 - u) };
    }
    function frame() {
      const t = performance.now() / 1000, dt = Math.min(0.05, t - last), e = el(); last = t;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const lp = lightAt(t);
      // --- cues ---
      cue('notice', 0.15, () => { if (out) { const dx = lp.x - cx, dy = lp.y - cy, n = Math.hypot(dx, dy) || 1; out.reactUntil = t + 99; out.setTarget(dx / n * 0.8, dy / n * 0.75); out.pupilGoal = 1.22; out.moodGoal.wide = 0.2; } });
      cue('follow', 0.8, () => { if (out) { const dx = F.x - cx, dy = F.y - cy, n = Math.hypot(dx, dy) || 1; out.setTarget(dx / n * 0.85, dy / n * 0.7); } });
      if (inn) {
        cue('lids', 2.45, () => { inn.lidK = 1; inn.blinkT = t; });
        cue('wake', 2.6, () => { inn.reactUntil = t + 99; const dx = cx - F.x, dy = cy - F.y, n = Math.hypot(dx, dy) || 1; inn.setTarget(dx / n * 0.85, dy / n * 0.6); });
        cue('hiOut', 2.75, () => { if (out) { out.moodGoal.wide = 0; const dx = F.x - cx, dy = F.y - cy, n = Math.hypot(dx, dy) || 1; greet(out, { x: dx / n, y: dy / n }, gentle); } });
        cue('hiIn', 3.05, () => { const dx = cx - F.x, dy = cy - F.y, n = Math.hypot(dx, dy) || 1; greet(inn, { x: dx / n, y: dy / n }, gentle); });
        cue('blinkOut', 3.65, () => { if (out) { out.blinkT = t; out.slowBlink = true; } });
        cue('blinkIn', 3.82, () => { inn.blinkT = t; inn.slowBlink = true; });
        cue('home', 4.6, () => inn.setTarget(0, 0.05));
        cue('settle', 5.35, () => { inn.setTarget(0, 0); inn.blinkT = t; inn.pupilGoal = 1.1; setTimeout(() => (inn.pupilGoal = 1), 500); });
      } else {
        cue('hiOut', 1.55, () => { if (out) { out.moodGoal.wide = 0; const dx = F.x - cx, dy = F.y - cy, n = Math.hypot(dx, dy) || 1; greet(out, { x: dx / n, y: dy / n }, gentle); } });
        cue('blinkOut', 2.3, () => { if (out) { out.blinkT = t; out.slowBlink = true; } });
      }
      // --- the outgoing Eye: watches, says hello, then peacefully retreats with its lids lowering ---
      const rs = (inn ? 3.95 : 2.55) * K, re = (inn ? 5.05 : 4.0) * K, ru = ease((e - rs) / (re - rs));
      if (out) {
        out.step(t, dt);
        if (ru > 0) out.closeK = Math.max(out.closeK || 0, ru * 0.5);
        out.hop = Math.max(0, (out.hop || 0) - dt * 2.2);
        const hy = -Math.sin((1 - (out.hop || 0)) * Math.PI) * (out.hop > 0 ? 0.16 * S : 0);
        drawEye(ctx, out, mix(cx, R.x, ru), mix(cy, R.y, ru) + hy, S * mix(1, 0.5, ru), 1 - ease((e - rs - 0.15 * K) / (re - rs - 0.45 * K)), t);
      }
      // --- the light, and the motes it sheds while the incoming Eye forms ---
      const fs = 1.15 * K, fe = 2.6 * K, fu = clamp((e - fs) / (fe - fs));
      const lightA = inn ? (e < fs ? ease(e / (0.4 * K)) : 1 - ease(fu * 1.4)) : ease(e / (0.4 * K)) * (1 - ease((e - 3.1 * K) / (0.9 * K)));
      const lr = S * (0.12 + 0.1 * ease(e / (1.2 * K))) * (1 + 0.08 * Math.sin(t * 5));
      if (lightA > 0.01) {
        const g = ctx.createRadialGradient(lp.x, lp.y, 0, lp.x, lp.y, lr * 3);
        g.addColorStop(0, `rgba(255,255,255,${0.9 * lightA})`); g.addColorStop(0.25, `rgba(${accent[0]},${accent[1]},${accent[2]},${0.6 * lightA})`); g.addColorStop(1, `rgba(${accent[0]},${accent[1]},${accent[2]},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lp.x, lp.y, lr * 3, 0, TAU); ctx.fill();
      }
      if (inn && e > fs && e < fe && motes.length < 46 && Math.random() < (gentle ? 0.35 : 0.6)) {
        const a = Math.random() * TAU; motes.push({ a, r: S * (0.9 + Math.random() * 0.7), w: (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random()), born: t, life: 0.9 + Math.random() * 0.5, s: 1 + Math.random() * 1.6 });
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i], u = (t - m.born) / m.life; if (u >= 1) { motes.splice(i, 1); continue; }
        const rr = m.r * (1 - ease(u)), aa = m.a + m.w * u * 2;
        ctx.fillStyle = `rgba(${accent[0]},${accent[1]},${accent[2]},${0.8 * Math.sin(u * Math.PI)})`;
        ctx.beginPath(); ctx.arc(F.x + Math.cos(aa) * rr, F.y + Math.sin(aa) * rr, m.s, 0, TAU); ctx.fill();
      }
      // --- the incoming Eye: forms beside, says hello, then takes the home position ---
      if (inn) {
        const r = (a, b) => clamp((e - a * K) / ((b - a) * K));
        inn.rv = { body: r(1.2, 1.9), iris: r(1.45, 2.15), pattern: r(1.6, 2.4), pupil: r(1.75, 2.35), glass: r(1.95, 2.5), rare: r(2.1, 2.6) };
        if (e > 2.6 * K) inn.rv = null;
        const sw = r(2.4, 3.1); inn.sweep = sw > 0 && sw < 1 ? sw : -1;
        inn.step(t, dt);
        inn.hop = Math.max(0, (inn.hop || 0) - dt * 2.2);
        const hy = inn.hop > 0 ? -Math.sin((1 - inn.hop) * Math.PI) * 0.12 * S : 0;
        const mu = ease((e - 4.2 * K) / (1.1 * K));
        drawEye(ctx, inn, mix(F.x, cx, mu), mix(F.y, cy, mu) + hy, S * mix(0.66, 1, mu), 1, t);
      }
      if (e >= END || document.hidden) return finish();
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }

  // The original Legacy predates Free Roam and portable memories. Do not change the live keys
  // until the outgoing Eye is home, its visit receipts have settled, and the target is still ours.
  async function checkedChange(op, target) {
    if (!root.EYES_WEB) return op === 'switch' ? requestSwitch(target) : requestAwaken();
    try {
      const b = blocked(); if (b) return { ok: false, why: b };
      if (!root.EyesRoam?.where || !root.EyesLife?.prepareTrade || !root.EyesExchange?.verifyLegacyTarget) return { ok: false, why: 'network' };
      const from = idFor(dnaOf(capture()));
      if (!(await root.EyesRoam.where()).home) return { ok: false, why: 'away' };
      await root.EyesLife.prepareTrade();
      if (op === 'switch' && !(await root.EyesExchange.verifyLegacyTarget('ey-' + target.slice(1)))) return { ok: false, why: 'ownership' };
      if (!(await root.EyesRoam.where()).home) return { ok: false, why: 'away' };
      if (idFor(dnaOf(capture())) !== from) return { ok: false, why: 'busy' };
      permit = op === 'switch' ? 'switch:' + target : 'awaken';
      return op === 'switch' ? requestSwitch(target) : requestAwaken();
    } catch (e) { return { ok: false, why: e?.code === 'away' ? 'away' : 'network' }; }
    finally { permit = null; }
  }
  function summon(rec) {
    const b = blocked(); if (b) return { ok: false, why: b };
    const from = active(), fromDna = from ? grown(from) : null, toDna = grown(rec);
    if (!toDna) return { ok: false, why: 'missing' };
    if (root.EyesSocial && EyesSocial.close) EyesSocial.close();
    playSummon(fromDna, toDna, 'switch', async () => {
      toast('Checking your Eye and its memories…');
      const r = await checkedChange('switch', rec.id);
      if (r.ok) reload(); else { hideHome = false; kick(); const o = $('lgSummon'); if (o) o.remove(); toast(WHY[r.why] || "Couldn't do that right now."); }
    });
    return { ok: true };
  }
  function beginAwakening() {
    const b = blocked(); if (b) return { ok: false, why: b };
    if (!canAwaken()) return { ok: false, why: 'locked' };
    const from = active();
    if (root.EyesSocial && EyesSocial.close) EyesSocial.close();
    playSummon(from ? grown(from) : null, null, 'awaken', async () => {
      toast('Checking your Eye and its memories…');
      const r = await checkedChange('awaken');
      if (r.ok) reload(); else { hideHome = false; kick(); const o = $('lgSummon'); if (o) o.remove(); toast(WHY[r.why] || "Couldn't do that right now."); }
    });
    return { ok: true };
  }
  function toast(text) {
    let t = $('lgToast'); if (!t) { t = document.createElement('div'); t.id = 'lgToast'; document.body.appendChild(t); }
    t.textContent = text; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3200);
  }

  // ---------- Eye Dex: My Eyes ----------
  let mine = null;          // { host, detail, raf, glance }
  function stillDraw(canvas, dna) {
    const e = new HavenEye(dna, canvas); e.resize(); const t = performance.now() / 1000; e.step(t, 1 / 30); e.draw(t); return e;
  }
  function stopMine() { if (!mine) return; cancelAnimationFrame(mine.raf); clearTimeout(mine.glance); mine = null; }
  function stageLine(rec, d) {
    const S = HavenDNA.STAGES, st0 = S[d ? d.stage || 0 : rec.stage] || S[0];
    return st0.name + (d && d.branch ? ' · ' + HavenDNA.BRANCHES[d.branch].name : '');
  }
  function requirement() {
    const n = newest(); if (!n) return '';
    if (n.matured) return '';
    const g = growthOf(n.snap) || {}, days = (g.days || 1) + (g.skip || 0), left = Math.max(0, HavenDNA.STAGES[ELDER].days - days);
    const who = esc(n.name || 'Your newest Eye');
    const base = `When ${who} becomes an Elder, you can awaken another Eye.`;
    if (n.id !== st.active) return `${base} ${who} is resting now. It only grows while it's with you.`;
    return `${base} ${who} is ${esc(HavenDNA.STAGES[n.stage].name)}${left ? `: about ${left} more day${left === 1 ? '' : 's'} together` : ''}.`;
  }
  function renderMine(host) {
    stopMine(); verifyAppearance();
    mine = { host, raf: 0, glance: 0, cells: [] };
    const eyes = list(), act = active();
    host.innerHTML = '';
    host.insertAdjacentHTML('beforeend', `<p class="es-sub lg-intro">Every Eye you've raised. One is with you; the others rest, exactly as you left them.</p>`);
    const grid = document.createElement('div'); grid.className = 'lg-grid'; host.appendChild(grid);
    eyes.forEach((rec) => {
      const d = grown(rec); if (!d) return;
      const on = rec.id === st.active;
      const cell = document.createElement('button'); cell.type = 'button'; cell.className = 'lg-cell' + (on ? ' on' : '');
      cell.innerHTML = `<canvas></canvas><b>${esc(d.name)}</b><small class="lg-words">${esc(d.words.join(' · '))}</small><small><span class="t-${d.tier}">${esc(cap(d.tier))}</span> · ${esc(stageLine(rec, d))}</small><i class="lg-state">${on ? 'With you' : 'Resting'}</i>`;
      grid.appendChild(cell);
      requestAnimationFrame(() => { const c = cell.querySelector('canvas'); if (c && document.body.contains(c)) mine && mine.cells.push({ e: stillDraw(c, d), on }); });
      cell.onclick = () => renderDetail(host, rec);
    });
    // awaken another
    const can = canAwaken(), b = blocked(), pending = st.awakening;
    const box = document.createElement('div'); box.className = 'lg-awaken' + (can ? ' open' : '');
    box.innerHTML = `<div class="lg-seed" aria-hidden="true"></div><div><b>Awaken another Eye</b><p>${pending ? 'An awakening is waiting for you.' : can ? `A new Eye with its own DNA, temperament and name. ${esc(act ? act.name : 'Your Eye')} will rest here, safe and unchanged.` : requirement()}</p></div>`;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'lg-btn'; btn.textContent = can ? 'Begin' : 'Not yet';
    btn.disabled = !can || !!b; if (can && b) box.querySelector('p').insertAdjacentHTML('beforeend', `<br><span class="lg-why">${esc(WHY[b])}</span>`);
    btn.onclick = () => renderConfirm(host);
    box.appendChild(btn); host.appendChild(box);
    host.insertAdjacentHTML('beforeend', `<p class="es-sub lg-foot">Your friends stay your friends whichever Eye is with you. Eye Passport carries all of them.</p>`);
    scheduleGlance();
  }
  // a resting Eye now and then glances or blinks while you look; never all of them at once
  function scheduleGlance() {
    if (!mine) return;
    clearTimeout(mine.glance);
    mine.glance = setTimeout(() => {
      if (!mine || mine.detail || !document.body.contains(mine.host) || document.hidden) return stopMine();
      const cells = mine.cells.filter((c) => c.e.canvas.getBoundingClientRect().bottom > 0 && c.e.canvas.getBoundingClientRect().top < innerHeight);
      if (cells.length) {
        const c = cells[Math.floor(Math.random() * cells.length)], e = c.e, t0 = performance.now() / 1000;
        if (Math.random() < 0.5) e.blinkT = t0; else e.setTarget((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.7);
        e.reactUntil = t0 + 1.1; e.auto = false;
        let lastT = 0;
        const run = (ms) => {                               // 30 fps for about a second, then still again
          const t = performance.now() / 1000;
          if (!ms || ms - lastT >= 32) { lastT = ms || 0; e.step(t, 1 / 30); e.draw(t); }
          if (t - t0 < 1.1 && mine) mine.raf = requestAnimationFrame(run); else { e.setTarget(0, 0); }
        };
        run(0);
      }
      scheduleGlance();
    }, 1800 + Math.random() * 2600);
  }
  function renderDetail(host, rec) {
    stopMine(); mine = { host, raf: 0, glance: 0, cells: [], detail: rec.id };
    const d = grown(rec), on = rec.id === st.active, s = stats(rec), b = blocked();
    host.innerHTML = '';
    host.insertAdjacentHTML('beforeend', `<button type="button" class="lg-back">‹ My Eyes</button><div class="es-hero lg-hero"><canvas></canvas></div><p class="es-words">${esc(d.words.join(' · '))}</p>`);
    host.querySelector('.lg-back').onclick = () => renderMine(host);
    const S = HavenDNA.STAGES;
    const facts = [
      ['Name', d.name], ['Status', on ? `With you since ${day(rec.since || rec.awakenedAt)}` : `Resting since ${day(rec.since || rec.snapAt)}`],
      ['Personality', d.words.join(', ')], ['Rarity', cap(d.tier)], ['Iris', d.pal.id + ' ' + d.pattern.name.toLowerCase()], ['Pupil', d.pupil.name],
      ['Rare traits', (d.rare || []).map((t) => t.name).join(', ') || 'none yet'], ['Stage', stageLine(rec, d)],
      ['Awakened', day(rec.awakenedAt)], ['Together', s.days + ' day' + (s.days === 1 ? '' : 's')], ['Origin', HavenDNA.lib.originLine(d, rec.born) || '']
    ].filter((x) => x[1]);
    host.insertAdjacentHTML('beforeend', `<dl class="es-facts">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`);
    // personal history: from its own growth record and its own log
    const events = [{ at: rec.awakenedAt, txt: rec.origin === 'migrated' ? 'Awakened (your first Eye)' : rec.origin === 'traded' ? 'Arrived through Eye Exchange' : 'Awakened' }];
    s.history.forEach((h) => { if (h.stage > 0) events.push({ at: h.at, txt: 'Became ' + S[h.stage].name + (h.branch && h.stage === 2 ? ' · ' + HavenDNA.BRANCHES[h.branch].name : '') }); });
    rec.log.forEach((x) => {
      if (x.k === 'first-battles') events.push({ at: x.at, txt: 'First battle' });
      else if (x.k === 'first-hangouts') events.push({ at: x.at, txt: 'First Hangout' });
      else if (x.k === 'summoned') events.push({ at: x.at, txt: 'Summoned' });
      else if (x.k === 'rested') events.push({ at: x.at, txt: 'Went to rest' });
      else if (x.k === 'matured') events.push({ at: x.at, txt: 'Fully grown' });
      else if (x.k === 'returned') events.push({ at: x.at, txt: 'Came home through Eye Exchange' });
    });
    if (s.mutations.length) events.push({ at: 0, txt: 'Rare traits gained while growing: ' + s.mutations.length });
    const shown = events.filter((x) => x.at).sort((a, b2) => a.at - b2.at);
    const dedup = []; shown.forEach((x) => { const p = dedup[dedup.length - 1]; if (!(p && p.txt === x.txt && Math.abs(p.at - x.at) < 60000)) dedup.push(x); });
    const tail = dedup.slice(-14);
    host.insertAdjacentHTML('beforeend', `<h3 class="lg-h">History</h3><ul class="lg-log">${tail.map((x) => `<li><span>${esc(day(x.at))}</span>${esc(x.txt)}</li>`).join('')}</ul>`);
    const c = rec.counts || {}, bits = [];
    if (c.battles) bits.push(c.battles + ' battle' + (c.battles === 1 ? '' : 's'));
    if (c.hangouts) bits.push(c.hangouts + ' Hangout' + (c.hangouts === 1 ? '' : 's'));
    if (bits.length) host.insertAdjacentHTML('beforeend', `<p class="es-sub">Since EYES 4.6: ${esc(bits.join(' · '))}.</p>`);
    const row = document.createElement('div'); row.className = 'es-row';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'lg-btn wide';
    if (on) { btn.textContent = 'With you now'; btn.disabled = true; }
    else { btn.textContent = 'Summon ' + d.name; btn.disabled = !!b; btn.onclick = () => { const r = summon(rec); if (!r.ok) toast(WHY[r.why] || "Couldn't do that right now."); }; }
    row.appendChild(btn); host.appendChild(row);
    // 4.9: the Eye Journal (where this Eye has lived) follows the Eye with you
    if (on && root.EyesExchange && EyesExchange.journal) { const jb = document.createElement('button'); jb.type = 'button'; jb.className = 'lg-btn wide'; jb.textContent = d.name + "'s Eye Journal"; jb.onclick = () => EyesExchange.journal(); row.appendChild(jb); }
    if (!on && b) host.insertAdjacentHTML('beforeend', `<p class="es-sub lg-why">${esc(WHY[b])}</p>`);
    // only this one Eye is alive while you look at it
    const cv = host.querySelector('.lg-hero canvas');
    requestAnimationFrame(() => {
      if (!mine || !document.body.contains(cv)) return;
      const e = new HavenEye(d, cv); e.resize();
      if (!on) { e.moodGoal.squint = 0.12; }
      let lastT = 0;
      const run = (ms) => {
        if (!mine || mine.detail !== rec.id || !document.body.contains(cv)) return;
        if (!document.hidden && ms - lastT >= 32) { lastT = ms; const t = ms / 1000; e.step(t, 1 / 30); e.draw(t); }
        mine.raf = requestAnimationFrame(run);
      };
      mine.raf = requestAnimationFrame(run);
    });
  }
  function renderConfirm(host) {
    stopMine(); mine = { host, raf: 0, glance: 0, cells: [], detail: 'confirm' };
    const act = active(), name = esc(act ? act.name : 'Your Eye');
    host.innerHTML = `<button type="button" class="lg-back">‹ My Eyes</button>
      <div class="lg-confirm"><div class="lg-seed big" aria-hidden="true"></div>
      <p><b>A new Eye is waiting to wake.</b></p>
      <p>${name} will rest in My Eyes, exactly as it is: same DNA, same personality, same history. Nothing about it changes, and you can summon it back whenever you like.</p>
      <p>The new Eye gets its own DNA, temperament and name, and starts as a hatchling.</p>
      <div class="es-row"><button type="button" class="lg-btn wide" id="lgBegin">Begin the awakening</button></div>
      <div class="es-row"><button type="button" class="lg-ghost" id="lgNo">Not now</button></div></div>`;
    host.querySelector('.lg-back').onclick = $('lgNo').onclick = () => renderMine(host);
    $('lgBegin').onclick = () => { const r = beginAwakening(); if (!r.ok) toast(WHY[r.why] || "Couldn't do that right now."); };
  }
  // add the My Eyes tab to the Eye Dex whenever it opens
  function injectDex(sheet) {
    const tabs = sheet.querySelector('.es-tabs'); if (!tabs || tabs.dataset.lg) return;
    tabs.dataset.lg = '1';
    const b = document.createElement('button'); b.type = 'button'; b.dataset.tab = 'mine'; b.className = 'lg-tab'; b.textContent = 'My Eyes';
    tabs.insertBefore(b, tabs.firstChild);
    const host = sheet.querySelector('#esTab');
    b.onclick = () => { tabs.querySelectorAll('button').forEach((t) => t.classList.toggle('on', t === b)); if (host) renderMine(host); };
    tabs.querySelectorAll('button:not(.lg-tab)').forEach((t) => t.addEventListener('click', () => { b.classList.remove('on'); stopMine(); }));
    if (wantMine) { wantMine = false; b.click(); }
  }
  let wantMine = false;
  function openMine() { if (!root.EyesSocial) return false; wantMine = true; EyesSocial.dex(); const s = $('eyesSheet'); if (s) injectDex(s); return true; }
  function watchSheets() {
    let inner = null;
    const check = () => {
      const s = $('eyesSheet');
      if (!s) { if (inner) { inner.disconnect(); inner = null; } stopMine(); return; }
      if (!inner) { inner = new MutationObserver(() => { if (s.dataset.view === 'dex') injectDex(s); else stopMine(); }); inner.observe(s, { childList: true, subtree: true }); }
      if (s.dataset.view === 'dex') injectDex(s);
    };
    new MutationObserver(check).observe(document.body, { childList: true });
    check();
  }
  // Android Back inside My Eyes goes back to the list first
  function wrapBack() {
    if (!root.Haven || !Haven.back || Haven._legacyBack) return;
    const orig = Haven.back.bind(Haven);
    Haven.back = () => {
      if (playing) return true;
      if (mine && mine.detail && document.body.contains(mine.host)) { renderMine(mine.host); return true; }
      return orig();
    };
    Haven._legacyBack = true;
  }
  // Eye Passport: say what really happens to the Eyes on this phone
  function watchPassport() {
    const fix = (p) => {
      if (!p || p.dataset.lg === p.innerHTML.length + '') return;
      p.querySelectorAll('p').forEach((x) => {
        const m = x.textContent.match(/^It replaces (.+), the Eye on this phone now\.$/);
        if (m) x.textContent = `${m[1]}, the Eye with you now, goes to rest in My Eyes. It is not lost.`;
      });
      if (list().length && !p.querySelector('.lg-pp')) p.insertAdjacentHTML('beforeend', `<p class="lg-pp">Every Eye you've raised on this phone (${list().length}) stays in My Eyes after restoring.</p>`);
      p.dataset.lg = p.innerHTML.length + '';
    };
    new MutationObserver(() => { const p = $('ppPlan'); if (p && !p.hidden) fix(p); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }
  // a card of one of your own resting Eyes is not an encounter
  function guardDex() {
    if (!root.EyesDex || EyesDex._legacy) return;
    const orig = EyesDex.add.bind(EyesDex);
    EyesDex.add = (p, how, from) => { try { const c = HavenDNA.cleanProfile(p); if (c && API.owns(c.seed)) return null; } catch (e) {} return orig(p, how, from); };
    EyesDex._legacy = true;
  }
  // during an awakening: a quiet way back, and on iPhone start it (its welcome screen is for first Eyes)
  function awakeningHelp() {
    if (!st.awakening || has()) return;
    const from = st.awakening.from && st.eyes[st.awakening.from];
    const b = document.createElement('button'); b.type = 'button'; b.id = 'lgNotNow';
    b.textContent = from ? `‹ Not now · back to ${from.name}` : '‹ Not now';
    document.body.appendChild(b);
    addEventListener('haven:dna', () => { if (has()) b.remove(); });
    if (root.EYES_WEB && root.HavenAwakening && !HavenAwakening.open) {
      const start = () => {
        const inst = $('install');
        if (has() || !st.awakening || HavenAwakening.open || (inst && !inst.hidden)) return;
        const w = $('welcome'); if (w) w.hidden = true;
        document.documentElement.classList.remove('eyes-pre');
        HavenAwakening.start();
      };
      start();
      $('installAnyway')?.addEventListener('click', () => setTimeout(start, 0), { once: true });
    }
  }
  function onNewEye() {               // the awakening finished: register the newborn right away
    if (!has()) return;
    const live = capture(), d = dnaOf(live); if (!d) return;
    if (!st.eyes[idFor(d)] || st.awakening) { checkpoint(); const n = $('lgNotNow'); if (n) n.remove(); }
    else checkpoint();
  }
  function announce() {
    // friends learn who is with you now (eyes-friends.js resends the profile until it is delivered)
    const a = active(); if (!a || st.announced === a.seed) return;
    setTimeout(() => {
      try { root.dispatchEvent(new CustomEvent('haven:dna')); } catch (e) {}
      try { st = load(); st.announced = a.seed; save(st); } catch (e) {}
    }, 3500);
  }
  function hooks() {
    try { if (root.EyesDuel && EyesDuel.on) EyesDuel.on('end', (e) => { if (e && e.result && e.rounds) bump('battles'); }); } catch (e) {}
    try { if (root.EyesHangout && EyesHangout.on) EyesHangout.on('end', (e) => { if (e && e.seconds >= 20) bump('hangouts'); }); } catch (e) {}
  }
  function arrive() {
    let a = null; try { a = sessionStorage.getItem(ARRIVE); sessionStorage.removeItem(ARRIVE); } catch (e) {}
    const html = document.documentElement;
    if (html.classList.contains('lg-arrive')) requestAnimationFrame(() => requestAnimationFrame(() => { html.classList.add('lg-arrived'); setTimeout(() => html.classList.remove('lg-arrive', 'lg-arrived'), 700); }));
    return a;
  }
  function init() {
    try {
      wrapRenderer(); watchSheets(); wrapBack(); watchPassport(); guardDex(); hooks();
      addEventListener('haven:dna', onNewEye);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') checkpoint(); });
      setInterval(() => { if (document.visibilityState === 'visible') checkpoint(); }, 5 * 60000);
      arrive(); announce();
      setTimeout(awakeningHelp, 60);
      setTimeout(verifyAppearance, 2500);
    } catch (e) { note('init: ' + (e && e.message)); }
  }
  API.open = openMine; API.summon = (id) => (st.eyes[id] ? summon(st.eyes[id]) : { ok: false, why: 'missing' }); API.awaken = beginAwakening;
  API._debug.playSummon = playSummon; API._debug.render = renderMine;
  if (document.readyState === 'complete') setTimeout(init, 0); else addEventListener('load', () => setTimeout(init, 0));
})(typeof window === 'undefined' ? globalThis : window);
