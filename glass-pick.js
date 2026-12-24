/* EYES 8.1 experiment · Through the Glass: choosing where he lives, in The Optic.
   A row of doorways, each with the place itself moving slowly behind it. Touch one to read about it; the button sends him,
   and The Optic closes so you can watch him go. Nothing here draws the real world: the pictures are small stills made from
   it, so opening settings costs nothing. */
'use strict';
(function (root) {
  let api = null, box = null, seen = '';
  const dims = () => root.EyesGlassDims.list, get = (id) => root.EyesGlassDims.get(id);
  function mount(a) {
    api = a; const { el, row } = a, p = a.prefs(); box = el('div', 'glass-row glass-places');
    const head = el('div', 'gp-head'), h = el('span', '', 'Where he lives'); h.append(el('small', '', 'He opens the way himself. Touch a doorway to look in.')); head.append(h); const strip = el('div', 'gp-strip'); strip.setAttribute('role', 'radiogroup'); strip.setAttribute('aria-label', 'Where he lives');
    for (const d of dims()) { const b = el('button', 'gp-door'); b.type = 'button'; b.dataset.dim = d.id; b.setAttribute('role', 'radio'); b.style.setProperty('--hue', d.hue); const ring = el('span', 'gp-ring'), pic = el('span', 'gp-pic'); const art = root.EyesGlassArt && root.EyesGlassArt[d.id]; if (art) pic.style.backgroundImage = 'url(' + art + ')'; ring.append(pic); b.append(ring, el('span', 'gp-name', d.name)); b.onclick = () => { seen = d.id; sync(); }; strip.append(b); }
    const card = el('div', 'gp-card'), text = el('div', 'gp-text'), name = el('strong', '', ''), line = el('small', '', ''); text.append(name, line); const like = el('button', 'gp-like', ''); like.type = 'button'; like.onclick = () => { const q = a.prefs(), on = q.liked.includes(seen); a.set({ liked: on ? q.liked.filter((x) => x !== seen) : q.liked.concat(seen) }); sync(); };
    const go = el('button', 'gp-go', ''); go.type = 'button'; go.onclick = () => { const id = seen; if (id === a.here()) return; if (a.prefs().turn === 'daily') a.set({ turn: 'off' }); a.travel(id); sync(); const c = document.querySelector('#settings .sheet-head button, #settings [data-close]'); if (c) c.click(); };
    const back = el('button', 'gp-back', 'Back to Sanctuary'); back.type = 'button'; back.onclick = () => { seen = 'sanctuary'; go.onclick(); }; card.append(text, like, go);
    const pick = (id, label, on, change) => { const c = el('input'); c.type = 'checkbox'; c.id = id; c.checked = on; c.setAttribute('aria-label', label); c.onchange = () => change(c.checked); return c; };
    const more = el('details', 'gp-more'), sum = el('summary', '', 'More about the place'); more.append(sum,
      row('A new place each day', 'Goes through your favourites, or all of them if you have fewer than two.', pick('glassTurn', 'A new place each day', p.turn === 'daily', (v) => { a.set({ turn: v ? 'daily' : 'off' }); const c = a.choose(); if (c !== a.here()) a.travel(c, { now: true, keep: true }); sync(); })),
      row('Follow the time of day', 'Morning is morning in there too. Off, each place keeps its best hour.', pick('glassClock', 'Follow the time of day', p.clock, (v) => a.set({ clock: v }))),
      row('Follow your weather', 'If it is raining where you are, the glass gets wet. Uses only the weather EYES already has.', pick('glassWeather', 'Follow your weather', p.weather, (v) => a.set({ weather: v }))),
      row('Sound of the place', 'Very quiet air, water or wind. Never over your music.', pick('glassAir', 'Sound of the place', p.air, (v) => a.set({ air: v }))));
    box.append(head, strip, card, back, more); box._ = { strip, name, line, like, go, back }; seen = a.here(); sync(true); return box;
  }
  function sync(first) {
    if (!box || !api) return; const p = api.prefs(), here = api.here(), d = get(seen || here), q = box._; const t = box.querySelector('#glassTurn'); if (t) t.checked = p.turn === 'daily';
    for (const b of q.strip.children) { const on = b.dataset.dim === d.id; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.classList.toggle('here', b.dataset.dim === here); b.classList.toggle('liked', p.liked.includes(b.dataset.dim)); if (on && !first && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: api.motion() ? 'smooth' : 'auto' }); }
    q.name.textContent = d.name; q.line.textContent = d.line; const liked = p.liked.includes(d.id); q.like.textContent = liked ? '★' : '☆'; q.like.setAttribute('aria-pressed', liked ? 'true' : 'false'); q.like.setAttribute('aria-label', (liked ? 'Remove ' : 'Add ') + d.name + (liked ? ' from' : ' to') + ' favourites'); q.go.textContent = d.id === here ? 'He is here' : 'Send him there'; q.go.disabled = d.id === here; q.back.hidden = here === 'sanctuary' || d.id === 'sanctuary'; box.style.setProperty('--hue', d.hue);
  }
  root.EyesGlassPick = { mount, sync, show() { if (api) { seen = api.here(); sync(true); } } };
})(typeof window === 'undefined' ? globalThis : window);
