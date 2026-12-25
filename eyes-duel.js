/* EYES 4.2 · Battle Lite: two Eyes, one quick cosmic duel. Shared by Android and iPhone.
   6.10 Overdrive (part 1): the presentation is rebuilt (camera, light, clashes, barriers, a distinct look and sound for
   every special, K.O. and victory moments). RULES, the protocol, damage and timing contract are unchanged.
   Loads after eyes-friends.js and eyes-contact.js.

   What it is: a side activity of Eye Contact. A friend's Eye can be challenged from the Meeting Space, they
   accept or decline, then both phones play a short turn-based duel with their real Eyes. Nothing it does is
   saved: no stats, no levels, no penalties. Afterwards both Eyes go straight back to normal life.

   The rules (RULES below) are a small pure function. Both phones run it on the same inputs, so they always
   agree without either phone being "the server":
     - HP 90 each, Charge 0–4 (start 1). One action per round, chosen at the same time:
       Glare (12–16 damage) · Blink (takes ×0.3, +1 Charge) · Charge (+2 Charge, takes ×1.25) ·
       Special (costs 3 Charge, one per temperament family, see ARCH).
     - If both Eyes drop in the same round, the one with more left standing wins; a perfect tie is a draw.
     - From round 8 everything hits ×1.5 ("the cosmos grows impatient"); round 12 is the last.
     - Randomness comes from a seed both phones built together (half each), mixed with the round.
     - Every move message carries a hash of the state before that round. If the two phones ever disagree,
       the duel ends with no winner rather than showing something that isn't true.

   Protocol: EyesFriends.duel(f, d), kind 'duel', only for friends that advertised the 'duel' capability.
     d.o = 'ask' {id, sd, ar, nm} · 'yes' {id, sd, ar, nm} · 'no' {id, why} · 'cancel' {id} ·
           'mv' {id, r, m, h} · 'bye' {id}
   Honesty: a challenge says "sent" only when the relay took it, the duel starts only on a real 'yes', an
   opponent's move is only ever shown after both moves are in, and silence is reported as silence.

   Sound: synthesized in code (no files), only inside a duel and as one soft chirp when a challenge arrives. On by
   default; the speaker button in the duel's header mutes it and is remembered (eyes.duel.sound). Never on the home screen.

   7.1 · table(): the same duel on a shared screen (the Companion's arena). Both Eyes are played from outside, each by its
   own phone; nothing anybody chose is shown before both have. Rules, timing, show and sound are these, not a copy.

   Phase 2 hooks (not built): EyesDuel.on('end', fn) gets {friend, result, rounds, mySpecial, theirSpecial};
   HOOKS.rematch / HOOKS.history are left null on purpose. */
