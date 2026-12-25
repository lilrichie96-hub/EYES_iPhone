/* EYES 8.1 experiment · Through the Glass: the join between the launcher, the place and his life in it.

   launcher.js asks four small questions a frame, and only while this is running:
     step(t, L)       is he out there?          paint(P, ctx)   then paint him for me (instead of at home)
     render(t)        draw the world            fps(t, low)     how often is worth drawing
   Everything else about the launcher is as it was. At home he is the launcher's own drawing, with every gesture,
   satellite, shortcut and music control where it always is. His place stays marked while he is out, the satellite stays
   beside it, and touching it brings him back before your finger has finished pressing.

   Anything real (a call, music, a panel, an ability, an app opening) takes him home in the same frame; carry() eases the
   last few pixels so that never looks like a cut. */
'use strict';
(function (root) {
  const Boot = root.EyesGlassBoot, Wd = root.EyesGlassWorld, Lf = root.EyesGlassLife, Dims = root.EyesGlassDims, Mind = root.EyesGlassMind, Props = root.EyesGlassProps;
  if (!Boot || !Wd || !Lf || !Dims || !Mind || !Props) return;
  const clamp = Wd.clamp, mix = Wd.mix, ease = Wd.ease, $ = (id) => document.getElementById(id), ms = () => performance.now();
  const TIERS = [{ scale: 1, ms: 4, dots: 1, dpr: 1.75 }, { scale: 0.85, ms: 4, dots: 0.75, dpr: 1.5 }, { scale: 0.61, ms: 2, dots: 0.5, dpr: 1.5 }, { scale: 0.42, ms: 0, dots: 0.3, dpr: 1.3 }];
  // Reasons to be at home. `now` ones cannot wait for a flight.
  const NOW = new Set(['hidden', 'awakening', 'scene', 'panel', 'ability', 'contact', 'hangout', 'duel', 'play', 'dive', 'iris', 'drag', 'focus', 'alert', 'music', 'still', 'breach']), SOON = new Set(['notification', 'visit', 'volume', 'asleep']);
  let host = null, W = null, life = null, mind = null, things = null, canvas = null, S = null, prefs = Boot.prefs(), restarts = [];

  const say = (t) => { try { if (host) host.toast(t); } catch (e) {} };
  const temper = () => { const d = root.HavenDNA && HavenDNA.dna && HavenDNA.dna(); return Object.assign({ curiosity: 0.5, shyness: 0.5, energy: 0.5, grump: 0.5, drama: 0.5 }, d && d.T); };
  const rgbOf = (css) => { const m = String(css).match(/[\d.]+/g); return m && m.length > 2 ? m.slice(0, 3).map((x) => +x / 255) : [0.44, 0.76, 0.79]; };

  // ---------------------------------------------------------------- sound: off unless asked for, made on the spot
  let ac = null;
  function sound(name, v = 1) {
    if (!prefs.sound || !S || document.hidden || !root.navigator || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
    try {
      if (!ac) { const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return; ac = new AC(); } if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime, tone = (f, to, d, g, type = 'sine', at = 0) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + at + d); a.gain.setValueAtTime(0.0001, t + at); a.gain.exponentialRampToValueAtTime(Math.max(0.0002, g * v), t + at + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + at + d); o.connect(a).connect(ac.destination); o.start(t + at); o.stop(t + at + d + 0.03); };
      const air = (f, to, d, g, q = 1.2) => { const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), k = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = b; k.type = 'bandpass'; k.Q.value = q; k.frequency.setValueAtTime(f, t); k.frequency.exponentialRampToValueAtTime(to, t + d); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g * v, t + d * 0.3); a.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(k).connect(a).connect(ac.destination); s.start(); };
      const p = 1 + (temper().energy - 0.5) * 0.3;
      if (name === 'tap') { tone(1950, 1500, 0.07, 0.05); tone(620, 420, 0.06, 0.05, 'triangle'); }
      else if (name === 'bonk') { tone(230, 90, 0.20, 0.13, 'triangle'); tone(2300, 1700, 0.35, 0.03); tone(3100, 2900, 0.5, 0.012); }
      else if (name === 'squeak') { for (let i = 0; i < 5; i++) tone((720 - i * 60) * p, (900 - i * 85) * p, 0.16, 0.012, 'sine', 0.2 + i * 0.45); }
      else if (name === 'breath') air(700, 340, 0.9, 0.018); else if (name === 'whoosh') air(300, 1100, 0.8, 0.03, 0.8);
      else if (name === 'pop') tone(300, 760, 0.09, 0.05); else if (name === 'boop') { tone(520 * p, 300 * p, 0.13, 0.05); tone(700 * p, 980 * p, 0.12, 0.03, 'sine', 0.13); }
      else if (name === 'land') tone(150, 80, 0.12, 0.05, 'triangle'); else if (name === 'peep') tone(780 * p, 1240 * p, 0.11, 0.03);
      else if (name === 'chirp') { tone(660 * p, 880 * p, 0.12, 0.025); tone(990 * p, 1180 * p, 0.14, 0.022, 'sine', 0.14); } else if (name === 'aww') { tone(620 * p, 470 * p, 0.2, 0.025); tone(470 * p, 330 * p, 0.32, 0.025, 'sine', 0.2); }
      else if (name === 'tick') tone(900, 620, 0.04, 0.035, 'triangle'); else if (name === 'crash') { air(900, 200, 0.45, 0.06, 0.7); for (let i = 0; i < 5; i++) tone(260 + Math.random() * 500, 160, 0.09, 0.04, 'triangle', i * 0.06); }
      else if (name === 'boing') { tone(180, 420, 0.12, 0.05); tone(420, 300, 0.16, 0.03, 'sine', 0.11); } else if (name === 'splash') { air(1800, 500, 0.5, 0.045, 0.6); tone(420, 160, 0.16, 0.03); }
      else if (name === 'zap') { for (let i = 0; i < 4; i++) tone(1400 + Math.random() * 1500, 300, 0.06, 0.022, 'sawtooth', i * 0.055); } else if (name === 'charge') tone(180, 760, 1.3, 0.02, 'triangle'); else if (name === 'portal') { tone(140, 420, 1.1, 0.045); tone(210, 640, 1.2, 0.025, 'sine', 0.05); air(300, 1500, 1.1, 0.03, 0.9); }
      else if (name === 'growl') { tone(150 * p, 95 * p, 0.35, 0.04, 'triangle'); tone(158 * p, 99 * p, 0.35, 0.03, 'sine'); } else if (name === 'sneeze') { tone(500 * p, 900 * p, 0.18, 0.02); air(2600, 700, 0.22, 0.07, 0.6); tone(900 * p, 400 * p, 0.12, 0.035, 'sine', 0.19); } else if (name === 'yawn') { tone(380 * p, 640 * p, 0.45, 0.02); tone(640 * p, 260 * p, 0.7, 0.02, 'sine', 0.45); }
      else if (name === 'hum') [0, 2, 4, 2, 0].forEach((n, i) => tone(440 * p * Math.pow(2, n / 12), 440 * p * Math.pow(2, n / 12), 0.2, 0.016, 'sine', i * 0.22)); else if (name === 'rev') { tone(90, 240, 0.4, 0.03, 'sawtooth'); tone(120, 330, 0.35, 0.03, 'sawtooth', 0.42); } else if (name === 'roll') air(240, 300, 1.2, 0.018, 2);
      else if (/^note\d/.test(name)) { const f = 523.25 * Math.pow(2, [0, 2, 4, 7, 9][+name[4]] / 12); tone(f, f, 0.6, 0.045); tone(f * 3, f * 3, 0.2, 0.010); }
      else if (name === 'happy') { [0, 4, 7].forEach((n, i) => tone(620 * p * Math.pow(2, n / 12), 640 * p * Math.pow(2, n / 12), 0.15, 0.024, 'sine', i * 0.09)); }
    } catch (e) {}
  }

  /** The air of a place, very quietly: two noise bands breathing against each other. Only if asked for, never over music. */
  let air2 = null;
  function ambience() {
    const want = S && prefs.air && !document.hidden && host.visible() && !NOW.has(S.reason) && host.core.mode !== 'music' && navigator.userActivation && navigator.userActivation.hasBeenActive;
    if (!want) { if (air2) { const a = air2; air2 = null; try { a.g.gain.setTargetAtTime(0, ac.currentTime, 0.4); setTimeout(() => { try { a.s.stop(); a.g.disconnect(); } catch (e) {} }, 1800); } catch (e) {} } return; }
    try { if (!ac) { const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return; ac = new AC(); } if (ac.state === 'suspended') ac.resume(); const A = W.def.air || [300, 0.7, 0.010, 0.10];
      if (air2 && air2.id !== W.id) { const a = air2; air2 = null; a.g.gain.setTargetAtTime(0, ac.currentTime, 0.5); setTimeout(() => { try { a.s.stop(); a.g.disconnect(); } catch (e) {} }, 2200); }
      if (!air2) { const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * 0.96 + (Math.random() * 2 - 1) * 0.12; d[i] = v; } for (let i = 0; i < 2000; i++) d[i] = d[i] * (i / 2000) + d[n - 2000 + i] * (1 - i / 2000); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = A[0]; f.Q.value = A[1]; g.gain.value = 0; g.gain.setTargetAtTime(A[2] * 3, ac.currentTime, 1.5); l.frequency.value = A[3]; lg.gain.value = A[0] * 0.35; l.connect(lg).connect(f.frequency); s.connect(f).connect(g).connect(ac.destination); s.start(); l.start(); air2 = { id: W.id, s, g }; }
    } catch (e) {}
  }

  // ---------------------------------------------------------------- starting and stopping
  function start() {
    if (S || !host) return false; prefs = Boot.prefs();
    // Written down before anything can go wrong. If it cannot be written, a crash could not be caught, so we do not begin.
    if (!Boot.trying()) { say('Through the Glass needs a little free storage to start safely.'); Boot.classic('storage'); syncRows(); return false; }
    try {
      canvas = document.createElement('canvas'); canvas.id = 'glassWorld'; canvas.setAttribute('aria-hidden', 'true'); $('home').prepend(canvas);
      canvas.addEventListener('webglcontextlost', lost);
      W = Wd.create(canvas, { keep: !!root.__glassKeep, random: root.__glassRandom }); W.begin(Dims.get(choose()));
      const small = (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
      S = { tier: prefs.scene === 'light' ? 3 : Math.min(3, (small ? 2 : 0) + ease_), w: 0, h: 0, dpr: 0, t0: ms(), last: 0, dt: 0, frames: 0, good: 0, out: false, carry: null, light: null, lightAt: -1e9, accent: [0.9, 0.8, 0.5], base: [0.9, 0.8, 0.5], E: null, input: ms(), lag: null, slowFor: 0, ask: 30, proven: false, cost: 0, shown: false, ori: null, base0: null, reason: '', hold: !!root.__glassLock, lamps: [], out2: { rain: false, battery: 100, charging: null, thunder: false }, spin: 0, going: null, wasted: 0 };
      mind = Mind.create({ who, random: root.__glassRandom }); things = Props.create(W, () => W.def.phys, struck);
      life = Lf.create(W, { random: root.__glassRandom, temper, mind, props: things, mood: () => host.core.mood || {}, gentle: () => !!host.core.gentle, roam: () => prefs.roam, accent: () => S.accent, home: { dx: 0, dy: 0 }, sound, buzz: (n) => { if (prefs.sound) try { navigator.vibrate(n); } catch (e) {} }, wake: () => host.schedule(), landed: () => {},
        now: () => Date.now(), away: () => life.away, touch: () => (press ? { x: press.lx, y: press.ly } : null), outside: () => S.out2, lamps: S.lamps, arrive: arrived, icon: borrow, pic: dream });
      mind.visit(W.id);
      root.addEventListener('deviceorientation', tilt, true); return true;
    } catch (e) { fail(e); return false; }
  }
  function teardown(lose) { root.removeEventListener('deviceorientation', tilt, true); if (canvas) canvas.removeEventListener('webglcontextlost', lost); if (W) W.dispose(lose); if (canvas) canvas.remove(); if (mind) mind.save(); W = life = mind = things = canvas = S = null; air2 = null; delete document.documentElement.dataset.glass; if (ac) { try { ac.close(); } catch (e) {} ac = null; } }
  function stop(why) { if (!S && !canvas) return; keepPlace(); const c = S && S.carry; teardown(true); left = c; if (host) { try { host.redraw(); } catch (e) {} } void why; syncRows(); }
  let left = null;                                          // the last few pixels of him, if the world went away under him
  function keepPlace() { if (!S || !life || !S.out || !S.E) return; S.carry = { x: S.E.sx, y: S.E.sy, s: S.E.k / S.L.size, at: ms(), dur: 230 }; S.out = false; life.release(); }
  const who = () => { const d = (root.HavenDNA && HavenDNA.dna && HavenDNA.dna()) || {}; return { seed: d.seed >>> 0, born: +d.born || 0, name: d.name, T: d.T }; };
  /** Something he owns hit something. */
  function struck(p, what, v) { if (!S) return; if (what === 'glass') { const q = W.screen({ x: p.x, y: p.y, z: 0 }); W.ripple(q.x, q.y, clamp(v / 6, 0.4, 1.6)); if (p.mesh === 'snowball') { splat(q, p); sound('splash', 0.4); return; } if (v > 8) W.crack(q.x, q.y, 46 + v * 5); sound(v > 5 ? 'bonk' : 'tap', clamp(v / 9, 0.3, 0.9)); } else sound(p.mesh === 'ball' ? 'boop' : 'tick', clamp(v / 9, 0.15, 0.6)); }
  function splat(q, p) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, r = 12 + Math.random() * 26; W.pane.breathe(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, 20 + Math.random() * 14, 1.6); } W.pane.breathe(q.x, q.y, 52, 3); W.pane.breathe(q.x, q.y, 30, 3); p.stick = true; p.s = [1.35, 1.2, 0.30]; p.life = p.age + 2.6; W.burst({ x: p.x, y: p.y, z: 0.4 }, 22, { v: 2, s: 0.09, g: 5, c: [0.95, 0.98, 1], k: 2 }); }
  /** A picture of one of your icons, to play with. The icon itself never moves. */
  function borrow() { try { const list = [...document.querySelectorAll('#dock .dock-app img, #homeApps .home-app img')].filter((i) => i.complete && i.naturalWidth && i.getBoundingClientRect().width > 8); if (!list.length) return null; const img = list[Math.floor(Math.random() * list.length)], r = img.getBoundingClientRect(); return { img, x: r.x + r.width / 2, y: r.y + r.height / 2 }; } catch (e) { return null; } }
  /** Little pictures for his dreams. */
  function dream(x, k) { x.strokeStyle = x.fillStyle = '#eaf6ff'; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; const g = x.createRadialGradient(0, 0, 10, 0, 0, 125); g.addColorStop(0, 'rgba(150,190,230,.55)'); g.addColorStop(1, 'rgba(120,160,220,.10)'); x.save(); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 124, 0, 7); x.fill(); x.restore(); const P = (f) => { x.beginPath(); f(); x.stroke(); };
    if (k === 'ball') { P(() => x.arc(0, 0, 46, 0, 7)); P(() => x.ellipse(0, 0, 18, 46, 0, 0, 7)); P(() => { x.moveTo(-46, 0); x.lineTo(46, 0); }); } else if (k === 'fish') { P(() => x.ellipse(-8, 0, 46, 26, 0, 0, 7)); P(() => { x.moveTo(36, 0); x.lineTo(66, -24); x.lineTo(66, 24); x.closePath(); }); x.beginPath(); x.arc(-30, -6, 5, 0, 7); x.fill(); } else if (k === 'star') P(() => { for (let i = 0; i < 6; i++) { const a = -1.57 + i * 2.513; x.lineTo(Math.cos(a) * 54, Math.sin(a) * 54); } }); else if (k === 'rocket') { P(() => { x.moveTo(0, -60); x.quadraticCurveTo(30, -20, 20, 34); x.lineTo(-20, 34); x.quadraticCurveTo(-30, -20, 0, -60); }); P(() => { x.moveTo(-20, 14); x.lineTo(-40, 44); x.lineTo(-18, 34); x.moveTo(20, 14); x.lineTo(40, 44); x.lineTo(18, 34); }); P(() => { x.moveTo(0, 44); x.lineTo(0, 62); }); } else if (k === 'moon') P(() => { x.arc(0, 0, 48, 0.7, 5.6); x.quadraticCurveTo(0, 0, Math.cos(0.7) * 48, Math.sin(0.7) * 48); }); else if (k === 'heart') P(() => { x.moveTo(0, 44); x.bezierCurveTo(-80, -10, -36, -66, 0, -26); x.bezierCurveTo(36, -66, 80, -10, 0, 44); }); else { P(() => { x.moveTo(-62, 0); x.quadraticCurveTo(0, -58, 62, 0); x.quadraticCurveTo(0, 58, -62, 0); }); P(() => x.arc(0, 0, 20, 0, 7)); } }

  // ---------------------------------------------------------------- dimensions
  const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
  /** Which one to begin in. Rotation goes through the favourites (or all of them), one a day. */
  function choose() { const p = prefs; if (p.turn === 'daily') { const l = (p.liked.length > 1 ? p.liked : Dims.list.filter((d) => !d.plain).map((d) => d.id)).filter(Dims.has); return l[today() % l.length]; } return Dims.has(p.dim) ? p.dim : 'sanctuary'; }
  /** Go there. He opens a door and walks through it; if anything needs him first, or you are in a hurry, it simply happens. */
  function travel(id, o = {}) {
    if (!Dims.has(id)) return false; Boot.set({ dim: id }); prefs = Boot.prefs(); if (!S || (W.id === id && !W.heading)) return false; if (W.heading === id) return true; if (W.heading) W.cancel(); if (W.id === id) return false;
    W.prepare(Dims.get(id)); S.going = { id, at: ms(), show: !o.now && host.core.motion }; host.schedule(); if (!host.core.motion) push(); return true;
  }
  /** With Motion off nothing is drawn between events, so the change has to ask for its own few frames. */
  function push() { if (!S || !S.going || host.core.motion) return; try { host.redraw(); } catch (e) {} setTimeout(push, 120); }
  /** Half way through a door is not a place to be left: whatever interrupts, you still arrive. */
  function finishTravel() { if (!S || !W.heading) return; if (!W.prepared()) return; life.release(); arrived(); }
  function arrived() { if (!W.heading) return; const s = S; W.swap(); s.going = null; s.lightAt = -1e9; W.pane.clear(); mind.visit(W.id); things.open(); if (root.EyesGlassPick) try { EyesGlassPick.sync(); } catch (e) {} }
  function journey(why) {
    const g = S.going; if (!g) return; const n = ms();
    if (n - g.at > 20000) { W.cancel(); S.going = null; return; }                      // it never became ready
    if (g.started) { if (life.name !== 'travel' && W.heading) finishTravel(); return; }
    if (why && why !== 'touch') { if (!g.show || NOW.has(why) && n - g.at > 2500 && why !== 'panel') finishTravel(); return; }   // The Optic is still open: wait for it to close
    if (!g.show) { finishTravel(); return; } g.started = true; life.react('travel', { def: Dims.get(g.id), quick: false });
  }

  /** It broke. The launcher must not notice: Classic takes over in this same frame, and the mark stays for next time. */
  function fail(e) { const why = String((e && e.message) || e || 'unknown').slice(0, 140); try { console.warn('glass: ' + why); } catch (x) {} Boot.note(why); stop('fail'); Boot.closed(false); if (/no WebGL|shader|frame buffer/.test(why)) { Boot.classic(why); say('This phone can’t show Through the Glass. Classic home is back.'); } else { const t = Date.now(); restarts = restarts.filter((x) => t - x < 5 * 60000); restarts.push(t); if (restarts.length > 2) { Boot.classic(why); say('Through the Glass kept stopping, so Classic home is back. The Optic says why.'); } else { again = true; setTimeout(revive, 4000 * restarts.length); } } syncRows(); }
  function lost(ev) {
    // Android takes graphics memory back from whatever is not on screen, and often only says so once you are home again.
    // So a loss while hidden, or soon after coming back, is ordinary housekeeping: start again, and never count it.
    ev.preventDefault(); const hidden = document.hidden || !host.visible(), back = ms() - shownAt < 12000 && hiddenFor > 0; stop('lost'); Boot.closed(true); again = true; if (hidden) return; if (back) { setTimeout(revive, 350); return; }
    const t = Date.now(); restarts = restarts.filter((x) => t - x < 5 * 60000); restarts.push(t); Boot.note('the graphics stopped');
    if (restarts.length > 3) { again = false; Boot.classic('the graphics stopped ' + restarts.length + ' times in five minutes'); say('The graphics kept stopping, so Classic home is back. The Optic says why.'); syncRows(); }
    else { ease_ = Math.min(3, ease_ + 1); setTimeout(revive, 900 * restarts.length); }                          // and ask for less this time
  }
  let again = false, shownAt = -1e9, hiddenFor = 0, hidAt = 0, ease_ = 0;                       // ease_: how much lighter to start after real trouble
  function revive() { if (again && !S && Boot.glass() && host.visible() && !document.hidden) { again = false; if (start()) host.schedule(); } }
  function visible(on) {
    if (!host) return; if (on) { if (hidAt) { hiddenFor = ms() - hidAt; hidAt = 0; shownAt = ms(); } } else if (!hidAt) hidAt = ms();
    if (!on) { if (S) { const fine = true;      /* he got as far as being put away by you, so nothing froze */ if (mind) { mind.visit(W.id, S.wasted / 60); S.wasted = 0; mind.save(); } if (W.heading) { try { finishTravel(); } catch (e) { W.cancel(); } } keepPlace(); S.carry = null; Boot.closed(fine); S.last = 0; if (ac) try { ac.suspend(); } catch (e) {} } return; }
    if (S) { Boot.opened(); S.last = 0; S.input = ms(); S.lag = null; } else revive();
  }
  function setMode(mode) { Boot.set({ mode }); if (root.EyesSolid) EyesSolid.refresh(); if (mode === 'glass') { Boot.closed(true); restarts = []; ease_ = 0; start(); } else { Boot.classic('chosen'); stop('chosen'); } prefs = Boot.prefs(); syncRows(); if (root.EyesGlassPick) EyesGlassPick.show(); if (host) host.schedule(); }

  // ---------------------------------------------------------------- each frame
  /** L: { w, h, dpr, blocked, still } → true while he is out there. */
  function step(t, L) {
    if (!S) return false;
    try {
      if (!W.readyNow(ms() - S.t0 > 6000)) return false;
      const n = ms(), size = Math.min(L.w * 0.235, 101, L.h * 0.125), dpr = root.devicePixelRatio || 1; if (S.w !== L.w || S.h !== L.h || S.dpr !== dpr || S.resize) fit(L.w, L.h, dpr, size);
      S.dt = S.last ? (n - S.last) / 1000 : 0.016; if (S.last && !L.still) watchPace(n - S.last); S.last = n; S.still = L.still; S.L = { size };
      const why = L.blocked || ''; S.reason = why;
      if (NOW.has(why)) { if (life.away) keepPlace(); else life.summon(); } else if (SOON.has(why)) life.summon(320);
      journey(why); if (!S) return false; notice(L, why); S.out = life.update(Math.min(S.dt, 0.05), why); mind.tick(Math.min(S.dt, 0.25), { away: S.out, idle: (n - S.input) / 1000, charging: S.out2.charging, asleep: why === 'asleep' }); S.wasted += Math.min(S.dt, 1); S.low = L.low; poise(solidOk(why)); S.body = S.out || S.sol > 0.004; return S.body;
    } catch (e) { fail(e); return false; }
  }
  /** The world on your side: only what the launcher already knows. Nothing new is asked of the phone. */
  function notice(L, why) {
    const o = S.out2, st = host.core.state || {}, n = ms(); o.battery = +st.battery || 100; const c = !!st.charging; if (o.charging !== null && c !== o.charging && st.known !== false && !NOW.has(why) && !SOON.has(why) && host.core.motion && !W.heading && S.shown) { if (c) life.react('charge'); else if (life.away) life.react('unplug'); } o.charging = c;
    if (n - (o.at || -1e9) > 30000) { o.at = n; let w = null; if (prefs.weather) try { const D = root.EyesWeatherData, v = D && D.nowView && D.nowView(D.readCache()); if (v && v.available && v.cond && v.age < 3 * 3600e3) w = String(v.cond.kind || ''); } catch (e) {} o.kind = w || ''; o.rain = /rain|drizzle|storm|thunder|shower/.test(o.kind); o.thunder = /storm|thunder/.test(o.kind); if (W.dim.S1) W.dim.S1.storm = o.rain; }
    if (root.__glassWeather) { o.rain = root.__glassWeather === 'rain'; }
    S.drops = (S.drops || 0) + ((o.rain ? 0.55 : 0) - (S.drops || 0)) * Math.min(1, S.dt * 0.5);
    // shaken, not stirred
    if (S.ori) { const q = S.ori, d = S.last3 ? Math.hypot(q.b - S.last3.b, q.g - S.last3.g) : 0; S.last3 = { b: q.b, g: q.g }; S.spin = Math.max(0, S.spin * Math.exp(-S.dt * 1.1) + (d > 3 ? d : 0)); if (S.spin > 170 && !NOW.has(why) && !SOON.has(why) && host.core.motion && !W.heading && life.name !== 'dizzy') { S.spin = 0; life.react('dizzy'); } }
    const f = W.dim.S1 && W.dim.S1.flash > 0.95; if (f && !S.boomed && life.away === false && !why && Math.random() < 0.5) life.react('thunder'); S.boomed = f;
    ambience();
  }
  /** 8.5: at home he is the same solid creature as out there. S.sol says how solid (1) or how much like the flat drawing (0): it
      only eases to flat for the few things that still repaint him themselves, so nothing ever cuts. */
  const FLAT = new Set(['hidden', 'still', 'awakening', 'scene', 'contact', 'hangout', 'duel', 'play', 'breach']), wheelOnly = () => { try { return root.EyesAbility.state() === 'WHEEL_OPEN'; } catch (e) { return false; } };
  const solidOk = (why) => prefs.solid !== false && !root.__flat && S.shown && !FLAT.has(why) && (why !== 'ability' || wheelOnly());
  const S3 = () => !!(root.EyesSolid && EyesSolid.on());
  function poise(on) { if (S.reason === 'breach' && !S.out) { S.sol = 0; return; }      // 9.0: BREACH paints him itself, from its first frame
    if (!on && !S.out && S3()) { S.sol = 0; return; }      // eye-solid.js carries him from here in the same frame, just as solid
    if (on && S3()) { S.sol = 1; return; } S.sol = S.out ? 1 : clamp((S.sol || 0) + (on ? 1 : -1) * S.dt / 0.24); }
  /** His head follows his gaze on a soft spring: the iris gets there first, then the rest of him comes round. */
  function turnHead(P) {
    const H = S.head || (S.head = { x: 0, y: 0, vx: 0, vy: 0 }), q = (1 - 0.62 * clamp(P.music || 0)) * (S.reason === 'ability' ? 0.35 : 1), d = Math.min(S.dt || 0.016, 0.04), w = host.core.gentle ? 9 : 15, z = 0.78;
    for (const [k, v, t] of [['x', 'vx', P.gaze.x * q], ['y', 'vy', P.gaze.y * q]]) { H[v] += (w * w * (t - H[k]) - 2 * z * w * H[v]) * d; H[k] += H[v] * d; }
    const on = clamp(P.music || 0), beat = clamp((P.haloBoost || 0) * 1.4, 0, 1); S.sway = mix(S.sway || 0, on * (beat > 0.02 ? 1 : 0.25), 1 - Math.exp(-d * 1.6)); S.nod = mix(S.nod || 0, on * beat, 1 - Math.exp(-d * 9));      // music moves all of him a little: a slow sway, a small nod on the beat
    const k = host.core.gentle ? 0.35 : 1; H.sx = 0.30 * S.sway * k * Math.sin(ms() / 1000 * 1.55); H.sy = 0.22 * S.nod * k;
    // asleep his whole head sinks a little and rises with each breath
    S.doze = mix(S.doze || 0, clamp(P.sleepDim || 0), 1 - Math.exp(-d * 1.2)); H.sy += S.doze * (0.42 + 0.16 * (P.breathing || 0)) * k;
    return { x: H.x + H.sx, y: H.y + H.sy, lx: clamp(P.gaze.x * q - H.x, -0.7, 0.7) * 0.75, ly: clamp(P.gaze.y * q - H.y, -0.7, 0.7) * 0.75 };
  }
  /** Lights that touch him at home: a finger on the glass, on the side where it is, and the charger. */
  function homeLights() {
    // on the charger the light comes up from underneath him, slowly in and out
    const here = S.body || S3(), on = S.out2.charging && here && !S.out ? 1 : 0; S.feed = mix(S.feed || 0, on, 1 - Math.exp(-S.dt * 1.5)); const L = [];
    if (S.feed > 0.02) { const h = W.px(S.w / 2, S.h * 0.49, W.HOME_Z), c = S.accent || [1, 0.9, 0.7]; L.push({ x: h.x, y: h.y - 1.25, z: h.z - 0.55, r: 1.1, a: S.feed * (host.core.gentle ? 0.5 : 0.52 + 0.28 * Math.sin(ms() / 1000 * 1.9)), c: c.map((v) => 0.25 + 0.75 * v) }); }
    const f = S.finger, up = f && f.on ? 1 : 0; S.fl = mix(S.fl || 0, up, 1 - Math.exp(-S.dt * (up ? 14 : 5))); if (here && f && S.fl >= 0.02) {
    const p = W.px(f.x, f.y, W.HOME_Z - 1.15), c = S.accent || [1, 0.9, 0.7]; L.push({ x: p.x, y: p.y, z: p.z, r: 1.15, a: 0.85 * S.fl, c: c.map((v) => 0.35 + 0.65 * v) }); } return here && L.length ? L.concat(S.lamps || []) : S.lamps;
  }
  function fit(w, h, dpr, size) {
    const first = !S.w, old = { w: S.w, h: S.h }; S.w = w; S.h = h; S.dpr = dpr; S.resize = false; W.resize(w, h, dpr, size, TIERS[S.tier]);
    // Opening or closing a folding phone arrives here as a very different window.
    if (!first && (Math.abs(w / old.w - 1) > 0.28 || Math.abs(h / old.h - 1) > 0.28) && !NOW.has(S.reason) && !host.core.gentle && host.core.motion) life.react('fold', { open: w * h > old.w * old.h });
  }
  /** Paint him into his own small picture and say where it goes. Returns what launcher.js expects from a painter. */
  function paint(P, ctx, L) {
    const none = { gx: 0, gy: 0, irisRadius: 0, irisOpacity: 0, pupilR: 0, light: 0, size: P.size, rx: P.rx, ry: P.ry };
    try {
      const F = life.F, c = W.eyeCtx, N = W.TEX, k = N / 2 / W.SPAN / Math.max(P.rx, P.ry), a = life.B.anchor, up = F.up == null ? P.lids.upper : F.up, low = F.low == null ? P.lids.lower : F.low, b = Math.max(F.blink, F.up == null ? 0 : 0);
      S.base = P.lidColor ? P.lidColor.map((v) => v / 255) : rgbOf(P.color(1, 1)); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N); c.setTransform(N / 2 / W.SPAN / P.rx, 0, 0, N / 2 / W.SPAN / P.ry, N / 2, N / 2); void k;
      const lids = { upper: clamp(Math.max(mix(up, P.lids.upper, a), b)), lower: clamp(Math.max(mix(low, P.lids.lower, a), b * 0.5)) }, hd = turnHead(P), g = { x: mix(F.gaze.x, mix(P.gaze.x, hd.lx, S.sol), a), y: mix(F.gaze.y, mix(P.gaze.y, hd.ly, S.sol), a) };
      // 9.2: Gloop's lids and edge are painted over him by the launcher (skins.paintAround), as long as all of him can be seen
      const was = S.E, seen = P.gooey && was && !was.side && !(was.ghost > 0.01) && was.alpha > 0.98 && was.far < 0.05 && !(was.cut > 0.02); S.goo = seen ? { lids: { upper: lids.upper, lower: lids.lower } } : null; if (seen) lids.upper = lids.lower = 0;
      // 8.2: out in the world he is small and brightly lit, so his own iris is drawn a little bigger there. Same DNA, same
      // shapes, same colours, and at home (a = 1) nothing is added at all, so the two still meet without a jump.
      const hz = clamp((life.B.z - 3.4) / 7), far = hz * hz * (3 - 2 * hz), HK = P.hooks || {}; g.x *= mix(1, 1.12, far); g.y *= mix(1, 0.92, far); { const q = S.goo ? S.goo.lids : lids; q.upper = Math.max(q.upper, F.auto || 0); q.lower = Math.max(q.lower, (F.auto || 0) * 0.4); }
      const drawn = (HavenRender.paintFlat || HavenRender.paintEye)(c, Object.assign({}, P, { material: Object.assign({}, P.material, { catch: (P.material ? P.material.catch : 1) * (1 - S.sol) }), cx: 0, cy: 0, pose: { tilt: 0, sx: 1, sy: 1, glow: (P.pose.glow || 1) * mix(F.glow, 1, a), focus: P.pose.focus }, gaze: g, lids, pupilScale: P.pupilScale * mix(F.pupil, 1, a) * mix(1, 1.20, far), irisScaleK: (P.irisScaleK == null ? 1 : P.irisScaleK) * mix(1, 1.34, far), haloReach: 1.0001, hooks: far > 0.01 ? Object.assign({}, HK, { paintMaterial: (x, o) => { if (!P.gooey) lift(x, o, P, far, F); if (HK.paintMaterial) HK.paintMaterial(x, o); } }) : HK }));
      S.iris = drawn ? [drawn.gx / P.rx, drawn.gy / P.ry, drawn.irisRadius * RING / P.rx, far] : [0, 0, 0.5, far];
      const E = life.shape({ iris: S.iris, size: P.size, rx: P.rx, ry: P.ry, dx: P.cx - S.w / 2, dy: P.cy - S.h * 0.49, pose: P.pose, look: { x: hd.x * S.sol, y: hd.y * S.sol }, sol: S.out ? Math.max(S.sol, 1 - a) : S.sol, halo: (P.material ? P.material.halo : 1) * (1 + (P.haloBoost || 0)), base: S.base }); S.E = E; S.L.size = P.size; if (S.goo) Object.assign(S.goo, { cx: E.sx, cy: E.sy, rx: E.rx, ry: E.ry, m: E.m });
      if (life.wink) { /* the reflection, on its own */ E.ghost *= 0.35; }
      place(ctx, P, 1 - a);
      if (a > 0.99 && drawn) { const R = E.R, ix = drawn.gx / P.rx, iy = drawn.gy / P.ry, iz = Math.sqrt(Math.max(0, 1 - ix * ix - iy * iy)); return Object.assign({}, drawn, { gx: (ix * R[0] + iy * R[1] + iz * R[2]) * P.rx, gy: (ix * R[3] + iy * R[4] + iz * R[5]) * P.ry }); }   // where his iris really is, for the buttons that live in it
    } catch (e) {
      // If only his solid body at home is the trouble, he goes back to the flat drawing in this same frame and the place stays.
      if (S && !S.out && S.sol > 0) { S.sol = 0; S.body = false; try { console.warn('glass: solid at home: ' + (e && e.message)); } catch (x) {} Boot.note('3D at home: ' + String((e && e.message) || e).slice(0, 100)); Boot.set({ solid: false }); prefs = Boot.prefs(); if (root.EyesSolid) EyesSolid.refresh(); syncRows(); say('Your Eye is back to its flat look at home, because 3D had trouble here. You can turn it on again in The Optic.'); return home(ctx, P); }
      fail(e);
    }
    return none;
  }
  /** Out in a world he is a third of the size and the light is not his own, so his iris gets a little help: the same light he
      already has, a bit wider and a bit deeper, fading out into the rest of him. No outline and nothing that is not his.
      k is 0 at home, where he is exactly the picture he has always been, and grows as he goes. */
  const RING = 0.86;
  function lift(x, o, P, k, F) {
    if (k < 0.01) return; const D = root.HavenDNA, q = P.color, r = o.irisRadius, t = o.t || 0, dna = P.dna || (D && D.dna && D.dna()); x.save();
    const s = x.createRadialGradient(o.gx, o.gy, r * 0.75, o.gx, o.gy, r * 1.75); s.addColorStop(0, 'rgba(3,5,8,' + 0.40 * k + ')'); s.addColorStop(1, 'rgba(3,5,8,0)'); x.fillStyle = s; x.beginPath(); x.ellipse(0, 0, P.rx, P.ry, 0, 0, 7); x.fill();
    const f = x.createRadialGradient(o.gx, o.gy, r * 0.08, o.gx, o.gy, r * 1.12); f.addColorStop(0, q(1.1, 0.42 * k)); f.addColorStop(0.45, q(0.95, 0.34 * k)); f.addColorStop(0.78, q(0.85, 0.26 * k)); f.addColorStop(1, q(0.7, 0)); x.fillStyle = f; x.beginPath(); x.arc(o.gx, o.gy, r * 1.12, 0, 7); x.fill();
    if (D && D.paintIris) for (const d of [-0.007, 0.007]) D.paintIris(x, { dna, gx: o.gx + d * o.size, gy: o.gy + d * o.size, irisRadius: r, size: o.size, t, pupilR: o.size * 0.17 * P.pupilScale * F.pupil, alpha: 0.80 * k, own: P.own !== false, tint: q, motion: P.motion !== false, lowPower: !!P.lowPower });
    x.restore();
  }
  function home(c, P) { if (S3()) { if (S && S.shown && W && W.light) EyesSolid.light = W.light; let key = null; if (S && S.shown && W && W.light) try { key = W.key(W.px(P.cx, P.cy, W.HOME_Z), homeLights()); } catch (e) {} return HavenRender.paintEye(c, Object.assign({}, P, S ? { turn: turnHead(P), haloK: 0.75, key } : {})); } under(c, P); return HavenRender.paintEye(c, P); }
  /** Where he lives, while he is out. Nothing shows while you leave the screen alone. As he goes, and whenever a finger comes
      down, a pair of closed lids is there for a moment to say: this is his place, touch it and he comes. */
  function place(ctx, P, a) {
    const n = ms(), e = S.E, x = S.w / 2, y = S.h * 0.49, r = P.size; if (life.away && !S.leftAt) S.leftAt = n; const want = press || n - Math.max(S.touchAt || -1e9, S.leftAt || -1e9) < 1300 ? 1 : 0; S.place = mix(S.place || 0, want, 1 - Math.exp(-S.dt * (want ? 9 : 2.6)));
    if (e) a *= clamp((Math.hypot(e.sx - x, e.sy - y) - e.rx * 0.9) / r + (e.z > 6 ? 1 : 0)); a *= S.place; if (a <= 0.02) return; const q = P.color; ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.lineCap = 'round'; ctx.lineWidth = 1.6; ctx.strokeStyle = q(1.4, a * 0.55);
    ctx.beginPath(); ctx.moveTo(x - r * 0.42, y - r * 0.02); ctx.quadraticCurveTo(x, y + r * 0.26, x + r * 0.42, y - r * 0.02); ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = q(1.3, a * 0.32); for (const k of [-0.26, 0, 0.26]) { const u = k / 0.42, cy = y + r * 0.12 * (1 - u * u); ctx.beginPath(); ctx.moveTo(x + k * r, cy + r * 0.04); ctx.lineTo(x + k * r * 1.18, cy + r * 0.12); ctx.stroke(); } ctx.restore();
  }
  /** At home in here he is solid too: the lid is part of him, not a gap you see the sky through. Painted under his own picture. */
  function under(ctx, P) {
    if (!S || !S.shown || S.out) return; try { const b = rgbOf(P.color(1, 1)), c = (k) => 'rgb(' + b.map((x) => Math.round(clamp(x * k * 0.85) * 255)).join(',') + ')'; ctx.save(); ctx.translate(P.cx, P.cy); ctx.rotate(P.pose.tilt); ctx.scale(P.pose.sx * P.rx, P.pose.sy * P.ry); const g = ctx.createRadialGradient(0.36, -0.52, 0.05, 0.1, -0.2, 1.35); g.addColorStop(0, c(0.25)); g.addColorStop(0.45, c(0.21)); g.addColorStop(1, c(0.10)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 0.995, 0, 7); ctx.fill(); ctx.restore(); } catch (e) {}
  }
  const lightOf = (def) => S.lit[def.id] || (S.lit[def.id] = Wd.light(def.day, prefs.clock ? S.hour : def.best, document.documentElement.dataset.skin));
  /** How bright is it behind the clock, and behind the dock? Worked out from the light of the place, so nothing is read back
      from the graphics chip. He counts too: if he drifts up behind the time, the shade behind it deepens for him. */
  const LOWLIT = { sanctuary: 0.16, circuit: 0.10, abyss: 0.62, lunar: 0.30, spring: 0.34, frost: 0.62, simple: 0.05 };
  function legible(n) {
    if (n - (S.legAt || -1e9) < 900) return; S.legAt = n; const L = W.light; if (!L) return; const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, st = document.documentElement.style; let top = clamp((lum(L.top) * 0.6 + lum(L.mid) * 0.5) * 1.35); if (W.id === 'lunar') top = Math.max(top, 0.42); if (W.id === 'frost' || W.id === 'spring') top = Math.max(top, 0.30); const e = S.E; if (e && e.sy - e.ry < S.h * 0.27 && e.sy > 0 && e.sx < S.w * 0.85) top = Math.max(top, 0.8);
    const low = clamp((LOWLIT[W.id] || 0.4) * (0.45 + 0.55 * L.day) + 0.10), hue = W.def.hue, rgb = [1, 3, 5].map((i) => parseInt(hue.slice(i, i + 2), 16)).join(', '), k = top.toFixed(2) + low.toFixed(2) + rgb; if (k === S.leg) return; S.leg = k; st.setProperty('--gt', top.toFixed(2)); st.setProperty('--gd', low.toFixed(2)); st.setProperty('--gh', rgb);
  }
  function render(t) {
    if (!S) return; if (!S.w || !W.readyNow()) return;
    try {
      const n = ms(); if (n - S.lightAt > 20000 || S.lightAt < 0) { S.lightAt = n; const d = new Date(); S.hour = d.getHours() + d.getMinutes() / 60; S.lit = {}; }
      const dna = root.HavenDNA && HavenDNA.dna && HavenDNA.dna(), sk = document.documentElement.dataset.skin, own = !sk || sk === 'original'; S.accent = own && dna ? dna.accent.map((x) => x / 255) : S.base;
      const T = W.time, g = host.core.gentle ? 0.35 : 1, o = S.ori && S.base0 && tiltOn() ? { x: clamp((S.ori.g - S.base0.g) / 24, -1, 1), y: clamp((S.ori.b - S.base0.b) / 24, -1, 1) } : { x: 0, y: 0 };
      W.cam.tx = (o.x * 0.62 + 0.07 * Math.sin(T * 0.11)) * g; W.cam.ty = (o.y * 0.5 + 0.05 * Math.sin(T * 0.083 + 1)) * g;
      W.render({ dt: S.dt, light: lightOf, accent: S.accent, drops: S.drops, lamps: homeLights(), gentle: host.core.gentle, eye: S.body ? S.E : null, still: S.still, low: S.low, fresh: S.frames < 3 }); legible(n);
      S.frames++; if (W.gl.isContextLost()) return; S.good++; S.cost = mix(S.cost || 4, ms() - n, 0.06);
      if (!S.shown && S.frames > 2) { S.shown = true; document.documentElement.dataset.glass = 'on'; if (S.hello) { S.hello = false; life.soon(1.6); } }
      if (!S.proven && n - S.t0 > Boot.PROVEN && S.good > 60) { const err = W.gl.getError(); if (err) throw Error('graphics error ' + err); S.proven = true; Boot.proven(); }
      knocking(n);
    } catch (e) { fail(e); }
  }
  /** After being let go in mid-air: the few pixels between there and home, eased in the launcher's own drawing. */
  function carry(pose, size) { const c = S ? S.carry : left; if (!c) return; const u = (ms() - c.at) / c.dur; if (u >= 1) { if (S) S.carry = null; left = null; return; } const k = 1 - Wd.ease(u), w = innerWidth, h = innerHeight; pose.x += (c.x - w / 2) * k; pose.y += (c.y - h * 0.49) * k; const s = Math.pow(clamp(c.s, 0.08, 3), k); pose.sx *= s; pose.sy *= s; void size; }
  function fps(t, low) {
    if (!S) return 0; if ((S.carry && ms() - S.carry.at < S.carry.dur)) return (S.ask = 60); const idle = ms() - S.input, light = prefs.scene === 'light';
    if (!S.shown) return (S.ask = 30);
    if (life.away || life.act) { const z = life.B.z, fast = z < 4 || Math.hypot(life.B.vx, life.B.vy) > 3; return (S.ask = low ? 24 : light ? 30 : fast ? 60 : 45); }
    if (W.busy()) return (S.ask = low ? 20 : light ? 30 : W.ripples.length || W.sparks.length ? 60 : 30);
    return (S.ask = low ? 10 : light ? 12 : idle < 20000 ? 30 : idle < 120000 ? 20 : 12);
  }
  /** If the picture keeps arriving late, make it smaller. If even the smallest is late, say so and go home. */
  function watchPace(gap) {
    if (S.hold || S.ask < 40 || gap > 400) { S.lag = null; return; } const r = gap / (1000 / S.ask); S.lag = S.lag == null ? r : mix(S.lag, r, 0.06);
    if (S.lag > 1.55) S.slowFor += gap; else S.slowFor = Math.max(0, S.slowFor - gap * 2);
    if (S.tier < 3 && S.slowFor > 2200) { S.tier++; S.slowFor = 0; S.lag = null; S.resize = true; }
    else if (S.tier === 3 && S.slowFor > 20000 && gap > 80) { Boot.classic('it was too heavy for this device'); stop('slow'); say('Through the Glass is too heavy for this device, so Classic home is back.'); }
  }

  // ---------------------------------------------------------------- your side of the glass
  const free = (e) => S && S.shown && host.visible() && !NOW.has(S.reason) && !(e.target && e.target.closest && e.target.closest('#abilitySatellite,#eyesIris,#eyesSolo,#eyesGba,.eo-layer,#eyesSat,#abilityWheel,#eyesDock,#eyesPlaytime,#eyesPlay,#eyesContact,button,a,input,select,textarea,.sheet,.dialog,#music,#irisReach,#livingConstellation,.home-app,.dock-app,[role="dialog"],[aria-modal]'));
  let press = null, taps = [], knocked = { t: -1e9, n: 0 };
  function down(e) {
    if (!S) return; S.input = ms(); if (life) life.touched(); if (e.isPrimary) S.finger = { x: e.clientX, y: e.clientY, on: true }; if (!e.isPrimary || !free(e) || !host.core.motion) { press = null; return; }
    const x = e.clientX, y = e.clientY, size = S.L ? S.L.size : 90, dh = Math.hypot(x - S.w / 2, y - S.h * 0.49), atHome = dh < Math.max(size * 1.06, 60); press = { id: e.pointerId, x, y, lx: x, ly: y, len: 0, on: false, box: { x0: x, x1: x, y0: y, y1: y, len: 0 }, home: dh < size * 1.9 && !life.away, t: ms() };
    if (life.name === 'travel' && W.heading && W.prepared()) { finishTravel(); W.ripple(x, y, 1.2, 1.4); host.schedule(); return; }           // in a hurry
    if (atHome) { if (life.away) { life.summon(); W.ripple(x, y, 0.6, 1); } press.near = true; host.schedule(); return; }          // his own place: always him, always now
    W.ripple(x, y, 0.75, 1.25); sound('tap', 0.5);
    if (!taps.length && ms() - knocked.t > 1200 && life.away && S.E && Math.hypot(x - S.E.sx, y - S.E.sy) < Math.max(26, S.E.rx * 1.02)) { life.poked(); if (!life.drawing) life.react('poke', { x, y }); press.near = true; }
    host.schedule();
  }
  function move(e) {
    if (S && S.finger && S.finger.on && e.isPrimary) { S.finger.x = e.clientX; S.finger.y = e.clientY; }
    if (!press || !S || e.pointerId !== press.id) return; const l = Math.hypot(e.clientX - press.lx, e.clientY - press.ly); if (l < 3) return; press.len += l; const b = press.box; b.len = press.len; b.x0 = Math.min(b.x0, e.clientX); b.x1 = Math.max(b.x1, e.clientX); b.y0 = Math.min(b.y0, e.clientY); b.y1 = Math.max(b.y1, e.clientY); S.input = ms();
    if (press.len > 22 && !press.near && !NOW.has(S.reason)) { W.pane.line(press.lx, press.ly, e.clientX, e.clientY, (x, y) => { W.pane.wipe(x, y, 10, 1); W.pane.glow(x, y, 11, 0.62); }, 4); press.on = true;
      const tallish = b.y1 - b.y0 > (b.x1 - b.x0) * 2.4; if (life.name === 'halfHeart' || life.name === 'hideSeek') { /* he is waiting for exactly this */ } else if (life.act === 'follow') life.finger({ x: e.clientX, y: e.clientY, on: true, box: b }); else if (press.len > (tallish ? 420 : 170) && !press.home && !SOON.has(S.reason) && !life.drawing) { life.finger({ x: e.clientX, y: e.clientY, on: true, box: b }); life.react('follow'); } }
    press.lx = e.clientX; press.ly = e.clientY; host.schedule();
  }
  function up(e) { if (S && S.finger && e.isPrimary) S.finger.on = false; if (!press || !S || e.pointerId !== press.id) return; if (press.len < 16 && !press.near && ms() - press.t < 420) { life.hear(1); if (!life.listening) taps.push({ x: press.x, y: press.y, t: ms() }); else taps = []; } press = null; host.schedule(); }
  function knocking(n) { if (!taps.length || n - taps[taps.length - 1].t < 520) return; const last = taps[taps.length - 1], k = taps.length + (last.t - knocked.t < 1500 && knocked.n < 3 ? knocked.n : 0); knocked = { t: last.t, n: k > 1 ? 9 : k }; taps = []; /* a slow second knock still counts as two */ if (life.drawing || life.act === 'summon' || SOON.has(S.reason)) return; if (k > 1 && (k < 4 || life.away)) life.react('knock', { x: last.x, y: last.y, n: k }); else if (k === 1 && life.away) life.react('tap', { x: last.x, y: last.y }); }
  const tiltOn = () => { try { const p = JSON.parse(localStorage.getItem('eyes.senses.v1')); return !p || p.tilt !== false; } catch (e) { return true; } };
  function tilt(e) { if (!S || e.beta == null || e.gamma == null) return; const o = { b: e.beta, g: clamp(e.gamma, -80, 80) }; S.ori = S.ori ? { b: mix(S.ori.b, o.b, 0.25), g: mix(S.ori.g, o.g, 0.25) } : o; if (!S.base0) S.base0 = { ...o }; S.base0.b += (o.b - S.base0.b) * 0.012; S.base0.g += (o.g - S.base0.g) * 0.012; }
  /** You are back. He is home, and if you left through an app he comes out of its icon: nothing here ever gets in the way of
      that (8.4; before, he was usually put in the middle of something, which only looked odd). After a real absence he has
      sometimes missed you, or is found asleep in bed, and more often in bed at night. */
  function greeted(ev) {
    if (!S || !S.shown || !host.core.motion) return; const away = ev.detail && ev.detail.awayMs || 0; S.input = ms(); life.soon(7);
    if (away < 30 * 60000 || host.diving() || host.core.gentle || W.heading) return; const why = host.blocked(true); if (why && why !== 'touch') return;
    const r = Math.random(), h = new Date().getHours(), night = h >= 22 || h < 8;
    if (r < (night ? 0.45 : 0.15) && prefs.roam !== 'little') life.found(W.px(S.w * 0.5, S.h * 0.5, 5.2), 'caughtBed'); else if (away > 40 * 60000 && r > 0.65 && life.R.missed && !life.away) life.react('missed'); else return;
    host.schedule();
  }

  // ---------------------------------------------------------------- The Optic
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function row(label, note, control) { const d = el('div', 'setting glass-row'), s = el('span', '', label); s.append(el('small', '', note)); d.append(s, control); return d; }
  function select(id, label, list, value, change) { const s = el('select'); s.id = id; s.setAttribute('aria-label', label); for (const [v, t] of list) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = value; s.onchange = () => change(s.value); return s; }
  let rows = [];
  function mount() {
    if ($('glassMode')) return; const st = $('settings'), before = st && st.querySelector('h2.optic-group'); if (!before) return; const h = el('h2', 'optic-group', 'Home screen');
    const mode = row('Home', 'Glass is an experiment: Through the Glass. Hold the EYES wordmark for two seconds to come back to Classic.', select('glassMode', 'Home screen style', [['classic', 'Classic'], ['glass', 'Glass']], prefs.mode, setMode)); const whyNot = el('small'); whyNot.id = 'glassWhy'; whyNot.hidden = true; mode.firstChild.append(whyNot);
    const roam = row('How lively he is', 'He comes straight back when you touch his place.', select('glassRoam', 'How lively he is', [['little', 'Minimal'], ['some', 'Balanced'], ['lots', 'Alive']], prefs.roam, (v) => { Boot.set({ roam: v }); prefs = Boot.prefs(); if (life) life.later(); }));
    const scene = row('Scenery', 'Light uses less battery. Auto steps down by itself if it needs to.', select('glassScene', 'Scenery detail', [['auto', 'Auto'], ['light', 'Light']], prefs.scene, (v) => { Boot.set({ scene: v }); prefs = Boot.prefs(); if (S) { S.tier = v === 'light' ? 3 : 0; S.resize = true; } }));
    const body = el('input'); body.type = 'checkbox'; body.id = 'glassSolid'; body.checked = prefs.solid; body.setAttribute('aria-label', '3D Eyes'); body.onchange = () => { Boot.set({ solid: body.checked }); prefs = Boot.prefs(); if (root.EyesSolid) EyesSolid.refresh(); if (host) host.schedule(); }; const solidRow = row('3D Eyes', 'Every Eye is solid: yours, your friends’, everywhere in EYES. Off: the flat drawing.', body);
    const box = el('input'); box.type = 'checkbox'; box.id = 'glassSound'; box.checked = prefs.sound; box.setAttribute('aria-label', 'Glass sounds'); box.onchange = () => { Boot.set({ sound: box.checked }); prefs = Boot.prefs(); if (box.checked) sound('tap'); };
    const snd = row('Glass sounds', 'Small taps, squeaks and bumps. Off, he keeps quiet.', box);
    const dims = root.EyesGlassPick ? EyesGlassPick.mount({ prefs: () => prefs, set: (c) => { Boot.set(c); prefs = Boot.prefs(); if (S) { S.lightAt = -1e9; S.out2.at = -1e9; } if (host) host.schedule(); }, travel, here: () => (W ? W.heading || W.id : choose()), choose, row, el, motion: () => host.core.motion }) : null;
    before.before(...[h, mode, dims, roam, solidRow, scene, snd].filter(Boolean)); rows = [dims, roam, solidRow, scene, snd].filter(Boolean); syncRows();
  }
  function syncRows() { prefs = Boot.prefs(); const m = $('glassMode'); if (m) m.value = prefs.mode; const b3 = $('glassSolid'); if (b3) b3.checked = prefs.solid; for (const r of rows) r.hidden = prefs.mode !== 'glass';
    const g = Boot.guard(), n = $('glassWhy'); if (n) { const show = prefs.mode !== 'glass' && g.fell; n.hidden = !show; if (show) n.textContent = 'It went back to Classic on ' + new Date(g.fellAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' because ' + g.fell + '. You can switch it on again.'; } }

  /** Called once by launcher.js when the launcher is up. */
  function init(h) {
    host = h; mount(); const f = Boot.fellBack(); if (f) setTimeout(() => say('Classic home is back, because Through the Glass kept stopping. Nothing was lost.'), 1500);
    document.addEventListener('pointerdown', down, { capture: true, passive: true }); document.addEventListener('pointermove', move, { capture: true, passive: true }); for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, up, { capture: true, passive: true });
    root.addEventListener('haven:greet', greeted); root.addEventListener('pagehide', () => { if (S) Boot.closed(true); });
    document.addEventListener('visibilitychange', () => visible(!document.hidden));
    try { const p = navigator.devicePosture; if (p && p.addEventListener) p.addEventListener('change', () => { if (S && S.shown && !NOW.has(S.reason) && host.core.motion && !host.core.gentle) { life.react('fold', { open: p.type === 'continuous' }); host.schedule(); } }); } catch (e) {}
    if (Boot.glass()) { if (document.hidden || !host.visible()) again = true;                 // woken in the background: wait until somebody is looking
      else if (start()) { S.hello = true; host.schedule(); } }
  }
  root.EyesGlass = {
    raining: () => !!S && (S.drops || 0) > 0.2,
    init, travel, step, paint, under, home, render, carry, fps, stop, visible, say, setMode, get running() { return !!S; }, get goo() { return S ? S.goo : null; }, get out() { return !!S && S.out; }, get easing() { return !!(S ? S.carry : left); }, summon: () => (life ? life.summon() : false),
    diagnostics: () => (S ? { mode: 'glass', act: life.act, away: life.away, tier: S.tier, frames: S.frames, proven: S.proven, ask: S.ask, lag: S.lag, cost: S.cost, reason: S.reason, faults: life.faults, dim: W.id, heading: W.heading, props: things.count(), held: W.held(), drives: mind.drives, writes: mind.writes, tris: W.tris(), guard: Boot.guard(), z: life.B.z, pane: W.pane.live, prefs } : { mode: 'classic', guard: Boot.guard(), prefs: Boot.prefs() }),
    debug: { play: (n, o) => S && (life.react(n, o) || life.play(n, o)), acts: () => (life ? life.acts : []), world: () => W, life: () => life, state: () => S, mind: () => mind, things: () => things, fail }
  };
})(window);
