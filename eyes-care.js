/* EYES 7.0 · Care: light, a bath, company.
   Light   hold a mote of light out and it leans, opens and swallows it; the light travels down into it and glows there.
           After a few it is full, says so, and wants nothing more for a while. It never goes hungry: there is no meter
           that empties and nothing bad ever happens to an Eye you didn't feed.
   Bath    rub, and suds gather where your finger goes; then a rinse of water, a shake, and clean bright glass.
   Company stroke it slowly and it leans into your hand, half closes, hums. Quick pokes make it blink at you.
   Play    the arcade of things it already loves (Play together).
   Growing up is shown here, never changed here: the canonical days you have shared (haven-dna.js) decide it.
   Stored: eyes.care.v1 {fed:[times], bath:time, days:[last days cared]}; it is a memory, not a score. */
'use strict';
(function (root) {
  if (!root.EyesOrgan) return;
  const { el, svg, clamp, mix } = EyesOrgan, TAU = Math.PI * 2, KEY = 'eyes.care.v1', FULL = 5, REST = 3 * 3600e3;
  const TOOLS = [['light', 'Light', 'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.600 5.600l2 2 M16.400 16.400l2 2 M18.400 5.600l-2 2 M7.600 16.400l-2 2 M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0'], ['bath', 'Bath', 'M4 14a8 8 0 0 0 16 0 M3 14h18 M8 9a2 2 0 1 0 .01 0 M13 5a2.500 2.500 0 1 0 .01 0 M16 10a1.400 1.400 0 1 0 .01 0'], ['touch', 'Company', 'M12 20S4 15 4 9.500A4 4 0 0 1 12 8a4 4 0 0 1 8 1.500C20 15 12 20 12 20z'], ['play', 'Play', 'M12.600 8.600a3.200 3.200 0 1 0 6.400 0a3.200 3.200 0 1 0 -6.400 0 M3.400 20c1.200-4.600 3.600-7.900 7.600-9.800']];
  const C = { tool: 'light', mote: null, motes: [], suds: [], drops: [], spark: [], phase: '', pa: 0, finger: null, rub: 0, warm: 0, pet: 0, hum: 0, belly: [], t0: 0, acts: new Set() };
  const read = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} const now = Date.now(); return { fed: (Array.isArray(s.fed) ? s.fed : []).filter((t) => t <= now && now - t < REST), bath: s.bath <= now ? s.bath : 0 }; };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, fed: s.fed.slice(-FULL), bath: s.bath || 0 })); } catch (e) {} };
  const dna = () => { try { return HavenDNA.dna(); } catch (e) { return null; } }, who = () => (dna() && dna().name) || 'It', T = () => (dna() && dna().T) || {};
  const buzz = (p) => { try { if (navigator.vibrate && o.motion) navigator.vibrate(p); } catch (e) {} };
  const say = (a) => { if (o.say) { o.say.replaceChildren(el('span', '', a)); } };
  const pick = (...l) => l[Math.floor(Math.random() * l.length)];
  // soft, short, made on the spot; silent unless the owner has sounds on for Eye Contact
  let ac = null; function tone(f, to, d, v = .05) { try { if (root.EyesDuel && EyesDuel.sound && !EyesDuel.sound.isOn()) return; ac = ac || new (root.AudioContext || root.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const q = ac.currentTime, os = ac.createOscillator(), g = ac.createGain(); os.type = 'sine'; os.frequency.setValueAtTime(f, q); os.frequency.exponentialRampToValueAtTime(to, q + d); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(v, q + .02); g.gain.exponentialRampToValueAtTime(.0001, q + d); os.connect(g).connect(ac.destination); os.start(q); os.stop(q + d + .02); } catch (e) {} }

  const o = EyesOrgan.create({
    id: 'care', dom: 'eyesCare', label: 'Care', lift: .1, icon: 'M12 20S4 15 4 9.500A4 4 0 0 1 12 8a4 4 0 0 1 8 1.500C20 15 12 20 12 20z M9.500 12a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0 -5 0', available: () => !!(root.HavenDNA && HavenDNA.has()),
    build(s, o) {
      Object.assign(C, { motes: [], suds: [], drops: [], spark: [], belly: [], phase: '', finger: null, rub: 0, pet: 0, hum: 0, mote: null, t0: performance.now(), acts: new Set() });
      const touch = el('div', 'ca-touch'); touch.setAttribute('aria-hidden', 'true'); const p = el('div', 'or-panel'); o.say = el('div', 'or-say'); o.say.setAttribute('role', 'status'); o.say.setAttribute('aria-live', 'polite');
      const life = el('div', 'ca-life'), tools = el('div', 'ca-tools');
      for (const [id, label, icon] of TOOLS) { const b = el('button', 'ca-tool'), i = el('i'); b.type = 'button'; b.dataset.care = id; i.append(svg(icon, 28)); b.append(i, label); b.onclick = () => use(id); tools.append(b); }
      p.append(o.say, life, tools); s.append(touch, p); o.tools = tools; growing(life);
      const at = (e) => ({ x: e.clientX, y: e.clientY });
      touch.addEventListener('pointerdown', (e) => { try { touch.setPointerCapture(e.pointerId); } catch (x) {} C.finger = { ...at(e), id: e.pointerId, t: performance.now(), moved: 0 }; down(); });
      touch.addEventListener('pointermove', (e) => { const f = C.finger; if (!f || f.id !== e.pointerId) return; const n = at(e), d = Math.hypot(n.x - f.x, n.y - f.y); f.x = n.x; f.y = n.y; f.moved += d; stroke(d); o.redraw(); });
      for (const k of ['pointerup', 'pointercancel']) touch.addEventListener(k, (e) => { if (C.finger && C.finger.id === e.pointerId) { up(); C.finger = null; o.redraw(); } });
      use('light', true);
    },
    closed() { if (C.acts.size && performance.now() - C.t0 > 45000) try { root.EyesFeel && EyesFeel.report('company', { seconds: Math.round((performance.now() - C.t0) / 1000), acts: [...C.acts] }); } catch (e) {} C.finger = null; o.say = null; },
    pose(o, t, dt) {
      const g = o.g, f = C.finger; C.pet = Math.max(0, C.pet - dt * (f ? .1 : .4)); C.hum = mix(C.hum, C.pet > .25 ? 1 : 0, clamp(dt * 3)); o.tilt = 0;
      const look = (x, y, k = 1) => { if (!g) return; o.tgx = clamp((x - g.cx) / (g.size * 1.8), -1, 1) * k; o.tgy = clamp((y - g.cy) / (g.size * 1.8), -1, 1) * k; };
      if (C.phase === 'rinse') { const u = (t - C.pa) / 1700; o.tlid = u < .6 ? .93 : 0; o.tgx = 0; o.tgy = 0; if (u > .62 && u < .95) o.tilt = Math.sin(t / 26) * .1 * (1 - (u - .62) / .33); if (u >= 1) { C.phase = 'shine'; C.pa = t; C.suds = []; say(pick('Squeaky clean.', 'It can see for miles.', 'Look at that shine.')); o.squash(-1.4); tone(880, 1760, .4); } }
      else if (C.tool === 'light') { const m = C.mote; if (m) { look(m.x, m.y); const near = g ? clamp(1 - (Math.hypot(m.x - g.cx, m.y - g.cy) - g.size * .7) / (g.size * 1.3)) : 0, full = read().fed.length >= FULL; o.tpupil = full ? .8 : 1 + near * .75; o.tlid = full ? .45 * near : 0; if (full) { o.tgx *= -.5; } } else { o.tpupil = 1.05; o.tlid = 0; o.tgx = 0; o.tgy = .25; } }
      else if (C.tool === 'bath') { if (f) look(f.x, f.y, .6); o.tlid = f ? .42 : 0; o.tpupil = 1; }
      else { if (f) look(f.x, f.y, .8); else { o.tgx = 0; o.tgy = .1; } o.tlid = C.hum * .58; o.tpupil = 1 + C.hum * .3; if (f && g) o.tilt = clamp((f.x - g.cx) / g.size, -1, 1) * .09 * C.hum; }
      C.belly = C.belly.filter((b) => t - b < 9000); o.tglow = 1 + Math.min(.5, C.belly.length * .16) + C.hum * .28;
    },
    paint(c, g, o, t) {
      const a = o.u, s = t / 1000, col = g.tint; C.warm = a;
      // swallowed light, settling
      for (const b of C.belly) { const u = (t - b) / 9000, r = g.size * (.2 + .34 * u), y = g.cy + g.ry * mix(-.1, .42, Math.min(1, u * 6)), q = c.createRadialGradient(g.cx, y, 1, g.cx, y, r); q.addColorStop(0, `rgba(255,236,178,${.46 * (1 - u) * a})`); q.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = q; c.beginPath(); c.arc(g.cx, y, r, 0, TAU); c.fill(); }
      const mote = (x, y, r, al) => { const q = c.createRadialGradient(x, y, 0, x, y, r * 3.400); q.addColorStop(0, `rgba(255,252,232,${al})`); q.addColorStop(.28, `rgba(255,218,134,${al * .75})`); q.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r * 3.400, 0, TAU); c.fill(); };
      const m = C.mote; if (m && C.tool === 'light') {
        if (m.eat) { const u = clamp((t - m.eat) / 260), x = mix(m.x0, g.cx + o.gx * g.size * .25, u * u), y = mix(m.y0, g.cy + o.gy * g.size * .2, u * u); mote(x, y, 11 * (1 - u * .5), a * (1 - u * .4)); if (u >= 1) swallowed(t); }
        else if (!C.finger) { const hx = g.cx + Math.sin(s * .9) * g.size * .75, hy = g.cy + g.size * 1.6 + Math.sin(s * 1.7) * 8; m.x = o.motion ? mix(m.x, hx, .07) : hx; m.y = o.motion ? mix(m.y, hy, .07) : hy; mote(m.x, m.y, 11 + Math.sin(s * 4) * 1.2, a); } else mote(m.x, m.y, 14, a);
      }
      for (const b of C.suds) { const w = C.phase === 'rinse' ? (t - C.pa) / 700 : 0, y = g.cy + b.y * g.size + w * g.size * 1.6 * (.6 + b.k), al = a * clamp(1 - w); if (al <= 0) continue; const r = b.r * Math.min(1, (t - b.t) / 220), x = g.cx + b.x * g.size; c.fillStyle = `rgba(226,246,255,${.2 * al})`; c.strokeStyle = `rgba(240,252,255,${.62 * al})`; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = `rgba(255,${190 + b.k * 60 | 0},240,${.5 * al})`; c.beginPath(); c.arc(x, y, r * .7, 3.500, 4.700); c.stroke(); }
      if (C.phase === 'rinse') { const u = (t - C.pa) / 1100; c.strokeStyle = `rgba(170,226,255,${.6 * a * clamp(1 - u)})`; c.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = g.cx + ((i * 37) % 100 / 50 - 1) * g.size * 1.15, y = g.cy - g.size * 1.9 + ((u * 2.600 + i * .137) % 1) * g.size * 3.400; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 13); c.stroke(); } }
      if (C.phase === 'shine') { const u = (t - C.pa) / 1500; if (u > 1) C.phase = ''; else for (let i = 0; i < 5; i++) { const q = clamp(u * 1.6 - i * .12), k = Math.sin(q * Math.PI) * 13, x = g.cx + Math.cos(i * 2.100 + .5) * g.size * .72, y = g.cy + Math.sin(i * 2.100 + .5) * g.size * .62; c.strokeStyle = `rgba(255,255,255,${a * Math.sin(q * Math.PI)})`; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - k, y); c.lineTo(x + k, y); c.moveTo(x, y - k); c.lineTo(x, y + k); c.stroke(); } }
      if (C.hum > .02) for (let i = 0; i < 3; i++) { const u = (s * .45 + i / 3) % 1; c.strokeStyle = col(1.2, .32 * C.hum * (1 - u) * a); c.lineWidth = 2; c.beginPath(); c.ellipse(g.cx, g.cy, g.rx * (1.08 + u * .55), g.ry * (1.08 + u * .55), 0, 0, TAU); c.stroke(); }
    },
    busy: () => !!C.mote && C.tool === 'light' || C.phase !== '' || !!C.finger || C.hum > .05 || C.belly.length > 0
  });
  function growing(box) {
    let g = null; try { g = HavenDNA.growth(); } catch (e) {} if (!g) return; const n = Math.floor(g.maturityDays), S = HavenDNA.STAGES, a = S[g.stage].days, b = g.nextName ? S[g.stage + 1].days : 0;
    box.append(`${g.stageName}${g.branchName ? ' · ' + g.branchName : ''} · ${n} ${n === 1 ? 'day' : 'days'} together`); if (g.nextName) { const bar = el('div'), i = el('i'); i.style.transform = `scaleX(${clamp((g.maturityDays - a) / (b - a), .02, 1)})`; bar.append(i); bar.setAttribute('role', 'img'); const left = Math.ceil(g.nextInDays); bar.setAttribute('aria-label', left > 0 ? `${g.nextName} in about ${left} ${left === 1 ? 'day' : 'days'}` : `${g.nextName} soon`); box.append(bar); }
  }
  function use(id, quiet) {
    if (id === 'play') { o.close('play'); setTimeout(() => { if (root.EyesPlaytime) EyesPlaytime.open('care'); }, 420); return; }
    if (C.phase === 'rinse') return; C.tool = id; C.finger = null; for (const b of o.tools.children) b.setAttribute('aria-pressed', String(b.dataset.care === id)); if (id !== 'bath') C.suds = [];
    const s = read(), n = who(); if (id === 'light') { if (s.fed.length >= FULL) { C.mote = null; say(`${n} is full of light. Happy as it is.`); } else { fresh(); say(`Drag the light up to ${n}.`); } } else if (id === 'bath') say(Date.now() - s.bath < 2 * 3600e3 ? `${n} is still clean, but never says no to bubbles.` : `Rub ${n} until it’s all bubbles.`); else say(`Stroke ${n}, slowly.`);
    if (!quiet) { o.squash(.5); buzz(6); } o.redraw();
  }
  const fresh = () => { const g = o.g; C.mote = { x: g ? g.cx : innerWidth / 2, y: g ? g.cy + g.size * 2.200 : innerHeight * .6 }; };
  function down() { const f = C.finger; if (C.tool === 'light' && C.mote && !C.mote.eat) { C.mote.x = f.x; C.mote.y = f.y; } else if (C.tool === 'bath') stroke(0); o.redraw(); }
  function stroke(d) {
    const f = C.finger, g = o.g; if (!g) return; const on = Math.hypot((f.x - g.cx) / g.rx, (f.y - g.cy) / g.ry);
    if (C.tool === 'light') { const m = C.mote; if (!m || m.eat) return; m.x = f.x; m.y = f.y; if (on < .62) { m.eat = performance.now(); m.x0 = m.x; m.y0 = m.y; } }
    else if (C.tool === 'bath' && !C.phase && on < 1.08) { C.rub += d; if (C.rub > 11 || !C.suds.length) { C.rub = 0; const n = C.suds.length; if (n < 64) { for (let i = 0; i < 2; i++) C.suds.push({ x: (f.x - g.cx) / g.size + (Math.random() - .5) * .3, y: (f.y - g.cy) / g.size + (Math.random() - .5) * .3, r: 5 + Math.random() * 11, k: Math.random(), t: performance.now() }); if (n % 8 === 0) { tone(500 + Math.random() * 500, 900 + Math.random() * 500, .07, .02); buzz(4); } } else rinse(); } }
    else if (C.tool === 'touch' && on < 1.12) { const dt = performance.now() - (f.pt || f.t); f.pt = performance.now(); const v = d / Math.max(8, dt); if (v < 1.1 && d > .4) { C.pet = Math.min(1.3, C.pet + d * .0085); if (C.pet > .8 && !C.acts.has('affection')) { C.acts.add('affection'); say(pick(`${who()} leans into your hand.`, `${who()} hums.`, T().shyness > .6 ? `${who()} peeks, then melts.` : `${who()} could stay here.`)); tone(150, 170, 1.3, .04); buzz([14, 60, 14]); } } }
  }
  function up() { const f = C.finger; if (C.tool === 'bath' && C.suds.length > 34 && !C.phase) rinse(); else if (C.tool === 'touch' && f.moved < 8 && performance.now() - f.t < 260) { o.lid = .9; o.squash(.9); say(pick('Boop.', 'A blink for you.', T().grump > .6 ? 'Hmph.' : 'It felt that.')); } }
  function rinse() { C.phase = 'rinse'; C.pa = performance.now(); C.acts.add('bath'); const s = read(); s.bath = Date.now(); save(s); say('Rinse…'); tone(1400, 300, .9, .03); o.redraw(); }
  function swallowed(t) { C.mote = null; C.belly.push(t); C.acts.add('light'); const s = read(); s.fed.push(Date.now()); save(s); o.squash(1.7); tone(330, 620, .18, .07); buzz(14); const n = s.fed.length; say(n >= FULL ? `${who()} is full of light. That was lovely.` : pick('Gulp.', 'It went straight down.', `${who()} glows a little.`, 'More where that came from?')); if (n < FULL) setTimeout(() => { if (o.api && C.tool === 'light' && !C.mote && !C.finger) { fresh(); o.redraw(); } else if (o.api && C.tool === 'light' && !C.mote) { fresh(); } }, 900); }
  root.EyesCare = { open: o.launch, isOpen: () => !!o.api, use: (id) => use(id), state: () => ({ tool: C.tool, suds: C.suds.length, fed: read().fed.length, phase: C.phase, pet: C.pet, mote: C.mote && !C.mote.eat ? { x: C.mote.x, y: C.mote.y } : null, eye: o.g && { x: o.g.cx, y: o.g.cy, r: o.g.size } }) };
})(window);
