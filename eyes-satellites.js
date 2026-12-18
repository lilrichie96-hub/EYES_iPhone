/* EYES 7.0 · Your satellites, and the Library.

   The wheel's satellites are the owner's to arrange: which ones ride beside the Eye, and in what order. Nothing can be
   lost this way: whatever is not on the wheel waits in the Library, which is always on it.
   The Library is a shelf of lenses: Journal and Eye Dex side by side, My Eyes (Legacy), friends, and everything you
   took off the wheel. It opens out of the Eye and closes back into it.

   Stored only here: eyes.satellites.v1 { v:1, wheel:[ids], met:[ids] }. `met` is every satellite this arrangement has
   been offered, so one added by a later version appears once in its usual place instead of vanishing or coming back
   after you removed it. No stored arrangement (or a broken one) means the usual one. */
'use strict';
(function (root) {
  const KEY = 'eyes.satellites.v1', MAX = 9, LOCK = 'library';
  const USUAL = ['vision', 'weather', 'pocket', 'phone', 'fitness', 'care', 'playhub', 'slingshot', LOCK];
  const ALSO = ['journal', 'arcade', 'contacthub'];                 // may be put on the wheel; live in Play or the Library until then
  const ALL = USUAL.concat(ALSO);
  const NOTE = { vision: 'Read, translate and scan', weather: 'The sky, from here', pocket: 'Things your Eye keeps for you', phone: 'Calls and people', fitness: 'Your day, in rings', care: 'Light, a bath, some company', playhub: 'Arcade, play together, Eye Contact', slingshot: 'Send your Eye to your computer', library: 'Everything else lives here', journal: 'Your Eye’s scrapbook', arcade: 'Small games, at home', contacthub: 'Friends and solo duels' };
  const ICONS = { journal: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M9 8h6 M9 12h6', dex: 'M2 8Q8 2 14 8Q8 14 2 8 M8 6a2 2 0 1 0 .01 0 M10 16Q16 10 22 16Q16 22 10 16 M16 14a2 2 0 1 0 .01 0', mine: 'M12 3a5 5 0 1 0 .01 0 M12 6.6a1.4 1.4 0 1 0 .01 0 M5 21c1-4 3.600-6 7-6s6 2 7 6', friends: 'M2 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M14 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M10 12h4', arrange: 'M4 7h9 M17 7h3 M15 5v4 M4 17h3 M11 17h9 M9 15v4', library: 'M4 4v16 M8 4v16 M12 5l4 15 M20 20H3' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svg = (d, size = 24) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d || ''); s.append(p); return s; };

  // ---------------------------------------------------------------- the arrangement
  function read() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || s.v !== 1 || !Array.isArray(s.wheel)) return null;
    return { wheel: [...new Set(s.wheel.filter((id) => ALL.includes(id)))], met: Array.isArray(s.met) ? s.met.filter((id) => ALL.includes(id)) : [] };
  }
  function arrangement() {
    const s = read(); if (!s) return USUAL.slice();
    const w = s.wheel.slice();
    for (const id of USUAL) if (!w.includes(id) && !s.met.includes(id)) {           // new since you arranged it
      const before = USUAL.slice(0, USUAL.indexOf(id)).reverse().find((x) => w.includes(x)); w.splice(before ? w.indexOf(before) + 1 : 0, 0, id);
    }
    if (!w.includes(LOCK)) w.push(LOCK);
    return w;
  }
  function save(wheel) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, wheel, met: ALL })); } catch (e) {} }
  const reset = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
  function onWheel(list) {
    const by = new Map(list.map((a) => [a.id, a])), out = arrangement().map((id) => by.get(id)).filter(Boolean);
    // an ability this file has never heard of still gets its place
    for (const a of list) if (a.wheel !== false && !ALL.includes(a.id)) out.splice(Math.max(0, out.length - 1), 0, a);
    return out.slice(0, MAX - 1).concat(out.length >= MAX ? [out.find((a) => a.id === LOCK) && !out.slice(0, MAX - 1).some((a) => a.id === LOCK) ? by.get(LOCK) : out[MAX - 1]] : []);
  }
  const usable = () => (root.EyesAbility && EyesAbility.usable ? EyesAbility.usable() : []);

  // ---------------------------------------------------------------- the Library
  const S = { el: null, api: null, close: 0, view: '' };
  const still = () => { try { const h = root.Haven && Haven.abilityHost && Haven.abilityHost(); return h ? !h.motion() : false; } catch (e) { return false; } };
  function shelf() {
    const on = arrangement(), have = usable(), list = [];
    const add = (id, label, note, icon, open) => list.push({ id, label, note, icon, open });
    const launch = (id) => () => EyesAbility.launch(id, 'library');
    const dna = root.HavenDNA && HavenDNA.has();
    if (have.some((a) => a.id === 'journal') && !on.includes('journal')) add('journal', 'Journal', NOTE.journal, ICONS.journal, () => EyesJournal.open());
    if (root.EyesSocial && root.EyesDex && dna) add('dex', 'Eye Dex', EyesDex.count() ? EyesDex.count() + (EyesDex.count() === 1 ? ' Eye met' : ' Eyes met') : 'Every Eye you meet', ICONS.dex, () => EyesSocial.dex('eyes'));
    if (root.EyesSocial && root.EyesLegacy && dna) add('mine', 'My Eyes', 'Past, present and Legacy', ICONS.mine, () => EyesSocial.dex('mine'));
    if (root.EyesSocial && root.EyesFriends && dna) add('friends', 'Friends', 'The Eyes you know', ICONS.friends, () => EyesSocial.friends());
    for (const a of have) if (ALL.includes(a.id) && !on.includes(a.id) && !['journal', 'arcade', 'contacthub'].includes(a.id)) add(a.id, a.label, NOTE[a.id] || '', a.icon, launch(a.id));
    if (!on.includes('playhub')) for (const id of ['arcade', 'contacthub']) { const a = have.find((x) => x.id === id); if (a && !on.includes(id)) add(id, a.label, NOTE[id], a.icon, launch(id)); }
    return list;
  }
  function frameOf(title, view) {
    if (S.el) S.el.remove();
    const s = S.el = el('section', 'sa-root' + (still() ? ' sa-still' : '')); s.id = 'eyesLibrary'; s.dataset.view = S.view = view;
    s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', title);
    const top = el('div', 'sa-top'), x = el('button', 'sa-x'); x.type = 'button'; x.setAttribute('aria-label', view === 'arrange' ? 'Back to the Library' : 'Close'); x.append(svg(view === 'arrange' ? 'M15 5l-7 7 7 7' : 'M6 6l12 12 M18 6 6 18'));
    x.onclick = () => back(); top.append(x, el('h2', '', title)); const body = el('div', 'sa-body'); s.append(top, body); document.body.append(s);
    for (const k of ['pointerdown', 'touchstart', 'wheel']) s.addEventListener(k, (e) => e.stopPropagation(), { passive: true });      // the home screen underneath reads swipes of its own
    requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('in')));
    x.focus({ preventScroll: true });
    return body;
  }
  function library() {
    const body = frameOf('Library', 'shelf'), grid = el('div', 'sa-shelf'); body.append(grid);
    const items = shelf().concat([{ id: 'arrange', label: 'Arrange', note: 'Choose and order your satellites', icon: ICONS.arrange, open: null }]);
    items.forEach((it, i) => {
      const b = el('button', 'sa-lens'); b.type = 'button'; b.dataset.item = it.id; b.style.setProperty('--i', i);
      const glass = el('span', 'sa-glass'); glass.append(svg(it.icon, 34)); b.append(glass, el('b', '', it.label), el('small', '', it.note)); grid.append(b);
      b.onclick = () => { if (!it.open) return arrange(); shut(() => { if (it.open() === false && root.EyesSocial) EyesSocial.caption(it.label + ' isn’t available right now.'); }, b); };
    });
  }
  function shut(then, from) {
    const s = S.el, api = S.api; if (!s || S.close) return;
    if (from) from.classList.add('chosen');
    s.classList.remove('in'); s.classList.add('out');
    const end = () => { clearTimeout(S.close); S.close = 0; s.remove(); if (S.el === s) S.el = null; S.api = null; S.view = ''; if (api) api.done('library'); if (then) setTimeout(then, 20); };
    if (still() || !then && document.hidden) end(); else S.close = setTimeout(end, from ? 230 : 190);
  }
  function drop(reason) { if (!S.el) return; clearTimeout(S.close); S.close = 0; S.el.remove(); S.el = null; S.view = ''; const api = S.api; S.api = null; if (api) api.done(reason || 'interrupt'); }
  function back() { if (!S.el) return false; if (S.view === 'arrange') library(); else shut(); return true; }

  // ---------------------------------------------------------------- arranging
  function arrange() {
    const body = frameOf('Arrange satellites', 'arrange'), have = usable().filter((a) => ALL.includes(a.id)), by = new Map(have.map((a) => [a.id, a]));
    const sky = el('div', 'sa-sky'); sky.setAttribute('aria-hidden', 'true'); const tell = el('p', 'sa-tell'); tell.setAttribute('aria-live', 'polite');
    const on = el('ul', 'sa-list'), off = el('ul', 'sa-list sa-off'), offH = el('h3', '', 'In the Library'); on.setAttribute('aria-label', 'On the wheel'); off.setAttribute('aria-label', 'In the Library');
    const again = el('button', 'sa-reset', 'Put them back as they were'); again.type = 'button';
    body.append(sky, tell, on, offH, off, again);
    let wheel = arrangement();
    const seen = () => wheel.filter((id) => by.has(id));
    const commit = (say) => { save(wheel); draw(); if (say) tell.textContent = say; };
    again.onclick = () => { reset(); wheel = arrangement(); draw(); tell.textContent = 'Back to the usual arrangement.'; };
    function move(id, d) { const v = seen(), i = v.indexOf(id), j = i + d; if (j < 0 || j >= v.length) return; const a = wheel.indexOf(id), b = wheel.indexOf(v[j]); wheel.splice(a, 1); wheel.splice(b, 0, id); commit(by.get(id).label + ', place ' + (j + 1)); const r = on.querySelector('[data-sat="' + id + '"] .sa-move[data-d="' + d + '"]'); if (r && !r.disabled) r.focus({ preventScroll: true }); }
    function toggle(id) {
      if (id === LOCK) return; const a = by.get(id);
      if (wheel.includes(id)) { wheel = wheel.filter((x) => x !== id); commit(a.label + ' moved to the Library'); }
      else if (seen().length >= MAX) tell.textContent = 'Nine is as many as your Eye can juggle. Take one off first.';
      else { const L = wheel.indexOf(LOCK); wheel.splice(L < 0 ? wheel.length : L, 0, id); commit(a.label + ' is on the wheel'); }
    }
    function row(id, is) {
      const a = by.get(id), r = el('li', 'sa-row'); r.dataset.sat = id; const ic = el('span', 'sa-ic'); ic.append(svg(a.icon, 26));
      const t = el('span', 'sa-t'); t.append(el('b', '', a.label), el('small', '', NOTE[id] || '')); r.append(ic, t);
      if (is) {
        const v = seen(), i = v.indexOf(id);
        for (const [d, path, name] of [[-1, 'M6 15l6-6 6 6', 'Move earlier'], [1, 'M6 9l6 6 6-6', 'Move later']]) { const b = el('button', 'sa-move'); b.type = 'button'; b.dataset.d = d; b.setAttribute('aria-label', name + ': ' + a.label); b.append(svg(path)); b.disabled = i + d < 0 || i + d >= v.length; b.onclick = () => move(id, d); r.append(b); }
        ic.classList.add('sa-grip'); ic.addEventListener('pointerdown', (e) => drag(e, r, id));
      }
      const g = el('button', 'sa-toggle'); g.type = 'button'; g.append(svg(id === LOCK ? 'M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5z' : is ? 'M5 12h14' : 'M12 5v14 M5 12h14')); g.setAttribute('aria-label', id === LOCK ? 'The Library always stays' : (is ? 'Take off the wheel: ' : 'Put on the wheel: ') + a.label); g.disabled = id === LOCK; g.onclick = () => toggle(id); r.append(g);
      return r;
    }
    // the row follows the finger and the others make room; the list itself only changes when you let go
    function drag(e, r, id) {
      if (e.button) return; e.preventDefault();
      const rows = [...on.children], from = rows.indexOf(r), step = r.offsetHeight + 6, pid = e.pointerId, y0 = e.clientY, top0 = S.el.querySelector('.sa-body').scrollTop; let to = from;
      r.classList.add('held'); if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) {}
      const mv = (ev) => {
        if (ev.pointerId !== pid || !r.isConnected) return;
        const body = S.el.querySelector('.sa-body'), box = body.getBoundingClientRect(); if (ev.clientY > box.bottom - 46) body.scrollTop += 9; else if (ev.clientY < box.top + 46) body.scrollTop -= 9;
        const dy = ev.clientY - y0 + body.scrollTop - top0; r.style.transform = `translateY(${dy}px)`;
        to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / step)));
        rows.forEach((x, i) => { if (x !== r) x.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
      };
      const up = (ev) => {
        if (ev.pointerId !== pid) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if (!r.isConnected) return; r.classList.remove('held'); rows.forEach((x) => { x.style.transform = ''; });
        if (ev.type === 'pointercancel' || to === from) return;
        const shown = seen(); shown.splice(to, 0, shown.splice(from, 1)[0]); wheel = shown.concat(wheel.filter((x) => !shown.includes(x))); commit(by.get(id).label + ', place ' + (to + 1));
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }
    function draw() {
      const v = seen(), out = have.map((a) => a.id).filter((id) => !wheel.includes(id));
      on.replaceChildren(...v.map((id) => row(id, true))); off.replaceChildren(...out.map((id) => row(id, false))); offH.hidden = !out.length; again.hidden = !read();
      sky.replaceChildren(el('i', 'sa-eye')); v.forEach((id, i) => { const a = (-150 + i * (v.length > 1 ? 300 / (v.length - 1) : 0)) * Math.PI / 180, d = el('span', 'sa-dot'); d.style.left = 50 + Math.sin(a) * 36 + '%'; d.style.top = 50 - Math.cos(a) * 40 + '%'; d.append(svg(by.get(id).icon, 17)); sky.append(d); });
    }
    tell.textContent = 'Drag by the icon, or use the arrows.'; draw();
  }

  // ---------------------------------------------------------------- registration
  const register = () => root.EyesAbility && EyesAbility.register({
    id: LOCK, label: 'Library', icon: ICONS.library, preview: 'journal', available: () => !!(root.HavenDNA && HavenDNA.has()),
    entry: 'LIBRARY_OPEN', states: { LIBRARY_OPEN: [] },
    activate(api) { S.api = api; library(); }, pose: () => null, fps: () => 0, frame() {}, back, interrupt: (why) => drop(why), suspend() {}
  });
  register();
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.el) { e.preventDefault(); e.stopImmediatePropagation(); back(); } }, true);
  // The Optic: the same arranging, where the other Organize buttons are
  function optic() {
    const at = document.getElementById('folderManage'), row = at && at.closest('.setting'); if (!row || document.getElementById('satManage')) return;
    const r = el('div', 'setting'), s = el('span', '', 'Satellites'), b = el('button', 'manage-shortcuts', 'Organize'); s.append(el('small', '', 'What rides beside your Eye, and in what order.')); b.id = 'satManage'; b.type = 'button'; b.onclick = () => arrange(); r.append(s, b); row.after(r);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', optic, { once: true }); else optic();

  root.EyesSatellites = { onWheel, arrangement, set: (w) => save(w.filter((id) => ALL.includes(id))), reset, open: () => EyesAbility.launch(LOCK, 'api'), arrange, isOpen: () => !!S.el, back, USUAL, shelf: () => shelf().map((x) => x.id) };
})(window);
