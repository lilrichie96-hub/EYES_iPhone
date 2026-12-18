/* EYES 7.0 · Eye Contact, solo: an opponent that lives on this phone. No network, no second device, no companion.
   The brain below sees what a player sees (both lights, both Charges, what you did before), commits before you choose,
   and never looks at the turn's real randomness. Ported from the desktop's solo_rules.py and extended for Frames. */
'use strict';
(function (root) {
  const LEVELS = ['Easy', 'Normal', 'Hard'];
  function legalMoves(R, s, k) {
    if (s[k].dream) return ['beam'];
    const out = R.MOVES.filter((m) => R.legal(s[k], m) === m);
    if (s[k].fid != null && R.canFrame(s, k)) out.push('frame');
    return out;
  }
  function choose(R, s, k, level, seed, words, history, rv) {
    const o = k === 'a' ? 'b' : 'a', rnd = R.mulberry((seed ^ Math.imul(s.r, 0x9e3779b1) ^ (k === 'a' ? 77 : 0)) >>> 0);
    const mine = legalMoves(R, s, k), theirs = legalMoves(R, s, o);
    if (mine.length === 1) return mine[0];
    if (level === 'Easy') {
      const w = mine.map((m) => (m === 'charge' ? 3 : m === 'frame' ? 4 : m === 'blink' ? 2 : 1.4)), sum = w.reduce((a, b) => a + b, 0);
      let x = rnd() * sum; for (let i = 0; i < mine.length; i++) { x -= w[i]; if (x <= 0) return mine[i]; }
      return mine[0];
    }
    const counts = {}; theirs.forEach((m) => { counts[m] = 1; });
    // a full special is a threat everybody can see
    if (counts.special) counts.special += 1;
    if (level === 'Hard') history.slice(-8).forEach((m) => { if (counts[m]) counts[m] += 1.6; });
    const worth = (x) => x.c * 1.6 + (x.c >= R.costOf(x) ? 4 : 0) + 4 * x.dream + (x.fr ? 8.5 * x.ft : 0);
    const pos = (r) => (r.over ? (r.over === k ? 150 : r.over === o ? -150 : 0) : 0) + (r[k].hp - r[o].hp) + worth(r[k]) - worth(r[o]);
    const after = (m, t, sample, from) => (k === 'a' ? R.resolve(from, m, t, sample, words.a, words.b, rv) : R.resolve(from, t, m, sample, words.a, words.b, rv)).state;
    // Hard also thinks about the turn after: its best answer to an ordinary reply
    const ahead = (r) => {
      if (r.over) return pos(r);
      const ms = legalMoves(R, r, k), ts = legalMoves(R, r, o); let best = -1e9;
      for (const m of ms) { let v = 0; for (const t of ts) v += pos(after(m, t, 83, r)); best = Math.max(best, v / ts.length); }
      return best;
    };
    const value = (m) => {
      let score = 0, n = 0;
      for (const t in counts) {
        let v = 0;
        if (level === 'Hard') v = ahead(after(m, t, 83, s)) * 3; else for (const sample of [17, 83, 191]) v += pos(after(m, t, sample, s));
        score += counts[t] * v / 3; n += counts[t];
      }
      return score / n;
    };
    if (level === 'Normal' && rnd() < 0.18) return mine[Math.floor(rnd() * mine.length)];      // it gets carried away now and then
    // close calls are decided by mood, so it can't be read like a table; Hard hesitates less
    const wobble = level === 'Hard' ? 1.5 : 9;
    let best = mine[0], bv = -1e9;
    for (const m of mine) { const v = value(m) + rnd() * wobble; if (v > bv) { bv = v; best = m; } }
    return best;
  }
  root.EyesSoloBrain = { LEVELS, choose, legalMoves };
})(typeof window === 'undefined' ? globalThis : window);

/* The chooser: who to face, how hard, and which Frame to borrow. Opponents are Eyes of their own (real DNA, fixed seeds),
   not people: they exist only here. The Reflection is your own Eye, looking back. */