'use strict';
(function (root) {
  // ======================================================================================
  // RULES: pure, deterministic, shared by both phones
  // ======================================================================================
  const RULES = (() => {
    const HP = 90, MAXC = 4, COST = 3, START_C = 1, SUDDEN = 8, CAP = 12;
    const ARCH = { grumpy: 'glower', smug: 'glower', shy: 'peek', calm: 'clear', curious: 'clear', hyper: 'flurry', dramatic: 'flurry', sleepy: 'dream' };
    const SPECIAL = { grumpy: 'Stink Eye', smug: 'Smug Stare', shy: 'Peekaboo', calm: 'Clear Sight', curious: 'Deep Look', hyper: 'Flicker Flurry', dramatic: 'Razzle Dazzle', sleepy: 'Dream Beam' };
    const HINT = { glower: 'one huge glare', peek: 'hide, then strike back', clear: 'a true hit that heals', flurry: 'a burst of tiny glares', dream: 'doze now, beam next turn' };
    const MOVES = ['glare', 'blink', 'charge', 'special'];
    const ATTACKS = ['glare', 'glower', 'clear', 'flurry', 'beam'];
    const word = (w) => (ARCH[w] ? w : 'calm');
    function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function seedOf(sa, sb) { let h = 0x811c9dc5; const s = String(sa) + '·' + String(sb); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    const side = () => ({ hp: HP, c: START_C, dream: 0 });
    // fa / fb (rules v3): the Frame each Eye carries into this duel, '' for none
    function start(fa, fb) {
      const s = { r: 1, a: side(), b: side(), over: null, why: null };
      if (fa != null || fb != null) [[s.a, fa], [s.b, fb]].forEach(([x, f]) => { x.fid = FRAMES[f] ? f : ''; x.fr = ''; x.ft = 0; x.fu = 0; });
      return s;
    }
    // ---- rules v3: Frames. Only played when both sides agreed to it (EYES 7.0). An exchange between two untransformed
    // Eyes is exactly v2. Transforming takes the turn and 2 Charge, once per duel, from turn 3 or when the light runs low;
    // it lasts 3 turns. A heavy special shakes a Frame loose one turn early; waiting it out behind Blinks works too.
    //   take: damage factor on whoever wears it · blink: its guard's factor · special: its own move (cost 2)
    const FRAMES = {
      vanguard: { take: 0.9, blink: 0.1, hit: [16, 5], gain: 2, guard: 1, sp: { n: 'Sweeping Light', act: 'glower', base: [27, 4], thru: 0.5, hint: 'one wide, sure cut' } },
      titan: { take: 0.7, blink: 0.2, hit: [17, 6], gain: 1, guard: 1, sp: { n: 'Quake', act: 'glower', base: [29, 5], thru: 0.75, hint: 'shakes through guards' } },
      wisp: { take: 1, blink: 0.25, hit: [16, 4], gain: 2, guard: 1, mend: 6, thru: 0.7, sp: { n: 'Lumen Bloom', act: 'clear', base: [25, 4], thru: 1, hint: 'blooms past a guard, takes 1 charge', sap: 1, heal: 5 } },
      strider: { take: 1.05, blink: 0.35, hit: [17, 4], gain: 2, guard: 2, slip: 1, sp: { n: 'Streak', act: 'flurry', base: [6, 3], hits: 4, thru: 0.65, hint: 'four strikes in one breath' } }
    };
    const FRAME_TURNS = 3, FRAME_COST = 2, FRAME_FROM = 3, FRAME_LOW = 50, FRAME_SP = 2;
    const canFrame = (s, k) => { const x = s[k]; return !!(x.fid && !x.fu && !x.fr && !x.dream && x.c >= FRAME_COST && (s.r >= FRAME_FROM || x.hp <= FRAME_LOW)); };
    const costOf = (st) => (st.fr ? FRAME_SP : COST);
    function legal(st, m) {
      if (st.dream) return 'beam';
      if (!MOVES.includes(m)) return 'blink';
      if (m === 'special' && st.c < costOf(st)) return 'blink';
      return m;
    }
    // v2 adds its version to the hash, so two phones that somehow disagree on the rules stop with no winner
    const hash = (s, rv) => s.r + ':' + [s.a, s.b].map((x) => x.hp + '.' + x.c + '.' + x.dream + (x.fid != null ? '.' + x.fid + '.' + x.fr + x.ft + x.fu : '')).join('|') + (rv >= 2 ? '|v' + rv : '');
    const clone = (s) => ({ r: s.r, a: { ...s.a }, b: { ...s.b }, over: s.over, why: s.why });
    function act(m, w) { return m === 'special' ? ARCH[word(w)] : m; }
    function guard(a) { return a === 'blink' ? 0.3 : a === 'charge' ? 1.25 : a === 'dream' ? 0.5 : a === 'peek' ? 0 : 1; }
    // rv: the rules version both phones agreed on (1 = 4.2.0/4.2.1, 2 = 4.2.2). Both phones always use the same one.
    function hit(X, Y, rnd, mult, rv) {
      const ev = { act: X.act, m: X.m, dmg: 0, hits: [], heal: 0, counter: false, poke: false, blocked: Y.act === 'blink', dodged: false };
      const gY = guard(Y.act), dmg = (base, f) => Math.round(base * f * mult);
      switch (X.act) {
        case 'glare': ev.dmg = dmg(12 + Math.floor(rnd() * 5), gY); break;
        case 'glower': ev.dmg = dmg(32 + Math.floor(rnd() * 5), Y.act === 'blink' ? 0.5 : gY); break;
        case 'clear': ev.dmg = dmg(22, Y.act === 'blink' ? 1 : gY); ev.heal = 10; ev.pierce = Y.act === 'blink'; break;
        case 'flurry': for (let i = 0; i < 4; i++) { const d = dmg(6 + Math.floor(rnd() * 5), Y.act === 'blink' ? 0.6 : gY); ev.hits.push(d); ev.dmg += d; } break;
        case 'beam': ev.dmg = dmg(36, Y.act === 'blink' ? 0.5 : gY); break;
        case 'peek':
          if (ATTACKS.includes(Y.act)) { ev.dmg = dmg(22, 1); ev.counter = true; }
          // 4.2.2 (rules v2): a poke peeks past a Blink and is a little sharper; v1 is unchanged
          else if (rv >= 2) { ev.dmg = dmg(10, Y.act === 'blink' ? 1 : gY); ev.poke = true; ev.pierce = Y.act === 'blink'; }
          else { ev.dmg = dmg(8, gY); ev.poke = true; }
          break;
        case 'dream': ev.heal = 6; break;
        default: break;
      }
      if (ATTACKS.includes(X.act) && gY === 0) ev.dodged = true;
      return ev;
    }
    // rules v3: the same exchange when at least one Eye is in (or stepping into) its Frame
    function hit3(X, Y, rnd, mult) {
      const fx = X.fr && FRAMES[X.fr], fy = Y.fr && FRAMES[Y.fr], blinked = Y.act === 'blink';
      let ev;
      if (X.act === 'frame') ev = { act: 'frame', m: 'frame', dmg: Math.round((8 + Math.floor(rnd() * 3)) * guard(Y.act) * mult), hits: [], heal: 0, counter: false, poke: false, blocked: false, dodged: false, frame: X.st.fid };
      else if (fx && (X.m === 'glare' || X.m === 'special')) {
        const sp = X.m === 'special' ? fx.sp : null, b = sp ? sp.base : fx.hit, thru = sp ? sp.thru : fx.thru || 0.3;
        ev = { act: X.act, m: X.m, dmg: 0, hits: [], heal: 0, counter: false, poke: false, blocked: blinked, dodged: false, frame: X.fr, sp: sp ? sp.n : '' };
        const gY = blinked ? thru : guard(Y.act), one = () => Math.round((b[0] + Math.floor(rnd() * b[1])) * gY * mult);
        if (sp && sp.hits) for (let i = 0; i < sp.hits; i++) { const d = one(); ev.hits.push(d); ev.dmg += d; }
        else ev.dmg = one();
        ev.pierce = blinked && thru >= 0.7;
        if (guard(Y.act) === 0) ev.dodged = true;
        else if (sp) { ev.heal = sp.heal || 0; ev.sap = sp.sap || 0; }
      } else { ev = hit(X, Y, rnd, mult, 2); if (X.fr) ev.frame = X.fr; }
      if (X.act === 'charge' && fx && fx.mend) ev.heal = fx.mend;
      // what the defender's Frame (or its arriving parts) makes of it
      let k = Y.act === 'frame' ? 0.4 : 1;
      if (fy && ev.dmg > 0) {
        k *= fy.take;
        if (blinked) {
          if (fy.slip && ev.act === 'glare') { k = 0; ev.dodged = true; ev.slip = true; }
          else if (!ev.pierce) k *= fy.blink / 0.3;
        }
      }
      if (k !== 1 && ev.dmg > 0) { if (ev.hits.length) { ev.hits = ev.hits.map((h) => Math.round(h * k)); ev.dmg = ev.hits.reduce((a, h) => a + h, 0); } else ev.dmg = Math.round(ev.dmg * k); }
      return ev;
    }
    // One round. Both moves are applied at the same moment, so nobody needs to go first.
    function resolve(s0, ma, mb, seed, wa, wb, rv = 1) {
      const s = clone(s0), rnd = mulberry((seed ^ Math.imul(s.r, 2654435761)) >>> 0), mult = s.r >= SUDDEN ? 1.5 : 1;
      const A = { st: s.a, w: word(wa) }, B = { st: s.b, w: word(wb) };
      A.m = legal(s.a, ma); B.m = legal(s.b, mb);
      A.act = A.m === 'beam' ? 'beam' : act(A.m, A.w); B.act = B.m === 'beam' ? 'beam' : act(B.m, B.w);
      let framed = false;
      if (rv >= 3) [[A, 'a', ma], [B, 'b', mb]].forEach(([X, k, m]) => {
        X.fr = X.st.fr;
        if (m === 'frame' && canFrame(s, k)) X.m = X.act = 'frame';
        else if (X.fr && X.m === 'special') X.act = FRAMES[X.fr].sp.act;
        if (X.fr || X.act === 'frame') framed = true;
      });
      const ea = framed ? hit3(A, B, rnd, mult) : hit(A, B, rnd, mult, rv), eb = framed ? hit3(B, A, rnd, mult) : hit(B, A, rnd, mult, rv);
      // a Vanguard's guard answers
      if (framed) [[A, B, ea, eb], [B, A, eb, ea]].forEach(([X, Y, mine, theirs]) => {
        if (X.fr === 'vanguard' && X.act === 'blink' && ATTACKS.includes(Y.act)) { mine.dmg = Math.round(9 * mult * (Y.fr ? FRAMES[Y.fr].take : 1)); mine.counter = true; mine.parry = true; }
      });
      [[A, ea, eb], [B, eb, ea]].forEach(([X, mine, theirs]) => {
        const st = X.st;
        if (X.m === 'special' && X.act !== 'beam') st.c -= costOf(st);
        if (X.act === 'frame') { st.c -= FRAME_COST; st.fr = st.fid; st.ft = FRAME_TURNS + 1; st.fu = 1; }
        // 4.2.2 (rules v2): a Peekaboo that found nothing to strike back at keeps most of its Charge
        if (rv >= 2 && X.act === 'peek' && mine.poke) { st.c += 2; mine.refund = 2; }
        const wears = X.fr ? FRAMES[X.fr] : null;
        if (X.act === 'charge') st.c += wears ? wears.gain : 2;
        if (X.act === 'blink') st.c += wears ? wears.guard : 1;
        if (theirs.sap && theirs.dmg > 0) st.c -= theirs.sap;
        st.c = Math.max(0, Math.min(MAXC, st.c));
        st.dream = X.act === 'dream' ? 1 : 0;
        mine.gain = X.act === 'charge' ? (wears ? wears.gain : 2) : X.act === 'blink' ? (wears ? wears.guard : 1) : 0;
        X.raw = Math.min(HP, st.hp + mine.heal) - theirs.dmg;
        st.hp = Math.max(0, X.raw);
        if (st.fr) {
          st.ft--;
          if (X.fr && theirs.m === 'special' && theirs.dmg >= 18) { st.ft--; theirs.shook = true; }
          if (st.ft <= 0) { st.ft = 0; st.fr = ''; mine.unframe = true; }
        }
      });
      // both down at once: whoever had more left standing takes it (a true tie is a draw)
      if (s.a.hp <= 0 && s.b.hp <= 0) { s.over = A.raw === B.raw ? 'draw' : A.raw > B.raw ? 'a' : 'b'; s.why = 'ko'; }
      else if (s.a.hp <= 0) { s.over = 'b'; s.why = 'ko'; }
      else if (s.b.hp <= 0) { s.over = 'a'; s.why = 'ko'; }
      else if (s.r >= CAP) { s.over = s.a.hp === s.b.hp ? 'draw' : s.a.hp > s.b.hp ? 'a' : 'b'; s.why = 'time'; }
      const r = s.r;
      if (!s.over) s.r++;
      return { state: s, round: r, sudden: mult > 1, ev: { a: ea, b: eb } };
    }
    const VERSION = 2;                       // the newest rules every phone can play; Frames (v3) are agreed separately
    return { FRAMES, FRAME_COST, FRAME_FROM, FRAME_LOW, FRAME_TURNS, canFrame, costOf, HP, MAXC, COST, START_C, SUDDEN, CAP, ARCH, SPECIAL, HINT, MOVES, VERSION, word, start, legal, hash, resolve, seedOf, mulberry, act };
  })();

  // ======================================================================================
  // helpers
  // ======================================================================================
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const F = () => root.EyesFriends;
  const D = () => root.HavenDNA;
  const nowS = () => performance.now() / 1000;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a)})`;
  const ID_RE = /^[A-Za-z0-9_-]{6,16}$/;
  const SD_RE = /^[A-Za-z0-9_-]{6,16}$/;
  const rid = (n) => { const a = crypto.getRandomValues(new Uint8Array(n)); let s = ''; for (const x of a) s += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[x & 63]; return s; };
  // 4.2.2: a challenge to an Eye that understands 'duel2' stays open 90 s (the live window of the protocol)
  // and is re-sent every 20 s, so an Eye that opens EYES partway through still sees it. Older Eyes keep 40 s.
  const ASK_MS = 40000, ASK2_MS = 90000, ASK_RESEND_MS = 20000, PICK_S = 12, QUIET_MS = 35000, RESEND_MS = 5000;
  const listeners = {};
  const emit = (n, ...a) => (listeners[n] || []).forEach((fn) => { try { fn(...a); } catch (e) { console.error(e); } });
  const HOOKS = { rematch: null, history: null };          // Phase 2: deliberately empty

  function motionMode() {
    try { const d = root.Haven && Haven.diagnostics(); if (d && d.motion === false) return 'off'; if (d && d.gentle) return 'gentle'; } catch (e) {}
    if (document.documentElement.dataset.motion === 'off') return 'off';
    if (document.documentElement.dataset.motion === 'gentle') return 'gentle';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'gentle';
    return 'on';
  }
  const myDna = () => (S && S.table ? S.table.dna : D() && D().has() ? D().dna() : null);
  const myWord = () => { const d = myDna(); return RULES.word(d && d.firstWord); };
  const myName = () => { if (S && S.table) return S.table.name; const d = myDna(); return (d && d.name) || 'Your Eye'; };
  const friendName = (f) => (f && (f.nick || (f.profile && f.profile.name))) || 'Their Eye';
  function friendDna(f) { if (!f || !f.profile || !D()) return null; try { return D().friendDNA(f.profile); } catch (e) { return null; } }
  function colorOf(dna) { try { return D().mapColor(111, 193, 202, dna); } catch (e) { return [111, 193, 202]; } }
  const findFriend = (code) => (F() ? (F().byCode ? F().byCode(code) : F().list().find((x) => x.code === code)) : null);
  const askWindow = (f) => (F() && F().duelSupports && F().duelSupports(f, 'duel2') ? ASK2_MS : ASK_MS);
  // where to go back to after a duel: the Meeting Space node (the native link's companion lives at 'native')
  const homeKey = (f) => (f && f.companion && f.parent === 'native' ? 'native' : f && f.companion ? f.parent : f && f.code);
  const canDuel = (f) => !!(f && f.peer && F() && F().supports(f, 'duel') && F().CAPS.includes('duel'));

  // ======================================================================================
  // the session (one duel at a time)
  // ======================================================================================
  let S = null;              // current duel session
  let call = null;           // incoming challenge card
  let timers = [];
  const later = (fn, ms) => { const id = setTimeout(() => { timers = timers.filter((x) => x !== id); fn(); }, ms); timers.push(id); return id; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const send = (f, d) => (f && f.table ? Promise.resolve(true) : f && f.near ? (f.near.send(d), Promise.resolve(true)) : f && f.solo ? Promise.resolve(true) : F() ? F().duel(f, d) : Promise.resolve(false));
  const FR = () => root.EyesFrames;
  // Frames between two phones: only when both said so, and only a Frame this Eye truly owns
  const myFrame = () => (FR() ? FR().worn() : '');
  const frameOf = (d) => (d.rv === 2 && typeof d.fr === 'string' ? (RULES.FRAMES[d.fr] ? d.fr : '') : null);
  function agree() { if (S.frMine != null && S.frTheirs != null && S.rv === 2) { S.rv = 3; S.state = S.role === 'a' ? RULES.start(S.frMine, S.frTheirs) : RULES.start(S.frTheirs, S.frMine); } }

  function newSession(f, role, id) {
    return { f, code: f.code, role, id, phase: 'asking', sdMine: rid(10), sdTheirs: null, wMine: myWord(), wTheirs: 'calm', nmTheirs: friendName(f),
      state: RULES.start(), frMine: null, frTheirs: null, solo: null, seed: 0, mine: {}, theirs: {}, their: {}, lockedAt: 0, lastHeard: Date.now(), result: null, returnTo: null, startedAt: 0, rv: 1 };
  }
  const roleKey = (mine) => (mine ? S.role : S.role === 'a' ? 'b' : 'a');
  const meSt = () => S.state[roleKey(true)], themSt = () => S.state[roleKey(false)];

  // ---------- challenge (from the Meeting Space) ----------
  function challenge(f) {
    if (!f || S) return false;
    if (!canDuel(f)) return false;
    Sfx.unlock();
    const fromContact = !!(root.EyesContact && EyesContact.isOpen());
    S = newSession(f, 'a', rid(10));
    S.returnTo = fromContact ? homeKey(f) : null;
    S.window = askWindow(f);
    if (fromContact) EyesContact.close();
    Scene.open();
    Scene.asking();
    if (F().probe) F().probe(f);
    const ask = { o: 'ask', id: S.id, sd: S.sdMine, ar: S.wMine, nm: myName().slice(0, 16) };
    if (S.window === ASK2_MS) { ask.w = 90; ask.rv = RULES.VERSION; if (FR()) { S.frMine = myFrame(); ask.fr = S.frMine; } }     // older Eyes ignore both and play v1
    const s = S;
    send(f, ask).then((ok) => {
      if (S !== s || S.phase !== 'asking') return;
      if (!ok) { Scene.askFailed(F().duelProblem ? F().duelProblem(f) : null); return; }
      S.askedAt = Date.now();
      Scene.askSent(); Sfx.play('look');
      if (S.window === ASK2_MS) {
        const again = () => later(() => { if (S === s && S.phase === 'asking') { send(S.f, ask); again(); } }, ASK_RESEND_MS);
        again();
      }
      S.askT = later(() => {
        if (S !== s || S.phase !== 'asking') return;
        send(S.f, { o: 'cancel', id: S.id });
        Scene.askTimeout();
      }, S.window);
    });
    return true;
  }
  function cancelAsk() {
    if (!S || S.phase !== 'asking') return;
    send(S.f, { o: 'cancel', id: S.id });
    finish();
  }

  // ---------- incoming ----------
  function onDuel(f, d, t) {
    if (!d || typeof d.o !== 'string' || !ID_RE.test(String(d.id || ''))) return;
    const o = d.o, id = d.id;
    if (f && f.companion && f.parent === 'native' && !f.profile && root.HavenFriend && HavenFriend.profile) { try { f.profile = HavenFriend.profile() || null; } catch (e) {} }
    if (S && S.code === f.code) S.lastHeard = Date.now();
    if (o === 'ask') {
      if (!SD_RE.test(String(d.sd || ''))) return;
      if (Date.now() - t > (d.w === 90 ? ASK2_MS : ASK_MS)) return;
      if (call && call.id === id && call.code === f.code) return;          // 4.2.2: the same challenge, re-sent
      if (answered.has(id)) return;                                        // already declined or faded here
      if (S && S.id === id) return;
      if (S && S.code === f.code && S.phase === 'asking') {
        // both reached at once: the smaller id is the one duel; the other side quietly drops its own
        if (id < S.id) { clearTimeout(S.askT); const back = S.returnTo; S = newSession(f, 'b', id); S.returnTo = back || homeKey(f); Scene.toast('You both reached for a duel at once.'); return accept(d, true); }
        return;
      }
      if (S || (call && call.code !== f.code)) { send(f, { o: 'no', id, why: 'busy' }); return; }
      showCall(f, d, t);
      return;
    }
    if (o === 'cancel') {
      if (call && call.id === id) hideCall(`${friendName(f)} withdrew the challenge.`);
      if (S && S.id === id && S.phase === 'asking') finish(null);
      // 4.2.2: their challenge had already faded on their side as we said yes: no duel, said plainly
      else if (S && S.id === id && S.role === 'b' && ['intro', 'pick', 'wait'].includes(S.phase) && S.state.r === 1 && !S.their[1]) end(null, 'faded');
      return;
    }
    if (!S || S.id !== id || S.code !== f.code) return;
    if (o === 'yes' && S.role === 'a' && S.phase === 'asking') {
      if (!SD_RE.test(String(d.sd || ''))) return;
      clearTimeout(S.askT);
      S.sdTheirs = d.sd; S.wTheirs = RULES.word(d.ar);
      S.seed = RULES.seedOf(S.sdMine, S.sdTheirs);
      // the answer says which rules it will play: the lower of the two phones' versions
      S.rv = d.rv === 2 && S.window === ASK2_MS ? 2 : 1;
      S.frTheirs = frameOf(d); agree();
      begin();
      return;
    }
    if (o === 'no' && S.phase === 'asking') { clearTimeout(S.askT); Scene.declined(d.why === 'busy'); return; }
    if (o === 'mv') {
      const r = Number(d.r) | 0;
      if (r < 1 || r > RULES.CAP || !RULES.MOVES.concat('beam', S.rv >= 3 ? 'frame' : []).includes(d.m) || typeof d.h !== 'string') return;
      if (S.their[r]) return;
      S.their[r] = { m: d.m, h: d.h };
      if (S.phase === 'pick' && r === S.state.r) Scene.theyChose();
      if (S.phase === 'wait' && r === S.state.r) settle();
      return;
    }
    if (o === 'bye' && ['intro', 'pick', 'wait', 'play'].includes(S.phase)) { end(S.role, 'bye'); return; }
  }
  function showCall(f, d, t) {
    hideCall();
    // measured on this phone's clock, so a phone whose clock runs fast or slow can't make it vanish early
    const left = Math.max(5000, (d.w === 90 ? ASK2_MS : ASK_MS) - Math.max(0, Date.now() - t));
    call = { code: f.code, id: d.id, d, f, t, until: Date.now() + left };
    Call.show(call);
    Sfx.play('look');
    call.timer = setTimeout(() => { if (call && call.id === d.id) hideCall(); }, Math.max(1000, call.until - Date.now()));
  }
  const answered = new Set();             // 4.2.2: challenge ids this phone already turned down (re-sends stay quiet)
  function hideCall(note) { if (!call) return; clearTimeout(call.timer); answered.add(call.id); if (answered.size > 40) answered.delete(answered.values().next().value); Call.hide(note); call = null; }
  function decline() {
    if (!call) return;
    send(call.f, { o: 'no', id: call.id, why: 'no' });
    hideCall();
  }
  function acceptCall() {
    if (!call || S) return;
    Sfx.unlock();
    const c = call; hideCall();
    if (Date.now() > c.until) { flash('That challenge already faded.'); return; }
    const fromContact = !!(root.EyesContact && EyesContact.isOpen());
    S = newSession(c.f, 'b', c.id);
    S.returnTo = homeKey(c.f);
    if (fromContact) EyesContact.close();
    accept(c.d, false);
  }
  function accept(d, crossed) {
    S.sdTheirs = d.sd; S.wTheirs = RULES.word(d.ar);
    S.rv = d.rv === 2 ? Math.min(2, RULES.VERSION) : 1;
    S.seed = RULES.seedOf(S.sdTheirs, S.sdMine);                 // challenger's half first, on both phones
    if (!Scene.isOpen()) Scene.open();
    Scene.answering(crossed);
    const s = S;
    const yes = { o: 'yes', id: S.id, sd: S.sdMine, ar: S.wMine, nm: myName().slice(0, 16) };
    if (S.rv >= 2) { yes.rv = S.rv; S.frTheirs = frameOf(d); if (S.frTheirs != null && FR()) { S.frMine = myFrame(); yes.fr = S.frMine; agree(); } }
    send(S.f, yes).then((ok) => {
      if (S !== s) return;
      if (!ok) { Scene.answerFailed(); return; }
      begin();
    });
  }

  // ---------- an opponent on this phone (eyes-solo.js) ----------
  // o: {profile, name, word, level, frame (theirs), mine (yours)}. Nothing is sent, saved or counted anywhere.
  function solo(o) {
    if (S || !root.EyesSoloBrain) return false;
    Sfx.unlock();
    const f = { code: 'solo', solo: true, profile: o.profile, nick: o.name };
    S = newSession(f, 'a', rid(10));
    S.solo = { level: o.level, opts: o, history: [] }; S.sdTheirs = rid(10); S.wTheirs = RULES.word(o.word); S.rv = 3;
    S.frMine = RULES.FRAMES[o.mine] ? o.mine : ''; S.frTheirs = RULES.FRAMES[o.frame] ? o.frame : '';
    S.state = RULES.start(S.frMine, S.frTheirs); S.seed = RULES.seedOf(S.sdMine, S.sdTheirs);
    Scene.open(); begin();
    return true;
  }
  // 7.0: the Eye across the room (eyes-near.js carries the messages). Same rules and presentation; nothing is recorded.
  function nearby(o) {
    if (S) return null;
    Sfx.unlock();
    const a = o.host ? o.mine : o.theirs, b = o.host ? o.theirs : o.mine;
    const f = { code: 'near', near: o, profile: o.profile, nick: o.name };
    S = newSession(f, o.host ? 'a' : 'b', a.sd.slice(0, 8) + b.sd.slice(0, 8));
    S.near = o; S.sdMine = o.mine.sd; S.sdTheirs = o.theirs.sd; S.wTheirs = RULES.word(o.word); S.rv = 3; S.frMine = o.mine.fr; S.frTheirs = o.theirs.fr;
    S.state = RULES.start(a.fr, b.fr); S.seed = RULES.seedOf(a.sd, b.sd);
    Scene.open(); begin();
    return (d) => onDuel(f, d, Date.now());
  }
  const nearGone = () => { if (S && S.near && S.phase !== 'over') end(null, 'lost'); };
  // it makes up its mind before you do: the choice is fixed as the turn opens, and only shown to be made a little later
  function soloThink(r) {
    const s = S, m = root.EyesSoloBrain.choose(RULES, S.state, 'b', S.solo.level, (S.seed ^ 0x5bd1e995) >>> 0, { a: S.wMine, b: S.wTheirs }, S.solo.history, S.rv);
    const h = RULES.hash(S.state, S.rv), quick = motionMode() === 'off' ? 0 : 500 + (RULES.mulberry(S.seed + r * 7919)() * 1500 | 0);
    later(() => { if (S !== s || S.state.r !== r || S.their[r]) return; if (S.table) { choose('b', m); return; } S.their[r] = { m, h }; if (S.phase === 'pick') Scene.theyChose(); else if (S.phase === 'wait') settle(); }, quick);
  }

  // ---------- a shared screen (7.1): the Companion's arena ----------
  // o: {a, b: {name, profile, word?, frame}, seed?, level? (then b plays itself), on(event)}. Player a stands on the left.
  function table(o) {
    if (S || !D()) return false;
    const dna = (p) => { try { return D().friendDNA(p); } catch (e) { return null; } }, da = dna(o.a.profile), db = dna(o.b.profile);
    const f = { code: 'table', table: true, profile: o.b.profile, nick: o.b.name };
    S = newSession(f, 'a', rid(10));
    S.table = { dna: da, name: o.a.name, on: o.on || (() => {}), held: {}, hands: !!o.hands };
    S.wMine = RULES.word(o.a.word || (da && da.firstWord)); S.wTheirs = RULES.word(o.b.word || (db && db.firstWord)); S.rv = 3;
    S.frMine = RULES.FRAMES[o.a.frame] ? o.a.frame : ''; S.frTheirs = RULES.FRAMES[o.b.frame] ? o.b.frame : '';
    S.state = RULES.start(S.frMine, S.frTheirs); S.seed = o.seed != null ? o.seed >>> 0 : RULES.seedOf(S.sdMine, rid(10));
    if (o.level) S.solo = { level: o.level, opts: null, history: [] };
    Sfx.unlock(); Scene.open(); begin(); tell('intro');
    return true;
  }
  const TABLE_IDLE_MS = 180000;
  const tell = (t, x) => { if (S && S.table) try { S.table.on(Object.assign({ t, r: S.state.r, phase: S.phase, state: S.state }, x)); } catch (e) { console.error(e); } };
  const chosen = (k) => !!(k === 'a' ? S.mine[S.state.r] : S.their[S.state.r]);
  function choose(k, m, how) {
    if (!S || !S.table || S.phase !== 'pick' || (k !== 'a' && k !== 'b') || chosen(k)) return false;
    const r = S.state.r, mv = m === 'frame' ? (RULES.canFrame(S.state, k) ? 'frame' : '') : RULES.legal(S.state[k], m);
    if (!mv || (mv !== m && mv !== 'beam')) return false;                       // a tap on something that isn't offered
    if (k === 'a') S.mine[r] = mv; else S.their[r] = { m: mv, h: RULES.hash(S.state, S.rv) };
    if (k === 'a' && S.solo) S.solo.history.push(mv);
    Scene.chose(k, how); tell('chosen', { k, how: how || 'tap' });
    if (chosen('a') && chosen('b')) { clearTimeout(S.pickT); S.phase = 'wait'; settle(); }
    return true;
  }
  // the same clock as between two phones. A phone that lost its connection is waited for, never played for
  function clock() {
    clearTimeout(S.pickT); const r = S.state.r, ms = (motionMode() === 'gentle' ? PICK_S + 3 : PICK_S) * 1000;
    if (S.solo) { S.pickT = later(() => { if (S && S.phase === 'pick' && S.state.r === r) end(null, 'quiet'); }, TABLE_IDLE_MS); return 0; }
    S.pickT = later(() => { if (S && S.phase === 'pick' && S.state.r === r) for (const k of ['a', 'b']) if (S && !S.table.held[k]) choose(k, 'blink', 'timeout'); }, ms);
    return ms;
  }
  function hold(k, on) {
    if (!S || !S.table || !!S.table.held[k] === !!on) return;
    const s = S, mark = on ? {} : null; S.table.held[k] = mark;
    if (on) later(() => { if (S === s && s.table.held[k] === mark && s.phase !== 'over') end(null, 'lost'); }, QUIET_MS);
    else if (S.phase === 'pick' && !chosen(k)) Scene.timer(clock());
    Scene.chose(k);
  }
  /** Somebody leaves: 'bow' gives the other the win, anything else (called home) has no winner. */
  function leaveTable(k, why) { if (!S || !S.table || S.phase === 'over') return; S.table.left = k; if (why === 'bow') end(k === 'a' ? 'b' : 'a', 'bow'); else end(null, why || 'home'); }
  function clearTable() { if (S && S.table) { S.phase = 'over'; finish(null); } }

  // ---------- the match ----------
  // a Frame move is legal only when the rules say so; everything else goes through RULES.legal
  const legalMine = (m) => (m === 'frame' && S.rv >= 3 && RULES.canFrame(S.state, S.role) ? 'frame' : RULES.legal(meSt(), m));
  function begin() {
    S.phase = 'intro'; S.startedAt = Date.now(); S.lastHeard = Date.now();
    Scene.intro(() => { if (S && S.phase === 'intro') round(); });
  }
  function round() {
    if (!S) return;
    S.phase = 'pick';
    const r = S.state.r;
    if (S.table) {
      Scene.pick(r); const ms = clock(); Scene.timer(ms); tell('pick', { ms, a: options('a'), b: options('b') });
      if (S.solo) soloThink(r);
      for (const k of ['a', 'b']) if (RULES.legal(S.state[k], 'glare') === 'beam' && !(k === 'b' && S.solo)) later(() => { if (S && S.phase === 'pick' && S.state.r === r) choose(k, 'beam', 'auto'); }, motionMode() === 'off' ? 300 : 1300);
      return;
    }
    Scene.pick(r);
    if (S.solo) soloThink(r);
    const forced = RULES.legal(meSt(), 'glare') === 'beam';
    if (forced) { later(() => { if (S && S.phase === 'pick' && S.state.r === r) lock('beam', 'auto'); }, motionMode() === 'off' ? 300 : 1300); return; }
    if (S.solo) return;                          // nobody is waiting: take your time
    S.pickT = later(() => { if (S && S.phase === 'pick' && S.state.r === r) lock('blink', 'timeout'); }, (motionMode() === 'gentle' ? PICK_S + 3 : PICK_S) * 1000);
  }
  /** What one side may choose now, in its own words: [move, label, hint, allowed]. The same list on a phone and for a controller. */
  function options(k) {
    const st = S.state[k], w = k === S.role ? S.wMine : S.wTheirs, id = k === S.role ? S.frMine : S.frTheirs, arch = RULES.ARCH[w];
    if (RULES.legal(st, 'glare') === 'beam') return { forced: RULES.SPECIAL[w], moves: [], frame: null, worn: '' };
    const fr = st.fr && FR() ? st.fr : '', fi = fr ? FR().INFO[fr] : null, sp = fr ? RULES.FRAMES[fr].sp : null, cost = RULES.costOf(st), can = st.c >= cost;
    const moves = [
      fi ? ['glare', ...fi.glare, true] : ['glare', 'Glare', 'a sharp look', true],
      fi ? ['blink', ...fi.blink, true] : ['blink', 'Blink', 'guard · +1 charge', true],
      fi ? ['charge', ...fi.charge, true] : ['charge', 'Charge', 'gather · +2 charge', true],
      ['special', sp ? sp.n : RULES.SPECIAL[w], can ? (sp ? sp.hint : RULES.HINT[arch]) : `needs ${cost} charge`, can]
    ];
    const mineF = S.rv >= 3 && id && FR() ? FR().INFO[id] : null, ready = S.rv >= 3 && RULES.canFrame(S.state, k);
    const why = st.c < RULES.FRAME_COST ? `needs ${RULES.FRAME_COST} charge` : `from turn ${RULES.FRAME_FROM}, or when your light runs low`;
    return { forced: '', moves, worn: fr, frame: mineF && !fr && !st.fu ? [id, mineF.name, ready ? 'takes this turn and 2 charge' : why, ready] : null };
  }
  function lock(m, how) {
    if (S && S.table) { if (S.table.hands) choose('a', m, how); return; }
    if (!S || S.phase !== 'pick') return;
    clearTimeout(S.pickT);
    const r = S.state.r, mv = legalMine(m);
    S.mine[r] = mv; S.lockedAt = Date.now();
    const msg = { o: 'mv', id: S.id, r, m: mv, h: RULES.hash(S.state, S.rv) };
    const push = () => send(S.f, msg);
    push();
    S.phase = 'wait';
    Scene.locked(mv, how);
    if (S.solo) { S.solo.history.push(mv); if (S.their[r]) settle(); return; }
    // keep saying it until their move arrives; silence for long enough is reported as silence
    const s = S;
    const resend = () => later(() => {
      if (S !== s || S.phase !== 'wait' || S.state.r !== r) return;
      if (Date.now() - S.lockedAt > QUIET_MS) return quiet();
      push(); resend();
    }, RESEND_MS);
    resend();
    if (S.their[r]) settle();
  }
  function settle() {
    if (!S || S.phase !== 'wait') return;
    const r = S.state.r, theirs = S.their[r];
    if (!theirs || !S.mine[r]) return;
    if (theirs.h !== RULES.hash(S.state, S.rv)) { end(null, 'desync'); return; }
    const ma = S.role === 'a' ? S.mine[r] : theirs.m, mb = S.role === 'a' ? theirs.m : S.mine[r];
    const wa = S.role === 'a' ? S.wMine : S.wTheirs, wb = S.role === 'a' ? S.wTheirs : S.wMine;
    const out = RULES.resolve(S.state, ma, mb, S.seed, wa, wb, S.rv);
    S.phase = 'play'; tell('play');
    const before = S.state; S.state = out.state;
    Scene.play(out, before, () => {
      if (!S || S.phase !== 'play') return;
      if (out.state.over) end(out.state.over === 'draw' ? 'draw' : out.state.over, out.state.why);
      else round();
    });
  }
  // 4.2.2: silence is never a win. The other phone can't see the same silence, so claiming victory here
  // could show two winners. It is reported as silence, with no winner.
  function quiet() {
    if (!S) return;
    const online = !S.near && F() && F().connection(S.f) === 'online';
    end(null, online ? 'quiet' : 'lost');
  }
  function surrender() {
    if (!S) return;
    if (S.phase === 'asking') return cancelAsk();
    if (S.phase === 'over') return finish(S.returnTo);
    send(S.f, { o: 'bye', id: S.id });
    end(S.role === 'a' ? 'b' : 'a', 'bow');
  }
  // winner: 'a' | 'b' | 'draw' | null (no contest)
  function end(winner, why) {
    if (!S || S.phase === 'over') return;
    clearTimeout(S.pickT);
    S.phase = 'over';
    const res = winner === 'draw' ? 'draw' : winner == null ? 'none' : winner === S.role ? 'win' : 'loss';
    S.result = { res, why };
    Scene.over(res, why);
    if (S.table) { tell('over', { winner: winner || 'none', why, left: S.table.left || '' }); return; }      // the Companion remembers it, once
    if (S.solo || S.near) { try { if (root.EyesFeel && (res === 'win' || res === 'draw')) EyesFeel.report('battle-' + res, { rounds: S.state.r }); } catch (e) {} return; }   // practice: no records, no friendship, no memories
    emit('end', { friend: S.f, result: res, why, rounds: S.state.r, mySpecial: RULES.SPECIAL[S.wMine], theirSpecial: RULES.SPECIAL[S.wTheirs] });
    // 5.0: a real result (not a dropped connection) lingers in the Living Eye afterwards
    if (res === 'win' || res === 'loss' || res === 'draw') { try { if (root.EyesFeel) EyesFeel.report('battle-' + res, { rounds: S.state.r }); } catch (e) {} }
  }
  function finish(returnTo) {
    clearTimers();
    const back = returnTo !== undefined ? returnTo : S && S.returnTo, near = S && S.near;
    S = null;
    Scene.close();
    if (near) { try { root.Haven && Haven.holdHome && Haven.holdHome(false); } catch (e) {} near.done(returnTo === 'again'); return; }
    if (back && root.EyesContact && (back === 'native' || findFriend(back))) EyesContact.meet(back);
    else { try { root.Haven && Haven.holdHome && Haven.holdHome(false); } catch (e) {} }
  }
  function flash(text) { if (root.EyesSocial && EyesSocial.caption) EyesSocial.caption(text); }

  // leaving EYES mid-duel: when it comes back after a while, that duel is over
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); Sfx.sleep(); return; }
    const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    if (call && Date.now() > call.until) hideCall();
    if (!S) return;
    Scene.wake();
    if (away > 25000 && !S.solo && !S.table) {
      if (S.phase === 'asking') { send(S.f, { o: 'cancel', id: S.id }); Scene.askTimeout(); }
      else if (['intro', 'pick', 'wait', 'play'].includes(S.phase)) { send(S.f, { o: 'bye', id: S.id }); end(null, 'away'); }
    }
  });

  // ======================================================================================
  // sound: synthesized, nothing loaded. Only inside a duel (and one soft chirp for a challenge), never the home screen.
  // On by default; the speaker button in the duel remembers your choice (eyes.duel.sound).
  // ======================================================================================
  const Sfx = (() => {
    const KEY = 'eyes.duel.sound';
    let ac = null, master = null, noiseBuf = null, on = true, gain = 0.42;
    try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
    const played = [];                                   // for tests
    function ensure() {
      if (!on) return null;
      try {
        if (!ac) {
          const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
          ac = new AC();
          master = ac.createGain(); master.gain.value = gain;
          const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
          noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
          const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ac.state === 'suspended') ac.resume();
      } catch (e) { ac = null; }
      return ac;
    }
    // call from a tap so iPhone lets the page make sound
    function unlock() { if (on) ensure(); }
    const env = (g, t, a, peak, rel) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel); };
    function tone(t, { f0, f1, dur, type = 'sine', peak = 0.3, a = 0.008, vib = 0, vibHz = 0, filter = null }) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      let node = o;
      if (filter) { const fl = ac.createBiquadFilter(); fl.type = filter.type; fl.Q.value = filter.q || 1; fl.frequency.setValueAtTime(filter.f0, t); if (filter.f1) fl.frequency.exponentialRampToValueAtTime(filter.f1, t + dur); node.connect(fl); node = fl; }
      if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vibHz; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + a + 0.05); }
      env(g, t, a, peak, dur); node.connect(g).connect(master); o.start(t); o.stop(t + a + dur + 0.05);
    }
    function noise(t, dur, type, f0, f1, peak, q = 1) {
      const s = ac.createBufferSource(); s.buffer = noiseBuf;
      const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ac.createGain(); env(g, t, 0.004, peak, dur);
      s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
    }
    const SOUNDS = {
      // a curious little "hm?": a challenge going out or arriving
      look: (t) => { tone(t, { f0: 520, f1: 600, dur: 0.12, type: 'triangle', peak: 0.16 }); tone(t + 0.13, { f0: 640, f1: 820, dur: 0.16, type: 'triangle', peak: 0.16 }); },
      // the two Eyes square up: a low swell, then "Stare!"
      intro: (t) => { [55, 55.7, 82.5].forEach((hz, i) => tone(t, { f0: hz, f1: hz * 1.5, dur: 1.3, type: i === 2 ? 'triangle' : 'sawtooth', peak: 0.12, a: 0.5, filter: { type: 'lowpass', f0: 160, f1: 1400, q: 5 } })); noise(t + 0.3, 0.6, 'bandpass', 400, 3000, 0.08, 2); },
      stare: (t) => { tone(t, { f0: 880, dur: 0.5, type: 'triangle', peak: 0.2 }); tone(t, { f0: 1320, dur: 0.6, type: 'sine', peak: 0.12 }); tone(t + 0.06, { f0: 1760, dur: 0.4, type: 'sine', peak: 0.06 }); },
      lock: (t) => { tone(t, { f0: 1200, f1: 900, dur: 0.05, type: 'triangle', peak: 0.1 }); },
      // moves
      glare: (t) => { tone(t, { f0: 1100, f1: 260, dur: 0.22, type: 'sawtooth', peak: 0.3, filter: { type: 'lowpass', f0: 4200, f1: 900, q: 4 } }); tone(t, { f0: 660, f1: 180, dur: 0.18, type: 'triangle', peak: 0.16 }); noise(t, 0.08, 'highpass', 3000, 6000, 0.1); },
      blink: (t) => { tone(t, { f0: 330, f1: 520, dur: 0.35, type: 'sine', peak: 0.14, a: 0.05 }); tone(t + 0.05, { f0: 660, f1: 990, dur: 0.4, type: 'sine', peak: 0.06, a: 0.08, vib: 8, vibHz: 9 }); },
      charge: (t) => { tone(t, { f0: 220, f1: 880, dur: 0.75, type: 'triangle', peak: 0.13, a: 0.15, vib: 14, vibHz: 11 }); for (let i = 0; i < 4; i++) tone(t + 0.2 + i * 0.13, { f0: 1500 + i * 260, dur: 0.08, type: 'sine', peak: 0.05 }); },
      glower: (t) => { tone(t, { f0: 210, f1: 60, dur: 0.5, type: 'sawtooth', peak: 0.24, filter: { type: 'lowpass', f0: 1800, f1: 200, q: 6 } }); tone(t, { f0: 70, f1: 40, dur: 0.5, type: 'sine', peak: 0.3 }); noise(t, 0.3, 'lowpass', 2500, 200, 0.18); },
      clear: (t) => { tone(t, { f0: 1760, dur: 0.35, type: 'sine', peak: 0.16 }); tone(t, { f0: 2640, dur: 0.25, type: 'sine', peak: 0.07 }); tone(t + 0.04, { f0: 3520, dur: 0.15, type: 'sine', peak: 0.04 }); },
      flurry: (t) => { for (let i = 0; i < 4; i++) tone(t + i * 0.09, { f0: 1300 + Math.random() * 500, f1: 500, dur: 0.07, type: 'square', peak: 0.1, filter: { type: 'lowpass', f0: 3200, q: 2 } }); },
      hide: (t) => { tone(t, { f0: 900, f1: 260, dur: 0.16, type: 'sine', peak: 0.14 }); },
      peek: (t) => { tone(t, { f0: 300, f1: 1100, dur: 0.12, type: 'sine', peak: 0.16 }); tone(t + 0.1, { f0: 1100, f1: 500, dur: 0.12, type: 'triangle', peak: 0.12 }); },
      doze: (t) => { tone(t, { f0: 520, f1: 240, dur: 1.1, type: 'sine', peak: 0.12, a: 0.1, vib: 10, vibHz: 3 }); },
      beam: (t) => { tone(t, { f0: 110, f1: 520, dur: 0.75, type: 'sawtooth', peak: 0.22, a: 0.04, filter: { type: 'lowpass', f0: 300, f1: 3500, q: 8 } }); tone(t, { f0: 55, f1: 80, dur: 0.8, type: 'sine', peak: 0.28 }); noise(t + 0.1, 0.6, 'bandpass', 600, 2500, 0.12, 1.5); },
      heal: (t) => { [660, 880, 1100].forEach((hz, i) => tone(t + i * 0.08, { f0: hz, dur: 0.22, type: 'sine', peak: 0.07 })); },
      // landing
      hit: (t) => { tone(t, { f0: 150, f1: 50, dur: 0.18, type: 'sine', peak: 0.32 }); noise(t, 0.07, 'lowpass', 2200, 300, 0.16); },
      bighit: (t) => { tone(t, { f0: 120, f1: 36, dur: 0.38, type: 'sine', peak: 0.45 }); noise(t, 0.25, 'lowpass', 3000, 120, 0.3); noise(t, 0.05, 'highpass', 3000, 7000, 0.12); },
      blocked: (t) => { tone(t, { f0: 180, f1: 120, dur: 0.1, type: 'sine', peak: 0.16 }); noise(t, 0.06, 'lowpass', 900, 300, 0.1); },
      miss: (t) => { noise(t, 0.22, 'bandpass', 3000, 600, 0.1, 3); },
      sudden: (t) => { tone(t, { f0: 98, dur: 1.4, type: 'triangle', peak: 0.16, a: 0.02 }); tone(t, { f0: 147, dur: 1.2, type: 'sine', peak: 0.1, a: 0.02 }); },
      // the end
      win: (t) => { [523, 659, 784, 1047].forEach((hz, i) => tone(t + i * 0.1, { f0: hz, dur: i === 3 ? 0.6 : 0.18, type: 'triangle', peak: 0.16 })); tone(t + 0.3, { f0: 2093, dur: 0.5, type: 'sine', peak: 0.05 }); },
      lose: (t) => { tone(t, { f0: 392, f1: 370, dur: 0.32, type: 'triangle', peak: 0.14 }); tone(t + 0.36, { f0: 349, f1: 262, dur: 0.7, type: 'triangle', peak: 0.14, vib: 6, vibHz: 6 }); },
      dizzy: (t) => { tone(t, { f0: 700, f1: 220, dur: 0.9, type: 'sine', peak: 0.13, vib: 40, vibHz: 7 }); },
      // ---- 6.10 Overdrive: windups, barriers, specials, impacts, finishes ----
      zing: (t) => { tone(t, { f0: 600, f1: 2400, dur: 0.3, type: 'sine', peak: 0.07, a: 0.2 }); noise(t + 0.05, 0.25, 'bandpass', 2000, 7000, 0.03, 4); },
      whoosh: (t) => { noise(t, 0.28, 'bandpass', 400, 2600, 0.09, 1.2); },
      shield: (t) => { noise(t, 0.3, 'highpass', 1800, 5000, 0.05); tone(t + 0.05, { f0: 1320, dur: 0.4, type: 'sine', peak: 0.05 }); tone(t + 0.09, { f0: 1980, dur: 0.35, type: 'sine', peak: 0.03 }); },
      absorb: (t) => { tone(t, { f0: 2100, f1: 1500, dur: 0.12, type: 'triangle', peak: 0.12 }); tone(t, { f0: 3150, dur: 0.3, type: 'sine', peak: 0.05, vib: 30, vibHz: 18 }); noise(t, 0.06, 'highpass', 4000, 8000, 0.08); },
      shatter: (t) => { for (let i = 0; i < 6; i++) tone(t + i * 0.03, { f0: 2400 + Math.random() * 2400, f1: 1600, dur: 0.12, type: 'triangle', peak: 0.05 }); noise(t, 0.3, 'highpass', 3000, 9000, 0.12); },
      spend: (t) => { tone(t, { f0: 1600, f1: 400, dur: 0.22, type: 'sine', peak: 0.08 }); },
      ready: (t) => { [523, 784, 1047, 1568].forEach((hz, i) => tone(t + i * 0.05, { f0: hz, dur: 0.5, type: 'sine', peak: 0.06 })); },
      charge1: (t) => SOUNDS.charge(t), charge2: (t) => SOUNDS.charge(t),
      charge3: (t) => { SOUNDS.charge(t); tone(t + 0.3, { f0: 440, f1: 1760, dur: 0.6, type: 'sawtooth', peak: 0.05, filter: { type: 'lowpass', f0: 800, f1: 4000, q: 6 } }); },
      charge4: (t) => { SOUNDS.charge3(t); tone(t + 0.5, { f0: 110, f1: 220, dur: 0.6, type: 'sine', peak: 0.18 }); },
      growl: (t) => { tone(t, { f0: 45, f1: 75, dur: 0.75, type: 'sawtooth', peak: 0.16, a: 0.35, filter: { type: 'lowpass', f0: 200, f1: 900, q: 8 }, vib: 6, vibHz: 13 }); noise(t + 0.2, 0.55, 'lowpass', 300, 1200, 0.08); },
      ting: (t) => { tone(t, { f0: 3520, dur: 0.4, type: 'sine', peak: 0.07 }); tone(t, { f0: 5280, dur: 0.25, type: 'sine', peak: 0.03 }); },
      quake: (t) => { tone(t, { f0: 90, f1: 28, dur: 0.7, type: 'sine', peak: 0.5 }); noise(t, 0.6, 'lowpass', 1800, 80, 0.32); noise(t, 0.06, 'highpass', 2500, 7000, 0.15); },
      focus: (t) => { [0, 0.12, 0.24].forEach((d, i) => tone(t + d, { f0: 1800 + i * 600, dur: 0.05, type: 'triangle', peak: 0.07 })); tone(t + 0.3, { f0: 900, f1: 2700, dur: 0.5, type: 'sine', peak: 0.04, a: 0.3 }); },
      crackle: (t) => { for (let i = 0; i < 7; i++) noise(t + i * 0.07, 0.04, 'bandpass', 3000 + Math.random() * 3000, 2000, 0.06, 6); },
      zap: (t) => { tone(t, { f0: 2200, f1: 300, dur: 0.09, type: 'square', peak: 0.07, filter: { type: 'lowpass', f0: 5000, q: 2 } }); noise(t, 0.05, 'highpass', 3000, 6000, 0.06); },
      razzleUp: (t) => { [784, 988, 1175, 1568, 1976].forEach((hz, i) => tone(t + i * 0.07, { f0: hz, dur: 0.18, type: 'triangle', peak: 0.06 })); },
      razzle: (t) => { tone(t, { f0: 1500 + Math.random() * 800, dur: 0.12, type: 'sine', peak: 0.08 }); noise(t, 0.08, 'bandpass', 5000, 3000, 0.07, 3); },
      portal: (t) => { tone(t, { f0: 300, f1: 900, dur: 0.25, type: 'sine', peak: 0.1, vib: 50, vibHz: 14 }); },
      dreamwake: (t) => { [262, 330, 392, 523, 659, 784].forEach((hz, i) => tone(t + i * 0.06, { f0: hz, dur: 0.4, type: 'sine', peak: 0.06, vib: 5, vibHz: 6 })); tone(t, { f0: 40, f1: 90, dur: 0.8, type: 'sawtooth', peak: 0.14, a: 0.5, filter: { type: 'lowpass', f0: 150, f1: 700, q: 6 } }); },
      clash: (t) => { tone(t, { f0: 140, f1: 180, dur: 0.45, type: 'sawtooth', peak: 0.12, vib: 25, vibHz: 31, filter: { type: 'lowpass', f0: 1400, q: 3 } }); noise(t, 0.45, 'bandpass', 900, 3500, 0.1, 2); },
      boom: (t) => { tone(t, { f0: 110, f1: 32, dur: 0.6, type: 'sine', peak: 0.45 }); noise(t, 0.5, 'lowpass', 2600, 100, 0.28); },
      ko: (t) => { tone(t, { f0: 70, f1: 24, dur: 1.2, type: 'sine', peak: 0.5 }); noise(t, 1, 'lowpass', 3000, 60, 0.3); tone(t + 0.05, { f0: 1760, f1: 220, dur: 0.9, type: 'triangle', peak: 0.06 }); },
      lubdub: (t) => { [0, 0.18, 0.75, 0.93].forEach((d, i) => tone(t + d, { f0: i % 2 ? 55 : 65, f1: 40, dur: 0.12, type: 'sine', peak: 0.3 })); },
      rays: (t) => { [523, 659, 784].forEach((hz) => tone(t, { f0: hz * 2, dur: 1.4, type: 'sine', peak: 0.025, a: 0.4, vib: 4, vibHz: 5 })); },
      // ---- 7.0 Frames: each one arrives, moves and lands in its own voice ----
      'summon-vanguard': (t) => { [392, 523, 659, 784, 1047].forEach((hz, i) => tone(t + i * 0.13, { f0: hz, dur: 0.6, type: 'triangle', peak: 0.09 })); for (let i = 0; i < 6; i++) tone(t + 0.3 + i * 0.12, { f0: 2600 + i * 240, f1: 1900, dur: 0.08, type: 'square', peak: 0.03, filter: { type: 'lowpass', f0: 6000, q: 2 } }); },
      'summon-titan': (t) => { for (let i = 0; i < 5; i++) { tone(t + i * 0.19, { f0: 95 - i * 8, f1: 34, dur: 0.3, type: 'sine', peak: 0.42 }); noise(t + i * 0.19, 0.12, 'lowpass', 1600, 200, 0.2); } tone(t, { f0: 49, f1: 73, dur: 1.2, type: 'sawtooth', peak: 0.1, a: 0.4, filter: { type: 'lowpass', f0: 180, f1: 700, q: 5 } }); },
      'summon-wisp': (t) => { [523, 622, 784, 932, 1175, 1568].forEach((hz, i) => tone(t + i * 0.1, { f0: hz, dur: 0.9, type: 'sine', peak: 0.06, vib: 7, vibHz: 5 })); noise(t + 0.2, 0.9, 'bandpass', 5000, 9000, 0.02, 5); },
      'summon-strider': (t) => { for (let i = 0; i < 8; i++) { tone(t + 0.05 + i * (0.13 - i * 0.006), { f0: 180 + i * 22, f1: 70, dur: 0.07, type: 'sine', peak: 0.24 }); } noise(t + 0.4, 0.6, 'bandpass', 500, 4200, 0.1, 1.4); tone(t + 0.75, { f0: 330, f1: 990, dur: 0.35, type: 'triangle', peak: 0.12 }); },
      unframe: (t) => { [1047, 784, 523].forEach((hz, i) => tone(t + i * 0.07, { f0: hz, dur: 0.2, type: 'triangle', peak: 0.06 })); noise(t, 0.35, 'highpass', 2500, 7000, 0.05); },
      'rise-vanguard': (t) => { tone(t, { f0: 440, f1: 1760, dur: 0.45, type: 'triangle', peak: 0.08, a: 0.2 }); }, 'rise-titan': (t) => SOUNDS.growl(t), 'rise-wisp': (t) => SOUNDS.razzleUp(t), 'rise-strider': (t) => { noise(t, 0.4, 'bandpass', 600, 5000, 0.08, 2); },
      'hit-vanguard': (t) => { noise(t, 0.18, 'bandpass', 6500, 1800, 0.16, 2); tone(t, { f0: 2400, f1: 900, dur: 0.16, type: 'triangle', peak: 0.1 }); }, 'hit-titan': (t) => { tone(t, { f0: 130, f1: 40, dur: 0.3, type: 'sine', peak: 0.4 }); noise(t, 0.12, 'lowpass', 1500, 200, 0.2); },
      'hit-wisp': (t) => { [1568, 1976, 2637].forEach((hz, i) => tone(t + i * 0.05, { f0: hz, dur: 0.2, type: 'sine', peak: 0.07 })); }, 'hit-strider': (t) => { [0, 0.05, 0.1].forEach((d) => noise(t + d, 0.06, 'bandpass', 5000, 1600, 0.13, 3)); },
      'sp-vanguard': (t) => { noise(t, 0.55, 'bandpass', 1200, 7000, 0.16, 1.6); [784, 1175, 1568].forEach((hz) => tone(t + 0.08, { f0: hz, dur: 0.7, type: 'triangle', peak: 0.07 })); }, 'sp-titan': (t) => { SOUNDS.quake(t); [0.1, 0.22, 0.34].forEach((d) => noise(t + d, 0.2, 'lowpass', 900, 100, 0.22)); },
      'sp-wisp': (t) => { SOUNDS.rays(t); [659, 988, 1319, 1976].forEach((hz, i) => tone(t + i * 0.06, { f0: hz, dur: 0.6, type: 'sine', peak: 0.08, vib: 6, vibHz: 6 })); }, 'sp-strider': (t) => { noise(t, 0.4, 'bandpass', 900, 6000, 0.14, 1.5); tone(t, { f0: 220, f1: 1320, dur: 0.4, type: 'sawtooth', peak: 0.07, filter: { type: 'lowpass', f0: 3000, q: 3 } }); },
      draw: (t) => { tone(t, { f0: 440, f1: 330, dur: 0.5, type: 'triangle', peak: 0.12 }); tone(t + 0.1, { f0: 660, f1: 495, dur: 0.5, type: 'triangle', peak: 0.08 }); }
    };
    function play(name, delay = 0) {
      if (!on || !SOUNDS[name]) return;
      const a = ensure(); if (!a || a.state === 'closed') return;
      played.push(name); if (played.length > 200) played.shift();
      try { SOUNDS[name](a.currentTime + 0.01 + delay); } catch (e) {}
    }
    function set(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {} if (on) ensure(); else if (ac) { try { ac.suspend(); } catch (e) {} } }
    function sleep() { if (ac && ac.state === 'running') { try { ac.suspend(); } catch (e) {} } }
    function level(k) { gain = 0.42 * clamp(k); if (master) master.gain.value = gain; }                  // a shared room's own volume
    return { play, unlock, set, level, sleep, isOn: () => on, _played: played };
  })();

  // ======================================================================================
  // the incoming challenge card (shows over anything)
  // ======================================================================================
  const Call = (() => {
    let el = null, eye = null, raf = 0, tick = 0;
    function show(c) {
      hide();
      const nm = friendName(c.f), dna = friendDna(c.f);
      el = document.createElement('div');
      el.id = 'eyesDuelCall'; el.className = 'edc'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', `${nm} challenges your Eye to a duel`);
      el.innerHTML = `<div class="edc-card"><canvas class="edc-eye" aria-hidden="true"></canvas>
        <div class="edc-txt"><p class="edc-k">EYE DUEL</p><p class="edc-l"><b></b> is giving <span></span> a look.</p></div>
        <div class="edc-row"><button type="button" class="edc-no">Not now</button><button type="button" class="edc-yes">Stare back</button></div>
        <i class="edc-time" aria-hidden="true"></i></div>`;
      el.querySelector('.edc-l b').textContent = nm; el.querySelector('.edc-l span').textContent = myName();
      document.body.appendChild(el);
      if (dna) el.style.setProperty('--c', colorOf(dna).map((x) => x | 0).join(','));
      el.querySelector('.edc-no').onclick = decline;
      el.querySelector('.edc-yes').onclick = acceptCall;
      const bar = el.querySelector('.edc-time');
      tick = setInterval(() => { if (!el) return; bar.style.transform = `scaleX(${clamp((c.until - Date.now()) / ASK_MS).toFixed(3)})`; }, 250);
      const cv = el.querySelector('canvas');
      if (dna && root.HavenEye) {
        const px = Math.round(64 * Math.min(2, devicePixelRatio || 1)); cv.width = cv.height = px;
        eye = new HavenEye(dna, cv); eye.moodGoal.squint = 0.5; eye.setTarget(0.5, 0.25); eye.reactUntil = nowS() + 999;
        const m = motionMode();
        const loop = () => { raf = 0; if (!el || !eye) return; const t = nowS(); eye.step(t, 1 / 30); eye.draw(t); if (m !== 'off') raf = setTimeout(loop, m === 'gentle' ? 50 : 33); };
        loop();
      } else cv.hidden = true;
      try { el.querySelector('.edc-yes').focus({ preventScroll: true }); } catch (e) {}
    }
    function hide(note) {
      clearInterval(tick); clearTimeout(raf); raf = 0; eye = null;
      if (el) { el.remove(); el = null; }
      if (note) flash(note);
    }
    return { show, hide, isOpen: () => !!el };
  })();

  // ======================================================================================
  // the battle scene · 6.10 "Overdrive" presentation
  //   Everything below only SHOWS what RULES already decided. play() gets the resolved round (both moves, all
  //   damage, the new state) before a single frame moves, and calls done() on a fixed clock, so the
  //   animation can never change, delay or disagree with the result. Numbers land on screen at the moment
  //   their hit lands; the HP and charge shown always end equal to the real state.
  //   Layers (back to front): sky (painted once) · light (CSS dimmer) · under (half-res arena glow) · Eyes · fx
  //   Camera = one CSS transform on .ed-world. Quality: 'lite' on Fire tablets, low power, or when frames run
  //   slow (it never steps back up mid-duel). Motion 'gentle' = no camera, shake, hit-stop or flashes.
  // ======================================================================================
  const Scene = (() => {
    let el = null, world = null, sky = null, under = null, ug = null, fxc = null, g = null, ui = null, lightEl = null, W = 0, H = 0, dpr = 1, udpr = 0.5, motion = 'on', lite = false;
    let raf = 0, lastDraw = 0, fx = [], parts = [], floats = [], scars = [], shake = 0, sayT = 0, pickTick = 0;
    let me = null, them = null;          // eye bodies
    const D3 = root.EyesDepth ? root.EyesDepth.stage(() => motion) : null;   // 8.7: light, dents and ground for solid Eyes (looks only)
    let clk = 0, freezeUntil = 0, slowUntil = 0, gen = 0, lastW = '';
    const cam = { x: 0, y: 0, z: 1, vx: 0, vy: 0, vz: 0, tx: 0, ty: 0, tz: 1, k: 34 };
    const light = { dim: 0, goal: 0, rate: 4, flash: 0, red: 0 };
    const arena = { sudden: false, s0: 0 };
    const gov = { ema: 0, slow: 0, n: 0, stepped: '' };
    const later2 = (fn, ms) => later(() => { if (el) fn(); }, ms);
    // play-scoped: a round's pending beats are dropped the moment the duel ends or another round starts
    const beat = (fn, s) => { const my = gen; later(() => { if (el && my === gen) fn(); }, Math.max(0, s) * 1000); };
    const dur = (s) => (motion === 'gentle' ? s * 1.35 : s);
    const ON = () => motion === 'on';
    const cap = () => (lite ? 90 : 240);

    function quality() {
      const ua = navigator.userAgent || '';
      const fire = /\bKF[A-Z]{2,6}\b|Silk\/|\bAFT[A-Z]/.test(ua);
      let low = false;
      try { const p = root.Haven && Haven.diagnostics && Haven.diagnostics().power; if (p) low = !!p.saver || (p.battery <= 20 && !p.charging); } catch (e) {}
      const mem = navigator.deviceMemory && navigator.deviceMemory <= 2;
      gov.why = fire ? 'fire' : low ? 'low power' : mem ? 'memory' : '';
      return !!(fire || low || mem);
    }

    function open() {
      if (el) return;
      motion = motionMode(); lite = quality(); if (D3) { root.EyesSolid.warm(); D3.begin(); }
      el = document.createElement('section');
      el.id = 'eyesDuel'; el.className = 'ed'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Eye Duel');
      el.dataset.motion = motion; el.dataset.q = lite ? 'lite' : 'full'; if (S.table) el.classList.add('ed-table');
      el.innerHTML = `<div class="ed-world"><canvas class="ed-sky" aria-hidden="true"></canvas><div class="ed-light" aria-hidden="true"></div><canvas class="ed-under" aria-hidden="true"></canvas><div class="ed-stage"></div><canvas class="ed-fx" aria-hidden="true"></canvas></div>
        <div class="ed-ui">
          <header class="ed-top"><button type="button" class="ed-icon ed-x" aria-label="Bow out"><span aria-hidden="true">×</span></button>
            <div class="ed-title"><h2>Eye Duel</h2><p class="ed-round"></p></div><button type="button" class="ed-icon ed-snd" aria-label="Sound" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="cone" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="w1" d="M15 9.2a4 4 0 0 1 0 5.6"/><path class="w2" d="M17.6 6.8a7.4 7.4 0 0 1 0 10.4"/><path class="x" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg></button></header>
          <div class="ed-tag ed-tag-them" aria-hidden="true"><b></b><span class="ed-hp"></span><span class="ed-pips"></span></div>
          <div class="ed-tag ed-tag-me" aria-hidden="true"><b></b><span class="ed-hp"></span><span class="ed-pips"></span></div>
          <div class="ed-banner" aria-hidden="true"><span></span></div>
          <p class="ed-say" role="status" aria-live="polite"></p>
          <div class="ed-panel"></div>
          <div class="ed-confirm" hidden><div class="ed-confirm-in"><p>Bow out of this duel?</p><p class="ed-sub">Nothing is lost either way.</p>
            <div class="ed-row"><button type="button" class="ed-btn" data-c="stay">Keep staring</button><button type="button" class="ed-btn ed-primary" data-c="bow">Bow out</button></div></div></div>
        </div>`;
      document.body.appendChild(el);
      world = el.querySelector('.ed-world'); sky = el.querySelector('.ed-sky'); under = el.querySelector('.ed-under'); ug = under.getContext('2d');
      fxc = el.querySelector('.ed-fx'); g = fxc.getContext('2d'); ui = el.querySelector('.ed-ui'); lightEl = el.querySelector('.ed-light');
      el.querySelector('.ed-x').onclick = () => back();
      const snd = el.querySelector('.ed-snd');
      const showSnd = () => { snd.classList.toggle('off', !Sfx.isOn()); snd.setAttribute('aria-pressed', String(Sfx.isOn())); snd.setAttribute('aria-label', Sfx.isOn() ? 'Sound on. Tap to mute' : 'Sound off. Tap to unmute'); };
      snd.onclick = () => { Sfx.set(!Sfx.isOn()); showSnd(); if (Sfx.isOn()) Sfx.play('lock'); };
      showSnd();
      el.querySelector('[data-c=stay]').onclick = () => confirm(false);
      el.querySelector('[data-c=bow]').onclick = () => { confirm(false); surrender(); };
      fx = []; parts = []; floats = []; scars = []; shake = 0; clk = 0; freezeUntil = slowUntil = 0; arena.sudden = false;
      Object.assign(cam, { x: 0, y: 0, z: 1, vx: 0, vy: 0, vz: 0, tx: 0, ty: 0, tz: 1 }); Object.assign(light, { dim: 0, goal: 0, flash: 0, red: 0 }); lastW = '';
      me = body(true, myDna());
      them = body(false, friendDna(S.f));
      el.style.setProperty('--me', me.color.map((x) => x | 0).join(','));
      el.style.setProperty('--them', them.color.map((x) => x | 0).join(','));
      tags();
      addEventListener('resize', resize);
      resize();
      try { root.Haven && Haven.holdHome && Haven.holdHome(true); } catch (e) {}
      start();
    }
    function close() {
      if (!el) return;
      gen++;
      stop(); clearInterval(pickTick);
      removeEventListener('resize', resize);
      el.remove(); el = null; fx = []; parts = []; floats = []; scars = []; me = them = null;
      setTimeout(() => { if (!el && !Call.isOpen()) Sfx.sleep(); }, 2500);
    }
    const isOpen = () => !!el;
    function wake() { if (!el) return; motion = motionMode(); el.dataset.motion = motion; start(); }
    function back() {
      if (!el || !S) return false;
      const c = el.querySelector('.ed-confirm');
      if (!c.hidden) { confirm(false); return true; }
      if (S.phase === 'asking' || S.phase === 'over') { surrender(); return true; }
      if (['intro', 'pick', 'wait', 'play'].includes(S.phase)) { confirm(true); return true; }
      surrender(); return true;
    }
    function confirm(show) { const c = el.querySelector('.ed-confirm'); c.hidden = !show; if (show) c.querySelector('[data-c=stay]').focus(); }

    // ---------- bodies ----------
    function body(mine, dna) {
      const wrap = document.createElement('div'); wrap.className = 'ed-eye ' + (mine ? 'ed-me' : 'ed-them');
      const cv = document.createElement('canvas'); wrap.appendChild(cv);
      el.querySelector('.ed-stage').appendChild(wrap);
      const b = { mine, dna, wrap, cv, eye: null, color: dna ? colorOf(dna) : [200, 222, 230], x: 0, y: 0, s: 100, ox: 0, oy: 0, vx: 0, vy: 0, rot: 0, rotV: 0, sc: 1, scGoal: 1, alpha: 1, aGoal: 1, flash: 0,
        sq: 0, sqv: 0, sqa: 0, wx: 0, wy: 0, wDur: 0, wT0: 0, wFrom: [0, 0], lift: 0, liftGoal: 0, vib: 0, px: 0, py: 0,
        dhp: RULES.HP, chip: RULES.HP, chipAt: 0, hpShown: null, cShown: null, lastC: null, crit: false,
        word: mine ? myWord() : (S ? S.wTheirs : 'calm'), dizzy: false, proud: false, asleep: false, hidden: false, base: 0 };
      b.color2 = shade(b.color);
      b.frid = (mine ? S && S.frMine : S && S.frTheirs) || ''; b.fr = null; b.frk = 0;
      if (b.frid && FR()) FR().load(b.frid);
      if (dna && root.HavenEye) b.eye = new HavenEye(dna, cv);
      else wrap.classList.add('ed-blank');
      return b;
    }
    // a second colour from the Eye's own: a brighter, slightly rotated hue (for beam edges and confetti)
    function shade(c) {
      const [r, g2, b] = c, mx = Math.max(r, g2, b), mn = Math.min(r, g2, b);
      return [mix(r, 255, 0.45) * (r === mn ? 0.92 : 1), mix(g2, 255, 0.45) * (g2 === mn ? 0.92 : 1), mix(b, 255, 0.45) * (b === mn ? 0.92 : 1)].map((x) => clamp(x, 0, 255) | 0);
    }
    const T = (b) => (b.dna ? b.dna.T : { curiosity: 0.5, shyness: 0.5, energy: 0.5, grump: 0.3, drama: 0.4 });
    function resize() {
      if (!el) return;
      W = innerWidth; H = innerHeight; dpr = lite ? 1 : Math.min(devicePixelRatio || 1, 1.5); udpr = lite ? 0.5 : Math.min(0.75, dpr * 0.5);
      [sky, fxc].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
      under.width = Math.round(W * udpr); under.height = Math.round(H * udpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); ug.setTransform(udpr, 0, 0, udpr, 0, 0);
      layout(); paintSky(); kick();
    }
    function layout() {
      const top = (el.querySelector('.ed-top').getBoundingClientRect().bottom || 64) + 8;
      const pr = el.querySelector('.ed-panel').getBoundingClientRect();
      const bottom = Math.min(H - 8, (pr.top || H * 0.72) - (W > H ? 20 : 44));
      const h = Math.max(160, bottom - top), wide = W / h > 1.05, most = S && S.table ? 640 : 300, tw = S && S.table ? 180 : 80;
      let s;
      if (wide) {
        s = Math.min(W * 0.3, h * 0.62, most);
        place(me, W * 0.28, top + h * 0.52, s * 0.96); place(them, W * 0.72, top + h * 0.48, s);
      } else {
        s = Math.min(W * 0.48, h * 0.46, 300);
        place(them, W * 0.69, top + Math.max(s * 0.52, h * 0.27), s);
        place(me, W * 0.31, bottom - Math.max(s * 0.5, h * 0.25), s * 0.96);
      }
      el.dataset.wide = wide ? '1' : '';
      const tT = el.querySelector('.ed-tag-them'), tM = el.querySelector('.ed-tag-me');
      if (wide) {
        tT.style.left = (them.x - tw) + 'px'; tT.style.top = (them.y + them.s * 0.52) + 'px'; tT.style.width = tw * 2 + 'px'; tT.style.textAlign = 'center';
        tM.style.left = (me.x - tw) + 'px'; tM.style.top = (me.y + me.s * 0.52) + 'px'; tM.style.width = tw * 2 + 'px'; tM.style.textAlign = 'center';
      } else {
        const wT = Math.max(96, them.x - them.s * 0.5 - 18);
        tT.style.left = '14px'; tT.style.width = (wT - 14) + 'px'; tT.style.top = (them.y - 24) + 'px'; tT.style.textAlign = 'right';
        const lM = me.x + me.s * 0.5 + 10;
        tM.style.left = lM + 'px'; tM.style.width = Math.max(90, W - lM - 14) + 'px'; tM.style.top = (me.y - 24) + 'px'; tM.style.textAlign = 'left';
      }
    }
    function place(b, x, y, s) {
      b.x = x; b.y = y; b.s = s; b.px = x; b.py = y;
      const size = Math.round(s);
      if (b.base !== size) {
        b.base = size; b.wrap.style.width = b.wrap.style.height = size + 'px';
        const px = Math.round(size * Math.min(2, devicePixelRatio || 1));
        if (b.cv.width !== px) b.cv.width = b.cv.height = px;
      }
    }
    // what the tags and halos show: the real state, except mid-round, where each number waits for its hit to land
    const shownSt = (b) => { const st = S && S.state[b.mine ? roleKey(true) : roleKey(false)]; if (!st) return null; return { hp: b.hpShown != null ? b.hpShown : st.hp, c: b.cShown != null ? b.cShown : st.c }; };
    function sync() {
      if (!S) return;
      [me, them].forEach((b) => { if (!b) return; const st = S.state[b.mine ? roleKey(true) : roleKey(false)]; b.hpShown = st.hp; b.cShown = st.c; b.hpTo = st.hp; wearing(b, st); });
    }
    // the Frame on screen always ends a turn agreeing with the rules
    function wearing(b, st) {
      if (!FR() || !b.frid) return;
      if (st.fr && (!b.fr || b.fr.goal === 0)) { b.fr = new (FR().Player)(b.frid, b.color, !b.mine); b.fr.stand(); b.frk = 1; }
      else if (!st.fr && b.fr && b.fr.goal) unframe(b);
      if (motion === 'off' && !st.fr) { b.fr = null; b.frk = 0; }
    }
    function unframe(b) { if (!b.fr || !b.fr.goal) return; b.fr.play('dismiss', clk); Sfx.play('unframe'); burst(b.px, b.py, FR().INFO[b.frid].acc, 16, 170, 'spark'); if (b.eye) b.eye.blinkNow(); }
    function lunge(b, o, k, d) { if (!ON()) return; const dx = o.x - b.x, dy = o.y - b.y, L = Math.hypot(dx, dy) || 1; b.lg = { t0: clk, dur: d, x: dx / L * k * L, y: dy / L * k * L }; }
    const acc = (b) => mixC(b.color, FR().INFO[b.frid].acc, 0.5);
    function tags() {
      if (!el || !S) return;
      const set = (sel, b, nm, st) => {
        const t = el.querySelector(sel);
        t.querySelector('b').textContent = nm;
        t.querySelector('.ed-hp').textContent = st ? String(Math.round(st.hp)) : '';
        t.querySelector('.ed-pips').innerHTML = st ? Array.from({ length: RULES.MAXC }, (_, i) => `<i class="${i < st.c ? 'on' : ''}"></i>`).join('') : '';
        t.classList.toggle('ed-low', !!st && st.hp <= RULES.HP * 0.3);
        const real = S.state[b.mine ? roleKey(true) : roleKey(false)];
        t.classList.toggle('ed-ready', !!st && st.c >= RULES.costOf(real));
        if (real.fr) t.dataset.fr = FR() ? FR().INFO[real.fr].name + ' · ' + real.ft : ''; else delete t.dataset.fr;
      };
      const live = S.phase !== 'asking';
      set('.ed-tag-me', me, myName(), live ? shownSt(me) : null);
      set('.ed-tag-them', them, S.nmTheirs, live ? shownSt(them) : null);
    }

    // ---------- sky: a cosmic arena, painted once per size ----------
    function paintSky() {
      const c = sky.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#04070b'); bg.addColorStop(0.5, '#05080e'); bg.addColorStop(1, '#030405');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      const R = Math.max(W, H) * 0.75;
      [me, them].forEach((b) => {
        const gr = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, R);
        gr.addColorStop(0, rgba(b.color, 0.08)); gr.addColorStop(0.45, rgba(b.color, 0.028)); gr.addColorStop(1, rgba(b.color, 0));
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
      });
      const r = RULES.mulberry(((myDna() ? myDna().seed : 7) ^ 0xd0e1) >>> 0);
      // nebula: soft clouds in each Eye's colour, drifting toward its own side
      [me, them].forEach((b, j) => {
        for (let i = 0; i < 5; i++) {
          const x = b.x + (r() - 0.5) * W * 0.7, y = b.y + (r() - 0.5) * H * 0.5, rad = Math.max(W, H) * (0.12 + r() * 0.16);
          const gr = c.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, rgba(j ? b.color : b.color2, 0.045)); gr.addColorStop(1, rgba(b.color, 0));
          c.fillStyle = gr; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
      });
      const n = Math.round((W * H) / 4200);
      for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, rad = 0.25 + Math.pow(r(), 3) * 1.2; c.fillStyle = `rgba(220,236,240,${0.1 + r() * 0.5})`; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); }
      // each Eye stands on its own little disc of light
      [me, them].forEach((b) => {
        const px = b.x, py = b.y + b.s * 0.5, rx = b.s * 0.6, ry = b.s * 0.13;
        const gr = c.createRadialGradient(px, py, 0, px, py, rx); gr.addColorStop(0, rgba(b.color, 0.16)); gr.addColorStop(0.7, rgba(b.color, 0.05)); gr.addColorStop(1, rgba(b.color, 0));
        c.save(); c.translate(px, py); c.scale(1, ry / rx); c.translate(-px, -py); c.fillStyle = gr; c.beginPath(); c.arc(px, py, rx, 0, TAU); c.fill(); c.restore();
        c.strokeStyle = rgba(b.color, 0.22); c.lineWidth = 1; c.beginPath(); c.ellipse(px, py, rx * 0.86, ry * 0.86, 0, 0, TAU); c.stroke();
        c.strokeStyle = rgba([230, 240, 255], 0.06); c.beginPath(); c.ellipse(px, py, rx * 0.62, ry * 0.62, 0, 0, TAU); c.stroke();
      });
      // the rift: a soft seam between the two Eyes
      const mx = (me.x + them.x) / 2, my = (me.y + them.y) / 2, ang = Math.atan2(them.y - me.y, them.x - me.x) + Math.PI / 2;
      const L = Math.hypot(W, H), dx = Math.cos(ang) * L, dy = Math.sin(ang) * L;
      const rg = c.createLinearGradient(mx - dx, my - dy, mx + dx, my + dy);
      rg.addColorStop(0, 'rgba(200,220,255,0)'); rg.addColorStop(0.5, 'rgba(200,220,255,0.07)'); rg.addColorStop(1, 'rgba(200,220,255,0)');
      c.strokeStyle = rg; c.lineWidth = 1; c.beginPath(); c.moveTo(mx - dx, my - dy); c.lineTo(mx + dx, my + dy); c.stroke();
    }

    // ---------- words ----------
    function say(text, hold) {
      if (!el) return;
      const p = el.querySelector('.ed-say');
      p.textContent = text || ''; p.classList.toggle('show', !!text);
      clearTimeout(sayT); if (text && !hold) sayT = setTimeout(() => { if (el && p.textContent === text) p.classList.remove('show'); }, 6500);
    }
    function banner(text, cls, ms) {
      if (!el) return;
      const b = el.querySelector('.ed-banner'), s = b.querySelector('span');
      s.textContent = text; b.className = 'ed-banner show ' + (cls || '');
      void b.offsetWidth; b.classList.add('go');
      const my = s.textContent;
      later2(() => { if (s.textContent === my) b.className = 'ed-banner'; }, motion === 'off' ? 900 : (ms || dur(1.25) * 1000));
    }
    function toast(text) { if (el) say(text); else flash(text); }
    const panel = () => el.querySelector('.ed-panel');
    function setRound(text) { el.querySelector('.ed-round').textContent = text || ''; }

    // ---------- phases ----------
    function asking() {
      setRound('');
      const nm = S.nmTheirs;
      panel().innerHTML = `<div class="ed-ask"><p class="ed-lead"><b></b> is giving <span></span> a look…</p><p class="ed-sub ed-ask-sub">Sending your challenge</p>
        <i class="ed-wait" aria-hidden="true"></i><button type="button" class="ed-btn ed-quiet" data-a="cancel">Never mind</button></div>`;
      panel().querySelector('.ed-lead b').textContent = myName(); panel().querySelector('.ed-lead span').textContent = nm;
      panel().querySelector('[data-a=cancel]').onclick = cancelAsk;
      them.aGoal = 0.62; if (them.eye) them.eye.closeK = 0.25;
      glare(me, them, 0.5, 99);
      tags(); layout();
    }
    function askSent() {
      if (!el) return;
      const sub = panel().querySelector('.ed-ask-sub'); if (!sub) return;
      const secs = Math.round((S.window || ASK_MS) / 1000);
      const text = () => {
        const pr = F().presence ? F().presence(S.f) : { state: F().online(S.f) ? 'online' : 'unknown' };
        return pr.state === 'online' ? `Waiting for ${S.nmTheirs} to stare back`
          : pr.state === 'offline' ? `${S.nmTheirs}'s Eye isn't open. They'll only see this if they open EYES in the next ${secs} seconds.`
          : `Can't tell if ${S.nmTheirs}'s Eye is open. The challenge waits ${secs} seconds.`;
      };
      sub.textContent = text();
      const bar = panel().querySelector('.ed-wait'); const t0 = Date.now(), win = S.window || ASK_MS;
      clearInterval(pickTick);
      pickTick = setInterval(() => {
        if (!el || !S || S.phase !== 'asking') return clearInterval(pickTick);
        bar.style.transform = `scaleX(${clamp(1 - (Date.now() - t0) / win).toFixed(3)})`;
        const nt = text(); if (sub.textContent !== nt) sub.textContent = nt;
      }, 250);
    }
    function outcome(lead, sub) {
      clearInterval(pickTick);
      if (!el) return;
      panel().innerHTML = `<div class="ed-ask"><p class="ed-lead"></p><p class="ed-sub"></p><button type="button" class="ed-btn ed-primary" data-a="done">Back to ${esc(S ? S.nmTheirs : 'Eye Contact')}</button></div>`;
      panel().querySelector('.ed-lead').textContent = lead; panel().querySelector('.ed-sub').textContent = sub || '';
      panel().querySelector('[data-a=done]').onclick = () => finish();
      if (S) S.phase = 'over';
      relaxAll();
    }
    function askFailed(detail) { outcome("Your challenge couldn't leave this phone.", detail || 'Check your connection and try again.'); }
    function askTimeout() { outcome('No answer.', `${S.nmTheirs}'s Eye might be resting. Try again when they're awake.`); them.aGoal = 0.5; if (them.eye) them.eye.closeK = 0.5; }
    function declined(busy) {
      outcome(busy ? `${S.nmTheirs}'s Eye is busy with another duel.` : `${S.nmTheirs}'s Eye looked away.`, busy ? 'Try again in a minute.' : 'Not today. No hard feelings.');
      if (them.eye && !busy) { lookAway(them, 3, true); them.eye.moodGoal.squint = 0.3; }
      if (me.eye) { me.eye.moodGoal.squint = 0; me.eye.blinkNow(true); }
    }
    function answering(crossed) {
      setRound('');
      them.aGoal = 1; if (them.eye) them.eye.closeK = 0;
      panel().innerHTML = `<div class="ed-ask"><p class="ed-lead"></p><p class="ed-sub">${crossed ? 'You both reached for it at once.' : 'Answering…'}</p></div>`;
      panel().querySelector('.ed-lead').textContent = `${myName()} stares back at ${S.nmTheirs}.`;
      glare(me, them, 0.45, 2);
      tags();
    }
    function answerFailed() { outcome("Your answer couldn't leave this phone.", F() && F().duelProblem ? F().duelProblem(S && S.f) : 'Check your connection. Nothing was lost.'); }

    // the entrance: both Eyes streak in from their own side, collide their stares at the rift, and square up
    function intro(done) {
      them.word = S.wTheirs; me.word = S.wMine;
      if (S.rv >= 3 && FR()) [[me, S.frMine], [them, S.frTheirs]].forEach(([b, id]) => { b.frid = id || ''; if (id) FR().load(id); });
      them.aGoal = 1; if (them.eye) them.eye.closeK = 0;
      sync(); panel().innerHTML = ''; tags(); setRound('Round 1 · Turn 1');
      if (motion === 'off') { say(`${myName()} vs ${S.nmTheirs}. Stare!`); Sfx.play('stare'); later2(done, 900); return; }
      Sfx.play('intro');
      const mx = (me.x + them.x) / 2, my = (me.y + them.y) / 2;
      [me, them].forEach((b) => {
        b.sc = 0.7; b.alpha = 0; b.aGoal = 1;
        if (ON()) { const dx = b.x - mx, dy = b.y - my, L = Math.hypot(dx, dy) || 1; b.wx = (dx / L) * W * 0.55; b.wy = (dy / L) * H * 0.25; b.wFrom = [b.wx, b.wy]; b.wT0 = clk; b.wDur = dur(0.42); }
        fx.push({ type: 'streak', b, t0: clk, dur: dur(0.5) });
      });
      light.goal = 0.55; light.rate = 3; setLight(mx, my, [235, 240, 255]);
      banner('EYE DUEL', 'big');
      later2(() => {
        lookAt(me, them, 1.5); lookAt(them, me, 1.5); pop(me); pop(them);
        ring(mx, my, [235, 240, 255], 0, Math.max(W, H) * 0.6, dur(0.7), 3);
        burst(mx, my, [235, 240, 255], 26, 220, 'spark'); burst(mx, my, me.color, 12, 160); burst(mx, my, them.color, 12, 160);
        punch(0, 0, 0.05); shakeIt(6); flashIt(0.35); Sfx.play('boom');
        [me, them].forEach((b) => ring(b.x, b.y + b.s * 0.5, b.color, b.s * 0.1, b.s * 0.75, dur(0.8), 2, 0.22));
      }, dur(0.42) * 1000);
      later2(() => { personalityPose(me); personalityPose(them); light.goal = 0.15; }, dur(0.9) * 1000);
      later2(() => { banner('Stare!', 'go2'); Sfx.play('stare'); light.goal = 0; }, dur(1.5) * 1000);
      later2(done, dur(2.3) * 1000);
    }
    function pick(r) {
      if (!el) return;
      gen++;                                       // nothing from the last round may play into this one
      sync(); camHome(); light.goal = 0;
      setRound(`Round 1 · Turn ${r}` + (r >= RULES.SUDDEN ? ' · ×1.5' : ''));
      if (r >= RULES.SUDDEN && !arena.sudden) {
        arena.sudden = true; arena.s0 = clk;
        if (r === RULES.SUDDEN) {
          say('The cosmos grows impatient. Every hit lands harder now.'); Sfx.play('sudden');
          if (motion !== 'off') { banner('×1.5', 'sudden', dur(1.6) * 1000); shakeIt(4); light.red = 0.6; }
        }
      }
      tags();
      if (S.table && !S.table.hands) { panel().innerHTML = '<div class="ed-timer" aria-hidden="true"><i></i></div><div class="ed-seats"><p data-k="a"></p><p data-k="b"></p></div>'; chose('a'); chose('b'); relaxAll(); return; }
      const st = meSt(), w = S.wMine, arch = RULES.ARCH[w], O = options(S.role);
      if (O.forced) {
        panel().innerHTML = `<div class="ed-ask"><p class="ed-lead">${esc(myName())} is waking up…</p><p class="ed-sub">${esc(O.forced)} fires this turn.</p></div>`;
        return;
      }
      const moves = O.moves, can = O.moves[3][3], fi = O.worn ? FR().INFO[O.worn] : null, [fid, fname, fwhy, ready] = O.frame || [];
      const summon = O.worn ? `<p class="ed-worn">${esc(fi.name)} · ${st.ft} ${st.ft === 1 ? 'turn' : 'turns'} left</p>` : !O.frame ? '' :
        `<button type="button" class="ed-summon ed-f-${fid}${ready ? ' on' : ''}" data-m="frame"${ready ? '' : ' disabled'}><i aria-hidden="true"></i><b>${ready ? 'Become ' : ''}${esc(fname)}</b><small>${esc(fwhy)}</small></button>`;
      el.querySelector('.ed-ui').dataset.solo = S.solo ? '1' : '';
      panel().innerHTML = summon + `<div class="ed-timer" aria-hidden="true"><i></i></div><div class="ed-moves" role="group" aria-label="Choose your move">${moves.map(([k, l, h]) =>
        `<button type="button" class="ed-move ed-m-${k}${k === 'special' ? ' ed-a-' + arch + (can ? ' ed-ready' : '') : ''}" data-m="${k}"${k === 'special' && !can ? ' disabled' : ''} aria-label="${esc(l)}: ${esc(h)}"><span class="ed-orb" aria-hidden="true"><i class="ed-g ed-g-${k === 'special' ? arch : k}"></i></span><b>${esc(l)}</b><small>${esc(h)}</small></button>`).join('')}</div>`;
      panel().querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { if (!b.disabled) lock(b.dataset.m, 'tap'); }; });
      if (S.their[r]) theyChose();
      const bar = panel().querySelector('.ed-timer i'), total = (motion === 'gentle' ? PICK_S + 3 : PICK_S) * 1000, t0 = Date.now();
      clearInterval(pickTick);
      pickTick = setInterval(() => {
        if (!el || !S || S.phase !== 'pick') return clearInterval(pickTick);
        const k = clamp(1 - (Date.now() - t0) / total); bar.style.transform = `scaleX(${k.toFixed(3)})`; bar.parentNode.classList.toggle('late', k < 0.3);
      }, 200);
      relaxAll();
      try { const first = panel().querySelector('[data-m=glare]'); if (first && document.activeElement && el.contains(document.activeElement)) first.focus({ preventScroll: true }); } catch (e) {}
    }
    // a shared screen: who is still thinking, who is ready; never what they chose
    function chose(k, how) {
      if (!el || !S || !S.table) return;
      const p = panel().querySelector(`[data-k=${k}]`); if (!p) return;
      const done = chosen(k), nm = k === 'a' ? myName() : S.nmTheirs, b = k === 'a' ? me : them, beam = RULES.legal(S.state[k], 'glare') === 'beam';
      p.className = done ? 'on' : ''; p.textContent = S.table.held[k] ? `Waiting for ${nm}’s controller…` : done ? (how === 'timeout' ? `${nm} blinked on its own` : `${nm} is ready`) : beam ? `${nm} is waking up…` : `${nm} is choosing…`;
      if (done && how !== 'auto') { if (how !== 'timeout') Sfx.play('lock'); if (b.eye && motion !== 'off') { b.eye.pupilV += 1.2; lookAt(b, k === 'a' ? them : me, 1.4); ring(b.px, b.py, b.color, b.s * 0.45, b.s * 0.62, dur(0.5), 1.5, 0.35); } }
      kick();
    }
    function timer(ms) {
      clearInterval(pickTick); if (!el || !S) return; const bar = panel().querySelector('.ed-timer i'); if (!bar) return;
      bar.parentNode.hidden = !ms; if (!ms) return; const t0 = Date.now();
      pickTick = setInterval(() => { if (!el || !S || S.phase !== 'pick') return clearInterval(pickTick); const k = clamp(1 - (Date.now() - t0) / ms); bar.style.transform = `scaleX(${k.toFixed(3)})`; bar.parentNode.classList.toggle('late', k < 0.3); }, 200);
    }
    function theyChose() {
      if (!el) return;
      say(`${S.nmTheirs} has made up their mind.`);
      if (them.eye && motion !== 'off') { them.eye.moodGoal.squint = 0.25; lookAt(them, me, 1.2); later2(() => { if (them.eye) them.eye.moodGoal.squint = 0; }, 1300); }
    }
    function locked(m, how) {
      clearInterval(pickTick);
      if (!el) return;
      const wf = meSt().fr && FR() ? FR().INFO[meSt().fr] : null;
      const nm = m === 'frame' ? FR().INFO[S.frMine].name : wf && m === 'special' ? RULES.FRAMES[meSt().fr].sp.n : wf && wf[m] ? wf[m][0] : m === 'special' ? RULES.SPECIAL[S.wMine] : m === 'beam' ? RULES.SPECIAL[S.wMine] : m[0].toUpperCase() + m.slice(1);
      panel().innerHTML = `<div class="ed-ask"><p class="ed-lead ed-locked"></p><p class="ed-sub">${S.their[S.state.r] ? '' : `Waiting for ${esc(S.nmTheirs)}…`}</p></div>`;
      if (how === 'tap') Sfx.play('lock');
      panel().querySelector('.ed-locked').textContent = how === 'timeout' ? `${myName()} blinked on its own.` : `${nm}. Locked in.`;
      // your Eye readies itself (theirs gives nothing away): a breath of its own light
      if (me.eye && motion !== 'off') { me.eye.pupilV += 1.2; lookAt(me, them, 1.4); ring(me.px, me.py, me.color, me.s * 0.45, me.s * 0.62, dur(0.5), 1.5, 0.35); }
      kick();
    }

    // ======================================================================================
    // a round plays out: windup → execution → impact → recovery, both Eyes at once
    // ======================================================================================
    const BEAMY = ['glare', 'glower', 'clear', 'beam'];
    const ATK = ['glare', 'glower', 'clear', 'flurry', 'beam'];
    const SPECIALS = ['glower', 'clear', 'flurry', 'beam', 'peek', 'dream'];
    // how long each attack's light takes to cross, so every hit lands on the same beat
    const TRAVEL = { glare: 0.24, glower: 0.3, clear: 0.12, beam: 0.36, flurry: 0.16 };
    function play(out, before, done) {
      clearInterval(pickTick);
      if (!el) return;
      gen++;
      panel().innerHTML = '';
      const mk = roleKey(true), tk = roleKey(false);
      const eMe = out.ev[mk], eThem = out.ev[tk];
      const B0 = { me: before[mk], them: before[tk] }, B1 = { me: out.state[mk], them: out.state[tk] };
      const nmMe = myName(), nmThem = S.nmTheirs;
      const text = narrate(eMe, eThem, nmMe, nmThem, motion === 'off');
      if (motion === 'off') {
        sync(); say(text, true); applyNumbers(B1);
        [eMe, eThem].forEach((e, i) => Sfx.play(MOVE_SFX[e.act] || '', i * 0.05));
        [[me, eThem, eMe], [them, eMe, eThem]].forEach(([b, inc], i) => { if (inc.dmg > 0 && b.eye) b.eye.blinkNow(); if (inc.dmg > 0) Sfx.play(inc.dmg >= 25 ? 'bighit' : 'hit', 0.35 + i * 0.06); });
        kick(); later2(done, 1700); return;
      }
      const t = dur(1);
      const R = 0.74 * t, L = 1.16 * t;
      const sides = [
        { b: me, o: them, e: eMe, inc: eThem, s0: B0.me, s1: B1.me },
        { b: them, o: me, e: eThem, inc: eMe, s0: B0.them, s1: B1.them }
      ];
      sides[0].other = sides[1]; sides[1].other = sides[0];
      const ko = out.state.over && out.state.why === 'ko';
      const clash = !eMe.frame && !eThem.frame && BEAMY.includes(eMe.act) && BEAMY.includes(eThem.act) && !eMe.dodged && !eThem.dodged;
      const specials = sides.filter((x) => ['glower', 'clear', 'flurry', 'beam'].includes(x.e.act));
      // ---- the camera and the light, chosen from what both Eyes are about to do
      const atk = sides.filter((x) => ATK.includes(x.e.act));
      const mx = (me.x + them.x) / 2, my = (me.y + them.y) / 2;
      if (specials.length === 1) {
        const x = specials[0];
        focus(x.b.x, x.b.y, x.e.act === 'beam' ? 1.13 : 1.09, 0.35, 3.2);
        setLight(x.b.x, x.b.y, LIGHT[x.e.act] ? LIGHT[x.e.act](x.b) : x.b.color); light.goal = x.e.act === 'beam' ? 0.85 : 0.62; light.rate = 2.6;
        if (ATK.includes(x.e.act)) beat(() => { focus(x.o.x, x.o.y, 1.06, 0.3, 9); if (ON()) Sfx.play('whoosh'); }, R + 0.06 * t);
      } else if (specials.length === 2) { focus(mx, my, 1.05, 0.2, 3); setLight(mx, my, [235, 235, 255]); light.goal = 0.6; light.rate = 2.6; }
      else if (atk.length) { focus(mx, my, 1.03, 0.15, 4); setLight(mx, my, atk.length === 1 ? atk[0].b.color : [230, 236, 255]); light.goal = 0.32; light.rate = 3; }
      else { focus(mx, my, 1.02, 0.1, 3); setLight(mx, my, [210, 220, 255]); light.goal = 0.2; light.rate = 2; }
      // ---- 1 windup
      sides.forEach((x) => windUp(x, R, L, t));
      // ---- 2 execution: every attack is released so its light arrives on the impact beat
      if (clash) playClash(sides, R, L, t);
      else sides.forEach((x) => { if (ATK.includes(x.e.act)) beat(() => release(x, L, t), L - TRAVEL[x.e.act] * t - (x.e.act === 'flurry' ? 0.27 * t : 0)); });
      // ---- 3 impact: each number appears when its own hit lands
      sides.forEach((x) => landAll(x, L, t, clash));
      beat(() => { say(text, true); if (out.sudden && (eMe.dmg + eThem.dmg) > 0) shakeIt(4); }, L);
      // the finishing blow: everything holds its breath for a moment
      if (ko) beat(() => finisher(sides), L + 0.02);
      // ---- 4 reactions in character, 5 recovery
      beat(() => sides.forEach((x) => react(x.b, x.inc, x.e, x.o)), L + 0.42 * t);
      beat(() => { camHome(); light.goal = 0; }, L + (ko ? 1.1 : 0.75) * t);
      const end = L + (ko ? 2.15 : 1.85) * t;
      beat(() => {
        if (!S || S.phase !== 'play') return;
        sync(); tags();
        done();
      }, end);
      kick();
    }
    const LIGHT = {
      glower: (b) => mixC(b.color, [255, 40, 60], 0.55),
      clear: () => [235, 245, 255],
      flurry: (b) => b.color2,
      beam: (b) => mixC(b.color, [150, 110, 255], 0.4)
    };
    const mixC = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
    function applyNumbers(D1) {
      me.hpTo = D1.me.hp; them.hpTo = D1.them.hp; me.hpShown = D1.me.hp; them.hpShown = D1.them.hp; me.cShown = D1.me.c; them.cShown = D1.them.c;
      if (motion === 'off') { me.dhp = me.chip = D1.me.hp; them.dhp = them.chip = D1.them.hp; }
      tags();
    }
    // show one side's new HP now (its hit just landed)
    function showHp(b, hp) {
      const was = b.hpShown == null ? hp : b.hpShown;
      b.hpShown = hp; b.hpTo = hp; b.chipAt = clk + 0.45; if (hp > was) b.chip = hp;
      tags();
      const lim = RULES.HP * 0.3;
      if (hp > 0 && hp <= lim && was > lim && !b.crit) { b.crit = true; critical(b); }
    }
    function showC(b, c) {
      const was = b.cShown == null ? c : b.cShown; b.cShown = c; tags();
      if (c > was) { for (let i = was; i < c; i++) fx.push({ type: 'pip', b, i, t0: clk + (i - was) * 0.08, dur: 0.55 }); }
    }
    const MOVE_SFX = { glare: 'glare', blink: 'blink', charge: 'charge', glower: 'glower', clear: 'clear', flurry: 'flurry', peek: 'hide', dream: 'doze', beam: 'beam' };

    // ---------- Frames: the filmed body moves, the arena answers in the same beats as everything else ----------
    function frameWind(x, R, L, t) {
      const { b, o, e } = x, E = b.eye, c = acc(b), P = b.fr;
      if (e.act === 'frame') {
        const info = FR().INFO[b.frid];
        spend(b, x.s0.c, x.s0.c - RULES.FRAME_COST);
        b.fr = new (FR().Player)(b.frid, b.color, !b.mine);
        b.fr.k = 0; focus(b.x, b.y, 1.16, 0.5, 4); light.goal = 0.8; light.rate = 4; setLight(b.x, b.y, c);
        fx.push({ type: 'fr-glyph', b, c, t0: clk, dur: L + 0.7 * t });
        if (E) { E.moodGoal.wide = 0.7; E.pupilGoal = 0.6; }
        Sfx.play('summon-' + b.frid); buzz([12, 40, 12, 40, 30]);
        beat(() => b.fr && b.fr.play('summon', clk), 0.16 * t);
        beat(() => { banner(info.name, 'frame', dur(1.1) * 1000); b.fr.energy = 1.2; flashIt(0.4); shakeIt(b.frid === 'titan' ? 12 : 6); punch(0, 1, 0.05); ring(b.x, b.y + b.s * 0.4, c, 8, b.s * 1.5, dur(0.6), 4); burst(b.x, b.y, c, 26, 240, 'spark'); Sfx.play('boom'); if (E) { E.moodGoal.wide = 0; E.pupilGoal = 1; glare(b, o, 0.4, 1.4); } }, L - 0.04);
        return true;
      }
      if (!P) return false;
      const sp = e.m === 'special';
      if (e.m === 'glare' || sp) {
        const lead = sp ? 0.5 : 0.22;
        beat(() => { P.play(sp ? 'special' : 'strike', clk); P.energy = sp ? 1.2 : 0.7; if (E) glare(b, o, sp ? 0.7 : 0.45, 1.2); if (sp) Sfx.play('rise-' + b.frid); }, Math.max(0, L - lead - (e.hits.length ? 0.27 * t : 0)));
        if (b.frid !== 'wisp') beat(() => { lunge(b, o, sp ? 0.5 : 0.36, 0.62); if (b.frid === 'strider') fx.push({ type: 'fr-dash', from: b, to: o, c, t0: clk, dur: 0.34 }); }, Math.max(0, L - 0.3 - (e.hits.length ? 0.27 * t : 0)));
        else if (sp) b.liftGoal = -b.s * 0.08, beat(() => { b.liftGoal = 0; }, L + 0.4);
        return true;
      }
      if (e.act === 'blink') {
        Sfx.play('blink', b.mine ? 0 : 0.04); P.play('guard', clk, true); beat(() => { if (b.fr === P) P.play('idle', clk); }, L + 0.75 * t); beat(() => Sfx.play('shield'), 0.12 * t);
        if (e.parry) beat(() => { fx.push({ type: 'fr-parry', b, o, t0: clk, dur: 0.4 }); Sfx.play('ting'); stop2(60); P.play('strike', clk); P.energy = 1; }, L + 0.12 * t);
        return b.frid !== 'wisp';                     // the Wisp's veil is the Eye's own barrier
      }
      if (e.act === 'charge') { P.energy = 1; if (e.heal) return false; }
      return false;
    }
    function frameHit(x, L, t) {
      const { b, o, e } = x, c = acc(b), sp = e.m === 'special', d = e.dodged;
      Sfx.play((sp ? 'sp-' : 'hit-') + b.frid);
      if (e.slip) label(o, 'SLIPPED', FR().INFO.strider.acc);
      if (b.frid === 'vanguard') { fx.push({ type: 'fr-slash', from: b, to: o, c, t0: clk, dur: sp ? 0.62 : 0.42, big: sp, tilt: b.mine ? -0.3 : 0.4 }); if (sp) { shakeIt(5); flashIt(0.2); } }
      else if (b.frid === 'titan') { fx.push({ type: 'fr-quake', from: b, to: o, c, t0: clk, dur: sp ? 0.95 : 0.5, big: sp }); shakeIt(sp ? 14 : 6); if (sp) { punch(0, 1, 0.06); buzz(60); } }
      else if (b.frid === 'wisp') { if (sp) { fx.push({ type: 'fr-bloom', from: b, to: o, c, t0: clk, dur: 1.1 }); flashIt(0.15); } else fx.push({ type: 'fr-stars', from: b, to: o, c, t0: clk, dur: 0.3, travel: 0.24 * t }); }
      else if (sp) for (let i = 0; i < 4; i++) beat(() => { fx.push({ type: 'fr-rake', from: b, to: o, c, t0: clk, dur: 0.34, tilt: [-0.5, 0.6, 2.4, -0.1][i] }); Sfx.play('zap'); }, 0.1 * t * i + 0.16 * t);
      else fx.push({ type: 'fr-rake', from: b, to: o, c, t0: clk, dur: 0.4, tilt: b.mine ? -0.2 : 0.3 });
      if (!d && sp) recoil(b, o, -0.4);
    }
    const buzz = (p) => { try { if (motion !== 'off' && Sfx.isOn() && navigator.vibrate) navigator.vibrate(p); } catch (err) {} };

    // ---------- windups: anticipation, each in its own character ----------
    function windUp(x, R, L, t) {
      const { b, o, e } = x, E = b.eye, d = (s) => s * t;
      const cst = RULES.costOf(x.s0);
      if (e.m === 'special' && e.act !== 'beam' && x.s0.c >= cst) beat(() => spend(b, x.s0.c, x.s0.c - cst), 0.05);
      if (e.frame && FR() && b.frid && frameWind(x, R, L, t)) return;
      const word = b.word;
      switch (e.act) {
        case 'glare':
          if (E) glare(b, o, 0.55, 1.4);
          fx.push({ type: 'gatherPt', b, o, t0: clk, dur: R + 0.05, c: b.color });
          beat(() => Sfx.play('zing', 0), R - d(0.32));
          break;
        case 'blink': {
          Sfx.play('blink', b.mine ? 0 : 0.04);
          if (E) { E.blinkNow(true); E.closeK = 0.55; beat(() => { E.closeK = 0; }, d(1.7)); }
          const incoming = ATK.includes(x.inc.act) || (x.inc.act === 'peek' && (x.inc.counter || x.inc.poke));
          fx.push({ type: 'lids', b, o, t0: clk + d(0.12), dur: L + d(0.9), hitAt: incoming ? clk + L + (x.inc.act === 'peek' ? 0.42 * t : 0) : 0, pierced: !!x.inc.pierce });
          beat(() => Sfx.play('shield'), 0.12 * t);
          break;
        }
        case 'charge': {
          Sfx.play('charge' + clamp(x.s1.c, 1, 4), b.mine ? 0 : 0.04);
          if (E) { E.pupilGoal = 1.5; beat(() => { E.pupilGoal = 1; }, d(1.5)); }
          b.vib = 1.2 + x.s1.c * 0.5;
          fx.push({ type: 'gather', b, t0: clk, dur: L + d(0.1), lvl: x.s1.c });
          beat(() => { b.vib = 0; powerUp(b, x.s1.c, x.s0.c); }, L + d(0.12));
          break;
        }
        case 'glower': {
          Sfx.play('growl', b.mine ? 0 : 0.03);
          if (E) { glare(b, o, 0.88, 1.8); E.pupilGoal = 0.55; }
          b.scGoal = 1.14; b.vib = 1.6;
          fx.push({ type: 'focus', b, t0: clk, dur: R + d(0.1), c: LIGHT.glower(b) });
          fx.push({ type: 'pressure', b, t0: clk, dur: R, c: LIGHT.glower(b) });
          if (word === 'smug') beat(() => { fx.push({ type: 'twinkle', b, t0: clk, dur: 0.5 }); Sfx.play('ting'); }, R - d(0.18));
          beat(() => { b.scGoal = 1; b.vib = 0; }, R + d(0.15));
          shakeIt(2);
          break;
        }
        case 'peek': {
          Sfx.play('hide', b.mine ? 0 : 0.04);
          if (E) E.blinkNow();
          fx.push({ type: 'portal', b, x: b.x, y: b.y, t0: clk, dur: d(0.55), r: b.s * 0.42, c: b.color, close: true });
          beat(() => { b.hidden = true; b.scGoal = 0.3; b.aGoal = 0.08; }, d(0.12));
          fx.push({ type: 'outline', b, t0: clk + d(0.2), dur: L + d(0.3) });
          break;
        }
        case 'clear': {
          Sfx.play('focus', b.mine ? 0 : 0.03);
          if (E) { E.moodGoal.squint = 0.15; E.pupilGoal = 0.55; lookAt(b, o, 1.6); }
          fx.push({ type: 'lens', b, o, t0: clk, dur: L + d(0.55), fireAt: clk + L - TRAVEL.clear * t, curious: word === 'curious' });
          fx.push({ type: 'reticle', b: o, from: b, t0: clk + d(0.15), dur: L - d(0.1), c: word === 'curious' ? b.color2 : [240, 248, 255] });
          break;
        }
        case 'flurry': {
          Sfx.play(word === 'dramatic' ? 'razzleUp' : 'crackle', b.mine ? 0 : 0.03);
          if (E) { E.moodGoal.wide = 0.55; E.dartBurst = 4; E.nextDart = nowS(); E.reactUntil = nowS(); }
          b.vib = 2.4;
          x.ghosts = { type: 'ghosts', b, o, t0: clk, dur: L + d(0.35), n: lite ? 2 : 3, dramatic: word === 'dramatic' };
          fx.push(x.ghosts);
          if (word === 'dramatic') { fx.push({ type: 'spot', b, t0: clk, dur: L + d(0.4), under: true }); }
          beat(() => { b.vib = 0; }, L + d(0.25));
          break;
        }
        case 'dream': {
          Sfx.play('doze', b.mine ? 0 : 0.04);
          if (E) E.closeK = 0.86;
          b.asleep = true; b.liftGoal = b.s * 0.04;
          fx.push({ type: 'bubble', b, t0: clk + d(0.3), dur: 99, amb: true });
          fx.push({ type: 'nebula', b, t0: clk, dur: 99, amb: true, under: true });
          break;
        }
        case 'beam': {
          Sfx.play('dreamwake', b.mine ? 0 : 0.03);
          b.asleep = false; b.liftGoal = 0;
          if (E) { E.closeK = 0; E.moodGoal.wide = 0.85; E.pupilGoal = 1.65; lookAt(b, o, 2.4); }
          b.scGoal = 1.12; b.vib = 1.4;
          fx.push({ type: 'collapse', b, t0: clk, dur: R + d(0.08) });
          beat(() => { b.scGoal = 1; b.vib = 0; }, R + d(0.3));
          break;
        }
        default: break;
      }
      b.flash = Math.max(b.flash, e.act === 'blink' ? 0 : 0.2);
    }
    // charge spent: the orbs fly into the Eye's pupil
    function spend(b, from, to) {
      const st = shownSt(b); if (!st) return;
      const pos = orbPos(b, clk);
      for (let i = to; i < from; i++) { const p = pos[i]; if (!p) continue; for (let k = 0; k < (lite ? 3 : 6); k++) spawn({ x: p.x, y: p.y, vx: (b.px - p.x) * 3.2 + (Math.random() - 0.5) * 40, vy: (b.py - p.y) * 3.2 + (Math.random() - 0.5) * 40, r: 1.6, c: [235, 240, 255], life: 0.32, max: 0.32, kind: 'spark' }); }
      showC(b, to);
      b.flash = Math.max(b.flash, 0.5);
      Sfx.play('spend');
    }
    function powerUp(b, lvl, was) {
      ring(b.px, b.py, b.color, b.s * 0.3, b.s * (0.8 + lvl * 0.08), dur(0.55), 2.5, 0.7);
      burst(b.px, b.py, b.color2, 10 + lvl * 4, 150, 'spark');
      showC(b, lvl);
      b.flash = Math.max(b.flash, 0.6);
      if (lvl >= RULES.COST && was < RULES.COST) { label(b, lvl >= RULES.MAXC ? 'MAX' : 'READY', b.color2, 0.05); Sfx.play('ready', 0.05); }
      else if (lvl >= RULES.MAXC) label(b, 'MAX', b.color2, 0.05);
    }

    // ---------- execution ----------
    function release(x, L, t) {
      const { b, o, e } = x, inc = x.inc;
      if (e.frame && b.fr && e.m !== 'frame') { frameHit(x, L, t); return; }
      const blocked = inc.act === 'blink' && !e.pierce, dodge = e.dodged;
      // a Blink barrier stops the light in front of the Eye; a dodge (Peekaboo) goes straight through where it was
      const stopR = blocked ? o.s * 0.7 : 0;
      const tr = TRAVEL[e.act] * t;
      Sfx.play(MOVE_SFX[e.act], 0);
      switch (e.act) {
        case 'glare':
          fx.push({ type: 'beam', style: 'glare', from: b, to: o, c: b.color, c2: b.color2, t0: clk, travel: tr, hold: 0.34 * t, w: 6.5, core: 2.2, stopR, ghost: dodge });
          flare(b, o, b.color, 0.9);
          break;
        case 'glower':
          fx.push({ type: 'beam', style: 'glower', from: b, to: o, c: LIGHT.glower(b), c2: b.color, t0: clk, travel: tr, hold: 0.55 * t, w: 19, core: 6.5, stopR, ghost: dodge, heavy: true });
          flare(b, o, LIGHT.glower(b), 1.4); recoil(b, o, -0.5); shakeIt(5);
          break;
        case 'clear':
          fx.push({ type: 'beam', style: 'needle', from: b, to: o, c: [245, 250, 255], c2: x.b.word === 'curious' ? b.color2 : b.color, t0: clk, travel: tr, hold: 0.45 * t, w: 2.2, core: 1.1, stopR: 0, ghost: dodge });
          flare(b, o, [245, 250, 255], 1.1);
          break;
        case 'beam':
          fx.push({ type: 'beam', style: 'dream', from: b, to: o, c: b.color, c2: b.color2, t0: clk, travel: tr, hold: 0.65 * t, w: 26, core: 8, stopR, ghost: dodge, heavy: true });
          flare(b, o, b.color2, 2); recoil(b, o, -0.8); shakeIt(8); flashIt(0.25);
          break;
        case 'flurry': {
          const n = 4, gap = 0.1 * t, gh = x.ghosts;
          for (let i = 0; i < n; i++) {
            beat(() => {
              const src = gh && gh.pos && gh.pos.length ? gh.pos[i % gh.pos.length] : null;
              fx.push({ type: x.b.word === 'dramatic' ? 'beam' : 'bolt', style: 'flick', from: b, to: o, src, c: b.color, c2: b.color2, t0: clk, travel: TRAVEL.flurry * t, hold: 0.1 * t, w: 3, core: 1.1, stopR, ghost: dodge, jit: (i % 2 ? 1 : -1) * (0.08 + i * 0.04), star: x.b.word === 'dramatic' });
              Sfx.play(x.b.word === 'dramatic' ? 'razzle' : 'zap', 0);
            }, i * gap);
          }
          break;
        }
        default: break;
      }
      kick();
    }
    // two stares meet in the middle: they grind, then burst, and both Eyes take what the rules said
    function playClash(sides, R, L, t) {
      const [A, B] = sides;
      const tr = 0.22 * t, meet = R + tr, pop = L - 0.06 * t;
      // the point slides toward whoever is taking more
      const lean = clamp((B.e.dmg - A.e.dmg) / 40, -0.22, 0.22);           // >0: A's light pushes further
      const k = 0.5 + lean;
      sides.forEach((x) => beat(() => {
        const st = x.e.act === 'clear' ? 'needle' : x.e.act === 'glower' ? 'glower' : x.e.act === 'beam' ? 'dream' : 'glare';
        const w = x.e.act === 'beam' ? 18 : x.e.act === 'glower' ? 11 : x.e.act === 'clear' ? 2.4 : 5;
        const c = x.e.act === 'glower' ? LIGHT.glower(x.b) : x.e.act === 'clear' ? [245, 250, 255] : x.b.color;
        fx.push({ type: 'beam', style: st, from: x.b, to: x.o, c, c2: x.b.color2, t0: clk, travel: tr, hold: (pop - meet) + 0.3 * t, w, core: w * 0.33, stopK: x === A ? k : 1 - k, stopUntil: clk + (pop - R), heavy: true, clash: true });
        flare(x.b, x.o, c, 1.2);
        Sfx.play(MOVE_SFX[x.e.act], 0);
      }, R));
      const cp = () => ({ x: mix(A.b.px, B.b.px, k), y: mix(A.b.py, B.b.py, k) });
      beat(() => { fx.push({ type: 'clash', p: cp, a: A.b, b: B.b, t0: clk, dur: pop - meet }); Sfx.play('clash'); focus(cp().x, cp().y, 1.08, 0.3, 6); }, meet);
      beat(() => {
        const p = cp();
        ring(p.x, p.y, [255, 250, 240], 4, Math.max(W, H) * 0.45, dur(0.6), 4); ring(p.x, p.y, A.b.color, 2, Math.max(W, H) * 0.3, dur(0.5), 2); ring(p.x, p.y, B.b.color, 2, Math.max(W, H) * 0.34, dur(0.55), 2);
        burst(p.x, p.y, [255, 250, 240], 30, 320, 'spark'); burst(p.x, p.y, A.b.color, 14, 220); burst(p.x, p.y, B.b.color, 14, 220);
        flashIt(0.5); shakeIt(9); stop2(70); Sfx.play('boom');
      }, pop);
    }
    function flare(b, o, c, k) {
      const P = irisPoint(b, o);
      fx.push({ type: 'flare', x: P.x, y: P.y, ux: P.ux, uy: P.uy, c, t0: clk, dur: 0.35 * k, k });
    }

    // ---------- impact: what lands on each Eye, and when ----------
    function landAll(x, L, t, clash) {
      const target = x.b, e = x.inc, own = x.e, attacker = x.o;
      // when does the hit that `target` receives land?
      let at = L;
      if (e.act === 'peek') at = L + 0.42 * t;
      if (e.parry) at = L + 0.34 * t;
      const after = x.s1;
      if (e.act === 'flurry' && e.hits && e.hits.length > 1) {
        const gap = 0.1 * t, first = L - 0.27 * t;
        let hp = x.s0.hp + 0;
        e.hits.forEach((h, i) => beat(() => {
          hitFx(target, attacker, e, own, h, i === e.hits.length - 1, true);
          // every hit nibbles the shown HP; the last one lands on the real number
          hp = i === e.hits.length - 1 ? after.hp : Math.max(after.hp, hp - h);
          showHp(target, hp);
        }, first + i * gap + TRAVEL.flurry * t));
      } else {
        beat(() => {
          if (e.dodged) { label(target, 'MISSED', [200, 220, 235]); Sfx.play('miss'); if (target.eye && !target.hidden) { target.eye.moodGoal.squint = 0.3; } }
          else if (e.dmg > 0) hitFx(target, attacker, e, own, e.dmg, true, false, clash);
          else if (own.act === 'blink' && ATK.includes(e.act)) { label(target, 'BLOCKED', [200, 226, 240]); Sfx.play('blocked'); }
          if (!(own.heal > 0)) showHp(target, after.hp);
        }, at);
      }
      // the peeker's own strike back happens on its own beat
      if (own.act === 'peek' && (own.counter || own.poke)) beat(() => peekStrike(target, attacker, own, L, t), L + 0.14 * t);
      if (own.heal > 0) beat(() => healFx(target, attacker, own, after.hp), own.act === 'clear' ? L + 0.3 * t : L + 0.12 * t);
      if (own.act === 'blink' && own.gain > 0) beat(() => { showC(target, after.c); label(target, `+${own.gain} CHARGE`, [190, 205, 255], 0.1, true); }, L + 0.3 * t);
      if (own.refund) beat(() => { showC(target, after.c); label(target, '+2 CHARGE', [190, 205, 255], 0, true); }, L + 0.75 * t);
      if (own.unframe) beat(() => { if (e.shook) label(target, 'SHAKEN LOOSE', [255, 220, 190]); unframe(target); }, L + 0.95 * t);
      else if (e.shook) beat(() => label(target, 'SHAKEN', [255, 220, 190]), L + 0.5 * t);
      if (e.sap && e.dmg > 0 && x.s0.c > 0) beat(() => { showC(target, after.c); label(target, '−1 CHARGE', [235, 190, 255], 0, true); }, L + 0.4 * t);
      if (own.act === 'dream') beat(() => label(target, 'ZZZ…', [200, 205, 255], 0, true), L + 0.5 * t);
    }
    function hitFx(target, attacker, e, own, dmg, last, small, clash) {
      const blockedShield = e.blocked && own.act === 'blink' && !e.pierce;
      if (S && S.table && last) tell('land', { k: target.mine ? 'a' : 'b', dmg: e.dmg });
      const big = dmg >= 25, huge = e.act === 'beam' || e.act === 'glower';
      const P = { x: target.px + (attacker.px - target.px) * 0.18, y: target.py + (attacker.py - target.py) * 0.18 };
      Sfx.play(blockedShield ? 'absorb' : huge && big ? 'quake' : big ? 'bighit' : 'hit', target.mine ? 0 : 0.02);
      float(target, '−' + dmg, big ? mixC(attacker.color, [255, 225, 225], 0.55) : [242, 246, 252], big ? 'big' : small ? 'small' : 'dmg', attacker.color);
      if (blockedShield) {
        recoil(target, attacker, 0.35); squash(target, attacker, 0.08);
        if (D3) { D3.roll(target, (target.px - attacker.px) / W * 3, (target.py - attacker.py) / H * 3); D3.glint(target, attacker.px - target.px, attacker.py - target.py, 0.8, mixC(attacker.color, [255, 255, 255], 0.4)); }
        label(target, 'BLOCKED', [200, 226, 240], 0.35);
        if (target.eye) later2(() => { if (target.eye && !target.dizzy) { target.eye.moodGoal.squint = 0.35; lookAt(target, attacker, 1.2); } }, 300);
        return;
      }
      if (e.pierce && own.act === 'blink') label(target, 'PIERCED', [255, 236, 200], 0.4);
      const k = big ? 1.5 : small ? 0.45 : 0.85;
      recoil(target, attacker, k); squash(target, attacker, big ? 0.24 : small ? 0.07 : 0.13);
      if (D3) D3.hit(target, attacker.px - target.px, attacker.py - target.py, k, attacker.color);
      target.flash = 1;
      if (target.eye) { target.eye.pupilGoal = big ? 0.42 : 0.6; target.eye.closeK = big ? 0.35 : 0.2; later2(() => { if (target.eye && !target.dizzy && !target.asleep) { target.eye.pupilGoal = 1; target.eye.closeK = 0; } }, big ? 520 : 300); }
      const n = big ? 24 : small ? 6 : 12;
      burst(P.x, P.y, attacker.color, n, big ? 260 : 160, 'spark');
      burst(P.x, P.y, [255, 255, 255], Math.ceil(n / 3), big ? 200 : 120);
      if (!small || last) ring(P.x, P.y, attacker.color, 4, target.s * (big ? 1.4 : 0.8), dur(big ? 0.55 : 0.35), big ? 3.5 : 2);
      if (big) { fx.push({ type: 'shock', b: target, t0: clk, dur: 0.45 }); shakeIt(huge ? 11 : 7); stop2(huge ? 110 : 70); punch(attacker.px - target.px, attacker.py - target.py, 0.035); if (huge) { flashIt(0.3); crack(target, attacker.color); } }
      else if (!small) { punch(attacker.px - target.px, attacker.py - target.py, 0.018); shakeIt(3); }
      if (clash) burst(target.px, target.py, [255, 250, 240], 8, 140, 'spark');
      if (e.counter) label(attacker, e.parry ? 'PARRY' : 'GOTCHA', [255, 236, 170], 0.15);
      if (target.fr && target.fr.goal && target.fr.clip !== 'summon' && !blockedShield) target.fr.play('hurt', clk);
    }
    function healFx(b, from, own, hp) {
      const c = [168, 240, 200];
      if (own.act === 'clear') fx.push({ type: 'stream', from, to: b, t0: clk, dur: dur(0.7), c });
      later2(() => {
        float(b, '+' + own.heal, c, 'heal');
        Sfx.play('heal'); fx.push({ type: 'heal', b, t0: clk, dur: dur(1.2) });
        ring(b.px, b.py, c, b.s * 0.3, b.s * 0.7, dur(0.6), 2, 0.6);
        showHp(b, hp);
      }, own.act === 'clear' ? dur(0.55) * 1000 : 0);
    }
    // Peekaboo: hides in its own portal, then pops out right beside the other Eye and strikes
    function peekStrike(b, o, own, L, t) {
      const k = own.counter ? 0.44 : 0.34;
      const tx = mix(b.x, o.x, k) - b.x, ty = mix(b.y, o.y, k) - b.y;
      const side = (b.mine ? 1 : -1) * o.s * 0.22;
      const nx = -(o.y - b.y), ny = o.x - b.x, nl = Math.hypot(nx, ny) || 1;
      const ex = b.x + tx + (nx / nl) * side, ey = b.y + ty + (ny / nl) * side;
      fx.push({ type: 'portal', x: ex, y: ey, t0: clk, dur: dur(0.5), r: b.s * 0.36, c: b.color });
      Sfx.play('portal');
      later2(() => {
        b.wx = ex - b.x; b.wy = ey - b.y; b.wDur = 0;
        b.hidden = false; b.sc = 0.4; b.scGoal = own.counter ? 0.9 : 0.75; b.alpha = 0.2; b.aGoal = 1; pop(b);
        if (b.eye) { b.eye.closeK = 0; b.eye.moodGoal.squint = own.counter ? 0.4 : 0.1; lookAt(b, o, 1.4); }
        Sfx.play('peek');
        fx.push({ type: 'beam', style: 'jab', from: b, to: o, c: b.color, c2: [255, 240, 250], t0: clk, travel: 0.08 * t, hold: 0.22 * t, w: own.counter ? 7 : 3, core: own.counter ? 2.6 : 1.2, stopR: 0 });
      }, dur(0.16) * 1000);
      // and slips back home through the same door
      later2(() => {
        fx.push({ type: 'portal', x: b.px, y: b.py, t0: clk, dur: dur(0.4), r: b.s * 0.32, c: b.color, close: true });
        b.aGoal = 0; b.scGoal = 0.4;
        later2(() => { b.wx = 0; b.wy = 0; b.sc = 0.5; b.scGoal = 1; b.aGoal = 1; b.alpha = 0.3; pop(b); fx.push({ type: 'portal', x: b.x, y: b.y, t0: clk, dur: dur(0.35), r: b.s * 0.4, c: b.color }); }, dur(0.22) * 1000);
      }, dur(0.95) * 1000);
    }
    // the last hit of the duel: a held breath, a zoom, a crack of light
    function finisher(sides) {
      const losers = sides.filter((x) => x.s1.hp <= 0).map((x) => x.b);
      if (!losers.length || motion === 'off') return;
      const b = losers.length === 1 ? losers[0] : null;
      if (ON()) { stop2(220); slowUntil = clk + 0.75; }
      if (b) focus(b.x, b.y, 1.16, 0.45, 7); else focus((me.x + them.x) / 2, (me.y + them.y) / 2, 1.1, 0.3, 7);
      flashIt(0.55); Sfx.play('ko', 0.05);
      losers.forEach((l) => { ring(l.px, l.py, [255, 255, 255], 6, Math.max(W, H) * 0.7, dur(0.9), 5); later2(() => float(l, 'K.O.', [255, 240, 225], 'ko', sides.find((x) => x.b !== l).b.color), 160); });
    }
    function critical(b) {
      if (motion === 'off') return;
      light.red = Math.max(light.red, 0.8);
      Sfx.play('lubdub', 0.15);
      later2(() => label(b, 'CRITICAL', [255, 170, 175], 0), 380);
    }

    // ---------- reactions in character ----------
    function react(b, inc, own, other) {
      if (!b.eye) return;
      const E = b.eye, w = b.word, Tn = T(b);
      if (own.act === 'glare' || own.act === 'glower') later2(() => { E.moodGoal.squint = 0; }, 400);
      if (own.act === 'flurry') E.moodGoal.wide = 0;
      if (own.act === 'clear') { E.moodGoal.squint = 0; E.pupilGoal = 1; }
      if (own.act === 'beam') { E.moodGoal.wide = 0; E.pupilGoal = 1; }
      if (inc.dmg <= 0) {
        if (inc.dodged || (own.act === 'blink' && ATK.includes(inc.act))) {
          // a successful defence: a pleased little hop, then a look straight back
          E.moodGoal.squint = 0.3; lookAt(b, other, 1.6); later2(() => { E.moodGoal.squint = 0; }, 1400);
          if (motion !== 'off') { b.sc = Math.max(b.sc, 1.08); b.vy -= 160 * (ON() ? 1 : 0.4); }
        }
        return;
      }
      if (w === 'shy' || Tn.shyness > 0.7) { lookAway(b, 1.6, true); E.moodGoal.squint = 0.35; later2(() => { E.moodGoal.squint = 0; }, 1500); }
      else if (w === 'grumpy' || w === 'smug') { E.moodGoal.squint = 0.6; lookAt(b, other, 2); later2(() => { E.moodGoal.squint = 0; }, 1700); }
      else if (w === 'hyper') { E.dartBurst = 4; E.nextDart = nowS(); E.reactUntil = nowS(); }
      else if (w === 'dramatic') { E.blinkT = nowS(); E.blinkQueue = 1; E.pupilV -= 3; recoil(b, other, 0.6); E.moodGoal.wide = 0.6; later2(() => { E.moodGoal.wide = 0; }, 900); }
      else if (w === 'sleepy') E.blinkNow(true);
      else if (w === 'curious') { E.pupilGoal = 1.35; later2(() => { E.pupilGoal = 1; }, 1200); }
      else E.blinkNow();
    }
    function narrate(m, t, A, B, nums) {
      const n = (e) => (nums && e.dmg > 0 ? ` (−${e.dmg})` : '');
      const sp = (w) => RULES.SPECIAL[w];
      const line = (e, other, X, Y, w) => {
        if (e.frame && FR()) {
          const I = FR().INFO[e.frame], a = { vanguard: 'cuts', titan: 'swings', wisp: 'throws stars', strider: 'pounces' }[e.frame];
          if (e.act === 'frame') return `${X} becomes the ${I.name}${n(e)}!`;
          if (e.m === 'special') return `${X}: ${e.sp}!${n(e)}`;
          if (e.m === 'glare') return e.slip ? `${X} ${a}, but ${Y} isn't there.` : `${X} ${a}${n(e)}.`;
          if (e.parry) return `${X} parries${n(e)}!`;
        }
        switch (e.act) {
          case 'glare': return e.dodged ? `${X} glares at nothing.` : other.act === 'blink' ? `${X} glares, ${Y} blinks it off${n(e)}.` : `${X} glares${n(e)}.`;
          case 'blink': return other.act === 'blink' || other.act === 'glare' ? '' : other.act === 'charge' ? `${X} blinks and waits.` : '';
          case 'charge': return other.act === 'charge' ? '' : `${X} gathers light.`;
          case 'glower': return `${X}: ${sp(w)}!${n(e)}`;
          case 'peek': return e.counter ? `${X} hides… and strikes back${n(e)}!` : e.refund ? `${X} hides, then pokes${n(e)}, saving its Charge.` : `${X} hides, then pokes${n(e)}.`;
          case 'clear': return `${X}: ${sp(w)}${e.pierce ? ', straight through the blink' : ''}${n(e)}.`;
          case 'flurry': return `${X}: ${sp(w)}${n(e)}!`;
          case 'dream': return `${X} dozes off… something is building.`;
          case 'beam': return `${X} wakes with a ${sp(w)}${n(e)}!`;
          default: return '';
        }
      };
      if (m.act === 'blink' && t.act === 'blink') return 'A careful stare-down. Nobody moves.';
      if (m.act === 'charge' && t.act === 'charge') return 'Both Eyes gather light. The air hums.';
      if (m.act === 'peek' && t.act === 'peek') return 'Two Eyes hide from each other. Awkward.';
      if (!m.frame && !t.frame && BEAMY.includes(m.act) && BEAMY.includes(t.act) && !m.dodged && !t.dodged && motion !== 'off') return `Their stares collide! ${[line(m, t, A, B, S.wMine), line(t, m, B, A, S.wTheirs)].filter(Boolean).join(' ')}`;
      return [line(m, t, A, B, S.wMine), line(t, m, B, A, S.wTheirs)].filter(Boolean).join(' ');
    }

    // ---------- the end ----------
    function over(res, why) {
      clearInterval(pickTick);
      if (!el) return;
      gen++;                                        // a round still playing stops here, on the result
      confirm(false);
      const A = myName(), B = S.nmTheirs;
      let lead = '', sub = '';
      if (res === 'win') { lead = `${A} wins!`; sub = why === 'bye' ? `${B} bowed out.` : why === 'quiet' ? `${B}'s Eye stopped answering, so the duel is yours by default.` : why === 'time' ? 'Still standing taller when time ran out.' : `${B} is seeing stars.`; }
      else if (res === 'loss') { lead = `${B} wins.`; sub = why === 'bow' ? 'You bowed out. No harm done.' : why === 'time' ? `${B} was standing taller when time ran out.` : `${A} is seeing stars. It'll pass in a second.`; }
      else if (res === 'draw') { lead = 'A draw.'; sub = 'Both Eyes saw stars at the same time.'; }
      else { lead = 'No winner this time.'; sub = why === 'desync' ? 'Your Eyes lost the thread between phones.' : why === 'lost' ? 'The connection dropped, so the duel ends here.' : why === 'away' ? 'EYES was closed for a while, so the duel ended.' : why === 'quiet' ? `${B}'s Eye stopped answering, so the duel ends without a winner.` : why === 'faded' ? 'Their challenge had already faded on their side.' : 'The duel faded.'; }
      if (S.table) {          // everybody is watching, so it speaks of both by name
        const won = res === 'win' ? A : B, lost = res === 'win' ? B : A, L = S.table.left;
        if (res === 'win' || res === 'loss') { lead = `${won} wins!`; sub = why === 'bow' ? `${lost} bowed out. No harm done.` : why === 'time' ? 'Still standing taller when time ran out.' : `${lost} is seeing stars. It'll pass in a second.`; }
        else if (res === 'none') sub = why === 'home' ? `${L === 'b' ? B : A} was called home.` : why === 'lost' ? 'A controller lost its connection, so the duel ends here.' : why === 'quiet' ? 'Nobody chose for a while, so the duel ends here.' : 'The duel ended early.';
      }
      setRound('');
      // whatever was mid-flight settles to the truth
      sync(); [me, them].forEach((b) => { b.hidden = false; b.wx = b.wy = 0; b.vib = 0; if (b.aGoal < 1 && !b.asleep) b.aGoal = 1; if (b.scGoal !== 1) b.scGoal = 1; b.lg = null; }); tags();
      fx = fx.filter((f) => ['stars', 'heal', 'ring', 'shock', 'flare'].includes(f.type));
      camHome(); light.goal = 0;
      const finale = () => {
        if (!el) return;
        if (S && S.table) { panel().innerHTML = '<div class="ed-ask ed-end"><p class="ed-lead"></p><p class="ed-sub"></p><p class="ed-fine">Again, or back: choose on your controller.</p></div>';
          if (S.table.hands) { const p = panel().querySelector('.ed-fine'); p.className = 'ed-row'; for (const [t, l] of [['again', 'Again'], ['back', 'Back to the desktop']]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ed-btn' + (t === 'again' ? ' ed-primary' : ''); b.textContent = l; b.onclick = () => tell(t); p.replaceChildren(...p.querySelectorAll('button'), b); } }
          panel().querySelector('.ed-lead').textContent = lead; panel().querySelector('.ed-sub').textContent = sub; tell('settled'); return; }
        panel().innerHTML = `<div class="ed-ask ed-end"><p class="ed-lead"></p><p class="ed-sub"></p><p class="ed-fine">${S && S.near ? 'Just between the two of you. Nothing was recorded.' : S && S.solo ? 'Just practice. Nothing was recorded.' : 'Back to normal now. Nothing about either Eye changed.'}</p>
          ${S && (S.solo || (S.near && why !== 'lost')) ? '<div class="ed-row"><button type="button" class="ed-btn" data-a="done">Done</button><button type="button" class="ed-btn ed-primary" data-a="again">Again</button></div>' : `<button type="button" class="ed-btn ed-primary" data-a="done">${S && S.near ? 'Done' : 'Back to ' + esc(B)}</button>`}</div>`;
        const ag = panel().querySelector('[data-a=again]'); if (ag) ag.onclick = () => { if (S && S.near) return finish('again'); const o = S && S.solo.opts; finish(null); if (o) solo(o); };
        panel().querySelector('.ed-lead').textContent = lead; panel().querySelector('.ed-sub').textContent = sub;
        const d = panel().querySelector('[data-a=done]'); d.onclick = () => finish(); try { d.focus({ preventScroll: true }); } catch (e) {}
      };
      const winB = res === 'win' ? me : res === 'loss' ? them : null, loseB = res === 'win' ? them : res === 'loss' ? me : null;
      const fell = why === 'ko' || why === 'time';
      if (res === 'draw') { dizzy(me); dizzy(them); }
      [me, them].forEach((b) => { if (b.fr && b !== winB) unframe(b); });
      if (winB && winB.fr && winB.fr.goal) winB.fr.play('win', clk, true);
      if (loseB && fell) defeat(loseB);
      if (loseB && (why === 'bye' || why === 'bow')) { loseB.aGoal = 0.6; if (loseB.eye) loseB.eye.closeK = 0.5; }
      if (winB) later2(() => proud(winB, loseB), motion === 'off' ? 0 : dur(0.35) * 1000);
      if (res === 'none') relaxAll();
      if (motion !== 'off' && (res === 'win' || res === 'loss')) later2(() => banner(res === 'win' || S && S.table ? 'Victory' : 'Defeat', res, dur(1.6) * 1000), dur(0.35) * 1000);
      if (res === 'win' || res === 'loss' && S && S.table) Sfx.play('win', 0.35); else if (res === 'loss') Sfx.play('lose', 0.35); else if (res === 'draw') Sfx.play('draw');
      if ((res === 'win' || res === 'loss') && fell) Sfx.play('dizzy', 1.1);
      if (res === 'draw') Sfx.play('dizzy', 0.6);
      later2(finale, motion === 'off' ? 200 : dur(1.8) * 1000);
      kick();
    }
    function dizzy(b) {
      b.dizzy = true; b.asleep = false; b.liftGoal = 0;
      if (b.eye) { b.eye.closeK = 0.42; b.eye.moodGoal.squint = 0.2; b.eye.reactUntil = nowS() + 999; }
      if (motion !== 'off') fx.push({ type: 'stars', b, t0: clk, dur: 9, amb: true });
    }
    // defeat: the life ring breaks, the Eye sinks and dims, and sees stars
    function defeat(b) {
      dizzy(b);
      b.aGoal = 0.78; b.liftGoal = b.s * 0.05;
      if (motion === 'off') return;
      fx.push({ type: 'shatterRing', b, t0: clk, dur: 1.6, c: b.color });
      Sfx.play('shatter', 0.1);
    }
    function proud(b, other) {
      if (!el) return;
      b.proud = true; b.pt0 = clk;
      if (motion !== 'off') {
        b.liftGoal = -b.s * 0.09;
        fx.push({ type: 'rays', b, t0: clk, dur: 999, amb: true, under: true });
        ring(b.px, b.py, b.color, b.s * 0.3, b.s * 1.6, dur(0.8), 3);
        ring(b.px, b.py, [255, 245, 220], b.s * 0.2, b.s * 1.1, dur(0.6), 2);
        focus(b.x, b.y, 1.07, 0.3, 2.5); setLight(b.x, b.y, b.color); light.goal = 0.4; light.rate = 1.5;
        burst(b.px, b.py - b.s * 0.3, b.color, 30, 170); burst(b.px, b.py - b.s * 0.3, [255, 245, 220], 14, 120);
        confetti(b);
        Sfx.play('rays', 0.1);
      }
      if (!b.eye) return;
      const E = b.eye, w = b.word;
      if (w === 'grumpy' || w === 'smug') { E.moodGoal.squint = 0.45; if (other) lookAt(b, other, 3); }
      else if (w === 'shy') { E.blinkNow(); later2(() => { lookAway(b, 2, true); E.moodGoal.squint = 0.3; }, 500); }
      else { E.moodGoal.wide = 0.45; E.pupilGoal = 1.3; E.dartBurst = w === 'hyper' ? 4 : 0; }
    }
    function relaxAll() {
      [me, them].forEach((b) => {
        if (!b || !b.eye) return;
        const E = b.eye; if (!b.asleep) E.closeK = 0; E.moodGoal.squint = 0; E.moodGoal.wide = 0; E.pupilGoal = 1; b.scGoal = 1; if (!b.hidden) b.aGoal = 1;
      });
    }
    function personalityPose(b) {
      if (!b.eye) return;
      const E = b.eye, w = b.word;
      if (w === 'grumpy' || w === 'smug') { E.moodGoal.squint = 0.5; later2(() => { E.moodGoal.squint = 0; }, 1400); }
      else if (w === 'shy') { E.blinkNow(); lookAway(b, 0.9, true); }
      else if (w === 'hyper') { E.dartBurst = 3; E.nextDart = nowS(); E.reactUntil = nowS(); }
      else if (w === 'dramatic') { E.pupilV -= 2.5; E.moodGoal.wide = 0.6; later2(() => { E.moodGoal.wide = 0; }, 900); }
      else if (w === 'sleepy') E.blinkNow(true);
      else if (w === 'curious') { E.pupilGoal = 1.35; later2(() => { E.pupilGoal = 1; }, 1200); }
      if (motion !== 'off') ring(b.px, b.py, b.color, b.s * 0.42, b.s * 0.7, dur(0.6), 2, 0.5);
    }

    // ---------- small motions ----------
    function lookAt(b, other, hold) {
      if (!b || !b.eye || !other) return;
      const dx = other.x - b.x, dy = other.y - b.y, L = Math.hypot(dx, dy) || 1;
      b.eye.setTarget((dx / L) * 0.92, (dy / L) * 0.72);
      b.eye.reactUntil = nowS() + (hold || 1);
    }
    function lookAway(b, hold, down) {
      if (!b || !b.eye) return;
      const a = Math.random() * TAU; b.eye.setTarget(Math.cos(a) * 0.8, down ? 0.6 : Math.sin(a) * 0.55); b.eye.reactUntil = nowS() + hold;
    }
    function glare(b, other, squint, hold) { if (!b.eye) return; b.eye.moodGoal.squint = squint; b.eye.pupilGoal = 0.72; lookAt(b, other, hold); }
    function recoil(b, from, k) {
      const amp = motion === 'on' ? 1 : 0.35, dx = b.x - from.x, dy = b.y - from.y, L = Math.hypot(dx, dy) || 1;
      b.vx += (dx / L) * 520 * k * amp; b.vy += (dy / L) * 520 * k * amp;
      if (k > 0) { b.rotV = (b.rotV || 0) + (Math.random() < 0.5 ? -1 : 1) * 3 * k * amp; if (b.eye) { b.eye.pupilV -= 2.2 * k; b.eye.blinkNow(); } }
    }
    // squash along the line of the hit, then wobble back
    function squash(b, from, k) { if (motion === 'off') return; b.sqa = Math.atan2(b.y - from.y, b.x - from.x); b.sq = k * (ON() ? 1 : 0.4) * (D3 && D3.on ? 0.6 : 1); b.sqv = 0; }
    function pop(b) { b.sc = Math.max(b.sc, 1.12); b.scGoal = b.scGoal < 1 ? b.scGoal : 1; b.alpha = Math.max(b.alpha, b.aGoal < 1 ? b.alpha : 1); b.flash = Math.max(b.flash, 0.5); }
    // floating words: damage pops like a comic panel, labels are small and spaced
    function float(b, txt, c, kind, c2, delay) {
      const push = () => {
        if (!el) return;
        const t = clk, near = floats.filter((f) => f.b === b && t - f.t0 < 0.6).length;
        const k = kind || 'dmg';
        floats.push({ b, x: b.px + (near % 2 ? 1 : -1) * Math.min(near, 1) * b.s * 0.14 + (k === 'small' ? (Math.random() - 0.5) * b.s * 0.3 : 0), y: b.py - b.s * 0.38 - near * 22, txt, c, c2, kind: k, t0: t, dur: dur(k === 'ko' ? 1.8 : k === 'label' ? 1.15 : 1.3), rot: k === 'big' || k === 'ko' ? (Math.random() - 0.5) * 0.16 : 0 });
      };
      if (delay) later2(push, delay * 1000); else push();
      kick();
    }
    const label = (b, txt, c, delay, quiet) => float(b, txt, c, quiet ? 'note' : 'label', null, delay);
    function spawn(p) { if (parts.length < cap()) parts.push(p); }
    function burst(x, y, c, n, speed, kind) {
      if (motion === 'off') return;
      if (motion === 'gentle') n = Math.ceil(n / 3);
      if (lite) n = Math.ceil(n * 0.55);
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (0.35 + Math.random()); spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: kind === 'spark' ? 1 + Math.random() * 1.4 : 0.8 + Math.random() * 1.6, c, life: 0.45 + Math.random() * 0.55, max: 1, kind: kind || 'dot' }); }
    }
    function confetti(b) {
      if (!ON()) return;
      const n = lite ? 22 : 54, cols = [b.color, b.color2, [255, 245, 220], [255, 255, 255]];
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = 260 + Math.random() * 260; spawn({ x: b.px, y: b.py - b.s * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2.5 + Math.random() * 2.5, c: cols[i % 4], life: 1.6 + Math.random() * 1.2, max: 2.8, kind: 'confetti', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, grav: 520, drag: 0.985 }); }
    }
    function ring(x, y, c, r0, r1, d, w, a) { if (motion === 'off') return; fx.push({ type: 'ring', x, y, c, r0, r1, t0: clk, dur: d, w: w || 2, a: a == null ? 0.8 : a }); }
    function crack(b, c) {
      if (!ON()) return;
      const px = b.x, py = b.y + b.s * 0.5, n = lite ? 4 : 7, lines = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + Math.random() * 0.5, pts = [[0, 0]]; let x = 0, y = 0;
        for (let k = 0; k < 4; k++) { const aa = a + (Math.random() - 0.5) * 0.9, L = b.s * (0.08 + Math.random() * 0.12); x += Math.cos(aa) * L; y += Math.sin(aa) * L * 0.28; pts.push([x, y]); }
        lines.push(pts);
      }
      scars.push({ x: px, y: py, lines, c, t0: clk, dur: 5 });
      if (scars.length > 6) scars.shift();
    }

    // ---------- camera, light, time ----------
    // focus: bring point (x,y) a little toward the centre and zoom; the arena edge never shows
    function focus(x, y, z, pull, k) {
      if (!ON()) return;
      cam.tz = z; cam.k = (k || 4) * (k || 4);
      const cxs = W / 2, cys = H / 2;
      cam.tx = (1 - pull - z) * (x - cxs); cam.ty = (1 - pull - z) * (y - cys);
      const mxx = (z - 1) * W / 2, myy = (z - 1) * H / 2;
      cam.tx = clamp(cam.tx, -mxx, mxx); cam.ty = clamp(cam.ty, -myy, myy);
    }
    function camHome() { cam.tx = 0; cam.ty = 0; cam.tz = 1; cam.k = 14; }
    function punch(dx, dy, z) { if (!ON()) return; const L = Math.hypot(dx, dy); if (L > 0) { cam.vx -= (dx / L) * 260; cam.vy -= (dy / L) * 260; } cam.vz += z * 18; }
    function shakeIt(n) { if (ON()) shake = Math.max(shake, n); }
    function flashIt(a) { if (ON()) light.flash = Math.max(light.flash, a); }
    function stop2(ms) { if (ON()) freezeUntil = Math.max(freezeUntil, performance.now() + ms); }
    function setLight(x, y, c) {
      if (!lightEl) return;
      lightEl.style.setProperty('--lx', ((x / W) * 100).toFixed(1) + '%'); lightEl.style.setProperty('--ly', ((y / H) * 100).toFixed(1) + '%');
      lightEl.style.setProperty('--lc', c.map((v) => v | 0).join(','));
    }

    // ---------- the loop ----------
    function frame(ms) {
      raf = 0;
      if (!el || document.visibilityState !== 'visible') return;
      const t = ms / 1000;
      const hot = fx.some((f) => !f.amb) || floats.length || shake > 0.1 || light.flash > 0.01 || Math.abs(light.dim - light.goal) > 0.01 || camMoving() || parts.some((p) => !p.amb) ||
        [me, them].some((b) => Math.abs(b.ox) + Math.abs(b.oy) > 0.5 || Math.abs(b.dhp - (b.hpTo ?? b.dhp)) > 0.2 || Math.abs(b.chip - b.dhp) > 0.3 || Math.abs(b.sq) > 0.005 || b.vib > 0 || Math.abs(b.lift - b.liftGoal) > 0.3);
      const step = motion === 'gentle' || !hot ? 1 / 30 : 1 / 60;
      if (t - lastDraw < step * 0.92) { raf = requestAnimationFrame(frame); return; }
      const rdt = Math.min(0.05, lastDraw ? t - lastDraw : step); lastDraw = t;
      // hit-stop freezes the world for a beat; a finishing blow then plays in slow motion for a moment
      const frozen = performance.now() < freezeUntil;
      const dt = frozen ? 0 : rdt * (clk < slowUntil ? 0.35 : 1);
      clk += dt;
      const c0 = performance.now(); if (D3) D3.begin();
      [me, them].forEach((b) => { if (D3) D3.step(b, dt); stepBody(b, clk, dt); });
      stepCam(rdt);
      stepLight(rdt);
      drawUnder(clk, dt);
      if (D3) [me, them].forEach((b) => { if (!b.hidden) D3.glow(b.px, b.py, b.s * 0.34, b.color, 0.22 * b.alpha, b); });      // each one's colour falls on the other
      drawFx(clk, dt);
      [me, them].forEach((b) => { if (b.eye) { const tt = nowS(); b.eye.step(tt, rdt); if (D3) b.eye.lit = D3.feel(b, { x: b.px, y: b.py, R: b.s * 0.36 * b.sc, rot: b.rot }, { dim: light.dim }); b.eye.draw(tt); } });
      govern(performance.now() - c0, rdt, hot, step);
      if (motion !== 'off') raf = requestAnimationFrame(frame);
    }
    // quality governor: if the arena keeps running slow while busy, it switches to lite for the rest of the duel
    function govern(cost, rdt, hot, step) {
      if (lite || !hot) return;
      gov.ema = gov.ema ? gov.ema * 0.94 + cost * 0.06 : cost;
      gov.n++;
      if (rdt > step * 1.6) gov.slow++; else gov.slow = Math.max(0, gov.slow - 0.5);
      if (gov.n > 45 && (gov.ema > 11 || gov.slow > 40)) { lite = true; gov.stepped = gov.ema > 11 ? 'cost' : 'frames'; el.dataset.q = 'lite'; parts.length = Math.min(parts.length, 90); resize(); }
    }
    const camMoving = () => Math.abs(cam.x - cam.tx) + Math.abs(cam.y - cam.ty) > 0.4 || Math.abs(cam.z - cam.tz) > 0.001 || Math.abs(cam.vx) + Math.abs(cam.vy) > 1 || Math.abs(cam.vz) > 0.002;
    function stepCam(dt) {
      if (!ON()) { if (world.style.transform) world.style.transform = ''; return; }
      const k = cam.k, c = 2 * Math.sqrt(k) * 0.9;
      cam.vx += (-k * (cam.x - cam.tx) - c * cam.vx) * dt; cam.vy += (-k * (cam.y - cam.ty) - c * cam.vy) * dt; cam.vz += (-k * (cam.z - cam.tz) - c * cam.vz) * dt;
      cam.x += cam.vx * dt; cam.y += cam.vy * dt; cam.z += cam.vz * dt;
      cam.z = clamp(cam.z, 1, 1.25);
      const mxx = (cam.z - 1) * W / 2 + 2, myy = (cam.z - 1) * H / 2 + 2;
      let x = clamp(cam.x, -mxx, mxx), y = clamp(cam.y, -myy, myy);
      if (shake > 0.1) { x += (Math.random() - 0.5) * shake; y += (Math.random() - 0.5) * shake; shake *= Math.pow(0.02, dt); } else shake = 0;
      // a shake may show a sliver of the arena's edge: scale just enough to cover it
      const zz = cam.z + (shake > 0.1 ? shake / Math.min(W, H) : 0);
      const tr = (Math.abs(x) < 0.05 && Math.abs(y) < 0.05 && Math.abs(zz - 1) < 0.0005) ? '' : `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${zz.toFixed(4)})`;
      if (tr !== lastW) { world.style.transform = tr; lastW = tr; }
    }
    function stepLight(dt) {
      if (motion === 'off') { if (lightEl.style.opacity) lightEl.style.opacity = ''; return; }
      const goal = motion === 'gentle' ? light.goal * 0.6 : light.goal;
      light.dim += (goal - light.dim) * Math.min(1, dt * light.rate);
      light.flash = Math.max(0, light.flash - dt * 4.5);
      light.red = Math.max(0, light.red - dt * 1.2);
      const o = light.dim.toFixed(3);
      if (lightEl.style.opacity !== o) lightEl.style.opacity = o;
    }
    function stepBody(b, t, dt) {
      const k = 140, c = 2 * Math.sqrt(k) * 0.55;
      b.vx += (-k * b.ox - c * b.vx) * dt; b.vy += (-k * b.oy - c * b.vy) * dt;
      b.ox += b.vx * dt; b.oy += b.vy * dt;
      b.rotV = (b.rotV || 0) + (-90 * b.rot - 9 * (b.rotV || 0)) * dt; b.rot += b.rotV * dt;
      b.sqv += (-260 * b.sq - 2 * Math.sqrt(260) * 0.32 * b.sqv) * dt; b.sq += b.sqv * dt;
      b.sc += (b.scGoal - b.sc) * Math.min(1, dt * 7);
      b.alpha += (b.aGoal - b.alpha) * Math.min(1, dt * 6);
      b.flash = Math.max(0, b.flash - dt * 2.4);
      b.lift += (b.liftGoal - b.lift) * Math.min(1, dt * 3);
      if (b.hpTo != null) b.dhp += (b.hpTo - b.dhp) * Math.min(1, dt * 5);
      if (b.chip < b.dhp) b.chip = b.dhp;
      if (t > b.chipAt) b.chip += (b.dhp - b.chip) * Math.min(1, dt * 3);
      // the entrance streak: a warp that eases home
      if (b.wDur > 0) { const u = clamp((t - b.wT0) / b.wDur), e = 1 - easeOut(u); b.wx = b.wFrom[0] * e; b.wy = b.wFrom[1] * e; if (u >= 1) b.wDur = 0; }
      let rot = b.rot, dy = b.lift, sc = b.sc;
      const amp = motion === 'on' ? 1 : motion === 'gentle' ? 0.4 : 0;
      if (b.dizzy) {
        const u = t * (motion === 'gentle' ? 2.2 : 3.4);
        if (b.eye && motion !== 'off') b.eye.setTarget(Math.cos(u) * 0.7, Math.sin(u) * 0.5);
        rot += Math.sin(t * 2.3) * 0.2 * amp; dy += b.s * 0.06; sc *= 0.94;
      }
      if (b.proud) { const u = t - (b.pt0 || t); sc *= 1 + Math.abs(Math.sin(u * 4)) * 0.05 * Math.exp(-u * 0.4) * amp; dy -= Math.abs(Math.sin(u * 4)) * b.s * 0.03 * Math.exp(-u * 0.4) * amp + Math.sin(u * 1.6) * b.s * 0.012 * amp; }
      if (b.asleep && motion !== 'off') dy += Math.sin(t * 1.4) * b.s * 0.015;
      // low on life: a quick, shallow breath
      const st = shownSt(b);
      if (st && st.hp > 0 && st.hp <= RULES.HP * 0.3 && !b.dizzy && motion !== 'off') sc *= 1 + Math.sin(t * 7) * 0.012 * amp;
      let jx = 0, jy = 0;
      if (b.vib > 0 && ON() && dt > 0) { jx = (Math.random() - 0.5) * b.vib * 2; jy = (Math.random() - 0.5) * b.vib * 2; }
      if (b.fr) { b.fr.step(t, dt || 0.016); b.frk = b.fr.k; if (b.fr.gone) { b.fr = null; b.frk = 0; } }
      if (b.lg) { const u = (t - b.lg.t0) / b.lg.dur; if (u >= 1) b.lg = null; else { const q = u < 0.45 ? ease(u / 0.45) : 1 - ease((u - 0.45) / 0.55); jx += b.lg.x * q; jy += b.lg.y * q; } }
      const K = b.frk; if (K > 0) { dy -= b.s * 0.3 * K; sc *= mix(1, FRAME_R / 0.36, K); rot *= 1 - K; }
      b.px = b.x + b.ox * amp + b.wx + jx; b.py = b.y + b.oy * amp + b.wy + dy + jy;
      const half = b.base / 2, s2 = (b.s / b.base) * sc;
      const sx = 1 - b.sq, sy = 1 + b.sq * 0.7;
      const sqs = Math.abs(b.sq) > 0.003 ? ` rotate(${b.sqa.toFixed(3)}rad) scale(${sx.toFixed(4)},${sy.toFixed(4)}) rotate(${(-b.sqa).toFixed(3)}rad)` : '';
      b.wrap.style.transform = `translate3d(${(b.px - half).toFixed(1)}px,${(b.py - half).toFixed(1)}px,0)${sqs} rotate(${rot.toFixed(3)}rad) scale(${s2.toFixed(4)})`;
      b.wrap.style.opacity = b.alpha.toFixed(3);
      b.wrap.style.filter = b.flash > 0.02 ? `brightness(${(1 + b.flash * (D3 && D3.on ? 0.28 : 0.9)).toFixed(2)})` : '';
    }
    const FRAME_R = 0.185;                    // the Eye's radius in a Frame's socket, as a share of its stage size
    const cx = (b) => b.px, cy = (b) => b.py;

    // ---------- the arena floor (half resolution, under the Eyes) ----------
    function drawUnder(t, dt) {
      const c = ug;
      c.clearRect(0, 0, W, H);
      if (motion === 'off') return;
      // red pulse for a critical moment, a whole-arena flash for a big one
      if (light.red > 0.01) { glowOn(c, W / 2, H / 2, Math.max(W, H) * 0.8, [255, 50, 70], light.red * 0.28); }
      [me, them].forEach((b) => {
        // shadow on its disc: smaller when it rises
        const px = b.x + (b.px - b.x) * 0.6, py = b.y + b.s * 0.5, lift = clamp(-(b.py - b.y) / (b.s * 0.3), -1, 1);
        if (D3 && D3.on) D3.ground(c, (x, y, r, col, a) => glowOn(c, x, y, r, col, a), b, px, py, b.s * 0.36 * b.sc, clamp((b.y + b.s * 0.12 - b.py) / (b.s * 0.36), 0, 3), b.color, b.alpha);
        else { c.save(); c.translate(px, py); c.scale(1, 0.22); c.fillStyle = 'rgba(0,0,0,0.5)'; c.globalAlpha = 0.55 * (1 - lift * 0.4) * b.alpha; c.beginPath(); c.arc(0, 0, b.s * 0.36 * (1 - lift * 0.25), 0, TAU); c.fill(); c.restore(); c.globalAlpha = 1; }
        // its disc glows with its charge; brightest when its special is ready
        const st = shownSt(b), ch = st ? st.c : 0, ready = st && ch >= RULES.COST && !b.dizzy;
        const pulse = ready ? 0.5 + 0.5 * Math.sin(t * 4) : 0;
        if (ch > 0 || ready) { c.save(); c.translate(b.x, py); c.scale(1, 0.24); glowOn(c, 0, 0, b.s * (0.55 + ch * 0.06), b.color, 0.12 + ch * 0.05 + pulse * 0.12); c.restore(); }
        if (ready && !b.hidden) glowOn(c, b.px, b.py, b.s * (0.78 + pulse * 0.08), b.color, 0.22 + pulse * 0.12);
        if (st && st.hp > 0 && st.hp <= RULES.HP * 0.3 && !b.dizzy) glowOn(c, b.px, b.py, b.s * 0.7, [255, 80, 90], 0.08 + 0.06 * Math.sin(t * 7));
      });
      // floor scars from heavy hits
      scars = scars.filter((s) => {
        const k = (t - s.t0) / s.dur; if (k >= 1) return false;
        const a = k < 0.05 ? k / 0.05 : 1 - ease((k - 0.4) / 0.6);
        c.lineCap = 'round'; c.lineJoin = 'round';
        for (const [w, col, al] of [[4, s.c, 0.35], [1.5, [255, 240, 230], 0.8]]) {
          c.strokeStyle = rgba(col, al * a); c.lineWidth = w;
          for (const pts of s.lines) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(s.x + x, s.y + y) : c.moveTo(s.x + x, s.y + y))); c.stroke(); }
        }
        return true;
      });
      // sudden death: the rift tears open and embers rise from it
      if (arena.sudden) {
        const u = t - arena.s0, open = clamp(u / 1.2);
        const mx = (me.x + them.x) / 2, my = (me.y + them.y) / 2, ang = Math.atan2(them.y - me.y, them.x - me.x) + Math.PI / 2;
        const L = Math.hypot(W, H) * 0.6, ux = Math.cos(ang), uy = Math.sin(ang);
        c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
        const flick = 0.75 + 0.25 * Math.sin(t * 13) * Math.sin(t * 5.3);
        for (const [w, col, a] of [[16, [180, 60, 255], 0.08], [5, [255, 90, 120], 0.22], [1.6, [255, 230, 240], 0.55]]) {
          c.strokeStyle = rgba(col, a * open * flick); c.lineWidth = w; c.beginPath();
          for (let i = 0; i <= 18; i++) { const k = i / 18 - 0.5, j = Math.sin(i * 2.7 + t * 0.6) * 6; const x = mx + ux * L * k * 2 + uy * j, y = my + uy * L * k * 2 - ux * j; i ? c.lineTo(x, y) : c.moveTo(x, y); }
          c.stroke();
        }
        c.restore();
        if (ON() && dt > 0 && Math.random() < dt * (lite ? 6 : 14)) { const k = Math.random() - 0.5; spawn({ x: mx + ux * L * k * 2, y: my + uy * L * k * 2, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 40, r: 1 + Math.random(), c: Math.random() < 0.5 ? [255, 110, 140] : [190, 120, 255], life: 1.4, max: 1.4, kind: 'ember', amb: true }); }
      }
      // under-layer effects (behind the Eyes)
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const f of fx) if (f.under) drawUnderFx(c, f, t);
      c.restore();
    }
    function drawUnderFx(c, f, t) {
      const u = t - f.t0; if (u < 0) return;
      if (f.type === 'rays') {
        const b = f.b, n = lite ? 8 : 12, R = Math.max(W, H) * 0.9, a0 = u * 0.25, k = clamp(u / 0.8);
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * TAU, w = 0.09;
          const gr = c.createRadialGradient(b.px, b.py, b.s * 0.3, b.px, b.py, R); gr.addColorStop(0, rgba(b.color, 0.2 * k)); gr.addColorStop(1, rgba(b.color, 0));
          c.fillStyle = gr; c.beginPath(); c.moveTo(b.px, b.py); c.arc(b.px, b.py, R, a - w, a + w); c.closePath(); c.fill();
        }
        glowOn(c, b.px, b.py, b.s * 1.1, b.color, 0.3 * k);
      } else if (f.type === 'nebula') {
        const b = f.b; if (!b.asleep) { f.dur = 0; return; }
        const k = clamp(u / 1);
        for (let i = 0; i < 3; i++) { const a = u * (0.35 + i * 0.12) + i * 2.1, r = b.s * (0.6 + i * 0.12); glowOn(c, b.px + Math.cos(a) * r * 0.5, b.py + Math.sin(a) * r * 0.25, b.s * 0.45, i === 1 ? [140, 120, 255] : b.color, 0.16 * k); }
      } else if (f.type === 'spot') {
        const b = f.b, k = Math.sin(clamp(u / f.dur) * Math.PI);
        c.save(); c.translate(b.px, b.py + b.s * 0.45); c.scale(1, 0.3); glowOn(c, 0, 0, b.s * 0.9, [255, 245, 220], 0.4 * k); c.restore();
        const gr = c.createLinearGradient(b.px, 0, b.px, b.py); gr.addColorStop(0, rgba([255, 245, 220], 0)); gr.addColorStop(1, rgba([255, 245, 220], 0.12 * k));
        c.fillStyle = gr; c.beginPath(); c.moveTo(b.px - b.s * 0.15, 0); c.lineTo(b.px + b.s * 0.15, 0); c.lineTo(b.px + b.s * 0.7, b.py + b.s * 0.45); c.lineTo(b.px - b.s * 0.7, b.py + b.s * 0.45); c.closePath(); c.fill();
      }
    }

    // ---------- the effects layer (above the Eyes) ----------
    const SPR = new Map();
    // a soft round light, drawn once per colour and stretched (much cheaper than a gradient per draw)
    function sprite(c) {
      const key = (c[0] >> 3) + ',' + (c[1] >> 3) + ',' + (c[2] >> 3);
      let s = SPR.get(key);
      if (!s) {
        s = document.createElement('canvas'); s.width = s.height = 64;
        const x = s.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, rgba(c, 1)); gr.addColorStop(0.22, rgba(c, 0.6)); gr.addColorStop(0.55, rgba(c, 0.16)); gr.addColorStop(1, rgba(c, 0));
        x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
        if (SPR.size > 60) SPR.clear();
        SPR.set(key, s);
      }
      return s;
    }
    function glowOn(c, x, y, r, col, a) { if (a <= 0.003 || r <= 0) return; c.globalAlpha = clamp(a); c.drawImage(sprite(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
    const glow = (x, y, r, c, a) => { if (D3) D3.glow(x, y, r, c, a); glowOn(g, x, y, r, c, a); };
    function drawFx(t, dt) {
      g.clearRect(0, 0, W, H);
      if (light.flash > 0.01 && ON()) { g.fillStyle = `rgba(255,250,240,${(light.flash * 0.22).toFixed(3)})`; g.fillRect(0, 0, W, H); }
      [me, them].forEach((b) => { if (b.fr && !b.hidden) b.fr.draw(g, b.px, b.py, b.s * mix(0.36, FRAME_R, b.frk) * (b.sc || 1), t, b.alpha); });
      [me, them].forEach((b) => drawHalo(b, t, dt));
      g.globalCompositeOperation = 'lighter';
      fx = fx.filter((f) => (f.under ? (t - f.t0 < f.dur) : drawOne(f, t, dt)));
      let comp = 'lighter';
      parts = parts.filter((p) => {
        p.life -= dt; if (p.life <= 0) return false;
        const drag = p.drag || 0.93;
        p.vx *= Math.pow(drag, dt * 60); p.vy *= Math.pow(drag, dt * 60); if (p.grav) p.vy += p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const a = clamp(p.life / p.max);
        if (p.kind === 'confetti') {
          if (comp !== 'source-over') { g.globalCompositeOperation = comp = 'source-over'; }
          p.rot += (p.vr || 0) * dt; const w = p.r * 2, h = p.r * Math.abs(Math.cos(p.rot * 1.7)) + 0.6;
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = rgba(p.c, Math.min(1, a * 1.6)); g.fillRect(-w / 2, -h / 2, w, h); g.restore();
          return true;
        }
        if (comp !== 'lighter') { g.globalCompositeOperation = comp = 'lighter'; }
        if (p.kind === 'spark') {
          g.strokeStyle = rgba(p.c, a); g.lineWidth = p.r; g.lineCap = 'round';
          g.beginPath(); g.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.lineTo(p.x, p.y); g.stroke();
        } else if (p.kind === 'shard') {
          p.rot += (p.vr || 0) * dt;
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = rgba(p.c, a * 0.9); g.beginPath(); g.moveTo(0, -p.r * 1.6); g.lineTo(p.r, p.r); g.lineTo(-p.r, p.r * 0.6); g.closePath(); g.fill(); g.restore();
        } else {
          g.fillStyle = rgba(p.c, a * 0.9); g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
        }
        return true;
      });
      g.globalCompositeOperation = 'source-over';
      floats = floats.filter((f) => drawFloat(f, t));
    }
    function orbPos(b, t) {
      const x = cx(b), y = cy(b) + (b.dizzy ? b.s * 0.06 : 0), r = b.s * 0.47 * mix(1, 0.68, b.frk || 0), sp = motion === 'on' ? 0.5 : motion === 'gentle' ? 0.2 : 0, out = [];
      for (let i = 0; i < RULES.MAXC; i++) { const a = t * sp + (i / RULES.MAXC) * TAU + (b.mine ? 0 : 1); out.push({ x: x + Math.cos(a) * (r + 11), y: y + Math.sin(a) * (r + 11) * 0.9 }); }
      return out;
    }
    function drawHalo(b, t, dt) {
      if (!S || S.phase === 'asking' || b.hidden) return;
      const x = cx(b), y = cy(b) + (b.dizzy ? b.s * 0.06 : 0), r = b.s * 0.47 * mix(1, 0.68, b.frk || 0), k = clamp(b.dhp / RULES.HP), kc = clamp(b.chip / RULES.HP);
      if (b.ringGone) return;
      const low = k <= 0.3, col = low ? [255, 150, 160] : b.color;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(228,241,243,0.07)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      const a0 = -Math.PI / 2;
      // the chip: what was just lost, held for a beat in white before it drains
      if (kc > k + 0.002) { g.strokeStyle = 'rgba(255,246,236,0.75)'; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, r, a0 + TAU * k, a0 + TAU * kc); g.stroke(); }
      if (k > 0.001) {
        g.strokeStyle = rgba(col, low ? 0.55 + Math.sin(t * 5) * 0.2 * (motion === 'on' ? 1 : 0) : 0.66); g.lineWidth = 3;
        g.beginPath(); g.arc(x, y, r, a0, a0 + TAU * k); g.stroke();
        g.strokeStyle = rgba(col, 0.12); g.lineWidth = 9; g.beginPath(); g.arc(x, y, r, a0, a0 + TAU * k); g.stroke();
      }
      const st = shownSt(b), n = st ? st.c : 0, pos = orbPos(b, t);
      const ready = n >= (b.fr ? RULES.FRAMES[b.frid].sp && 2 : RULES.COST) && !b.dizzy;
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const p = pos[i], pr = ready ? 8 + Math.sin(t * 6 + i) * 1.5 * (ON() ? 1 : 0) : 7;
        glow(p.x, p.y, pr * 1.6, b.color, 0.55); glow(p.x, p.y, pr * 0.6, [240, 245, 255], 0.95);
      }
      // special ready: a slow dashed ring of its colour turns around it, and embers rise
      if (ready && motion !== 'off') {
        g.setLineDash([4, 10]); g.lineDashOffset = -t * 30; g.strokeStyle = rgba(b.color2, 0.45 + 0.2 * Math.sin(t * 4)); g.lineWidth = 1.5;
        g.beginPath(); g.arc(x, y, r + 20, 0, TAU); g.stroke(); g.setLineDash([]);
        if (ON() && dt > 0 && Math.random() < dt * (lite ? 5 : 12)) { const a = Math.random() * TAU, rr = r * (0.7 + Math.random() * 0.4); spawn({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.8, vx: (Math.random() - 0.5) * 16, vy: -40 - Math.random() * 50, r: 1 + Math.random() * 1.3, c: Math.random() < 0.6 ? b.color : b.color2, life: 0.9, max: 0.9, kind: 'ember', amb: true }); }
      }
      g.globalCompositeOperation = 'source-over';
      g.lineCap = 'butt';
    }
    function irisPoint(b, toward) {
      const x = cx(b), y = cy(b), dx = cx(toward) - x, dy = cy(toward) - y, L = Math.hypot(dx, dy) || 1;
      return { x: x + (dx / L) * b.s * 0.14, y: y + (dy / L) * b.s * 0.14, ux: dx / L, uy: dy / L, L };
    }
    // hue-shift a colour (for the iridescent Dream Beam)
    function hue(c, deg) {
      const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), k = 1 / 3, sq = Math.sqrt(k);
      const m = [cs + (1 - cs) * k, k * (1 - cs) - sq * sn, k * (1 - cs) + sq * sn];
      return [c[0] * m[0] + c[1] * m[1] + c[2] * m[2], c[0] * m[2] + c[1] * m[0] + c[2] * m[1], c[0] * m[1] + c[1] * m[2] + c[2] * m[0]].map((v) => clamp(v, 0, 255));
    }
    function strokePath(pts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); }
    function drawOne(f, t, dt) {
      const u = t - f.t0;
      if (u < 0) return true;
      if (f.type.startsWith('fr-')) return FR().fx(g, f, u);
      switch (f.type) {
        case 'beam': {
          const src = f.src || null;
          const P = irisPoint(f.from, f.to);
          if (src) { P.x = src.x; P.y = src.y; const dx = cx(f.to) - P.x, dy = cy(f.to) - P.y, L = Math.hypot(dx, dy) || 1; P.ux = dx / L; P.uy = dy / L; P.L = L; }
          const reach = f.stopR ? f.stopR : f.ghost ? -f.to.s * 0.4 : f.to.s * 0.2;
          const tx = cx(f.to) - P.ux * reach, ty = cy(f.to) - P.uy * reach;
          let head = easeOut(clamp(u / f.travel));
          if (f.stopK != null) head = t < f.stopUntil ? Math.min(head, f.stopK) : mix(f.stopK, 1, clamp((t - f.stopUntil) / 0.08));
          const end = f.travel + f.hold + (f.stopUntil ? 0 : 0), tail = clamp((u - end) / 0.22);
          if (u > end + 0.22) return false;
          const nx = -P.uy, ny = P.ux, bend = (f.jit || 0) * P.L;
          const pt = (k) => ({ x: mix(P.x, tx, k) + nx * bend * Math.sin(k * Math.PI), y: mix(P.y, ty, k) + ny * bend * Math.sin(k * Math.PI) });
          const a0 = easeOut(tail), a1 = head;
          const seg = lite ? 10 : 16, fade = 1 - tail;
          const wob = f.style === 'dream' ? 1 + Math.sin(u * 34) * 0.16 : f.heavy ? 1 + Math.sin(u * 40) * 0.08 : 1;
          const path = []; for (let i = 0; i <= seg; i++) path.push(pt(mix(a0, a1, i / seg)));
          const c1 = f.style === 'dream' ? hue(f.c, (u * 220) % 360) : f.c, c2 = f.style === 'dream' ? hue(f.c2, (u * 220 + 120) % 360) : (f.c2 || f.c);
          g.lineCap = 'round'; g.lineJoin = 'round';
          g.strokeStyle = rgba(c2, 0.16 * fade); g.lineWidth = f.w * 3 * wob; strokePath(path);
          g.strokeStyle = rgba(c1, 0.55 * fade); g.lineWidth = f.w * wob; strokePath(path);
          // energy edges: two thin ribbons that ripple along the beam
          if (!lite && f.w >= 4) {
            for (const sgn of [1, -1]) {
              const rib = path.map((p, i) => { const off = sgn * f.w * 0.55 * wob + Math.sin(i * 1.3 - u * 38 * sgn) * f.w * 0.18; return { x: p.x + nx * off, y: p.y + ny * off }; });
              g.strokeStyle = rgba(c2, 0.4 * fade); g.lineWidth = Math.max(1, f.w * 0.12); strokePath(rib);
            }
          }
          if (f.style === 'glower') {
            // Stink Eye: a dark, heavy core with a burning edge
            g.globalCompositeOperation = 'source-over';
            g.strokeStyle = `rgba(26,6,18,${(0.82 * fade).toFixed(3)})`; g.lineWidth = f.core * 1.3 * wob; strokePath(path);
            g.globalCompositeOperation = 'lighter';
            g.strokeStyle = rgba([255, 200, 190], 0.5 * fade); g.lineWidth = 1.2; strokePath(path);
          } else { g.strokeStyle = rgba([250, 252, 255], 0.95 * fade); g.lineWidth = f.core; strokePath(path); }
          // Dream Beam: rings of dream-light travel down the beam
          if (f.style === 'dream' && head > 0.05) {
            for (let i = 0; i < 4; i++) {
              const kk = ((u * 1.6 + i / 4) % 1) * head; if (kk < a0) continue; const p = pt(kk), rr = f.w * (1.2 + 0.4 * Math.sin(u * 9 + i));
              g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(P.uy, P.ux)); g.strokeStyle = rgba(hue(f.c2, i * 90 + u * 200), 0.6 * fade); g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, rr * 0.3, rr, 0, 0, TAU); g.stroke(); g.restore();
            }
          }
          const hp = pt(a1);
          glow(hp.x, hp.y, f.w * 3.4, c1, 0.6 * fade);
          glow(P.x, P.y, f.w * 3.2, c1, 0.65 * fade); glow(P.x, P.y, f.w * 1.2, [255, 255, 255], 0.7 * fade);
          if (f.stopR && head > 0.98 && tail < 1) glow(hp.x, hp.y, f.w * 5, f.to.color, 0.35 * fade);
          if ((f.heavy || f.clash) && ON() && dt > 0 && Math.random() < (lite ? 0.35 : 0.8)) { const a = Math.random() * TAU; spawn({ x: hp.x, y: hp.y, vx: Math.cos(a) * 160 - P.ux * 80, vy: Math.sin(a) * 160 - P.uy * 80, r: 1.3, c: Math.random() < 0.5 ? c1 : [255, 255, 255], life: 0.3, max: 0.3, kind: 'spark' }); }
          if (f.star && head > 0.2) { star(hp.x, hp.y, 7 + Math.sin(u * 30) * 2, u * 9, [255, 245, 220], fade); }
          return true;
        }
        case 'bolt': {
          // Flicker Flurry: jagged lightning from one of its afterimages
          const end = f.travel + f.hold; if (u > end + 0.14) return false;
          const fade = 1 - clamp((u - end) / 0.14), head = clamp(u / f.travel);
          const P = f.src ? { x: f.src.x, y: f.src.y } : irisPoint(f.from, f.to);
          const reach = f.stopR ? f.stopR : f.ghost ? -f.to.s * 0.4 : f.to.s * 0.2;
          const dx = cx(f.to) - P.x, dy = cy(f.to) - P.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
          const tx = cx(f.to) - ux * reach, ty = cy(f.to) - uy * reach;
          if (!f.jag || t - (f.jt || 0) > 0.04) { f.jt = t; f.jag = Array.from({ length: 9 }, (_, i) => (i === 0 || i === 8 ? 0 : (Math.random() - 0.5) * 2)); }
          const pts = f.jag.map((j, i) => { const k = (i / 8) * head; return { x: mix(P.x, tx, k) - uy * j * 16, y: mix(P.y, ty, k) + ux * j * 16 }; });
          g.lineCap = 'round'; g.lineJoin = 'round';
          g.strokeStyle = rgba(f.c2, 0.25 * fade); g.lineWidth = 9; strokePath(pts);
          g.strokeStyle = rgba(f.c, 0.7 * fade); g.lineWidth = 3; strokePath(pts);
          g.strokeStyle = rgba([255, 255, 255], 0.95 * fade); g.lineWidth = 1.2; strokePath(pts);
          const hp = pts[pts.length - 1]; glow(hp.x, hp.y, 18, f.c, 0.7 * fade); glow(P.x, P.y, 14, f.c, 0.6 * fade);
          return true;
        }
        case 'gatherPt': {
          // Glare windup: light is pulled into the pupil from all around
          const k = u / f.dur; if (k >= 1) return false;
          const P = irisPoint(f.b, f.o);
          if (motion !== 'off' && dt > 0 && Math.random() < dt * (lite ? 14 : 34)) { const a = Math.random() * TAU, R = f.b.s * (0.5 + Math.random() * 0.5), x = P.x + Math.cos(a) * R, y = P.y + Math.sin(a) * R; spawn({ x, y, vx: (P.x - x) * 4, vy: (P.y - y) * 4, r: 1.2, c: Math.random() < 0.5 ? f.c : [240, 245, 255], life: 0.24, max: 0.24, kind: 'spark' }); }
          glow(P.x, P.y, f.b.s * (0.1 + k * 0.18), f.c, 0.5 * ease(k)); glow(P.x, P.y, f.b.s * 0.06 * (1 + k), [255, 255, 255], 0.8 * ease(k));
          return true;
        }
        case 'flare': {
          const k = u / f.dur; if (k >= 1) return false;
          const a = 1 - easeOut(k), L = 40 * f.k * (0.6 + k);
          g.strokeStyle = rgba([255, 255, 255], 0.8 * a); g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(f.x - f.uy * L, f.y + f.ux * L); g.lineTo(f.x + f.uy * L, f.y - f.ux * L); g.stroke();
          g.strokeStyle = rgba(f.c, 0.5 * a); g.lineWidth = 1; g.beginPath(); g.moveTo(f.x - f.ux * L * 0.5, f.y - f.uy * L * 0.5); g.lineTo(f.x + f.ux * L * 0.5, f.y + f.uy * L * 0.5); g.stroke();
          glow(f.x, f.y, 26 * f.k, f.c, 0.8 * a); glow(f.x, f.y, 10 * f.k, [255, 255, 255], a);
          return true;
        }
        case 'lids': {
          // Blink: two glowing eyelids sweep shut in front of the Eye, lashes of light along the edge
          const k = u / f.dur; if (k >= 1) return false;
          const b = f.b, P = irisPoint(b, f.o), ang = Math.atan2(P.uy, P.ux);
          if (f.pierced && f.hitAt && t >= f.hitAt) { if (!f.broke) { f.broke = true; shardsAt(cx(b) + P.ux * b.s * 0.6, cy(b) + P.uy * b.s * 0.6, b.color, ang); Sfx.play('shatter'); } return false; }
          const form = easeOut(clamp(u / 0.22)), fadeOut = 1 - ease(clamp((k - 0.8) / 0.2));
          const hit = f.hitAt && t >= f.hitAt ? Math.exp(-(t - f.hitAt) * 4) : 0;
          const a = fadeOut * (0.75 + hit * 0.25);
          const R = b.s * 0.56, half = b.s * 0.66 * form, bulge = b.s * 0.34;
          g.save(); g.translate(cx(b), cy(b)); g.rotate(ang); g.translate(R, 0);
          g.beginPath(); g.moveTo(0, -half); g.quadraticCurveTo(bulge, 0, 0, half); g.quadraticCurveTo(bulge * 0.25, 0, 0, -half); g.closePath();
          g.fillStyle = rgba(b.color, (0.2 + hit * 0.3) * a); g.fill();
          g.strokeStyle = rgba([225, 240, 255], (0.75 + hit * 0.25) * a); g.lineWidth = 2.5 + hit * 2.5; g.stroke();
          g.strokeStyle = rgba(b.color, 0.35 * a); g.lineWidth = 8 + hit * 8; g.stroke();
          // the shimmer inside the lid: thin moving curves, like light on a soap film
          g.setLineDash([5, 7]); g.lineWidth = 1;
          for (let i = 1; i <= (lite ? 2 : 3); i++) { const kb = i / 4; g.lineDashOffset = (i % 2 ? 1 : -1) * u * 40; g.strokeStyle = rgba([230, 240, 255], (0.35 + hit * 0.4) * a); g.beginPath(); g.moveTo(0, -half * (1 - kb * 0.3)); g.quadraticCurveTo(bulge * (0.25 + kb * 0.75), 0, 0, half * (1 - kb * 0.3)); g.stroke(); }
          g.setLineDash([]);
          // lashes
          const n = lite ? 7 : 11;
          g.strokeStyle = rgba(b.color2, 0.7 * a); g.lineWidth = 1.4;
          for (let i = 1; i < n; i++) {
            const s = i / n, qy = (1 - s) * (1 - s) * -half + 2 * (1 - s) * s * 0 + s * s * half, qx = 2 * (1 - s) * s * bulge;
            const nrm = Math.atan2(qy * 0.25, half) * 0.6, L = (5 + Math.sin(t * 20 + i * 2) * 2) * (1 + hit * 1.5);
            g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + Math.cos(nrm) * L, qy + Math.sin(nrm) * L * 2.2); g.stroke();
          }
          // impact ripples spread along the barrier from the middle
          if (hit > 0.02) for (let i = 0; i < 2; i++) { const rr = (1 - hit) * half * (1 + i * 0.5); g.strokeStyle = rgba([255, 255, 255], hit * 0.7 / (1 + i)); g.lineWidth = 1.5; g.beginPath(); g.ellipse(bulge * 0.45, 0, rr * 0.22, rr, 0, 0, TAU); g.stroke(); }
          g.restore();
          if (hit > 0.95 && !f.sparked) { f.sparked = true; const px = cx(b) + P.ux * (R + bulge * 0.5), py = cy(b) + P.uy * (R + bulge * 0.5); for (let i = 0; i < (lite ? 6 : 14); i++) { const sp = (Math.random() < 0.5 ? 1 : -1), v = 160 + Math.random() * 200; spawn({ x: px, y: py, vx: -P.uy * sp * v + P.ux * 60, vy: P.ux * sp * v + P.uy * 60, r: 1.3, c: Math.random() < 0.5 ? b.color2 : [255, 255, 255], life: 0.35, max: 0.35, kind: 'spark' }); } }
          return true;
        }
        case 'gather': {
          // Charge: light spirals in, rings rise off its disc, and it hums brighter the more it holds
          const k = u / f.dur; if (k >= 1) return false;
          const b = f.b, lvl = f.lvl || 1, rate = (lite ? 18 : 46) * (0.6 + lvl * 0.2);
          if (motion !== 'off' && dt > 0) {
            let n = rate * dt; while (n > 0) { if (Math.random() < n) { const a = Math.random() * TAU, R = b.s * (0.75 + Math.random() * 0.45), x = cx(b) + Math.cos(a) * R, y = cy(b) + Math.sin(a) * R; const tw = 1.6; spawn({ x, y, vx: (cx(b) - x) * 2.4 + -(y - cy(b)) * tw, vy: (cy(b) - y) * 2.4 + (x - cx(b)) * tw, r: 1 + Math.random() * 1.4, c: Math.random() < 0.5 ? b.color : b.color2, life: 0.4, max: 0.5, kind: 'spark', drag: 0.9 }); } n -= 1; }
          }
          for (let i = 0; i < 3; i++) {
            const kk = (k * (1.2 + lvl * 0.15) + i / 3) % 1, ry = b.s * 0.12 * (1 - kk * 0.4), rx = b.s * 0.55 * (1 - kk * 0.4), y = b.y + b.s * 0.5 - kk * b.s * 0.75;
            g.strokeStyle = rgba(b.color, 0.45 * Math.sin(kk * Math.PI)); g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx(b), y, rx, ry, 0, 0, TAU); g.stroke();
          }
          glow(cx(b), cy(b), b.s * (0.55 + 0.1 * lvl), b.color, (0.12 + lvl * 0.04) * Math.sin(k * Math.PI));
          return true;
        }
        case 'focus': {
          // Stink Eye: manga focus lines rush in toward the glowering Eye
          const k = u / f.dur; if (k >= 1) return false;
          const n = lite ? 18 : 36, R0 = Math.max(W, H) * 0.8, R1 = f.b.s * (1.3 - 0.5 * ease(k)), a = Math.sin(clamp(k) * Math.PI) * 0.5;
          g.strokeStyle = rgba(f.c, a); g.lineWidth = 1.4;
          g.beginPath();
          for (let i = 0; i < n; i++) { const ang = (i / n) * TAU + Math.random() * 0.12, r1 = R1 * (0.9 + Math.random() * 0.4); g.moveTo(cx(f.b) + Math.cos(ang) * R0, cy(f.b) + Math.sin(ang) * R0); g.lineTo(cx(f.b) + Math.cos(ang) * r1, cy(f.b) + Math.sin(ang) * r1); }
          g.stroke();
          return true;
        }
        case 'pressure': {
          const k = u / f.dur; if (k >= 1) return false;
          for (let i = 0; i < 3; i++) { const kk = (k * 1.8 + i / 3) % 1, r = f.b.s * (1.3 - kk * 0.8); g.strokeStyle = rgba(f.c, 0.5 * kk); g.lineWidth = 2.5; g.beginPath(); g.arc(cx(f.b), cy(f.b), r, 0, TAU); g.stroke(); }
          glow(cx(f.b), cy(f.b), f.b.s * 0.8, f.c, 0.25 * k);
          return true;
        }
        case 'twinkle': { const k = u / f.dur; if (k >= 1) return false; const P = { x: cx(f.b) - f.b.s * 0.16, y: cy(f.b) - f.b.s * 0.16 }; star(P.x, P.y, 14 * Math.sin(k * Math.PI), k * 3, [255, 255, 255], 1); return true; }
        case 'lens': {
          // Clear Sight: lenses of light line up between the two Eyes; the needle passes through each
          const k = u / f.dur; if (k >= 1) return false;
          const b = f.b, P = irisPoint(b, f.o), ang = Math.atan2(P.uy, P.ux), fade = 1 - ease(clamp((k - 0.75) / 0.25));
          const D = Math.hypot(cx(f.o) - cx(b), cy(f.o) - cy(b));
          for (let i = 0; i < 3; i++) {
            const appear = easeOut(clamp((u - i * 0.12) / 0.25)); if (appear <= 0) continue;
            const d = b.s * 0.5 + (D - b.s) * (0.12 + i * 0.16), x = cx(b) + P.ux * d, y = cy(b) + P.uy * d, ry = b.s * (0.24 - i * 0.03) * appear;
            const passed = t > f.fireAt + i * 0.025 ? Math.exp(-(t - f.fireAt - i * 0.025) * 5) : 0;
            g.save(); g.translate(x, y); g.rotate(ang);
            g.setLineDash(f.curious ? [2, 5] : [6, 4]); g.lineDashOffset = (i % 2 ? 1 : -1) * u * 40;
            g.strokeStyle = rgba(f.curious ? b.color2 : [235, 245, 255], (0.55 + passed * 0.45) * fade); g.lineWidth = 1.4 + passed * 2;
            g.beginPath(); g.ellipse(0, 0, ry * 0.26, ry, 0, 0, TAU); g.stroke(); g.setLineDash([]);
            g.restore();
            if (passed > 0.05) glow(x, y, ry * 1.2, [240, 248, 255], passed * 0.6);
          }
          return true;
        }
        case 'reticle': {
          const k = u / f.dur; if (k >= 1.25) return false;
          const b = f.b, close = easeOut(clamp(k)), r = b.s * (0.95 - 0.4 * close), a = k > 1 ? 1 - (k - 1) / 0.25 : 0.85;
          g.save(); g.translate(cx(b), cy(b)); g.rotate((1 - close) * 1.2);
          g.strokeStyle = rgba(f.c, a); g.lineWidth = 1.6;
          for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(r, 0); g.lineTo(r + 12, 0); g.moveTo(r, -6); g.arc(0, 0, r, -0.12, 0.12); g.stroke(); }
          g.restore();
          if (k > 0.95 && k < 1.05) glow(cx(b), cy(b), b.s * 0.5, f.c, 0.3);
          return true;
        }
        case 'ghosts': {
          // Flicker Flurry: it splits into afterimages that fan out around it
          const k = u / f.dur; if (k >= 1) return false;
          const b = f.b, n = f.n, spread = easeOut(clamp(u / 0.35)) * (1 - ease(clamp((k - 0.8) / 0.2))), size = b.s * b.sc;
          const P = irisPoint(b, f.o), nx = -P.uy, ny = P.ux;
          f.pos = [];
          for (let i = 0; i < n; i++) {
            const s = (i - (n - 1) / 2), ox = nx * s * b.s * 0.42 * spread - P.ux * Math.abs(s) * b.s * 0.12 * spread + Math.sin(u * 23 + i) * 3, oy = ny * s * b.s * 0.42 * spread - P.uy * Math.abs(s) * b.s * 0.12 * spread + Math.cos(u * 19 + i) * 3;
            const gx = cx(b) + ox, gy = cy(b) + oy;
            f.pos.push({ x: gx + P.ux * b.s * 0.14, y: gy + P.uy * b.s * 0.14 });
            if (Math.abs(s) < 0.01) continue;
            g.globalAlpha = 0.38 * spread; try { g.drawImage(b.cv, gx - size / 2, gy - size / 2, size, size); } catch (e) {} g.globalAlpha = 1;
            glow(gx, gy, size * 0.55, f.dramatic ? [255, 240, 210] : b.color, 0.18 * spread);
          }
          if (!f.pos.length) f.pos.push(irisPoint(b, f.o));
          if (f.dramatic && ON() && dt > 0 && Math.random() < dt * 20) { const a = Math.random() * TAU, r = b.s * 0.6; spawn({ x: cx(b) + Math.cos(a) * r, y: cy(b) + Math.sin(a) * r, vx: 0, vy: -30, r: 2, c: [255, 245, 220], life: 0.5, max: 0.5, kind: 'dot' }); }
          return true;
        }
        case 'portal': {
          // Peekaboo's little door: a spiral that opens (or swallows it and closes)
          const k = u / f.dur; if (k >= 1) return false;
          const open = f.close ? 1 - ease(clamp((k - 0.3) / 0.7)) : Math.sin(clamp(k) * Math.PI), r = f.r * (0.4 + 0.6 * open);
          for (let i = 0; i < 3; i++) { g.strokeStyle = rgba(i === 1 ? [255, 240, 250] : f.c, 0.7 * open); g.lineWidth = 2 - i * 0.4; const a = u * (8 + i * 3) * (i % 2 ? -1 : 1); g.beginPath(); g.arc(f.x, f.y, r * (1 - i * 0.22), a, a + 4.2); g.stroke(); }
          glow(f.x, f.y, r * 1.2, f.c, 0.4 * open); glow(f.x, f.y, r * 0.3, [255, 255, 255], 0.6 * open);
          return true;
        }
        case 'outline': {
          const k = u / f.dur; if (k >= 1 || !f.b.hidden) return false;
          g.setLineDash([3, 7]); g.lineDashOffset = u * 20; g.strokeStyle = rgba(f.b.color, 0.28 * Math.sin(clamp(k) * Math.PI)); g.lineWidth = 1.2;
          g.beginPath(); g.arc(f.b.x, f.b.y, f.b.s * 0.42, 0, TAU); g.stroke(); g.setLineDash([]);
          return true;
        }
        case 'bubble': {
          // Dream Beam, part one: a dream bubble with a tiny starry sky in it
          const b = f.b; if (!b.asleep) return false;
          const k = clamp(u / 0.8), x0 = cx(b) + b.s * 0.32, y0 = cy(b) - b.s * 0.3;
          [[0.05, 0.08], [0.11, 0.2], [0.24, 0.42]].forEach(([r, d], i) => {
            if (k < i * 0.3) return;
            const rr = b.s * r * easeOut(clamp((k - i * 0.3) / 0.4)), x = x0 + b.s * d * 0.7, y = y0 - b.s * d + Math.sin(u * 1.5 + i) * 3;
            g.fillStyle = rgba([180, 170, 255], 0.08); g.strokeStyle = rgba([220, 215, 255], 0.5); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.stroke();
            if (i === 2 && rr > 4) { for (let j = 0; j < 4; j++) { const a = u * 0.8 + j * 1.6; star(x + Math.cos(a) * rr * 0.45, y + Math.sin(a) * rr * 0.4, 3 + j % 2, a, [255, 245, 220], 0.8); } glow(x, y, rr, b.color, 0.25); }
          });
          if (ON() && dt > 0 && Math.random() < dt * 0.7) float(b, 'z', [210, 215, 255], 'note');
          return true;
        }
        case 'nebula': return !!f.b.asleep;
        case 'collapse': {
          // Dream Beam, part two: the dream folds into the pupil and the stars streak toward it
          const k = u / f.dur; if (k >= 1) return false;
          const b = f.b;
          if (motion !== 'off' && dt > 0) { let n = (lite ? 30 : 80) * dt; while (n > 0) { if (Math.random() < n) { const a = Math.random() * TAU, R = b.s * (0.9 + Math.random()), x = cx(b) + Math.cos(a) * R, y = cy(b) + Math.sin(a) * R; spawn({ x, y, vx: (cx(b) - x) * 3 - (y - cy(b)) * 2.2, vy: (cy(b) - y) * 3 + (x - cx(b)) * 2.2, r: 1.2 + Math.random(), c: hue(b.color, Math.random() * 360), life: 0.32, max: 0.32, kind: 'spark', drag: 0.94 }); } n -= 1; } }
          if (ON()) { const n = lite ? 12 : 24, R0 = Math.max(W, H) * 0.7; g.strokeStyle = rgba([220, 225, 255], 0.22 * Math.sin(k * Math.PI)); g.lineWidth = 1; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + i, r0 = R0 * (1 - k * 0.5) * (0.7 + (i % 3) * 0.15), r1 = r0 * 0.7; g.moveTo(cx(b) + Math.cos(a) * r0, cy(b) + Math.sin(a) * r0); g.lineTo(cx(b) + Math.cos(a) * r1, cy(b) + Math.sin(a) * r1); } g.stroke(); }
          glow(cx(b), cy(b), b.s * (0.9 - 0.6 * k), hue(b.color, u * 300), 0.35 * k);
          glow(cx(b), cy(b), b.s * 0.12, [255, 255, 255], k);
          return true;
        }
        case 'clash': {
          // where the two stares meet: a grinding knot of light that throws sparks both ways
          const k = u / f.dur; if (k >= 1) return false;
          const p = f.p(), j = ON() ? Math.sin(u * 60) * 3 : 0;
          glow(p.x + j, p.y - j, 36 + 30 * k, [255, 250, 240], 0.6 + 0.3 * k);
          glow(p.x, p.y, 70 + 40 * k, f.a.color, 0.25); glow(p.x, p.y, 60 + 40 * k, f.b.color, 0.25);
          if (ON() && dt > 0) for (let i = 0; i < (lite ? 2 : 5); i++) { const a = Math.random() * TAU, v = 200 + Math.random() * 260; spawn({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.2, c: Math.random() < 0.5 ? f.a.color : f.b.color, life: 0.25, max: 0.25, kind: 'spark' }); }
          g.strokeStyle = rgba([255, 255, 255], 0.5); g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 20 + Math.sin(u * 40) * 6, 0, TAU); g.stroke();
          return true;
        }
        case 'ring': {
          const k = u / f.dur; if (k >= 1) return false;
          const r = mix(f.r0, f.r1, easeOut(k)), a = f.a * (1 - k);
          g.strokeStyle = rgba(f.c, a); g.lineWidth = f.w * (1 - k * 0.6); g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.stroke();
          if (f.w > 2.5) { g.strokeStyle = rgba(f.c, a * 0.25); g.lineWidth = f.w * 4 * (1 - k); g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.stroke(); }
          return true;
        }
        case 'shock': {
          // the anime "!" lines around a startled Eye
          const k = u / f.dur; if (k >= 1) return false;
          const b = f.b, a = 1 - k, n = 8;
          g.strokeStyle = rgba([255, 255, 255], 0.75 * a); g.lineWidth = 2; g.lineCap = 'round';
          g.beginPath(); for (let i = 0; i < n; i++) { const ang = (i / n) * TAU + 0.2, r0 = b.s * (0.58 + k * 0.1), r1 = r0 + b.s * 0.12 * (1 - k * 0.5); g.moveTo(cx(b) + Math.cos(ang) * r0, cy(b) + Math.sin(ang) * r0); g.lineTo(cx(b) + Math.cos(ang) * r1, cy(b) + Math.sin(ang) * r1); } g.stroke();
          return true;
        }
        case 'pip': {
          const k = u / f.dur; if (k >= 1) return false;
          const p = orbPos(f.b, t)[f.i]; if (!p) return false;
          glow(p.x, p.y, 10 + 26 * easeOut(k), f.b.color2, 0.9 * (1 - k));
          g.strokeStyle = rgba([255, 255, 255], 0.8 * (1 - k)); g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 4 + 18 * easeOut(k), 0, TAU); g.stroke();
          return true;
        }
        case 'stream': {
          // Clear Sight's heal: the light comes home along the same line
          const k = u / f.dur; if (k >= 1) return false;
          if (dt > 0) for (let i = 0; i < (lite ? 1 : 3); i++) { const s = Math.random(), x = mix(cx(f.from), cx(f.to), s), y = mix(cy(f.from), cy(f.to), s); spawn({ x, y, vx: (cx(f.to) - x) * 2.4, vy: (cy(f.to) - y) * 2.4, r: 1.6, c: f.c, life: 0.4, max: 0.4, kind: 'dot' }); }
          return true;
        }
        case 'heal': {
          const k = u / f.dur; if (k >= 1) return false;
          if (dt > 0 && Math.random() < 0.6) spawn({ x: cx(f.b) + (Math.random() - 0.5) * f.b.s * 0.6, y: cy(f.b) + f.b.s * 0.2, vx: 0, vy: -50 - Math.random() * 40, r: 1.2 + Math.random(), c: [168, 240, 200], life: 0.8, max: 0.8, kind: 'dot' });
          return true;
        }
        case 'zzz': {
          if (!f.b.asleep && u > 0.6) return false;
          return true;
        }
        case 'stars': {
          if (!f.b.dizzy) return false;
          const x = cx(f.b), y = cy(f.b) - f.b.s * 0.42, sp = motion === 'on' ? 2.6 : 1.2;
          for (let i = 0; i < 3; i++) {
            const a = u * sp + (i / 3) * TAU, sx = x + Math.cos(a) * f.b.s * 0.26, sy = y + Math.sin(a) * f.b.s * 0.07, s = 4 + Math.sin(a) * 1.5;
            star(sx, sy, s, u, [255, 236, 170], 0.85);
          }
          return true;
        }
        case 'shatterRing': {
          if (!f.done) { f.done = true; f.b.ringGone = true; const b = f.b, r = b.s * 0.47, n = lite ? 10 : 22; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; spawn({ x: cx(b) + Math.cos(a) * r, y: cy(b) + Math.sin(a) * r, vx: Math.cos(a) * (60 + Math.random() * 90), vy: Math.sin(a) * (60 + Math.random() * 90) - 60, r: 2 + Math.random() * 2, c: Math.random() < 0.5 ? f.c : [255, 255, 255], life: 1.2, max: 1.2, kind: 'shard', grav: 380, drag: 0.98, rot: a, vr: (Math.random() - 0.5) * 12 }); } }
          return u < f.dur;
        }
        case 'streak': {
          const k = u / f.dur; if (k >= 1) return false;
          const b = f.b; glow(cx(b), cy(b), b.s * 0.7, b.color, 0.5 * (1 - k));
          if (dt > 0) for (let i = 0; i < (lite ? 2 : 5); i++) spawn({ x: cx(b) + (Math.random() - 0.5) * b.s * 0.5, y: cy(b) + (Math.random() - 0.5) * b.s * 0.5, vx: 0, vy: 0, r: 1.6, c: Math.random() < 0.5 ? b.color : b.color2, life: 0.35, max: 0.35, kind: 'dot' });
          return true;
        }
        case 'rays': f.under = true; return true;
        case 'spot': f.under = true; return true;
        default: return false;
      }
    }
    function star(x, y, s, rot, c, a) {
      g.fillStyle = rgba(c, a);
      g.beginPath(); for (let j = 0; j < 8; j++) { const aa = (j / 8) * TAU + rot, rr = j % 2 ? s * 0.4 : s; g[j ? 'lineTo' : 'moveTo'](x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } g.closePath(); g.fill();
    }
    function shardsAt(x, y, c, ang) {
      for (let i = 0; i < (lite ? 8 : 18); i++) { const a = ang + (Math.random() - 0.5) * 2.4, v = 100 + Math.random() * 220; spawn({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 2.5, c: Math.random() < 0.5 ? c : [230, 245, 255], life: 0.7, max: 0.7, kind: 'shard', grav: 300, drag: 0.96, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 16 }); }
    }
    function drawFloat(f, t) {
      const k = (t - f.t0) / f.dur; if (k >= 1) return false;
      const big = f.kind === 'big' || f.kind === 'ko', note = f.kind === 'note' || f.kind === 'label';
      const a = k < 0.1 ? k / 0.1 : 1 - ease((k - 0.6) / 0.4);
      const pop = k < 0.12 ? 1.55 - (k / 0.12) * 0.55 : 1;
      const size = f.kind === 'ko' ? 44 : f.kind === 'big' ? 34 : f.kind === 'small' ? 17 : f.kind === 'heal' ? 22 : note ? (f.kind === 'note' ? 12 : 13) : 24;
      const rise = (f.kind === 'ko' ? 14 : 38) * easeOut(k);
      const x = f.x, y = f.y - rise;
      g.save(); g.translate(x, y); g.rotate(f.rot || 0); g.scale(pop, pop);
      if (big && f.c2) { g.globalCompositeOperation = 'lighter'; star(0, 0, size * 1.15, 0.3, f.c2, 0.35 * a); g.globalCompositeOperation = 'source-over'; }
      g.font = note ? `600 ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` : `italic 800 ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const txt = note ? f.txt.split('').join(String.fromCharCode(8202)) : f.txt;
      g.lineJoin = 'round'; g.strokeStyle = `rgba(2,4,8,${(0.75 * a).toFixed(3)})`; g.lineWidth = note ? 3 : big ? 6 : 4.5; g.strokeText(txt, 0, 0);
      g.fillStyle = rgba(f.c, a); g.fillText(txt, 0, 0);
      g.restore();
      return true;
    }
    function kick() {
      if (!el) return;
      if (motion === 'off') { cancelAnimationFrame(raf); raf = requestAnimationFrame((ms) => { lastDraw = 0; frame(ms); }); return; }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function start() { lastDraw = 0; kick(); }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    const diag = () => ({ quality: lite ? 'lite' : 'full', why: gov.why || '', stepped: gov.stepped || '', ema: Math.round(gov.ema * 10) / 10, fx: fx.length, parts: parts.length, floats: floats.length, cam: { z: +cam.z.toFixed(3), tz: cam.tz }, dim: +light.dim.toFixed(3), gen, motion,
      shown: me && them ? { me: { hp: me.hpShown, c: me.cShown }, them: { hp: them.hpShown, c: them.cShown } } : null });

    return { open, close, isOpen, wake, back, asking, askSent, askFailed, askTimeout, declined, answering, answerFailed, intro, pick, chose, timer, theyChose, locked, play, over, toast, diag };
  })();

  // ======================================================================================
  // the Meeting Space button
  // ======================================================================================
  function slot(box, b, ctx) {
    if (!box) return;
    box.innerHTML = '';
    if (!b || !F()) return;
    const say = (ctx && ctx.say) || flash;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ec-duel';
    btn.innerHTML = '<i class="ec-duel-g" aria-hidden="true"></i><span>Battle</span>';
    // 4.2.2: the original native link battles through its upgraded companion, once both Eyes have it
    const up = b.native && F().nativeUpgrade ? F().nativeUpgrade() : null;
    const f = b.native ? up : b.f;
    let why = '';
    if (b.native && !(up && up.peer && F().supportsDirect(up, 'duel'))) why = "Your first Eye Contact is upgrading so it can battle. It's ready once their EYES is updated (Android 4.2.2 or iPhone 2.2.2) and both Eyes have been open at the same time. Your link and its history stay exactly as they are.";
    else if (!f || !f.peer) why = 'Their Eye has to arrive first.';
    else if (!F().supports(f, 'duel')) why = F().upgradeFor && F().upgradeFor(f) ? `Upgrading this friendship for battles. It's ready once ${friendName(f)}'s EYES is updated and both Eyes have been open at the same time.` : `${friendName(f)}'s EYES needs the Battle Lite update to duel.`;
    else if (!f.profile && !(b.native && b.profile)) why = 'Their Eye is still introducing itself.';
    if (f && b.native && !f.profile && b.profile) f.profile = b.profile;   // same Eye: the native link already knows it
    btn.classList.toggle('ec-duel-off', !!why);
    btn.setAttribute('aria-label', why ? `Battle (not available): ${why}` : `Battle: challenge ${friendName(f)}'s Eye to a duel`);
    btn.onclick = () => {
      if (why) { say(why); return; }
      if (S) { say('One duel at a time.'); return; }
      challenge(f);
    };
    box.appendChild(btn);
  }

  // ======================================================================================
  // boot
  // ======================================================================================
  function boot() {
    const Fr = F(); if (!Fr || !Fr.on) return;
    Fr.on('duel', onDuel);
    Fr.on('removed', (f) => { if (call && call.code === f.code) hideCall(); if (S && S.code === f.code) { end(null, 'lost'); finish(null); } });
    if (root.Haven && Haven.back) { const orig = Haven.back.bind(Haven); Haven.back = () => { if (Scene.isOpen()) return Scene.back(); if (Call.isOpen()) { decline(); return true; } return orig(); }; }
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (Scene.isOpen()) { e.stopImmediatePropagation(); Scene.back(); }
      else if (Call.isOpen()) { e.stopImmediatePropagation(); decline(); }
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  root.EyesDuel = {
    slot, challenge, canDuel, solo, nearby, nearGone, table, choose, hold, leaveTable, clearTable, RULES, HOOKS,
    on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
    isOpen: () => Scene.isOpen(),
    sound: { isOn: () => Sfx.isOn(), set: (v) => Sfx.set(v), level: (k) => Sfx.level(k) },
    _debug: { sfx: (n, d) => Sfx.play(n, d), played: () => Sfx._played.slice(), session: () => S, call: () => call, pick: (m) => lock(m, 'tap'), accept: acceptCall, decline, surrender, scene: () => Scene.diag() }
  };
})(window);
