/* EYES 7.0 · The Universal Iris Controller (Android and iPhone share this file).

   When your Eye hops to your computer, this phone stops being a remote window and becomes the other half of it: one
   living iris that reshapes itself around whatever your Eye is doing there. Steering it across the desktop, exploring
   Behind the Iris, wearing a Frame, browsing a menu, decorating, fighting Eye Contact: the same creature, other lenses.

   How it changes: every control is a lens with lids. When the computer says the context changed, lenses that mean
   something new blink, and open as what they now are. Lenses that still mean the same thing do not move, and two
   never do: the steering iris (left) and the hop lens (under the right thumb) stay put between forms, so a thumb
   already pressing them keeps working straight through a transformation.

   Contract IRIS/1 (docs/IRIS_CONTROLLER.md in the companion). This file never decides what is possible: it draws the
   ids the computer offered and sends back which of them are pressed. It shares Eyes Party's private channel, which
   eyes-party.js listens to; nothing runs unless your Eye is away on a computer and EYES is visible.

   Sending: a `pad` is a complete snapshot (steering, accumulated look, held lenses) plus the last few numbered
   events. Snapshots may overtake each other or vanish on the way without harm, so up to three are in flight at once
   and a tap is never lost, repeated or replayed late. Letting go, hiding the app, rotating, a call or a lost touch all
   end in the same place: release(). */
