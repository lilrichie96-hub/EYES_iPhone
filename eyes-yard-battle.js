/* EYES 5.5 · Desktop battles, phone side. While he is away on a computer (his own or a friend's Shared Backyard), this
   phone can be asked to battle another Eye that is there too, and choose his moves here, while the computer shows the
   fight in full. He does NOT come back to the phone for it: the card says where he is the whole time.

   Same game as Eye Contact's Battle Lite (EyesDuel.RULES: HP, Charge, Glare/Blink/Charge/your Special, sudden death,
   12 rounds). Only the table is different: freeRoamV1/bout/<computer>/<id>, which only that computer and the two
   owners can read. Consent first (Accept / Not now), then each round: this phone commits sha256(move:salt), and only
   reveals the move once both are committed, so nobody can wait and react. The computer resolves the round; this phone
   replays it with RULES and checks the computer's state hash, and says so if they ever disagree.
   Battery: nothing runs unless Slingshot is showing him away and the app is visible; then a small check every 4 s,
   every 1 s only during a battle. Recall is never blocked: "Call him home" stays right there. */
'use strict';
(function (root) {
  const R = () => root.EyesRoam, RULES = () => (root.EyesDuel && EyesDuel.RULES) || null;
  const PICK_S = 20;
  const S = { timer: 0, dev: null, bid: null, side: null, doc: null, mine: {}, st: null, seed: null, words: null, shown: 0, card: null, asked: 0, picking: 0, verdict: null, stats: { polls: 0, accepted: 0, declined: 0, commits: 0, reveals: 0, mismatch: 0 } };
  const rid = (n) => { const b = crypto.getRandomValues(new Uint8Array(n)); const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; return Array.from(b, (x) => A[x & 63]).join(''); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  async function sha(t) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))); return Array.from(h, (x) => x.toString(16).padStart(2, '0')).join(''); }
  function away() {
    try { return root.EyesSlingshot && ['AWAY', 'RECALL'].includes(EyesSlingshot.state()) ? R().cached().away : null; } catch (e) { return null; }
  }
  function host() { const a = document.querySelector('#eyesSling .sl-away'); return a && !a.hidden ? a : null; }
  function myWord() { try { const d = root.HavenDNA && HavenDNA.dna ? HavenDNA.dna() : null; return RULES().word(d && d.firstWord); } catch (e) { return 'calm'; } }

  // ---------------------------------------------------------------- the loop (only while away and visible)
  function schedule(ms) { clearTimeout(S.timer); S.timer = setTimeout(loop, ms); }
  async function loop() {
    if(root.EyesBackyard)return;
    if (root.EYES_RESONANCE_CLOUD_READY && root.EyesResonanceController) {
      if (S.card) { S.card.remove();S.card=null; }
      return; // the negotiated controller owns this surface; no duplicate legacy polling
    }
    const a = away();
    if (!a || document.hidden) { if (!a) reset(); schedule(4000); return; }
    S.dev = a.device;
    try {
      if (!S.bid) {
        const me = await R().me();
        const box = await R().yardCall('GET', 'ybox/' + me + '/' + a.device);
        S.stats.polls++;
        if (box && box.b && box.b !== S.done) { S.bid = box.b; S.side = await R().yardCall('GET', 'bauth/' + a.device + '/' + box.b + '/' + me); }
      }
      if (S.bid) await battle();
    } catch (e) { /* offline or denied: try again later, quietly */ }
    render();
    schedule(S.bid ? 1000 : 4000);
  }
  function reset() { S.bid = S.side = S.doc = S.st = S.seed = S.words = S.verdict = null; S.mine = {}; S.shown = 0; render(); }

  async function battle() {
    const doc = await R().yardCall('GET', 'bout/' + S.dev + '/' + S.bid);
    S.stats.polls++;
    if (!doc) { S.done = S.bid; reset(); return; }
    S.doc = doc;
    const acc = doc.acc || {}, other = S.side === 'a' ? 'b' : 'a';
    if (doc.end || doc.no) { if (!S.endAt) S.endAt = Date.now(); if (Date.now() - S.endAt > 9000) { S.done = S.bid; S.endAt = 0; reset(); } return; }
    if (!(acc.a && acc.b)) return;
    if (!S.seed) { S.seed = RULES().seedOf(acc.a.sd, acc.b.sd); S.words = { a: RULES().word(acc.a.w), b: RULES().word(acc.b.w) }; S.st = RULES().start(); S.replayed = 0; }
    // replay every resolved round from the two reveals, and check the computer's hash
    while (S.st && !S.st.over) {
      const r = S.st.r, v = (doc.v || {})[r] || {}, res = (doc.res || {})[r];
      if (!(v.a && v.b && res)) break;
      const out = RULES().resolve(S.st, v.a.m, v.b.m, S.seed, S.words.a, S.words.b, 2);
      if (RULES().hash(out.state, 2) !== res.h) { S.verdict = 'mismatch'; S.stats.mismatch++; break; }
      S.st = out.state; S.last = out;
    }
    const r = S.st ? S.st.r : 1, c = (doc.c || {})[r] || {};
    // our own commitment for this round is in: reveal once both are
    if (c[S.side] && c[other] && S.mine[r] && !((doc.v || {})[r] || {})[S.side]) {
      await R().yardCall('PUT', 'bout/' + S.dev + '/' + S.bid + '/v/' + r + '/' + S.side, { m: S.mine[r].m, s: S.mine[r].s });
      S.stats.reveals++;
    }
    if (!c[S.side] && !S.mine[r] && !S.picking) S.picking = Date.now();
    if (S.picking && Date.now() - S.picking > PICK_S * 1000) choose('blink', 'timeout');
  }
  async function accept(yes) {
    if (!S.bid || !S.side) return;
    try {
      if (yes) { await R().yardCall('PUT', 'bout/' + S.dev + '/' + S.bid + '/acc/' + S.side, { sd: rid(10), w: myWord(), at: { '.sv': 'timestamp' } }); S.stats.accepted++; }
      else { await R().yardCall('PUT', 'bout/' + S.dev + '/' + S.bid + '/no', { s: S.side, at: { '.sv': 'timestamp' } }); S.stats.declined++; }
    } catch (e) {}
    schedule(200);
  }
  async function choose(m, why) {
    const r = S.st ? S.st.r : 1;
    if (S.mine[r]) return;
    const salt = rid(14);
    S.mine[r] = { m, s: salt };
    S.picking = 0;
    try {
      await R().yardCall('PUT', 'bout/' + S.dev + '/' + S.bid + '/c/' + r + '/' + S.side, await sha(m + ':' + salt));
      S.stats.commits++;
    } catch (e) { delete S.mine[r]; }
    render();
    schedule(300);
  }
  async function ask() {
    if (!S.dev) return;
    try { const me = await R().me(); await R().yardCall('PUT', 'yreq/' + S.dev + '/' + me, { k: 'bout', at: { '.sv': 'timestamp' } }); S.asked = Date.now(); } catch (e) { S.asked = -1; }
    render();
  }

  // ---------------------------------------------------------------- the card in Slingshot's away view
  function render() {
    const h = host();
    if (!h) { if (S.card) { S.card.remove(); S.card = null; } return; }
    if (!S.card || !S.card.isConnected) { S.card = el('div', 'yb-card'); S.card.setAttribute('role', 'region'); S.card.setAttribute('aria-label', 'Battle'); (h.querySelector('.sl-away-cap') || h).append(S.card); }
    const c = S.card, d = S.doc, Rr = RULES();
    c.replaceChildren();
    c.classList.toggle('yb-live', !!(S.bid && d && !d.end && !d.no));     // the away card gives it room (slingshot.js)
    if (!S.bid || !d || !Rr) {
      // other Eyes are where friends visit: offer to ask only during a Shared Backyard visit (the host can invite anywhere)
      if (!(R().isYard && R().isYard(S.dev))) return;
      const b = el('button', 'sl-link yb-ask', S.asked > 0 && Date.now() - S.asked < 40000 ? 'Asked for a battle…' : 'Ask for a battle');
      b.type = 'button';
      if (S.asked > 0 && Date.now() - S.asked > 40000) { b.textContent = 'No battle right now. Ask again'; }
      b.addEventListener('click', (e) => { e.stopPropagation(); ask(); });
      c.append(b);
      return;
    }
    const me = S.side, other = me === 'a' ? 'b' : 'a';
    const mine = (d[me] || {}).n || 'He', theirs = (d[other] || {}).n || 'another Eye', where = ((R().yards && R().yards()[S.dev]) || {}).name || 'the computer';
    const acc = d.acc || {};
    if (d.no) { c.append(el('p', 'yb-line', d.no.s === me ? 'You said not this time.' : 'The other owner said not this time.')); return; }
    if (d.end) {
      const o = d.end.over;
      c.append(el('p', 'yb-title', o === me ? mine + ' won!' : o === other ? theirs + ' won.' : o === 'draw' ? 'A draw.' : 'The battle ended with no winner.'));
      if (S.verdict === 'mismatch') c.append(el('p', 'yb-line', 'This phone and the computer disagreed about a turn, so it can’t count.'));
      return;
    }
    if (!acc[me]) {
      c.append(el('p', 'yb-title', 'Battle ' + theirs + '?'), el('p', 'yb-line', 'On ' + where + '. You choose ' + mine + '’s moves here; the computer shows the fight.'));
      const row = el('div', 'yb-row');
      const yes = el('button', 'sl-btn primary', 'Accept'), no = el('button', 'sl-btn', 'Not now');
      yes.type = no.type = 'button';
      yes.addEventListener('click', (e) => { e.stopPropagation(); accept(true); });
      no.addEventListener('click', (e) => { e.stopPropagation(); accept(false); });
      row.append(yes, no); c.append(row);
      return;
    }
    if (!acc[other]) { c.append(el('p', 'yb-line', 'Waiting for ' + theirs + '’s owner to accept…')); return; }
    const st = S.st || Rr.start();
    const bar = (side, name) => { const w = el('div', 'yb-hp'); const i = el('i'); i.style.width = Math.round(100 * st[side].hp / Rr.HP) + '%'; w.append(el('span', '', name + ' ' + st[side].hp), i); return w; };
    c.append(el('p', 'yb-title', 'Round 1 · Turn ' + Math.min(st.r, Rr.CAP) + (st.r >= Rr.SUDDEN ? ' · everything hits harder' : '')), bar(me, mine), bar(other, theirs));
    if (S.verdict === 'mismatch') { c.append(el('p', 'yb-line', 'This phone and the computer disagree about a turn. Waiting for the encounter to end with no winner.')); return; }
    const r = st.r;
    if (S.mine[r]) { c.append(el('p', 'yb-line', 'Chosen. Watch ' + where + '.')); return; }
    const row = el('div', 'yb-moves');
    const word = S.words ? S.words[me] : myWord();
    const opts = st[me].dream ? [['beam', Rr.SPECIAL[word] || 'Beam']] : [['glare', 'Glare'], ['blink', 'Blink'], ['charge', 'Charge'], ['special', Rr.SPECIAL[word] || 'Special']];
    for (const [m, label] of opts) {
      const b = el('button', 'sl-btn' + (m === 'special' ? ' primary' : ''), label);
      b.type = 'button';
      if (m === 'special' && st[me].c < Rr.COST) b.disabled = true;
      b.addEventListener('click', (e) => { e.stopPropagation(); choose(m === 'beam' ? 'special' : m); });
      row.append(b);
    }
    c.append(row, el('p', 'yb-line', 'Charge ' + st[me].c + '/' + Rr.MAXC + ' · ' + Math.max(0, PICK_S - Math.round((Date.now() - (S.picking || Date.now())) / 1000)) + ' s'));
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(200); });
  schedule(3000);
  root.EyesYardBattle = { diagnostics: () => ({ bid: !!S.bid, side: S.side, round: S.st ? S.st.r : null, verdict: S.verdict, stats: Object.assign({}, S.stats) }), _choose: choose, _accept: accept, _ask: ask };
})(window);