(function (root) {
  if (typeof document === 'undefined') return;
  const KEY = 'eyes.solo.v1', TAU = Math.PI * 2;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const FOES = [
    { id: 'morrow', name: 'Morrow', seed: 18028941, word: 'calm', frame: 'wisp', stage: 2, line: 'Patient. Has been looking at the same star for a while.' },
    { id: 'brindle', name: 'Brindle', seed: 74021377, word: 'grumpy', frame: 'titan', stage: 3, line: 'Does not like being looked at. Looks anyway.' },
    { id: 'juno', name: 'Juno', seed: 50911203, word: 'hyper', frame: 'strider', stage: 1, line: 'Already moving. Possibly already behind you.' },
    { id: 'sable', name: 'Sable', seed: 33300518, word: 'smug', frame: 'vanguard', stage: 3, line: 'Lets you go first, then mentions it.' },
    { id: 'pim', name: 'Pim', seed: 9120457, word: 'shy', frame: 'wisp', stage: 1, line: 'Hides. It is a strategy. Mostly.' },
    { id: 'mirror', name: 'Reflection', mirror: true, line: 'You. But it blinks second.' }
  ];
  let ui = null, raf = 0, eyes = [];
  const read = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} return { foe: FOES.some((f) => f.id === s.foe) ? s.foe : 'morrow', level: root.EyesSoloBrain.LEVELS.includes(s.level) ? s.level : 'Normal', frame: s.frame === '' || (root.EyesFrames && EyesFrames.IDS.includes(s.frame)) ? s.frame : (root.EyesFrames && EyesFrames.worn()) || 'vanguard', theirs: s.theirs !== false }; };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  const mine = () => (root.HavenDNA && HavenDNA.has() ? HavenDNA.dna() : null);
  function profileOf(f) {
    if (!f.mirror) return { v: 1, seed: f.seed, name: f.name, stage: f.stage, branch: f.stage >= 2 ? 'radiant' : null, mutations: [], born: null };
    let p = null; try { p = HavenDNA.profile(); } catch (e) {}
    const d = mine(); return Object.assign({}, p || { v: 1, seed: d.seed, stage: 0 }, { name: [...(d.name || 'Eye')].reverse().join('').toLowerCase().replace(/^./, (c) => c.toUpperCase()).slice(0, 14) });
  }
  const dnaOf = (f) => { try { return f.mirror ? mine() : HavenDNA.friendDNA(profileOf(f)); } catch (e) { return null; } };
  function open() {
    if (ui || !root.EyesDuel || EyesDuel.isOpen() || !mine()) return false;
    const st = read(), root_ = ui = el('section', 'es-root'); root_.id = 'eyesSolo'; root_.setAttribute('role', 'dialog'); root_.setAttribute('aria-modal', 'true'); root_.setAttribute('aria-label', 'Solo Eye Contact');
    const top = el('div', 'es-top'), x = el('button', 'es-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => close();
    top.append(el('h2', '', 'Eye Contact'), el('p', '', 'Solo practice, right here on this phone'), x);
    const body = el('div', 'es-body'), foes = el('div', 'es-foes'); foes.setAttribute('role', 'radiogroup'); foes.setAttribute('aria-label', 'Opponent'); const about = el('p', 'es-about');
    eyes = [];
    for (const f of FOES) {
      const b = el('button', 'es-foe'); b.type = 'button'; b.setAttribute('role', 'radio'); const c = el('canvas'); c.setAttribute('aria-hidden', 'true'); b.append(c, el('b', '', f.name)); b.dataset.foe = f.id;
      b.onclick = () => { st.foe = f.id; tell(); }; foes.append(b);
      const d = dnaOf(f); if (d && root.HavenEye) eyes.push({ e: new HavenEye(d, c), f });
    }
    const levels = el('div', 'es-levels'); levels.setAttribute('role', 'radiogroup'); levels.setAttribute('aria-label', 'Difficulty');
    for (const l of root.EyesSoloBrain.LEVELS) { const b = el('button', '', l); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.level = l; b.onclick = () => { st.level = l; tell(); }; levels.append(b); }
    const fr = el('div', 'es-frames'); fr.setAttribute('role', 'radiogroup'); fr.setAttribute('aria-label', 'Your Frame');
    const stage = el('canvas', 'es-stage'); stage.setAttribute('aria-hidden', 'true');
    const fname = el('p', 'es-fname'), fline = el('p', 'es-about');
    const ids = root.EyesFrames ? ['', ...EyesFrames.IDS] : [''];
    for (const id of ids) { const b = el('button', id ? 'ed-f-' + id : '', id ? EyesFrames.INFO[id].name : 'Just me'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.frame = id; b.onclick = () => { st.frame = id; tell(true); }; fr.append(b); }
    const both = el('label', 'es-both'), cb = el('input'); cb.type = 'checkbox'; cb.checked = st.theirs; cb.onchange = () => { st.theirs = cb.checked; tell(); }; both.append(cb, el('span', '', 'They may transform too'));
    const go = el('button', 'es-go', 'Stare'); go.type = 'button'; go.onclick = () => start();
    const left = el('div', 'es-col'), right = el('div', 'es-col');
    left.append(foes, about, levels); right.append(stage, fr, fname, fline, both); body.append(left, right);
    const foot = el('div', 'es-foot'); foot.append(go); root_.append(top, body, foot); document.body.append(root_); for (const k of ['pointerdown', 'touchstart', 'wheel']) root_.addEventListener(k, (e) => e.stopPropagation(), { passive: true }); document.documentElement.classList.add('es-open');
    let player = null, t0 = 0;
    function tell(changed) {
      save(st); const f = FOES.find((q) => q.id === st.foe); about.textContent = f.line;
      for (const b of foes.children) b.setAttribute('aria-checked', String(b.dataset.foe === st.foe)); for (const b of levels.children) b.setAttribute('aria-checked', String(b.dataset.level === st.level)); for (const b of fr.children) b.setAttribute('aria-checked', String(b.dataset.frame === st.frame));
      const I = st.frame && EyesFrames.INFO[st.frame], own = st.frame && EyesFrames.owned().includes(st.frame);
      fname.textContent = I ? I.title : 'No Frame'; fline.textContent = I ? I.line + (own ? ' Yours, from Behind the Iris.' : ' Borrowed for practice.') : 'A bare stare. Always respectable.';
      if (changed || !player) { const D = mine(); player = st.frame ? new EyesFrames.Player(st.frame, HavenDNA.mapColor(111, 193, 202, D), false) : null; if (player) { player.wait = true; } t0 = performance.now() / 1000; }
    }
    const me = new HavenEye(mine(), el('canvas'));
    const off = me.canvas; off.width = off.height = 220; let last = 0;
    function draw(ms) {
      if (!ui) return; raf = requestAnimationFrame(draw); const t = ms / 1000, dt = Math.min(.05, last ? t - last : .016); if (t - last < 1 / 32) return; last = t;
      eyes.forEach((q) => { q.e.resize(); q.e.step(t, dt); q.e.draw(t); });
      const r = stage.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height; if (!W) return; if (stage.width !== Math.round(W * d)) { stage.width = Math.round(W * d); stage.height = Math.round(H * d); }
      const g = stage.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      const c = HavenDNA.mapColor(111, 193, 202, mine()), gr = g.createRadialGradient(W / 2, H * .9, 4, W / 2, H * .9, W * .45); gr.addColorStop(0, `rgba(${c.map(Math.round)},.34)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(0, H * .9); g.scale(1, .3); g.translate(0, -H * .9); g.fillStyle = gr; g.fillRect(0, -H, W, H * 4); g.restore();
      if (player && player.wait && player.sheet) { player.wait = false; player.play('summon', t); }
      if (player) player.step(t, dt); const k = player ? player.k : 0, R = H * (.3 * (1 - k) + .118 * k), y = H * (.5 * (1 - k) + .33 * k);
      me.step(t, dt); me.draw(t); const s = R / .36; g.drawImage(off, W / 2 - s / 2, y - s / 2, s, s);
      if (player) player.draw(g, W / 2, y, R, t, 1);
    }
    function start() {
      const f = FOES.find((q) => q.id === st.foe), p = profileOf(f), w = f.mirror ? EyesDuel.RULES.word(mine().firstWord) : f.word, o = { profile: p, name: f.mirror ? p.name : f.name, word: w, level: st.level, mine: st.frame, frame: st.theirs ? (f.mirror ? st.frame || 'vanguard' : f.frame) : '' };
      go.disabled = true; go.textContent = 'Waking the arena…';
      Promise.race([Promise.all([o.mine, o.frame].filter(Boolean).map((id) => EyesFrames.load(id))), new Promise((r) => setTimeout(r, 4000))]).then(() => { if (!ui) return; close(); EyesDuel.solo(o); });
    }
    tell(true); raf = requestAnimationFrame(draw); try { root.Haven && Haven.holdHome && Haven.holdHome(true); } catch (e) {}
    requestAnimationFrame(() => { const c = foes.querySelector('[aria-checked=true]'); if (c) c.scrollIntoView({ block: 'nearest', inline: 'center' }); });
    return true;
  }
  function close() { if (!ui) return false; cancelAnimationFrame(raf); ui.remove(); ui = null; eyes = []; document.documentElement.classList.remove('es-open'); try { root.Haven && Haven.holdHome && Haven.holdHome(false); } catch (e) {} return true; }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui) { e.stopImmediatePropagation(); close(); } }, true);
  root.EyesSolo = { open, close, isOpen: () => !!ui, FOES, back: () => close() };
})(typeof window === 'undefined' ? globalThis : window);