'use strict';
(function (root) {
  const V = 'epc/1', RING = 16, MIN_MS = 50, KEEP_MS = 400, PING_MS = 8000, FLIGHT = 3, EVENTS = 12, PREF = 'eyes.iris.v1';
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const enc = encodeURIComponent;
  const reducedMq = root.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // ---------------------------------------------------------------- the vocabulary: id -> name, glyph (24x24 strokes)
  const G = {
    hop: 'M5 19q7 3 14 0M12 15V4M7 9l5-5 5 5', float: 'M4 16q4-4 8 0t8 0M12 12V4M8 8l4-4 4 4',
    sling: 'M5 4v9M19 4v9M5 6q7 9 14 0M12 12v8M9 17l3 3 3-3', sling_cancel: 'M6 6l12 12M18 6L6 18', interact: 'M12 3a5 5 0 015 5v4M7 12V8a5 5 0 015-5M5 13q7 9 14 0M12 12v3',
    chirp: 'M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2', brake: 'M5 9q7 8 14 0M8 15q4 4 8 0', cam_recenter: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 100 6 3 3 0 000-6',
    frame: 'M12 2l8 5v7l-8 8-8-8V7zM12 8a4 4 0 100 8 4 4 0 000-8', attack: 'M4 20L18 6M14 4l6 6M4 14l6 6', special: 'M12 2l2.6 7.2L22 12l-7.4 2.8L12 22l-2.6-7.2L2 12l7.4-2.8z',
    guard: 'M12 2l8 3v6q0 8-8 11-8-3-8-11V5z', dodge: 'M3 8h11M6 12h9M3 16h11M16 6l6 6-6 6', lock: 'M12 2v5M12 17v5M2 12h5M17 12h5M12 11v2M6 6l2 2M18 6l-2 2M6 18l2-2M18 18l-2-2',
    ok: 'M4 12q8-9 16 0-8 9-16 0M12 10v4', back: 'M10 5l-6 7 6 7M4 12h16', up: 'M5 15l7-8 7 8', down: 'M5 9l7 8 7-8', left: 'M15 5l-8 7 8 7', right: 'M9 5l8 7-8 7',
    tabl: 'M14 6l-6 6 6 6M19 6v12', tabr: 'M10 6l6 6-6 6M5 6v12', place: 'M12 3v12M7 10l5 5 5-5M4 20h16', store: 'M4 9h16v11H4zM8 9V5h8v4M10 14h4', undo: 'M8 5L3 10l5 5M3 10h11a6 6 0 010 12h-3',
    rotl: 'M4 5v5h5M4.6 10A8 8 0 1112 20', rotr: 'M20 5v5h-5M19.4 10A8 8 0 1012 20', shutter: 'M3 7h4l2-3h6l2 3h4v13H3zM12 9a4 4 0 100 8 4 4 0 000-8', pose: 'M12 3a4 4 0 100 8 4 4 0 000-8M5 21q7-12 14 0', border: 'M4 4h16v16H4zM8 8h8v8H8z',
    spin: 'M12 4a8 8 0 108 8M20 4v6h-6', cuddle: 'M12 20C2 13 5 5 9 5q2 0 3 3 1-3 3-3c4 0 7 8-3 15z', skip: 'M5 5l7 7-7 7M13 5l7 7-7 7',
    pause: 'M8 5v14M16 5v14', inventory: 'M5 9h14l-1 11H6zM9 9q0-6 6-5 1 1 0 5', decorate: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', photo: 'M3 7h4l2-3h6l2 3h4v13H3zM12 9a4 4 0 100 8 4 4 0 000-8', go_home: 'M3 12l9-8 9 8M6 10v10h12V10', dismiss: 'M6 6l12 12M18 6L6 18',
    // 7.1: what the big button does right now. Drawn from the same strokes as the sign over the toy (play_paint.py)
    'do:kick': 'M20.6 9a4.6 4.6 0 11-9.2 0 4.6 4.6 0 019.2 0M3 19l6-4M4 13l4-1.5M9 21l3-4', 'do:grab': 'M5 11c0 11 14 11 14 0M5 11V6M19 11V6M12 3v10M9 10l3 3 3-3', 'do:drop': 'M5 11c0 11 14 11 14 0M5 11V6M19 11V6M12 3v10M9 10l3 3 3-3',
    'do:ride': 'M4 20l5-5M8 12c3-7 8-9 13-9 0 5-2 10-9 13zM17.1 8.5a1.6 1.6 0 11-3.2 0 1.6 1.6 0 013.2 0', 'do:boost': 'M4 20l5-5M8 12c3-7 8-9 13-9 0 5-2 10-9 13zM17.1 8.5a1.6 1.6 0 11-3.2 0 1.6 1.6 0 013.2 0', 'do:off': 'M12 3v11M7 10l5 5 5-5M4 20h16',
    'do:throw': 'M4 18q4-12 15-11M15 3l5 4-4 5M4 18l1 3', 'do:bat': 'M4 20L14 10M21 7a4 4 0 11-8 0 4 4 0 018 0M3 12l4-3', 'do:cast': 'M4 20l9-9M17 2v8M13 6h8M20 13v4M18 15h4', 'do:spell': 'M4 20l9-9M17 2v8M13 6h8M20 13v4M18 15h4',
    'do:lens': 'M20 12a8 8 0 11-16 0 8 8 0 0116 0M7.5 11c.5-3 2.5-4 4.5-4', 'do:call': 'M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2', 'do:ball': 'M12 4a8 8 0 100 16 8 8 0 000-16M12 8v8M8 12h8',
    toys: 'M4 10h16v10H4zM4 10q0-5 8-5t8 5M10 13h4v3h-4z', let: 'M3 12q9-10 18 0-9 10-18 0M12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5',
    glare: 'M3 12q9-10 18 0-9 10-18 0M12 9v6M9 12h6', blink: 'M3 11q9 8 18 0M6 15l-2 3M12 16v4M18 15l2 3', charge: 'M13 2L5 14h6l-1 8 9-13h-6z', beam: 'M3 12h18M6 8h12M6 16h12'
  };
  const NAME = {
    hop: 'Hop', sling: 'Sling', sling_cancel: 'Cancel', interact: 'Use', chirp: 'Chirp', brake: 'Brake', cam_recenter: 'Centre', frame: 'Frame',
    attack: 'Strike', special: 'Special', guard: 'Guard', dodge: 'Dodge', lock: 'Lock on', ok: 'Choose', back: 'Back', up: 'Up', down: 'Down', left: 'Left', right: 'Right',
    tabl: 'Previous tab', tabr: 'Next tab', place: 'Place', store: 'Put away', undo: 'Undo', rotl: 'Turn left', rotr: 'Turn right', shutter: 'Photo', pose: 'Pose', border: 'Border',
    action: 'Play', toys: 'Toys', let: 'Let play', 'toy:rocket': 'Pocket rocket', 'toy:spell': 'Spell catch',
    spin: 'Twirl', cuddle: 'Cuddle', skip: 'Skip', pause: 'Menu', inventory: 'Bag', decorate: 'Decorate', photo: 'Camera', go_home: 'Sanctuary',
    'go:iris': 'Behind the Iris', 'go:party': 'Eyes Party', 'go:duel': 'Eye Contact', 'go:desk': 'Back to the desktop', tidy: 'Tidy up',
    'mv:glare': 'Glare', 'mv:blink': 'Blink', 'mv:charge': 'Focus', 'mv:special': 'Special', 'mv:beam': 'Dream Beam', again: 'Rematch',
    'toy:ball': 'Energy ball', 'toy:bubble': 'Bubbles', 'toy:treasure': 'Little mystery', 'toy:portal': 'Peekaboo', 'toy:songstone': 'Song stones', 'toy:marble': 'Moon marble',
    'toy:top': 'Whirl top', 'toy:quill': 'Glow quill', 'toy:trinket': 'Treasures', 'toy:mushroom': 'Glowcap', 'toy:crystal': 'Crystal', 'toy:block': 'Energy block', 'toy:ring': 'Floating ring',
    'toy:chime': 'Chime', 'toy:seed': 'Light seed', 'toy:nest': 'Nest',
    'live:rocket': 'Rocket race', 'live:sword': 'Sword practice', 'live:duel': 'Magic duel', 'live:bubbles': 'Bubble ride', 'live:show': 'Playful portal', 'live:celebrate': 'Celebrate', 'live:invite': 'Invite everyone', 'live:visitor': 'Surprise visitor'
  };
  const EMO = { 'toy:ball': '◉', 'toy:rocket': '➚', 'toy:spell': '✧', 'toy:bubble': '◌', 'toy:treasure': '✦', 'toy:portal': '◈', 'toy:songstone': '♪', 'toy:marble': '●', 'toy:top': '✺', 'toy:quill': '✎', 'toy:trinket': '✶', 'toy:mushroom': '⌂', 'toy:crystal': '✧', 'toy:block': '▣',
    'toy:ring': '◎', 'toy:chime': '♧', 'toy:seed': '✦', 'toy:nest': '◡', 'live:rocket': '➚', 'live:sword': '⚔', 'live:duel': '✧', 'live:bubbles': '◯', 'live:show': '◎', 'live:celebrate': '♫', 'live:invite': '☺', 'live:visitor': '✺' };
  // Frame accents: FRAMES.md / frame_catalog.gd (accent, trim). Subtle: the creature stays itself, wearing something.
  const FRAMES = { vanguard: [[140, 204, 255], [245, 191, 92]], titan: [[255, 148, 107], [242, 171, 77]], wisp: [[230, 158, 255], [250, 209, 148]], strider: [[115, 242, 217], [245, 184, 89]] };

  /* Where each lens lives. Units are the short side of the usable screen; x from the right edge and y from the bottom
     for the right-hand cluster (R), from the left for L, from the top-right for T. Slot 'A' is always hop/confirm. */
  const SLOT = {
    land: { A: ['R', .19, .22, .125], B: ['R', .47, .17, .105], C: ['R', .2, .5, .088], D: ['R', .44, .42, .078], E: ['R', .7, .2, .078], F: ['R', .68, .42, .068], H: ['R', .2, .74, .066], G: ['L', .46, .56, .072],
            up: ['L', .27, .46, .08], down: ['L', .27, .12, .08], left: ['L', .1, .29, .08], right: ['L', .44, .29, .08] },
    port: { A: ['R', .17, .24, .115], B: ['R', .41, .16, .098], C: ['R', .17, .5, .084], D: ['R', .4, .4, .076], E: ['R', .17, .72, .07], F: ['R', .38, .62, .066], H: ['R', .58, .6, .06], G: ['L', .24, .53, .066],
            up: ['L', .24, .44, .075], down: ['L', .24, .14, .075], left: ['L', .09, .29, .075], right: ['L', .39, .29, .075] }
  };
  // 7.1 playing on the desktop: one big button that always means the thing in front of you, under the thumb at rest
  SLOT.landPlay = { A: ['R', .22, .26, .15], B: ['R', .53, .17, .098], C: ['R', .52, .41, .086], D: ['R', .2, .57, .078], E: ['R', .2, .77, .066], F: ['R', .42, .66, .06], G: ['R', .76, .14, .06] };
  SLOT.portPlay = { A: ['R', .21, .26, .145], B: ['R', .5, .13, .088], C: ['R', .5, .41, .076], D: ['R', .16, .53, .076], E: ['R', .16, .73, .068], F: ['R', .38, .63, .058], G: ['R', .6, .63, .058] };
  const PLAY = { action: 'A', hop: 'B', interact: 'C', chirp: 'D', toys: 'E', spin: 'F', cuddle: 'G' };
  const ASSIGN = {                    // form -> lens id -> slot
    companion: { hop: 'A', chirp: 'B', cuddle: 'C', spin: 'D' },
    adventure: { hop: 'A', sling: 'B', interact: 'C', chirp: 'D', brake: 'E', frame: 'F', cam_recenter: 'H' },
    frame: { hop: 'A', attack: 'B', dodge: 'C', special: 'D', guard: 'E', frame: 'F', lock: 'H', interact: 'G' },
    menu: { ok: 'A', back: 'B', up: 'up', down: 'down', left: 'left', right: 'right', tabr: 'C', tabl: 'D' },
    decorate: { place: 'A', store: 'B', rotr: 'C', rotl: 'D', undo: 'E', left: 'F', right: 'H' },
    photo: { shutter: 'A', back: 'B', pose: 'C', border: 'D', brake: 'E' },
    scene: { skip: 'A' }, wait: {}, duel: {}
  };
  const HOLDS = new Set(['action', 'interact', 'hop', 'sling', 'brake', 'guard', 'attack', 'up', 'down', 'left', 'right']);
  const LOOKERS = new Set(['hop', 'sling', 'attack', 'special', 'interact', 'guard', 'brake', 'dodge']);  // drag from these also looks
  const FEEL = { tap: 8, action: 10, interact: 8, hop: 9, sling: 6, launch: 30, attack: 12, special: [8, 20, 18], guard: 10, dodge: [6, 14, 6], form: [8, 34, 10], frame: [14, 40, 14, 40, 34], hit: 12, hurt: [30, 22, 44], parry: [6, 12, 34],
    ko: [40, 30, 40, 30, 80], arrive: [10, 50, 20], pop: 10, purr: [5, 24, 5, 24, 5, 24, 5, 24, 5], lost: [20, 60, 20], land: 16, find: [8, 30, 8, 30, 16], aim: 4 };

  const prefs = Object.assign({ sound: true, haptics: true, look: 1, calm: false }, (() => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch (e) { return {}; } })());
  const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {} };
  const calm = () => prefs.calm || reducedMq.matches;

  const S = {
    ch: null, sid: null, inv: null, live: false, open: false, ui: null, ctx: null, st: {}, dnN: 0, n: 0, boot: '', answered: null,
    move: [0, 0], look: [0, 0], held: new Set(), ev: [], evN: 0, dirty: false, flight: 0, sentAt: 0, timer: 0, lastOk: 0, fails: 0,
    visit: null, between: null, betweenT: 0, hadBye: false, lost: false, rtt: [], stats: { up: 0, dn: 0, errors: 0, events: 0, forms: [] }
  };

  // ================================================================ the link
  const isIris = (inv) => !!inv && typeof inv.key === 'string' && inv.key.startsWith('e1215');
  function visitId() { try { const a = root.EyesRoam.cached().away; return a ? (a.tid || a.device) : null; } catch (e) { return null; } }

  /** eyes-party.js hands over every change of the channel while an Iris link is on it. `ch`: {base(), session()} */
  function node(v, ch) {
    S.ch = ch;
    const inv = v && v.inv, fresh = isIris(inv) && inv.st !== 'end' && inv.exp > Date.now() - 30000;
    if (!fresh) { if (S.live) ended(); return; }
    if (S.sid !== inv.sid) {
      if (S.live) ended(true);
      S.sid = inv.sid; S.answered = null; S.n = Number(stored()) || 0; S.dnN = 0;
    }
    S.inv = inv;
    const a = v.ans, ok = a && a.sid === inv.sid ? a.ok : S.answered;
    if (ok == null) { S.answered = true; answer(); }          // your own Eye, your own computer: nothing to ask
    else if (ok && !S.live) begin();
    if (S.live) {
      const rows = Object.values(v.dn || {}).filter((r) => r && r.sid === S.sid && r.n > S.dnN).sort((x, y) => x.n - y.n);
      for (const r of rows) { S.dnN = r.n; S.stats.dn++; let m; try { m = JSON.parse(r.m); } catch (e) { continue; } if (m && m.v === V) receive(m); }
    }
  }
  async function write(path, body, opt) {
    const user = await S.ch.session();
    return fetch((await S.ch.base()) + '/' + path + '.json?print=silent&auth=' + enc(user.token), Object.assign({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, opt || {}));
  }
  async function answer() {
    const sid = S.sid;
    try {
      const r = await write('ans', { sid, ok: true, at: { '.sv': 'timestamp' } });
      if (!r.ok) throw new Error('answer ' + r.status);
      if (S.sid === sid && !S.live) begin();
    } catch (e) { if (S.sid === sid) { S.answered = null; } }
  }
  /** Who is holding this: what this controller can draw, and the Frame this Eye wears (earned in Behind the Iris, kept here). */
  let helloAt = 0;
  const hello = () => (helloAt = Date.now(), { t: 'hello', iris: 1, play: 1, inv: 1, rm: calm(), fr: (root.EyesFrames && EyesFrames.worn()) || '' });
  function begin() {
    S.live = true; S.lost = false; S.lastOk = Date.now(); S.fails = 0;
    reset();
    build();
    const visit = visitId();
    const first = visit && prefs.visit !== visit;
    if (first) { prefs.visit = visit; savePrefs(); }
    // a new visit, or the return half of a trip the owner is following, opens by itself; otherwise the pill waits
    openUi(first || S.open || !!S.between);
    endBetween();
    if (!S.ctx) apply({ form: 'wait', btn: [], acts: [], line: 'Finding ' + name() + '…' });
    message(hello());
    loop();
  }
  /** The link closed. If that is one step of a journey (to Eyes Party and back), keep the creature awake meanwhile. */
  function ended(quiet) {
    S.live = false; release(true); clearTimeout(S.timer); store(null);
    S.sid = null; S.inv = null;
    if (quiet) return;
    const next = S.ctx && S.ctx.next;
    if (S.open && next && away()) { between(next); return; }
    if (S.ui && away()) { between('desk'); return; }
    closeUi();
  }
  function between(next) {
    S.between = next;
    apply({ form: 'wait', btn: [], acts: [], next, line: next === 'party' ? 'The Party is opening…' : name() + ' is between places…' });
    clearTimeout(S.betweenT);
    S.betweenT = setTimeout(() => { S.between = null; if (!S.live) closeUi(); }, 45000);
  }
  function endBetween() { S.between = null; clearTimeout(S.betweenT); }
  /** Eyes Party asks: did the owner start this from here? Then it opens without a second question. */
  function expectsParty() { return S.between === 'party'; }
  function partyBegan() { endBetween(); S.partyOn = true; hideForParty(); }
  function partyEnded() { if (!S.partyOn) return; S.partyOn = false; if (away()) { build(); openUi(true); between('desk'); } }
  function away() { try { return !!root.EyesRoam.cached().away; } catch (e) { return false; } }

  const key = () => 'eyes.iris.n.' + S.sid;
  function stored() { try { return localStorage.getItem(key()); } catch (e) { return 0; } }
  function store(v) { try { if (v == null) localStorage.removeItem(key()); else localStorage.setItem(key(), String(v)); } catch (e) {} }

  function reset() {
    S.boot = Math.random().toString(36).slice(2, 8); S.ev = []; S.evN = 0; S.look = [0, 0]; S.move = [0, 0]; S.held.clear(); S.dirty = false; S.flight = 0;
  }
  function event(id, down) { S.evN += 1; S.ev.push({ row: [S.evN, id, down ? 1 : 0], ok: 0, at: performance.now() }); while (S.ev.length > EVENTS) S.ev.shift(); S.stats.events++; poke(); }
  function poke() { S.dirty = true; loop(); }
  const neutral = () => !S.move[0] && !S.move[1] && !S.held.size;

  /** Everything lets go at once. `silent`: the link is gone, there is nobody to tell. */
  function release(silent) {
    for (const p of [...pointers.keys()]) dropPointer(p, true);
    const had = !neutral(); S.drawer = false;
    S.move = [0, 0];
    for (const id of [...S.held]) { S.held.delete(id); if (!silent) event(id, false); }
    if (S.ui) for (const L of lenses.values()) L.el.classList.remove('held');
    if (had && !silent) poke();
    aim(false);
  }
  function loop() {
    clearTimeout(S.timer);
    if (!S.live || document.hidden) return;
    const now = performance.now(), since = now - S.sentAt, due = S.dirty ? MIN_MS : neutral() && !S.ev.length ? PING_MS : KEEP_MS;
    if (since >= due && S.flight < FLIGHT) pad();
    S.timer = setTimeout(loop, S.dirty ? Math.max(8, MIN_MS - (performance.now() - S.sentAt)) : Math.max(60, Math.min(KEEP_MS, due - (performance.now() - S.sentAt))));
  }
  function pad() {
    S.dirty = false;
    const round = (v) => Math.round(v * 1000) / 1000;
    const m = { v: V, t: 'pad', seq: seq(), b: S.boot, c: S.ctx ? S.ctx.rev || 0 : 0, m: S.move.map(round), l: S.look.map((v) => Math.round(v)), h: [...S.held], e: S.ev.map((e) => e.row) };
    let text = JSON.stringify(m);
    while (text.length > 590 && m.e.length) { m.e.shift(); text = JSON.stringify(m); }
    put(text, S.ev.slice());
  }
  let seqLast = 0;
  function seq() { seqLast = Math.max(seqLast + 1, Date.now() * 1000); return seqLast; }
  function message(m) { m.v = V; m.seq = seq(); put(JSON.stringify(m), []); }
  async function put(text, carried, opt) {
    const sid = S.sid, t0 = performance.now();
    S.n += 1; const n = S.n; store(n);
    S.sentAt = t0; S.flight++;
    // a request stuck in a tunnel must not keep the newer ones waiting: snapshots are cheap, freshness is not
    const cut = new AbortController(), cutT = setTimeout(() => cut.abort(), 1800);
    try {
      const r = await write('up/' + (n % RING), { sid, n, m: text, at: { '.sv': 'timestamp' } }, Object.assign({ signal: cut.signal }, opt));
      if (sid !== S.sid) return;
      if (r.ok) {
        const ms = performance.now() - t0;
        S.stats.up++; S.fails = 0; S.lastOk = Date.now(); S.rtt.push(Math.round(ms)); if (S.rtt.length > 120) S.rtt.shift();
        for (const e of carried) e.ok++;
        // an event travels in at least three delivered snapshots, so one that arrives late or not at all costs nothing
        S.ev = S.ev.filter((e) => e.ok < 3);
        if (S.ev.length) S.dirty = S.dirty || S.flight <= 1;
      } else {
        S.fails++; S.stats.errors++;
        if (r.status === 401 || r.status === 403) { S.n += RING * 4; S.dirty = true; if (S.fails > 6) S.lost = true; }
      }
    } catch (e) { S.fails++; S.stats.errors++; S.dirty = true; }
    finally { clearTimeout(cutT); if (sid === S.sid) { S.flight = Math.max(0, S.flight - 1); net(); loop(); } }
  }

  // ================================================================ what the computer says
  function receive(m) {
    S.lastOk = Date.now();
    if (m.t === 'ctx') { apply(m); return; }
    if (m.t === 'st') { meters(m.st || {}); return; }
    if (m.t === 'fx') fx(String(m.k || ''));
  }
  function apply(c) {
    const old = S.ctx, form = ASSIGN[c.form] ? c.form : 'wait';
    // a Frame earned in Behind the Iris is yours in Eye Contact too: remembered here once, never counted twice
    if (c.act === 'iris' && Array.isArray(c.fr) && root.EyesFrames) { const fresh = EyesFrames.learn(c.fr, 'behind-the-iris'); if (fresh.length && root.EyesSocial && EyesSocial.caption) EyesSocial.caption(fresh.map((id) => EyesFrames.INFO[id].name).join(' and ') + (fresh.length > 1 ? ' are' : ' is') + ' yours in Eye Contact too'); }
    S.ctx = Object.assign({ btn: [], acts: [], mv: false, cam: false, line: '', place: '', lab: {}, acc: '' }, c, { form });
    if (c.eye) S.eye = c.eye;
    if (c.hi && Date.now() - helloAt > 400) message(hello());      // ours was lost or overtaken on the way
    if (c.st) meters(c.st);
    if (!S.ui) return;
    const morph = !old || old.form !== form || old.acc !== S.ctx.acc;
    if (morph) {
      S.stats.forms.push(form); if (S.stats.forms.length > 40) S.stats.forms.shift();
      S.ui.root.dataset.form = form;
      if (old && S.open) { wave(form === 'frame' ? 1.4 : 1); feel(form === 'frame' || old.form === 'frame' ? 'frame' : 'form'); tone(form === 'frame' ? 'frame' : 'form'); }
    }
    arrange();
  }
  function fx(k) {
    feel(k); tone(k);
    const R = ui3.react;
    if (k === 'hurt') { R.squint = 1; R.shake = 1; pulse([255, 90, 100]); }
    else if (k === 'hit' || k === 'parry') { R.wide = .5; pulse(); if (k === 'parry') wave(.8); }
    else if (k === 'ko' || k === 'find' || k === 'arrive') { R.wide = 1; wave(1.2); motes(26); }
    else if (k === 'purr') { R.squint = .8; R.purr = 1; motes(10); }
    else if (k === 'pop') { R.wide = .4; motes(8); }
    else if (k === 'land') { R.bounce = 1; }
    wake();
  }
  function meters(st) {
    S.st = Object.assign({}, S.st, st);
    if (S.ui) drawDuel();
  }

  // ================================================================ the body: DOM lenses over a living canvas
  const lenses = new Map();              // slot -> {el, svg, label, id, x, y, r}
  const pointers = new Map();            // pointerId -> {kind:'stick'|'look'|'lens', ...}
  const ui3 = { react: { squint: 0, wide: 0, shake: 0, purr: 0, bounce: 0 }, waves: [], motes: [], gaze: [0, 0], W: 1, H: 1, sm: 1, stick: null, aim: 0, aiming: false, armour: 0, accent: null, t: 0 };

  function build() {
    if (S.ui) return;
    const U = {}, r = U.root = el('div', 'ir-root'); r.id = 'eyesIris'; r.hidden = true;
    r.setAttribute('role', 'application'); r.setAttribute('aria-label', 'Iris Controller');
    U.canvas = el('canvas', 'ir-canvas'); U.canvas.setAttribute('aria-hidden', 'true');
    U.field = el('div', 'ir-field');                         // steering and looking happen anywhere on this
    U.line = el('p', 'ir-line'); U.line.setAttribute('role', 'status'); U.line.setAttribute('aria-live', 'polite');
    U.keys = el('div', 'ir-keys');
    U.gates = el('div', 'ir-gates');
    U.tray = el('div', 'ir-tray');
    U.duel = el('div', 'ir-duel'); U.duel.hidden = true;
    U.inv = el('section', 'ir-inv'); U.inv.hidden = true; U.inv.setAttribute('role', 'region'); U.inv.setAttribute('aria-live', 'polite');
    const bar = U.bar = el('div', 'ir-bar');
    U.min = button('ir-chip ir-min', 'Put the controller aside', '⌄', () => openUi(false));
    U.who = el('div', 'ir-who'); U.name = el('b', '', name()); U.place = el('span', ''); U.who.append(U.name, U.place);
    U.net = el('span', 'ir-net'); U.net.setAttribute('role', 'status');
    U.acts = el('div', 'ir-acts');
    U.esc = button('ir-chip ir-esc', 'Ways out and settings', '', () => sheet(U.sheet.hidden)); U.esc.append(glyph('M12 4a8 8 0 100 16 8 8 0 000-16M12 9a3 3 0 100 6 3 3 0 000-6'));
    bar.append(U.min, U.who, U.net, U.acts, U.esc);
    U.sheet = el('div', 'ir-sheet'); U.sheet.hidden = true; U.sheet.setAttribute('role', 'dialog'); U.sheet.setAttribute('aria-label', 'Ways out and settings');
    r.append(U.canvas, U.field, U.gates, U.tray, U.duel, U.line, U.keys, U.inv, bar, U.sheet);
    U.pill = button('ir-pill', 'Open the Iris Controller', '', () => openUi(true)); U.pill.hidden = true;
    U.pillEye = el('canvas', ''); U.pillEye.width = U.pillEye.height = 72; U.pillText = el('span', '', ''); U.pill.append(U.pillEye, U.pillText);
    document.body.append(r, U.pill);
    S.ui = U;
    tint();
    const f = U.field;
    f.addEventListener('pointerdown', fieldDown); f.addEventListener('pointermove', moved); f.addEventListener('pointerup', lifted); f.addEventListener('pointercancel', lifted); f.addEventListener('lostpointercapture', lifted);
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    size();
  }
  function button(cls, label, text, fn) { const b = el('button', cls, text); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', () => { feel('tap'); fn(); }); return b; }
  function glyph(d) { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; }
  function name() { try { return S.eye || (S.inv && S.inv.n) || root.HavenDNA.dna().name || 'Your Eye'; } catch (e) { return 'Your Eye'; } }
  function rgb() {
    try {
      let skin = 'original'; try { skin = JSON.parse(localStorage.getItem('haven.skin.material.v1')) || skin; } catch (e) {}
      const K = { ember: [255, 140, 72], frost: [170, 220, 255], nebula: [186, 130, 255], gloop: [104, 236, 212] }[skin];
      if (K) return K;
      // the glass is made of the same light as the iris; a dark iris still has to glow against the night
      const d = root.HavenDNA.dna(); let c = Array.isArray(d.accent) ? d.accent.slice(0, 3).map(Number) : root.HavenDNA.mapColor(111, 193, 202, d);
      const top = Math.max(...c, 1), k = top < 205 ? 205 / top : 1; c = c.map((v) => Math.min(255, v * k));
      return c.map((v) => v + (Math.max(...c) - v) * .12);
    } catch (e) { return [111, 193, 202]; }
  }
  function tint() {
    const c = rgb(), lift = (k) => c.map((x) => Math.round(mix(x, 255, k))).join(' ');
    ui3.rgb = c; ui3.fibres = null;
    const st = S.ui.root.style; st.setProperty('--iris', c.map(Math.round).join(' ')); st.setProperty('--iris-hi', lift(.45));
    S.ui.pill.style.setProperty('--iris', c.map(Math.round).join(' '));
  }

  function size() {
    if (!S.ui) return;
    const r = S.ui.root, b = r.getBoundingClientRect(), d = Math.min(2, root.devicePixelRatio || 1), cs = getComputedStyle(r);
    ui3.W = b.width || innerWidth; ui3.H = b.height || innerHeight;
    ui3.safe = ['--st', '--sr', '--sb', '--sl'].map((k) => parseFloat(cs.getPropertyValue(k)) || 0);
    ui3.port = ui3.H > ui3.W; ui3.sm = Math.min(ui3.W, ui3.H * (ui3.port ? .75 : 1));
    S.ui.canvas.width = Math.round(ui3.W * d); S.ui.canvas.height = Math.round(ui3.H * d); ui3.d = d; ui3.fibres = null;
    r.dataset.orient = ui3.port ? 'port' : 'land';
    arrange();
  }
  const plays = (c) => !!c && c.form === 'companion' && c.btn.includes('action');
  /** The toy wheel. While it is open the Eye waits for your choice, however long you take. */
  function drawer(on) {
    on = !!on && plays(S.ctx); if (on === !!S.drawer) return; S.drawer = on;
    if (on) S.held.add('toys'); else S.held.delete('toys');
    event('toys', on); if (S.ui) { const L = lenses.get('E'); if (L && L.id === 'toys') { L.el.classList.toggle('held', on); L.el.setAttribute('aria-expanded', String(on)); } arrange(); }
  }
  /** Put every lens where this form wants it. Lenses are slots: one that changes meaning blinks shut and opens anew. */
  function arrange() {
    const U = S.ui, c = S.ctx; if (!U || !c) return;
    const playing = plays(c), table = SLOT[(ui3.port ? 'port' : 'land') + (playing ? 'Play' : '')], map = playing ? PLAY : ASSIGN[c.form] || {}, k = Math.min(ui3.sm, 620), [st, sr, sb, sl] = ui3.safe || [0, 0, 0, 0];
    const want = new Map();
    for (const id of c.btn) if (map[id]) want.set(map[id], id);
    if (ui3.aiming && c.form === 'adventure') want.set('C', 'sling_cancel');
    for (const [slot, L] of lenses) if (!want.has(slot)) { drop(L); lenses.delete(slot); }
    for (const [slot, id] of want) {
      const [side, dx, dy, rad] = table[slot];
      const x = side === 'L' ? sl + dx * k + (ui3.port ? 0 : 14) : ui3.W - sr - dx * k - (ui3.port ? 0 : 10), y = ui3.H - sb - dy * k - (c.form === 'companion' && ui3.port ? 8 : 0), r = Math.max(27, rad * k);
      let L = lenses.get(slot);
      if (!L) { L = lens(slot); lenses.set(slot, L); L.fresh = true; }
      L.x = x; L.y = y; L.r = r;
      L.el.style.transform = 'translate(' + (x - r).toFixed(1) + 'px,' + (y - r).toFixed(1) + 'px)';
      L.el.style.width = L.el.style.height = (r * 2).toFixed(1) + 'px';
      wear(L, id);
    }
    // the steering iris: fixed home for the thumb, though it also wakes wherever the thumb lands
    ui3.home = c.mv ? { x: sl + k * (ui3.port ? .25 : .27) + (ui3.port ? 0 : 14), y: ui3.H - sb - k * .29, r: k * (ui3.port ? .17 : .18) } : null;
    if (!c.mv) for (const [id, p] of pointers) if (p.kind === 'stick') dropPointer(id, true);
    if (!c.cam) for (const [id, p] of pointers) if (p.kind === 'look') dropPointer(id, true);
    for (const id of [...S.held]) if (!c.btn.includes(id)) S.held.delete(id);
    U.place.textContent = c.place || '';
    U.name.textContent = name();
    if (U.line.textContent !== (c.line || '')) U.line.textContent = c.line || '';
    U.pillText.textContent = c.form === 'companion' ? 'Play with ' + name() : c.form === 'duel' ? 'Back to the battle' : 'Back to the adventure';
    if (S.drawer && !playing) { S.drawer = false; S.held.delete('toys'); }
    U.root.classList.toggle('ir-play', playing); U.root.classList.toggle('ir-drawer', !!S.drawer);
    chips(); gates(); tray(); drawDuel(); invite(); net();
    ui3.accent = FRAMES[c.acc] || null;
    U.root.dataset.acc = c.form === 'frame' ? c.acc || '' : '';
    wake();
  }
  function lens(slot) {
    const b = el('button', 'ir-lens'); b.type = 'button'; b.dataset.slot = slot;
    const L = { el: b, slot, id: null, svg: null, label: el('span', 'ir-lab') };
    b.append(el('i', 'ir-ring'), el('i', 'ir-lid up'), el('i', 'ir-lid lo'), L.label);
    b.addEventListener('pointerdown', (e) => lensDown(e, L)); b.addEventListener('pointermove', moved); b.addEventListener('pointerup', lifted); b.addEventListener('pointercancel', lifted); b.addEventListener('lostpointercapture', lifted);
    // keyboards and switch access press with a click that no pointer preceded
    b.addEventListener('click', (e) => { if (e.detail === 0 && L.id && performance.now() - (L.touched || -1e9) > 900) { press(L, true); setTimeout(() => press(L, false), 60); } });
    S.ui.keys.append(b);
    return L;
  }
  function wear(L, id) {
    const lab = (S.ctx.lab && S.ctx.lab[id]) || NAME[id] || id;
    const ico = (S.ctx.ico && S.ctx.ico[id] && G['do:' + S.ctx.ico[id]]) || G[id] || G.ok;
    if (L.id === id && L.lab === lab && L.ico === ico) return;
    const same = L.id === id;
    if (L.id && !same && S.held.has(L.id)) { S.held.delete(L.id); event(L.id, false); L.el.classList.remove('held'); }
    L.id = id; L.lab = lab; L.ico = ico;
    const put = () => {
      if (L.id !== id) return;
      if (L.svg) L.svg.remove();
      L.svg = glyph(L.ico); L.el.insertBefore(L.svg, L.label); L.label.textContent = L.lab; L.el.setAttribute('aria-label', L.lab); L.el.dataset.id = id;      // L.lab: the newest label, even if it changed mid-blink
    };
    if (L.fresh || same || calm()) { L.fresh = false; put(); if (!calm()) { L.el.classList.add('born'); setTimeout(() => L.el.classList.remove('born'), 420); } return; }
    L.el.classList.add('blink'); setTimeout(put, 110); setTimeout(() => L.el.classList.remove('blink'), 170);
  }
  function drop(L) {
    if (L.id && S.held.has(L.id)) { S.held.delete(L.id); event(L.id, false); }
    for (const [id, p] of pointers) if (p.L === L) pointers.delete(id);
    L.id = null; L.el.classList.add('gone'); setTimeout(() => L.el.remove(), calm() ? 0 : 240);
  }

  // ---------------------------------------------------------------- thumbs
  function grab(e) { try { e.target.setPointerCapture(e.pointerId); } catch (err) {} if (e.cancelable) e.preventDefault(); audio(); }
  function at(e) { const b = S.ui.root.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  function fieldDown(e) {
    const c = S.ctx; if (!c || !S.open) return;
    if (!S.ui.sheet.hidden) { sheet(false); return; }
    grab(e);
    const [x, y] = at(e), left = x < ui3.W * (ui3.port ? .56 : .46) && y > ui3.H * (ui3.port ? .55 : .3);
    if (c.mv && left && ![...pointers.values()].some((p) => p.kind === 'stick')) {
      const h = ui3.home, near = Math.hypot(x - h.x, y - h.y) < h.r * 1.5;       // near home: steer at once. Elsewhere: wake there
      pointers.set(e.pointerId, { kind: 'stick', ox: near ? h.x : x, oy: near ? h.y : y, r: h.r, x, y });
      steer(pointers.get(e.pointerId)); feel('tap');
    } else if (c.cam) pointers.set(e.pointerId, { kind: 'look', x, y });
    else if (c.form === 'companion' || c.form === 'wait') { ui3.react.wide = .5; ui3.poke = [x, y]; wake(); }
  }
  function moved(e) {
    const p = pointers.get(e.pointerId); if (!p) return;
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null, last = list && list.length ? list[list.length - 1] : e, [x, y] = at(last);
    if (p.kind === 'stick') { p.x = x; p.y = y; steer(p); return; }
    const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
    if (p.kind === 'look' || (S.ctx.cam && LOOKERS.has(p.L.id))) {
      p.slop = (p.slop || 0) + Math.hypot(dx, dy);
      if (p.kind === 'lens' && p.slop < 9) return;                              // a tap that wobbles is still a tap
      const g = 2.1 * prefs.look * 400 / Math.max(300, ui3.sm); S.look[0] += dx * g; S.look[1] += dy * g; ui3.gaze = [clamp(ui3.gaze[0] + dx * .012, -1, 1), clamp(ui3.gaze[1] + dy * .012, -1, 1)];
      poke(); wake();
    }
    if (p.kind === 'lens' && p.L.id === 'sling') {
      const X = lenses.get('C'), over = X && X.id === 'sling_cancel' && Math.hypot(x - X.x, y - X.y) < X.r * 1.35;
      if (over !== p.over) { p.over = over; X && X.el.classList.toggle('held', !!over); feel('aim'); }
    }
  }
  function steer(p) {
    let x = (p.x - p.ox) / p.r, y = (p.y - p.oy) / p.r; const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; if (l > 1.5) { p.ox = p.x - x * p.r * 1.5; p.oy = p.y - y * p.r * 1.5; } }   // the iris follows a long drag
    const z = Math.min(1, l), k = z < .12 ? 0 : (z - .12) / .88 / (z || 1);
    S.move = [x * (l > 1 ? 1 : k), -y * (l > 1 ? 1 : k)]; ui3.stick = p; poke(); wake();
  }
  function lensDown(e, L) {
    if (!L.id || !S.open) return;
    L.touched = performance.now();
    grab(e); const [x, y] = at(e);
    pointers.set(e.pointerId, { kind: 'lens', L, x, y });
    press(L, true);
  }
  function press(L, down) {
    const id = L.id; if (!id) return;
    if (id === 'toys') { if (down) { feel('tap'); tone('tap'); drawer(!S.drawer); } return; }
    if (down) {
      L.el.classList.add('held'); S.held.add(id); event(id, true); feel(id in FEEL ? id : 'tap'); tone(id);
      if (id === 'sling') aim(true); if (id === 'hop') ui3.react.bounce = 1; if (id === 'frame') ui3.react.wide = 1;
    } else {
      L.el.classList.remove('held'); if (!S.held.has(id)) return;
      S.held.delete(id); event(id, false);
      if (id === 'sling') { feel('launch'); tone('launch'); aim(false); }
    }
    wake();
  }
  function lifted(e) { const q = pointers.get(e.pointerId); if (q && q.L) q.L.touched = performance.now(); dropPointer(e.pointerId, e.type === 'pointercancel' || e.type === 'lostpointercapture'); }
  function dropPointer(id, cut) {
    const p = pointers.get(id); if (!p) return; pointers.delete(id);
    if (p.kind === 'stick') { S.move = [0, 0]; ui3.stick = null; poke(); }
    if (p.kind === 'lens') {
      if (p.L.id === 'sling' && (p.over || cut)) {                              // slid onto ✕, or the touch was taken away: never a launch
        const X = lenses.get('C'); event('sling_cancel', true); event('sling_cancel', false); if (X) X.el.classList.remove('held');
        S.held.delete('sling'); event('sling', false); p.L.el.classList.remove('held'); aim(false); tone('cancel');
      } else press(p.L, false);
    }
    wake();
  }
  function aim(on) { if (ui3.aiming === on) return; ui3.aiming = on; ui3.aimT = performance.now(); if (S.ui && S.ctx) arrange(); }
  function tap(id) { event('@' + id, true); feel('tap'); tone('tap'); }

  // ---------------------------------------------------------------- small doors: chips, gates, the tray
  const TOP = ['let', 'pause', 'inventory', 'decorate', 'photo', 'go_home'];
  function chips() {
    const c = S.ctx, want = TOP.filter((id) => c.acts.includes(id)), box = S.ui.acts, lab = (id) => (c.lab && c.lab[id]) || NAME[id], sig = want.map((id) => id + lab(id)).join();
    if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.replaceChildren();
    for (const id of want) { const b = button('ir-chip', lab(id), '', () => tap(id)); b.append(glyph(lab(id) === 'Done' ? G.sling_cancel : G[id])); b.title = lab(id); box.append(b); }
  }
  const GATE = { 'go:iris': ['Behind the Iris', 'A world to explore'], 'go:party': ['Eyes Party', 'Boards and games'], 'go:duel': ['Eye Contact', 'Stare someone down'] };
  function gates() {
    const c = S.ctx, want = c.form === 'companion' ? Object.keys(GATE).filter((id) => c.acts.includes(id)) : [], box = S.ui.gates, sig = want.join();
    box.hidden = !want.length; if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.replaceChildren();
    for (const id of want) {
      const b = button('ir-gate', GATE[id][0] + '. ' + GATE[id][1], '', () => { tap(id); b.classList.add('going'); ui3.react.wide = 1; wave(1.2); }); b.dataset.go = id.slice(3);
      const eye = el('i', 'ir-aperture'); for (let i = 0; i < 7; i++) eye.append(el('i')); b.append(eye, el('b', '', GATE[id][0]), el('span', '', GATE[id][1])); box.append(b);
    }
  }
  function tray() {
    const c = S.ctx, box = S.ui.tray, want = c.form === 'companion' ? c.acts.filter((id) => /^(toy|live):/.test(id) || id === 'tidy') : [], sig = want.join();
    box.hidden = !want.length; if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.replaceChildren();
    const row = (title, ids) => { if (!ids.length) return; const r = el('div', 'ir-row'); r.append(el('h3', '', title)); const s = el('div', 'ir-scroll');
      for (const id of ids) { const b = button('ir-toy', NAME[id] || id, '', () => { tap(id); if (S.drawer && id.startsWith('toy:')) setTimeout(() => drawer(false), 180); b.classList.remove('popped'); void b.offsetWidth; b.classList.add('popped'); motes(8); }); b.append(el('i', '', EMO[id] || '✦'), el('span', '', NAME[id] || id)); s.append(b); } r.append(s); box.append(r); };
    row('Toy Box', want.filter((x) => x.startsWith('toy:')).concat(want.includes('tidy') ? ['tidy'] : []));
    row('Play together', want.filter((x) => x.startsWith('live:')));
  }
  function drawDuel() {
    const U = S.ui, c = S.ctx, on = c && c.form === 'duel', s = S.st; U.duel.hidden = !on; if (!on) { U.duel.dataset.sig = ''; return; }
    const moves = c.acts.filter((a) => a.startsWith('mv:') || a === 'again'), sig = moves.join() + JSON.stringify([s, c.mvs, c.duel]) + c.place;
    if (U.duel.dataset.sig === sig) return; U.duel.dataset.sig = sig; U.duel.replaceChildren();
    if (c.mvs) return drawFight(moves);
    const side = (who, hp, ch, cls) => { const d = el('div', 'ir-side ' + cls), bar = el('div', 'ir-hp'), f = el('i'); f.style.width = clamp((hp || 0) / 90) * 100 + '%'; bar.append(f); const p = el('div', 'ir-pips'); for (let i = 0; i < 4; i++) p.append(el('i', i < (ch || 0) ? 'on' : '')); d.append(el('b', '', who), bar, p); d.setAttribute('aria-label', who + ', ' + (hp || 0) + ' light, ' + (ch || 0) + ' focus'); return d; };
    const head = el('div', 'ir-sides'); head.append(side(name(), s.hp, s.c, 'me'), side(c.place || 'Rival', s.fhp, s.fc, 'foe'));
    const say = s.over ? (s.over === 'a' ? name() + ' wins!' : s.over === 'b' ? (c.place || 'Rival') + ' wins. Good stare.' : 'A perfect draw.') : moves.length ? 'Turn ' + (s.r || 1) + ' · choose' : 'Watch them go…';
    const box = el('div', 'ir-moves');
    for (const a of moves) { const b = button('ir-move', (c.lab && c.lab[a.slice(3)]) || NAME[a], '', () => { tap(a); for (const x of box.children) x.disabled = true; }); b.dataset.move = a; b.append(glyph(G[a.slice(3)] || G.rotr), el('span', '', (c.lab && c.lab[a.slice(3)]) || NAME[a])); box.append(b); }
    U.duel.append(head, el('p', 'ir-say', say), box);
  }
  /** 7.1 · Eye Contact on the big screen: these are your private controls. The show is over there; what you choose stays here
      until both Eyes have chosen. The computer names every move (its rules are this app's own). */
  let pickT = 0, chose = null;
  function drawFight(moves) {
    const U = S.ui, c = S.ctx, s = S.st, d = c.duel || {}, foe = c.place || 'Rival', mine = name();
    const side = (who, hp, ch, cls) => { const e = el('div', 'ir-side ' + cls), bar = el('div', 'ir-hp'), f = el('i'); f.style.width = clamp((hp || 0) / 90) * 100 + '%'; bar.append(f); const p = el('div', 'ir-pips'); for (let i = 0; i < 4; i++) p.append(el('i', i < (ch || 0) ? 'on' : '')); e.append(el('b', '', who), bar, p); e.setAttribute('aria-label', who + ', ' + (hp || 0) + ' light, ' + (ch || 0) + ' charge'); return e; };
    const head = el('div', 'ir-sides'); head.append(side(mine, s.hp, s.c, 'me'), side(foe, s.fhp, s.fc, 'foe'));
    const pick = s.phase === 'pick' && !d.me, key = s.r + ':' + s.phase + ':' + d.me; if (!pick) { if (s.phase !== 'pick') chose = null; } else if (U.duel.dataset.pick !== key) { pickT = Date.now(); feel('press'); } U.duel.dataset.pick = key;
    const late = s.r >= 8 ? ' · ×1.5' : '', turn = 'Turn ' + (s.r || 1) + late;
    const why = { home: 'Somebody was called home.', lost: 'A controller was away too long.', quiet: 'Nobody chose for a while.' }[s.why];
    const line = s.over ? (s.over === 'a' ? mine + ' wins!' : s.over === 'b' ? foe + ' wins. Good stare.' : s.over === 'draw' ? 'A perfect draw.' : 'No winner this time.' + (why ? ' ' + why : ''))
      : d.wait === 'ctl' ? 'Waiting for ' + foe + '’s controller…' : s.phase === 'play' ? 'Look up!' : s.phase === 'intro' || s.phase === 'ready' || s.phase === 'opening' ? 'Eye Contact · look at the big screen'
        : d.beam ? mine + ' is waking up… ' + d.beam + ' fires this turn.' : d.me ? (chose ? chose + '. Locked in.' : 'Locked in.') + (d.them ? '' : ' Waiting for ' + foe + '…') : turn + (d.them ? ' · ' + foe + ' has chosen' : ' · choose');
    const say = el('p', 'ir-say', d.wait === 'again' ? 'Waiting for ' + foe + ' to say yes…' : line); say.setAttribute('role', 'status');
    U.duel.append(head, say);
    const box = el('div', 'ir-moves ir-fight'), send = (a, l) => () => { chose = l; tap(a); for (const x of box.querySelectorAll('button')) x.disabled = true; };
    if (s.over) {
      if (moves.includes('again')) { const b = button('ir-door warm', 'Again', 'Again', send('again', '')); b.dataset.move = 'again'; box.append(b); }
      box.append(button('ir-door ghost', 'Back to the desktop', 'Back to the desktop', () => tap('go:desk')));
    } else if (pick && !d.beam) {
      if (d.t) { const t = el('div', 'ir-time'), i = el('i'); t.setAttribute('aria-hidden', 'true'); i.style.animationDuration = d.t + 's'; i.style.animationDelay = -(Date.now() - pickT) / 1000 + 's'; t.append(i); box.append(t); }
      if (d.worn) { const I = root.EyesFrames && EyesFrames.INFO[d.worn]; box.append(el('p', 'ir-worn', (I ? I.name : 'Your Frame') + ' · ' + s.ft + (s.ft === 1 ? ' turn left' : ' turns left'))); }
      for (const [m, l, h, ok, id] of [...c.mvs].sort((a, b) => (b[0] === 'frame') - (a[0] === 'frame'))) {
        const b = button('ir-move', l + ': ' + h, '', send('mv:' + m, l)); b.dataset.move = 'mv:' + m; b.disabled = !ok; if (id) b.dataset.frame = id;
        b.append(glyph(G[m] || (m === 'frame' ? G.rotr : G.charge)), el('span', '', (m === 'frame' && ok ? 'Become ' : '') + l), el('small', '', h)); box.append(b);
      }
    }
    U.duel.append(box);
  }
  /** Whoever asks hosts this round. The card lies over whatever you are doing and never takes the controls away. */
  const GAME = { party: 'Eyes Party', iris: 'Behind the Iris', duel: 'Eye Contact' };
  const IS = { host: ['★', 'hosting'], yes: ['✓', 'ready'], ask: ['…', 'asked'], no: ['–', 'not now'], late: ['–', 'later'], cpu: ['✓', 'CPU friend'] };
  function invite() {
    const U = S.ui, c = S.ctx, i = c.inv, box = U.inv, on = !!i && i.me !== 'out', sig = on ? JSON.stringify([i, c.acts.filter((a) => a.startsWith('inv:'))]) : '';
    U.root.classList.toggle('ir-invited', on); U.pill.classList.toggle('call', on && (i.me === 'ask' || i.me === 'failed'));
    if (on) U.pillText.textContent = i.me === 'ask' ? (i.by || 'Someone') + ' invites you' : i.me === 'failed' ? 'That didn’t open' : 'Your ' + GAME[i.act] + ' round';
    box.hidden = !on; if (box.dataset.sig === sig) return;
    const fresh = on && box.dataset.round !== i.n + i.me; box.dataset.sig = sig; box.dataset.round = on ? i.n + i.me : '';
    box.replaceChildren(); if (!on) return;
    box.dataset.me = i.me; box.dataset.act = i.act;
    const can = (w) => c.acts.find((a) => a === 'inv:' + i.n + ':' + w), game = GAME[i.act] || 'a game', by = i.by || 'Someone';
    const title = { host: 'Your round of ' + game, ask: i.act === 'iris' ? by + ' is going ' + game : by + ' wants to play ' + game, in: 'You’re in', failed: 'That didn’t work' }[i.me];
    box.append(el('h2', '', i.me === 'host' && i.act === 'iris' ? 'Behind the Iris together' : title));
    if (i.me !== 'failed') {
      const who = el('ul', 'ir-ppl');
      for (const [n, is] of i.ppl || []) { const m = IS[is] || IS.ask, li = el('li', '', n); li.dataset.is = is; const b = el('i', '', m[0]); b.setAttribute('aria-hidden', 'true'); li.prepend(b); li.append(el('span', '', is === 'cpu' && n === 'CPU friend' ? 'ready' : m[1])); who.append(li); }
      box.append(who);
    }
    const say = i.line || (i.me === 'in' ? 'Waiting for ' + by + ' to start.' : i.save ? 'Your place is saved, and you come back to it afterwards.' : '');
    if (say) box.append(el('p', '', say));
    const row = el('div', 'ir-inv-acts'), put = (w, label, cls) => { const id = can(w); if (id) row.append(button('ir-door ' + (cls || ''), label, label, () => { tap(id); for (const b of row.children) b.disabled = true; setTimeout(() => { for (const b of row.children) b.disabled = false; }, 1500); })); };
    for (const [w, v] of i.opt || []) if (can(w)) put(w, ({ riv: 'Against ', lvl: 'Level ', frm: 'Wearing ' }[w] || '') + v, 'opt');
    put('go', 'Start', 'warm'); put('yes', i.save ? 'Save and go' : i.act === 'iris' ? 'Come along' : 'Join', 'warm'); put('retry', 'Try again', 'warm');
    put('add', 'Add a CPU'); put('less', 'One CPU less'); put('no', i.me === 'in' ? 'Changed my mind' : i.save ? 'Keep exploring' : 'Not now', 'ghost'); put('home', 'Go back', 'ghost'); put('cancel', 'Call it off', 'ghost');
    box.append(row);
    if (fresh) { box.classList.remove('rise'); void box.offsetWidth; if (!calm()) box.classList.add('rise'); if (i.me === 'ask' || i.me === 'failed') { feel('find'); tone('find'); } }
  }
  function sheet(on) {
    const U = S.ui, box = U.sheet; box.hidden = !on; U.root.classList.toggle('sheeted', !!on); if (!on) return;
    release(); box.replaceChildren();
    const row = (id, label, fn, cls) => { const b = button('ir-door ' + (cls || ''), label, label, () => { sheet(false); fn(); }); box.append(b); return b; };
    const c = S.ctx || { acts: [] };
    if (c.form !== 'companion' && c.acts.includes('go:desk')) row('desk', c.form === 'duel' && !S.st.over ? 'Bow out of this stare' : 'Bring ' + name() + ' back to the desktop', () => tap('go:desk'));
    if (c.form !== 'companion' && c.acts.includes('go:party')) row('party', 'Go to Eyes Party', () => tap('go:party'));
    if (c.form !== 'companion' && c.acts.includes('go:duel')) row('duel', 'Eye Contact on the big screen', () => tap('go:duel'));
    row('home', 'Call ' + name() + ' home to this phone', recall, 'warm');
    const set = el('div', 'ir-set');
    const tog = (label, k) => { const b = button('ir-tog', label, label, () => { prefs[k] = !prefs[k]; savePrefs(); b.setAttribute('aria-pressed', String(!!prefs[k])); if (k === 'calm') wake(); }); b.setAttribute('aria-pressed', String(!!prefs[k])); set.append(b); };
    tog('Sounds', 'sound'); if (navigator.vibrate) tog('Haptics', 'haptics'); tog('Gentle motion', 'calm');
    const look = el('label', 'ir-look', 'Look speed'), inp = el('input'); inp.type = 'range'; inp.min = .4; inp.max = 2.2; inp.step = .1; inp.value = prefs.look; inp.addEventListener('input', () => { prefs.look = Number(inp.value) || 1; savePrefs(); }); look.append(inp); set.append(look);
    const q = el('p', 'ir-quality', quality()); box.append(set, q);
    row('close', 'Keep playing', () => {}, 'ghost');
  }
  async function recall() {
    release(); apply({ form: 'wait', btn: [], acts: [], line: 'Calling ' + name() + ' home…' });
    try {
      if (root.EyesSlingshot && EyesSlingshot._recall) await EyesSlingshot._recall(); else await root.EyesRoam.recall(() => {}, null);
    } catch (e) {}
    if (!away()) { closeUi(); return; }
    if (S.ui && S.live) { S.ui.line.textContent = name() + ' didn’t hear that. Try again in a moment.'; message(hello()); }
  }
  function back() {                      // Android's back: close the sheet, else leave a menu, else open the ways out
    if (!S.open || !S.ui) return false;
    if (!S.ui.sheet.hidden) sheet(false);
    else if (S.ctx && S.ctx.btn.includes('back')) { event('back', true); event('back', false); }
    else if (S.ctx && S.ctx.form === 'companion') openUi(false);
    else sheet(true);
    return true;
  }

  // ---------------------------------------------------------------- open, aside, gone
  function openUi(on) {
    const U = S.ui; if (!U) return;
    S.open = !!on; U.root.hidden = !on; U.pill.hidden = on || !(S.live || S.between);
    document.documentElement.classList.toggle('eyes-iris-open', !!on);
    if (on) { size(); wake(); } else { sheet(false); release(); wake(); }
  }
  function hideForParty() { const U = S.ui; if (!U) return; S.open = false; U.root.hidden = true; U.pill.hidden = true; document.documentElement.classList.remove('eyes-iris-open'); }
  function closeUi() {
    if (!S.ui) return;
    release(true); S.open = false; S.ui.root.remove(); S.ui.pill.remove(); S.ui = null; lenses.clear(); pointers.clear(); S.ctx = null; S.st = {}; endBetween();
    document.documentElement.classList.remove('eyes-iris-open');
  }
  function quality() {
    if (!S.live) return 'Not connected';
    const r = S.rtt.slice().sort((a, b) => a - b), m = r.length ? r[r.length >> 1] : null;
    return m == null ? 'Connected' : 'Connected · about ' + m + ' ms to answer';
  }
  function net() {
    if (!S.ui) return;
    const ok = S.live && Date.now() - S.lastOk < 20000 && S.fails < 3, r = S.rtt.slice(-12).sort((a, b) => a - b), slow = ok && r.length > 5 && r[r.length >> 1] > 600;
    const t = ok ? (slow ? 'Slow' : '') : S.live ? 'Reconnecting…' : S.between ? 'Travelling…' : 'Waiting…';
    if (S.ui.net.textContent !== t) S.ui.net.textContent = t;
    S.ui.net.dataset.q = ok ? (slow ? 'slow' : 'ok') : 'off';
    if (!ok && S.live && !S.wasOff) { S.wasOff = true; feel('lost'); } if (ok) S.wasOff = false;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      release();
      if (S.live) { S.hadBye = true; const m = { v: V, t: 'bye', seq: seq() }; put(JSON.stringify(m), [], { keepalive: true }); }
      clearTimeout(S.timer); if (ac && ac.state === 'running') ac.suspend().catch(() => {});
    } else if (S.live) { reset(); message(hello()); size(); loop(); wake(); }
  });
  root.addEventListener('blur', () => release());
  root.addEventListener('resize', () => { if (S.ui) { release(); size(); } });
  setInterval(() => { if (S.ui && !document.hidden) { net(); if (!away() && !S.partyOn) { S.live = false; closeUi(); } } }, 2000);

  // ================================================================ feeling and sound
  function feel(k) { if (!prefs.haptics || !S.open || !navigator.vibrate) return; const p = FEEL[k]; if (p) try { navigator.vibrate(p); } catch (e) {} }
  let ac = null, out = null;
  function audio() {
    if (!prefs.sound) return null;
    try { if (!ac) { const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null; ac = new AC({ latencyHint: 'interactive' }); out = ac.createGain(); out.gain.value = .16; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch (e) { return null; }
    return ac;
  }
  // a small wet glassy voice, tuned to this Eye (the same seed the companion tunes its voice from)
  function note(f0, f1, dur, type, vol, at) {
    const t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .03);
  }
  function tone(k) {
    if (!prefs.sound || !S.open || !ac || ac.state !== 'running') return;
    let b = 330; try { b = 250 + (root.HavenDNA.dna().seed % 11) * 22; } catch (e) {}
    const T = {
      tap: () => note(b * 2, b * 2.4, .06, 'sine', .5), hop: () => note(b, b * 2.2, .13, 'sine', .7), chirp: () => { note(b * 2, b * 3, .09, 'triangle', .8); note(b * 2.6, b * 2, .12, 'triangle', .7, .1); },
      action: () => note(b * 1.2, b * 1.9, .1, 'triangle', .6), interact: () => note(b * 1.6, b * 1.2, .08, 'sine', .55),
      sling: () => note(b * .5, b * .8, .28, 'triangle', .6), launch: () => { note(b * .8, b * 3.4, .22, 'sawtooth', .22); note(b * 1.6, b * 4, .2, 'sine', .6); }, cancel: () => note(b, b * .6, .12, 'sine', .5),
      attack: () => note(b * 3, b * .9, .08, 'triangle', .7), special: () => { note(b, b * 2, .3, 'triangle', .6); note(b * 1.5, b * 3, .34, 'sine', .5, .05); }, guard: () => note(b * 1.2, b * 1.1, .12, 'square', .18), dodge: () => note(b * 2.4, b, .12, 'sine', .5),
      form: () => { note(b, b * 1.5, .16, 'sine', .5); note(b * 1.5, b * 2.25, .2, 'sine', .45, .09); }, frame: () => [1, 1.25, 1.5, 2].forEach((m, i) => note(b * m, b * m * 1.02, .34, i % 2 ? 'sine' : 'triangle', .5, i * .07)),
      parry: () => { note(b * 4, b * 4.1, .3, 'triangle', .6); note(b * 6, b * 6, .24, 'sine', .4, .02); }, hit: () => note(b * 2, b * .7, .07, 'square', .25), hurt: () => note(b * .7, b * .4, .2, 'sawtooth', .3), pop: () => note(b * 1.4, b * 3, .07, 'sine', .7),
      purr: () => { for (let i = 0; i < 6; i++) note(b * .32, b * .3, .05, 'triangle', .6, i * .07); }, arrive: () => [1, 1.5, 2, 3].forEach((m, i) => note(b * m, b * m, .4, 'sine', .4, i * .08)), find: () => [2, 2.5, 3].forEach((m, i) => note(b * m, b * m, .3, 'sine', .45, i * .09)), ko: () => [2, 1.5, 1].forEach((m, i) => note(b * m, b * m * .98, .4, 'triangle', .5, i * .12))
    };
    if (T[k]) try { T[k](); } catch (e) {}
  }

  // ================================================================ the living part
  let running = false, lastDraw = 0;
  function wake() { if (!running && S.ui && !document.hidden) { running = true; requestAnimationFrame(frame); } }
  function wave(k) { if (!calm()) ui3.waves.push({ t: performance.now(), k }); wake(); }
  function pulse(c) { ui3.flash = { t: performance.now(), c }; wake(); }
  function motes(n) { if (calm()) return; const c = centre(); for (let i = 0; i < n && ui3.motes.length < 60; i++) { const a = Math.random() * TAU, v = .4 + Math.random() * 1.4; ui3.motes.push({ x: c.x, y: c.y, vx: Math.cos(a) * v * c.r, vy: Math.sin(a) * v * c.r - c.r * .4, t: performance.now(), l: 500 + Math.random() * 700, r: 1 + Math.random() * 2.4 }); } wake(); }
  function centre() {
    const f = S.ctx ? S.ctx.form : 'wait', W = ui3.W, H = ui3.H, sm = Math.min(W, H);
    if (f === 'wait' || f === 'scene') return { x: W / 2, y: H * .46, r: sm * .2 };
    if (f === 'duel') return ui3.port ? { x: W / 2, y: H * .42, r: sm * .2 } : { x: W / 2, y: H * .44, r: sm * .15 };
    if (f === 'companion') return ui3.port ? { x: W / 2, y: H * .235, r: sm * .165 } : { x: W * .5, y: H * .3, r: sm * .14 };
    return ui3.port ? { x: W / 2, y: H * .27, r: sm * .17 } : { x: W * .47, y: H * .42, r: sm * .115 };
  }
  function fibres(c) {                    // the iris behind everything: drawn once, then only turned and breathed
    const s = 512, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d'); let seed = 7; try { seed = root.HavenDNA.dna().seed >>> 0; } catch (e) {}
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); g.translate(s / 2, s / 2); g.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const a = i / 150 * TAU + rnd() * .03, r0 = s * (.12 + rnd() * .06), r1 = s * (.3 + rnd() * .19), b = (rnd() - .5) * .16; g.strokeStyle = 'rgba(' + c.map((x) => Math.round(x * (.6 + rnd() * .4))).join(',') + ',' + (.05 + rnd() * .13).toFixed(3) + ')'; g.lineWidth = .6 + rnd() * 2; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.quadraticCurveTo(Math.cos(a + b) * (r0 + r1) / 2, Math.sin(a + b) * (r0 + r1) / 2, Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); }
    return cv;
  }
  let cur = null;
  function frame(now) {
    if (!S.ui || document.hidden) { running = false; return; }
    const gentle = calm(), busy = pointers.size || ui3.waves.length || ui3.motes.length || now - (ui3.flash ? ui3.flash.t : -9e9) < 500;
    const gap = gentle ? 220 : !S.open ? 120 : busy ? 0 : 30;
    requestAnimationFrame(frame); if (now - lastDraw < gap) return;
    const dt = Math.min(.1, (now - lastDraw) / 1000); lastDraw = now;
    if (!S.open) { if (!S.ui.pill.hidden) { const g = S.ui.pillEye.getContext('2d'); g.clearRect(0, 0, 72, 72); eye(g, 36, 36, 23, now, {}); } return; }
    draw(now, dt, gentle);
  }
  function eye(g, x, y, r, now, o) {
    const H = root.HavenRender, D = root.HavenDNA, dna = D && D.dna && D.dna(), R = ui3.react;
    if (!dna || !H) { g.fillStyle = 'rgb(' + (ui3.rgb || [126, 246, 238]).join() + ')'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); return; }
    const bl = now % (4300 + dna.seed % 1500), blink = clamp(1 - Math.abs(bl - 90) / 90), look = D.looks ? D.looks(dna) : { pupil: 1 };
    const rest = clamp(.08 + (D.lid ? D.lid(dna) : 0) + R.squint * .4 - R.wide * .3 - ui3.aim * .12, 0, .8);
    g.save(); g.translate(x, y - (o.hop || 0)); g.rotate(o.tilt || 0); g.scale(o.sx || 1, o.sy || 1);
    const skin = material();
    H.paintEye(g, Object.assign({ dna, cx: 0, cy: 0, size: r, gaze: { x: o.gx || 0, y: o.gy || 0 }, lids: { upper: clamp(rest + blink), lower: clamp(.03 + R.squint * .25 + blink * .8) }, pupilScale: (look.pupil || 1) * (1 + R.wide * .3 + ui3.aim * .35), t: now, light: 1, breathing: Math.sin(now / 730), reveal: null, sweep: -1 }, skin ? { material: skin } : {}));
    g.restore();
  }
  let skins = null;
  function material() { try { if (!skins && root.createHavenSkins) skins = createHavenSkins({ read: (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch (e) { return f; } }, save: () => {}, draw: () => {}, now: () => performance.now() }); return skins ? skins.palette() : null; } catch (e) { return null; } }

  function draw(now, dt, gentle) {
    const cv = S.ui.canvas, g = cv.getContext('2d'), W = ui3.W, H = ui3.H, R = ui3.react, c = S.ctx || { form: 'wait' }, acc = c.form === 'frame' && ui3.accent;
    const base = ui3.rgb || [111, 193, 202], col = (a, k) => 'rgba(' + (k || base).map(Math.round).join(',') + ',' + a + ')';
    for (const k in R) R[k] = Math.max(0, R[k] - dt * (k === 'purr' ? .7 : k === 'shake' ? 3 : 1.6));
    ui3.aim += ((ui3.aiming ? Math.min(1, (now - ui3.aimT) / 900) : 0) - ui3.aim) * Math.min(1, dt * 10);
    ui3.armour += ((acc ? 1 : 0) - ui3.armour) * Math.min(1, dt * 6);
    if (acc) ui3.lastAcc = acc, ui3.lastKind = c.acc;
    const want = S.move[0] || S.move[1] ? [S.move[0], -S.move[1]] : [0, 0];
    ui3.gaze[0] += (want[0] - ui3.gaze[0]) * Math.min(1, dt * 6); ui3.gaze[1] += (want[1] - ui3.gaze[1]) * Math.min(1, dt * 6);
    const goal = centre(); if (!cur) cur = Object.assign({}, goal); for (const k of ['x', 'y', 'r']) cur[k] += (goal[k] - cur[k]) * (gentle ? 1 : Math.min(1, dt * 7));
    const x0 = cur.x + (R.shake ? Math.sin(now / 18) * R.shake * 9 : 0), y0 = cur.y, r = cur.r, breath = gentle ? 0 : Math.sin(now / 1500);
    g.setTransform(ui3.d, 0, 0, ui3.d, 0, 0);
    const bg = g.createRadialGradient(x0, y0, r * .3, x0, y0, Math.max(W, H) * .85); bg.addColorStop(0, col(.30)); bg.addColorStop(.35, col(.10)); bg.addColorStop(1, 'rgba(6,9,14,0)');
    g.fillStyle = '#070b11'; g.fillRect(0, 0, W, H); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (!ui3.fibres) ui3.fibres = fibres(base);
    const big = Math.max(W, H) * (1.25 + breath * .012 + ui3.aim * .12);
    g.save(); g.translate(x0 + ui3.gaze[0] * 14, y0 + ui3.gaze[1] * 14); g.rotate(gentle ? 0 : now / 60000 + ui3.gaze[0] * .05); g.globalAlpha = .75 + .12 * breath; g.drawImage(ui3.fibres, -big / 2, -big / 2, big, big); g.restore();
    // moments: rings of light that cross the whole controller when it changes
    ui3.waves = ui3.waves.filter((w) => now - w.t < 900);
    for (const w of ui3.waves) { const u = (now - w.t) / 900, e = 1 - Math.pow(1 - u, 3); g.strokeStyle = col((1 - u) * .55, acc ? acc[0] : null); g.lineWidth = (1 - u) * 26 * w.k; g.beginPath(); g.ellipse(x0, y0, r + e * Math.max(W, H) * .8, r + e * Math.max(W, H) * .62, 0, 0, TAU); g.stroke(); }
    if (ui3.flash && now - ui3.flash.t < 400) { g.fillStyle = col((1 - (now - ui3.flash.t) / 400) * .22, ui3.flash.c || null); g.fillRect(0, 0, W, H); }
    // the place it is between, while waiting: an aperture turning slowly around the Eye
    if (c.form === 'wait' || c.form === 'scene') { g.save(); g.translate(x0, y0); for (let i = 0; i < 9; i++) { g.rotate(TAU / 9); g.strokeStyle = col(.3); g.lineWidth = 2; g.beginPath(); const a = gentle ? 0 : now / 2600; g.arc(0, 0, r * 1.5, a, a + .5); g.stroke(); g.beginPath(); g.arc(0, 0, r * 1.75, -a * 1.4, -a * 1.4 + .24); g.stroke(); } g.restore(); }
    if (ui3.armour > .02 && ui3.lastAcc) armour(g, x0, y0, r, now, ui3.lastKind, ui3.lastAcc, ui3.armour, gentle);
    const hop = R.bounce > 0 ? Math.abs(Math.sin((1 - R.bounce) * Math.PI)) * r * .4 : 0, pr = R.purr ? Math.sin(now / 22) * R.purr * .015 : 0;
    eye(g, x0, y0, r, now, { gx: clamp(ui3.gaze[0] * .95 + (gentle ? 0 : Math.sin(now / 1900) * .14), -1, 1), gy: clamp(ui3.gaze[1] * .95 + (gentle ? 0 : Math.sin(now / 2600) * .1), -1, 1), tilt: ui3.gaze[0] * .1, hop, sx: 1 + ui3.aim * .18 + pr, sy: 1 - ui3.aim * .14 - pr });
    if (c.form === 'frame' || (c.form === 'adventure' && S.st.hp != null && S.st.hp < 1)) ring(g, x0, y0, r * 1.22, S.st, col, acc);
    // the steering iris
    if (ui3.home) {
      const p = ui3.stick, hx = p ? p.ox : ui3.home.x, hy = p ? p.oy : ui3.home.y, hr = ui3.home.r, on = !!p, k = acc ? acc[0] : base;
      g.save(); g.translate(hx, hy); g.globalAlpha = on ? 1 : .7;
      const gg = g.createRadialGradient(0, 0, hr * .1, 0, 0, hr); gg.addColorStop(0, 'rgba(4,7,12,.9)'); gg.addColorStop(.55, col(.18, k)); gg.addColorStop(1, col(on ? .34 : .16, k)); g.fillStyle = gg; g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.fill();
      g.strokeStyle = col(on ? .9 : .45, k); g.lineWidth = 2; g.stroke(); g.lineWidth = 1.2;
      for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + (gentle ? 0 : now / 9000), dot = Math.cos(a) * S.move[0] - Math.sin(a) * S.move[1]; g.strokeStyle = col(.16 + Math.max(0, dot) * .6, k); g.beginPath(); g.moveTo(Math.cos(a) * hr * .56, Math.sin(a) * hr * .56); g.lineTo(Math.cos(a) * hr * .92, Math.sin(a) * hr * .92); g.stroke(); }
      const px = S.move[0] * hr * .62, py = -S.move[1] * hr * .62, pg = g.createRadialGradient(px - hr * .1, py - hr * .12, 1, px, py, hr * .42); pg.addColorStop(0, col(1, k.map((v) => mix(v, 255, .6)))); pg.addColorStop(.45, col(.95, k)); pg.addColorStop(1, col(.25, k)); g.fillStyle = pg; g.beginPath(); g.arc(px, py, hr * .38, 0, TAU); g.fill();
      g.fillStyle = 'rgba(4,7,12,.85)'; g.beginPath(); g.arc(px + S.move[0] * hr * .1, py - S.move[1] * hr * .1, hr * .16, 0, TAU); g.fill(); g.restore();
    }
    if (ui3.aim > .02) band(g, now, col);
    ui3.motes = ui3.motes.filter((m) => now - m.t < m.l); g.fillStyle = col(.9, base.map((v) => mix(v, 255, .5)));
    for (const m of ui3.motes) { m.x += m.vx * dt; m.y += m.vy * dt; m.vy += r * 1.4 * dt; g.globalAlpha = 1 - (now - m.t) / m.l; g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
  }
  function band(g, now, col) {            // the sling: the lens stretches toward the thumb and the Eye digs in
    const L = lenses.get('B'); if (!L || L.id !== 'sling') return; const p = [...pointers.values()].find((q) => q.L === L), a = ui3.aim, tx = p ? p.x : L.x, ty = p ? p.y : L.y;
    g.strokeStyle = col(.35 + a * .5); g.lineCap = 'round'; for (const s of [-1, 1]) { g.lineWidth = 2 + a * 4; g.beginPath(); g.moveTo(L.x + s * L.r * 1.05, L.y); g.quadraticCurveTo((L.x + tx) / 2 + s * L.r * .8, (L.y + ty) / 2, tx, ty); g.stroke(); }
    g.strokeStyle = col(.9); g.lineWidth = 4; g.beginPath(); g.arc(L.x, L.y, L.r * 1.18, -Math.PI / 2, -Math.PI / 2 + TAU * a); g.stroke();
  }
  function ring(g, x, y, r, st, col, acc) {
    const arc = (rr, v, c, w) => { g.lineWidth = w; g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(x, y, rr, .75 * Math.PI, 2.25 * Math.PI); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(x, y, rr, .75 * Math.PI, (.75 + 1.5 * clamp(v)) * Math.PI); g.stroke(); };
    g.lineCap = 'round'; if (st.hp != null) arc(r, st.hp, st.hp < .3 ? 'rgb(255,110,110)' : col(.95), 5); if (st.sp != null) arc(r + 9, st.sp, acc ? 'rgba(' + acc[1].join(',') + ',.95)' : col(.6), 3);
  }
  /* What the Frame looks like from inside: four silhouettes around the same Eye (FRAMES.md: the Eye is always the head).
     Vanguard: three shield petals. Titan: heavy plates that barely move. Wisp: ribbons and orbiting stars. Strider: raked ears and speed. */
  function armour(g, x, y, r, now, kind, acc, k, gentle) {
    const A = (a) => 'rgba(' + acc[0].join(',') + ',' + a * k + ')', T = (a) => 'rgba(' + acc[1].join(',') + ',' + a * k + ')', t = gentle ? 0 : now / 1000, open = r * (1.55 + (1 - k) * 1.6); g.save(); g.translate(x, y); g.lineJoin = 'round';
    if (kind === 'titan') for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * TAU + Math.PI / 6 + Math.sin(t * .6) * .02); g.fillStyle = T(.16); g.strokeStyle = A(.85); g.lineWidth = 3; g.beginPath(); g.moveTo(open, -r * .42); g.lineTo(open + r * .62, -r * .56); g.lineTo(open + r * .78, 0); g.lineTo(open + r * .62, r * .56); g.lineTo(open, r * .42); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    else if (kind === 'wisp') { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + t * .7; g.strokeStyle = A(.5); g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, open + r * .3, open * .62, a, 0, TAU * .42); g.stroke(); const sx = Math.cos(a * 1.3) * (open + r * .35), sy = Math.sin(a * 1.3) * (open * .8); g.fillStyle = T(.95); g.beginPath(); for (let j = 0; j < 8; j++) { const q = j / 8 * TAU, w = j % 2 ? 2.4 : 8; g.lineTo(sx + Math.cos(q) * w, sy + Math.sin(q) * w); } g.fill(); } }
    else if (kind === 'strider') { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(-.1 + Math.sin(t * 3) * .03); g.fillStyle = A(.25); g.strokeStyle = A(.95); g.lineWidth = 3; g.beginPath(); g.moveTo(r * .55, -r * .95); g.quadraticCurveTo(r * 1.3, -r * 2.1, r * 2.1, -r * 2.2); g.quadraticCurveTo(r * 1.75, -r * 1.2, r * 1.06, -r * .55); g.closePath(); g.fill(); g.stroke(); for (let i = 0; i < 3; i++) { const u = (t * 1.6 + i / 3) % 1; g.strokeStyle = T(.8 * (1 - u)); g.beginPath(); g.moveTo(open + u * r * 2, r * (-.1 + i * .4)); g.lineTo(open + u * r * 2 + r * .6, r * (-.1 + i * .4)); g.stroke(); } g.restore(); } }
    else for (let i = 0; i < 3; i++) { g.save(); g.rotate(i / 3 * TAU - Math.PI / 2 + Math.sin(t * .9) * .05); g.fillStyle = A(.2); g.strokeStyle = T(.95); g.lineWidth = 2.5; g.beginPath(); g.moveTo(open, -r * .5); g.quadraticCurveTo(open + r * .9, -r * .45, open + r * 1.05, 0); g.quadraticCurveTo(open + r * .9, r * .45, open, r * .5); g.quadraticCurveTo(open + r * .22, 0, open, -r * .5); g.fill(); g.stroke(); g.restore(); }
    g.restore();
  }

  /** The same living glass behind another screen (Eyes Party): sets its colours and paints the backdrop. */
  const coat = { f: null, key: '' };
  function dress(node, cv, now, at) {
    const c = rgb(), key = c.join();
    if (coat.key !== key || !coat.f) { coat.key = key; coat.f = fibres(c); }
    if (node.dataset.iris !== key) { node.dataset.iris = key; node.style.setProperty('--iris', c.map(Math.round).join(' ')); node.style.setProperty('--iris-hi', c.map((v) => Math.round(mix(v, 255, .45))).join(' ')); }
    const r = cv.getBoundingClientRect(), d = Math.min(1.5, root.devicePixelRatio || 1), W = r.width, H = r.height, w = Math.round(W * d), h = Math.round(H * d); if (!W) return c;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d'), x = W * at.x, y = H * at.y, q = calm() ? 0 : now, a = (v) => 'rgba(' + c.map(Math.round).join() + ',' + v + ')', big = Math.max(W, H) * (1.25 + Math.sin(q / 1500) * .012);
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#070b11'; g.fillRect(0, 0, W, H);
    const bg = g.createRadialGradient(x, y, 10, x, y, Math.max(W, H) * .8); bg.addColorStop(0, a(.3)); bg.addColorStop(.4, a(.1)); bg.addColorStop(1, 'rgba(6,9,14,0)'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.translate(x, y); g.rotate(q / 60000); g.globalAlpha = .75; g.drawImage(coat.f, -big / 2, -big / 2, big, big); g.restore();
    if (at.gate) { const R = at.gate; g.save(); g.translate(x, y); for (let i = 0; i < 9; i++) { g.rotate(TAU / 9); g.strokeStyle = a(.38); g.lineWidth = 2; const t = q / 2600; g.beginPath(); g.arc(0, 0, R * 1.5, t, t + .5); g.stroke(); g.beginPath(); g.arc(0, 0, R * 1.75, -t * 1.4, -t * 1.4 + .24); g.stroke(); } g.restore(); }
    return c;
  }

  root.EyesIris = { dress, calm, node, isIris, expectsParty, partyBegan, partyEnded, back, isOpen: () => S.open, open: () => openUi(true),
    state: () => ({ live: S.live, open: S.open, sid: S.sid, form: S.ctx && S.ctx.form, act: S.ctx && S.ctx.act, acc: S.ctx && S.ctx.acc, rev: S.ctx && S.ctx.rev, btn: S.ctx ? S.ctx.btn.slice() : [], inv: (S.ctx && S.ctx.inv) || null, acts: S.ctx ? S.ctx.acts.slice() : [], line: S.ctx && S.ctx.line, st: Object.assign({}, S.st),
      between: S.between, move: S.move.slice(), look: S.look.slice(), held: [...S.held], drawer: !!S.drawer, lab: S.ctx && S.ctx.lab, pointers: pointers.size, lenses: [...lenses.values()].map((L) => ({ slot: L.slot, id: L.id, x: Math.round(L.x), y: Math.round(L.y), r: Math.round(L.r) })), home: ui3.home, forms: S.stats.forms.slice(), up: S.stats.up, dn: S.stats.dn, errors: S.stats.errors,
      rtt: S.rtt.length ? S.rtt.slice().sort((a, b) => a - b)[S.rtt.length >> 1] : null, pill: !!(S.ui && !S.ui.pill.hidden) }) };
})(window);
