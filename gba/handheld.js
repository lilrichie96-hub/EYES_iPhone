/* EYES 6.9 · the handheld (runs inside gba/handheld.html, an isolated document in its own iframe).

   The Eye turns into a little game console. This document is the console: its body, screen, buttons, the game
   library you see on its screen, and the emulator, which is only loaded when a game starts. It has no storage
   and no network of its own. Everything that must last (games, battery saves, save states, covers) is kept by
   EYES (eyes-gba.js, IndexedDB "eyes-gba-v1") and passed in and out with postMessage. Touches and keys pressed
   here go only to the emulator: nothing is forwarded to EYES Party, Eye Contact or the desktop companion.

   Modes   library -> boot -> play <-> paused        (quitting a game reloads this document, which frees the core)
   Systems  only "gba" for now; SYSTEMS below is where another console would describe its core and buttons.

   6.9.2   The console is drawn where handheld-layout.js says (EYES uses the same numbers to draw the Eye turning
           into it). Choosing a game lifts its cartridge out of the screen and pushes it into the console, his
           own boot screen plays while the core really loads, and his pupil dilates into the game once the first
           frames exist. Controls ripple in his colours; a few quiet sounds follow the handheld's Sound setting.
           None of this waits on itself: loading, saving and input never pause for an animation. */
'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ms = () => performance.now();

  // ---------- systems (GBA only) ----------
  const SYSTEMS = {
    gba: {
      w: 240, h: 160,
      // libretro joypad ids used by the core's simulate_input(player, id, value)
      ids: { B: 0, SELECT: 2, START: 3, UP: 4, DOWN: 5, LEFT: 6, RIGHT: 7, A: 8, L: 10, R: 11 },
      core: { std: ['core/mgba-wasm.js', 'core/mgba-core.js'], legacy: ['core/mgba-wasm-legacy.js', 'core/mgba-core-legacy.js'] },
      wasmGlobal: { std: 'EYES_GBA_WASM', legacy: 'EYES_GBA_WASM_LEGACY' },
      coreName: 'mGBA',
      options: { mgba_skip_bios: 'ON', mgba_use_bios: 'OFF', mgba_idle_optimization: 'Remove Known', mgba_frameskip: 'auto', mgba_frameskip_threshold: '33', mgba_audio_low_pass_filter: 'disabled', mgba_allow_opposing_directions: 'no', mgba_force_gbp: 'OFF', mgba_color_correction: 'OFF', mgba_interframe_blending: 'OFF' }
    }
  };
  const SYS = SYSTEMS.gba;
  const K = SYS.ids;
  const BIT = (id) => 1 << id;
  const DIRS = BIT(K.UP) | BIT(K.DOWN) | BIT(K.LEFT) | BIT(K.RIGHT);

  // ---------- state ----------
  const H = {
    mode: 'library', init: null, games: [], sel: 0, sheet: null, focus: 0, name: 'Your Eye',
    prefs: { sound: true, soundWithMusic: false }, music: false, still: false, game: null, resumeWanted: false,
    L: null, cur: 0, keyMask: 0, padMask: 0, ptrs: new Map(), lastEdgeAt: 0, repeatT: 0,
    fileKind: 'rom', fileFor: null, toastT: 0, blinkT: 0, lookT: 0, sramT: 0, playStart: 0, playMs: 0,
    importMode: 'none', test: true, busy: false, quitting: false, downAt: [], relT: [],
    lowPower: false, cartDone: null, ripples: [], rippleN: 0
  };
  const Emu = { Runtime: null, wasm: null, variant: '', M: null, F: null, running: false, paused: false, lastHash: 0, lastLen: -1, savePath: '', frames0: 0, errors: [], booted: false };

  // ---------- talking to EYES ----------
  const host = window.parent && window.parent !== window ? window.parent : null;
  let reqN = 0;
  const waits = new Map();
  function post(type, data, transfer) {
    if (!host) return;
    try { host.postMessage(Object.assign({ eyesGba: 1, type }, data || {}), '*', transfer || []); } catch (e) { /* a transfer list that can't move: send a copy */
      try { host.postMessage(Object.assign({ eyesGba: 1, type }, data || {}), '*'); } catch (e2) {}
    }
  }
  function ask(type, data, transfer, timeout) {
    const req = ++reqN;
    return new Promise((resolve, reject) => {
      waits.set(req, { resolve, reject });
      setTimeout(() => { if (waits.has(req)) { waits.delete(req); reject(new Error('EYES did not answer')); } }, timeout || 30000);
      post(type, Object.assign({ req }, data || {}), transfer);
    });
  }
  addEventListener('message', (e) => {
    if (!host || e.source !== host) return;
    const m = e.data;
    if (!m || m.eyesGba !== 1 || typeof m.type !== 'string') return;
    if (m.re) { const w = waits.get(m.re); if (w) { waits.delete(m.re); w.resolve(m); } return; }
    try { onHost(m); } catch (err) { if (m.type === 'init') post('startup-failed', { reason: 'initialization' }); }
  });

  // ---------- layout (everything is placed here so drawing and touch agree) ----------
  function place(node, x, y, w, h) {
    const s = node.style;
    s.left = x.toFixed(1) + 'px'; s.top = y.toFixed(1) + 'px'; s.width = w.toFixed(1) + 'px'; s.height = h.toFixed(1) + 'px';
  }
  function layout() {
    const W = innerWidth, Hh = innerHeight, dpr = Math.max(1, devicePixelRatio || 1);
    const ins = (H.init && H.init.insets) || { l: 0, r: 0, t: 0, b: 0 };
    // 6.9.2: the numbers come from handheld-layout.js, which EYES also uses to draw the transformation
    const L = self.EyesHandheldLayout.compute(W, Hh, dpr, ins);
    const { screen, bezel, body, dpad, A, B, Lb, Rb, Sel, Sta, eye, bs, bz, dS } = L;
    const sw = screen.w, sh = screen.h;
    H.L = L;
    const hh = $('hh');
    hh.style.setProperty('--u', (sh / SYS.h).toFixed(3) + 'px');
    place($('hhBody'), body.x, body.y, body.w, body.h);
    $('hhBody').style.borderRadius = L.bodyR.toFixed(0) + 'px';
    place($('hhBezel'), bezel.x, bezel.y, bezel.w, bezel.h);
    const scr = $('hhScreen');
    place(scr, bz, bz, sw, sh);
    place($('hhDpad'), dpad.cx - dpad.r, dpad.cy - dpad.r, dS, dS);
    place($('hhA'), A.cx - A.r, A.cy - A.r, bs, bs);
    place($('hhB'), B.cx - B.r, B.cy - B.r, bs, bs);
    hh.style.setProperty('--bs', bs.toFixed(0) + 'px');
    place($('hhL'), Lb.x, Lb.y, Lb.w, Lb.h);
    place($('hhR'), Rb.x, Rb.y, Rb.w, Rb.h);
    place($('hhSelect'), Sel.x, Sel.y, Sel.w, Sel.h);
    place($('hhStart'), Sta.x, Sta.y, Sta.w, Sta.h);
    place($('hhEye'), eye.x, eye.y, eye.w, eye.h);
    place($('hhBrand'), L.brand.x, L.brand.y, L.brand.w, L.brand.h);
    hh.style.setProperty('--flash-k', (Math.hypot(sw, sh) / 10).toFixed(1));
  }

  // ---------- touch: every pointer is tracked on its own, so any combination can be held at once ----------
  const inRect = (r, x, y, m) => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;
  const dist = (c, x, y) => Math.hypot(x - c.cx, y - c.cy);
  function dpadBits(x, y) {
    const d = H.L.dpad, dx = x - d.cx, dy = y - d.cy, r = Math.hypot(dx, dy);
    if (r < d.r * 0.16) return 0;
    // cardinal directions get the wider wedges (60°), diagonals the narrower ones (30°): small hands drift
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;      // 0 = right, 90 = down
    const near = (t) => Math.abs(((a - t + 540) % 360) - 180) <= 30;
    if (near(0)) return BIT(K.RIGHT);
    if (near(90)) return BIT(K.DOWN);
    if (near(180)) return BIT(K.LEFT);
    if (near(-90)) return BIT(K.UP);
    return (dx > 0 ? BIT(K.RIGHT) : BIT(K.LEFT)) | (dy > 0 ? BIT(K.DOWN) : BIT(K.UP));
  }
  function faceBits(x, y, sticky) {
    const L = H.L, da = dist(L.A, x, y), db = dist(L.B, x, y), r = L.A.r;
    const reach = sticky ? r * 1.9 : r * 1.35;
    // between the two: both at once (rolling a thumb across, or a deliberate A+B)
    if (da < r * 1.18 && db < r * 1.18) return BIT(K.A) | BIT(K.B);
    if (da <= db && da < reach) return BIT(K.A);
    if (db < da && db < reach) return BIT(K.B);
    return 0;
  }
  function hitStart(x, y) {
    const L = H.L;
    if (!L) return null;
    if (dist(L.dpad, x, y) <= L.dpad.r * 1.15) return { kind: 'dpad', bits: dpadBits(x, y) };
    const fb = faceBits(x, y, false);
    if (fb) return { kind: 'face', bits: fb };
    if (inRect(L.Lb, x, y, 10)) return { kind: 'L', bits: BIT(K.L) };
    if (inRect(L.Rb, x, y, 10)) return { kind: 'R', bits: BIT(K.R) };
    if (inRect(L.Sel, x, y, 12)) return { kind: 'Sel', bits: BIT(K.SELECT) };
    if (inRect(L.Sta, x, y, 12)) return { kind: 'Sta', bits: BIT(K.START) };
    return null;
  }
  function hitMove(p, x, y) {
    const L = H.L;
    switch (p.kind) {
      case 'dpad': return dist(L.dpad, x, y) <= L.dpad.r * 2.2 ? dpadBits(x, y) : 0;
      case 'face': return faceBits(x, y, true);
      case 'L': return inRect(L.Lb, x, y, 28) ? BIT(K.L) : 0;
      case 'R': return inRect(L.Rb, x, y, 28) ? BIT(K.R) : 0;
      case 'Sel': return inRect(L.Sel, x, y, 24) ? BIT(K.SELECT) : 0;
      case 'Sta': return inRect(L.Sta, x, y, 24) ? BIT(K.START) : 0;
    }
    return 0;
  }
  function onDown(e) {
    if (H.mode === 'boot') return;
    const h = hitStart(e.clientX, e.clientY);
    if (!h) return;                                     // menus, the library and the eye button handle their own taps
    e.preventDefault();
    try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
    H.ptrs.set(e.pointerId, { kind: h.kind, bits: h.bits });
    unlockAudio();
    if (H.mode !== 'play') Sfx.wake();
    applyInput();
  }
  function onMove(e) {
    const p = H.ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const b = hitMove(p, e.clientX, e.clientY);
    if (b !== p.bits) { p.bits = b; applyInput(); }
  }
  function onUp(e) {
    if (!H.ptrs.has(e.pointerId)) return;
    H.ptrs.delete(e.pointerId);
    applyInput();
  }
  function releaseAll() {
    H.ptrs.clear(); H.keyMask = 0; H.padMask = 0;
    applyInput();
  }

  // ---------- keyboard and game controllers (Fire tablets pair with Bluetooth pads) ----------
  const KEYMAP = {
    ArrowUp: K.UP, ArrowDown: K.DOWN, ArrowLeft: K.LEFT, ArrowRight: K.RIGHT, KeyW: K.UP, KeyS: K.DOWN,
    KeyX: K.A, KeyZ: K.B, KeyA: K.L, KeyQ: K.L, KeyE: K.R, KeyD: K.R, Enter: K.START, ShiftRight: K.SELECT, ShiftLeft: K.SELECT, Space: K.A,
    ButtonA: K.A, ButtonB: K.B
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); backPressed(); return; }
    const id = KEYMAP[e.code];
    if (id === undefined) return;
    e.preventDefault();
    if (H.keyMask & BIT(id)) return;
    H.keyMask |= BIT(id);
    applyInput();
  });
  addEventListener('keyup', (e) => {
    const id = KEYMAP[e.code];
    if (id === undefined) return;
    e.preventDefault();
    H.keyMask &= ~BIT(id);
    applyInput();
  });
  let padRaf = 0;
  function pollPads() {
    padRaf = 0;
    let m = 0, any = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) {
      if (!g || !g.connected) continue;
      any = true;
      const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed);
      const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      if (b(1)) m |= BIT(K.A);
      if (b(0)) m |= BIT(K.B);
      if (b(4) || b(6)) m |= BIT(K.L);
      if (b(5) || b(7)) m |= BIT(K.R);
      if (b(8)) m |= BIT(K.SELECT);
      if (b(9)) m |= BIT(K.START);
      if (b(12) || ay < -0.5) m |= BIT(K.UP);
      if (b(13) || ay > 0.5) m |= BIT(K.DOWN);
      if (b(14) || ax < -0.5) m |= BIT(K.LEFT);
      if (b(15) || ax > 0.5) m |= BIT(K.RIGHT);
      if (b(16) && !(H.padMenu)) { H.padMenu = true; backPressed(); } else if (!b(16)) H.padMenu = false;
    }
    if (m !== H.padMask) { H.padMask = m; applyInput(); }
    if (any && !document.hidden) padRaf = requestAnimationFrame(pollPads);
  }
  addEventListener('gamepadconnected', () => { if (!padRaf) padRaf = requestAnimationFrame(pollPads); });

  // ---------- where input goes ----------
  function applyInput() {
    let m = H.keyMask | H.padMask;
    for (const p of H.ptrs.values()) m |= p.bits;
    if (m === H.cur) return;
    const was = H.cur, diff = m ^ was, pressed = m & ~was;
    H.cur = m;
    paintPressed(m);
    if (pressed) { look(pressed & (DIRS | BIT(K.L)) ? 'l' : 'r'); ripple(pressed); }
    if (H.mode === 'play' && Emu.running && !Emu.paused) {
      // a press always lasts at least ~3 frames, so even the quickest tap is seen by the game
      const t = ms();
      for (let i = 0; i < 12; i++) {
        if (!(diff & (1 << i))) continue;
        if ((m >> i) & 1) { clearTimeout(H.relT[i]); H.relT[i] = 0; H.downAt[i] = t; emuSet(i, 1); }
        else {
          const left = 50 - (t - (H.downAt[i] || 0));
          if (left > 0) { clearTimeout(H.relT[i]); H.relT[i] = setTimeout(() => { H.relT[i] = 0; if (!((H.cur >> i) & 1)) emuSet(i, 0); }, left); }
          else emuSet(i, 0);
        }
      }
    } else if (pressed) {
      navigate(pressed);
    }
  }
  let painted = -1;
  function paintPressed(m) {
    if (m === painted) return;
    painted = m;
    const d = $('hhDpad');
    d.classList.toggle('p-up', !!(m & BIT(K.UP))); d.classList.toggle('p-down', !!(m & BIT(K.DOWN)));
    d.classList.toggle('p-left', !!(m & BIT(K.LEFT))); d.classList.toggle('p-right', !!(m & BIT(K.RIGHT)));
    $('hhA').classList.toggle('on', !!(m & BIT(K.A))); $('hhB').classList.toggle('on', !!(m & BIT(K.B)));
    $('hhL').classList.toggle('on', !!(m & BIT(K.L))); $('hhR').classList.toggle('on', !!(m & BIT(K.R)));
    $('hhSelect').classList.toggle('on', !!(m & BIT(K.SELECT))); $('hhStart').classList.toggle('on', !!(m & BIT(K.START)));
  }

  // ---------- the little Eye above the screen ----------
  function look(side) {
    if (H.still) return;
    const e = document.querySelector('.hh-eye');
    e.classList.toggle('look-l', side === 'l'); e.classList.toggle('look-r', side === 'r');
    clearTimeout(H.lookT);
    H.lookT = setTimeout(() => { e.classList.remove('look-l', 'look-r'); }, 420);
  }
  function blinkLater() {
    clearTimeout(H.blinkT);
    if (H.still) return;
    const wait = (H.mode === 'play' ? 6000 : 2600) + Math.random() * 5000;
    H.blinkT = setTimeout(() => {
      if (document.hidden) { blinkLater(); return; }
      const e = document.querySelector('.hh-eye');
      if (H.mode === 'library' && Math.random() < 0.35) look(Math.random() < 0.5 ? 'l' : 'r');
      e.classList.add('blink');
      setTimeout(() => { e.classList.remove('blink'); if (Math.random() < 0.2) { setTimeout(() => { e.classList.add('blink'); setTimeout(() => e.classList.remove('blink'), 110); }, 160); } }, 120);
      blinkLater();
    }, wait);
  }
  function sleepy(on) { document.querySelector('.hh-eye').classList.toggle('sleepy', !!on); }
  function eyeMood(name, on, dur) {
    const e = document.querySelector('.hh-eye');
    e.classList.toggle(name, !!on);
    if (on && dur) setTimeout(() => e.classList.remove(name), dur);
  }

  // ---------- 6.9.2: feel. A ripple of his colour from each control you press (skipped when still or saving power)
  const CTRL_OF = [[BIT(K.A), 'A'], [BIT(K.B), 'B'], [BIT(K.L), 'Lb'], [BIT(K.R), 'Rb'], [BIT(K.START), 'Sta'], [BIT(K.SELECT), 'Sel'], [DIRS, 'dpad']];
  function ripple(bits) {
    if (H.still || H.lowPower || !H.L || typeof Element.prototype.animate !== 'function') return;
    for (const [mask, key] of CTRL_OF) {
      if (!(bits & mask)) continue;
      const r = H.L[key];
      let cx, cy, d;
      if (r.r) { cx = r.cx; cy = r.cy; d = r.r * 2; } else { cx = r.x + r.w / 2; cy = r.y + r.h / 2; d = Math.max(r.w, r.h) * 0.8; }
      if (key === 'dpad') d *= 0.5;
      let n = H.ripples[H.rippleN % 6];
      if (!n) { n = el('span', { class: 'hh-ripple', 'aria-hidden': 'true' }); $('hh').append(n); H.ripples[H.rippleN % 6] = n; }
      H.rippleN++;
      n.classList.toggle('b', key === 'B');
      place(n, cx - d / 2, cy - d / 2, d, d);
      try { n.animate([{ opacity: 0.75, transform: 'scale(0.7)' }, { opacity: 0, transform: 'scale(1.55)' }], { duration: 300, easing: 'cubic-bezier(0.2,0.8,0.2,1)' }); } catch (e) {}
    }
  }

  // ---------- 6.9.2: a few quiet sounds of his own (follow the handheld's Sound setting, never the game's volume)
  const Sfx = (() => {
    let ctx = null, out = null;
    const AC = window.AudioContext || window.webkitAudioContext;
    function ready() {
      if (!soundOn() || !AC) return null;
      if (!ctx) {
        try { ctx = new AC({ latencyHint: 'interactive' }); out = ctx.createGain(); out.gain.value = 0.16; out.connect(ctx.destination); } catch (e) { ctx = null; return null; }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx.state === 'closed' ? null : ctx;
    }
    function tone(c, f0, f1, t0, dur, type, vol) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.5, t0 + Math.min(0.012, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
    }
    function noise(c, t0, dur, freq, vol) {
      const n = Math.max(1, Math.floor(c.sampleRate * dur)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq || 2400; f.Q.value = 1.4; g.gain.value = vol || 0.4;
      s.connect(f); f.connect(g); g.connect(out); s.start(t0);
    }
    const acc = () => (H.init && H.init.palette && H.init.palette.acc) || [111, 193, 202];
    // his key: a root note picked from his colour, so every Eye's console sings a little differently
    const root = () => { const a = acc(); return 196 * Math.pow(2, (((a[0] * 3 + a[1] * 5 + a[2] * 7) % 12) / 12)); };
    const SOUNDS = {
      tick: (c, t) => tone(c, 1500, 1300, t, 0.035, 'triangle', 0.18),
      select: (c, t) => { tone(c, root() * 2, root() * 3, t, 0.09, 'triangle', 0.3); },
      lift: (c, t) => { noise(c, t, 0.18, 3200, 0.12); tone(c, root(), root() * 1.5, t, 0.22, 'sine', 0.2); },
      gulp: (c, t) => { tone(c, root() * 1.5, root() * 0.5, t - 0.12, 0.16, 'sine', 0.3); noise(c, t, 0.05, 900, 0.5); tone(c, 130, 65, t, 0.1, 'square', 0.14); },
      chime: (c, t) => { const r = root() * 2; [1, 1.25, 1.5, 2].forEach((k, i) => tone(c, r * k, r * k, t + i * 0.085, 0.5 - i * 0.06, 'sine', 0.26)); tone(c, r * 4, r * 4, t + 0.34, 0.6, 'triangle', 0.08); },
      pause: (c, t) => { tone(c, root() * 2, root(), t, 0.14, 'triangle', 0.26); },
      resume: (c, t) => { tone(c, root(), root() * 2, t, 0.12, 'triangle', 0.26); },
      saved: (c, t) => { tone(c, root() * 3, root() * 3, t, 0.08, 'sine', 0.22); tone(c, root() * 4, root() * 4, t + 0.08, 0.16, 'sine', 0.2); }
    };
    return {
      play(name) { this.at(name, 0); },
      at(name, delay) { try { const c = ready(); if (c && c.state === 'running' && SOUNDS[name]) SOUNDS[name](c, c.currentTime + 0.005 + (delay || 0)); } catch (e) {} },
      wake() { try { ready(); } catch (e) {} },
      close() { if (ctx) { const c = ctx; ctx = null; c.close().catch(() => {}); } }
    };
  })();

  // ---------- small DOM helpers ----------
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids) if (c != null && c !== false) n.append(c);
    return n;
  }
  const ICON = {
    plus: 'M12 5v14M5 12h14', eye: 'M2.5 12c2.5-4.2 5.7-6.3 9.5-6.3s7 2.1 9.5 6.3c-2.5 4.2-5.7 6.3-9.5 6.3S5 16.2 2.5 12Z M12 9.4a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 1 0 0-5.2', dots: 'M6 12h.01M12 12h.01M18 12h.01',
    play: 'M8 5l11 7-11 7z'
  };
  const svg = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
  function toast(text, bad, dur) {
    const t = $('hhToast');
    t.textContent = text; t.classList.toggle('bad', !!bad); t.classList.add('show');
    clearTimeout(H.toastT);
    H.toastT = setTimeout(() => t.classList.remove('show'), dur || 2400);
  }
  const ago = (t) => {
    if (!t) return '';
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    const d = Math.round(s / 86400);
    return d === 1 ? 'yesterday' : d + ' days ago';
  };
  const hours = (msv) => { const m = Math.round((msv || 0) / 60000); return m < 60 ? m + ' min' : (m / 60).toFixed(m < 600 ? 1 : 0) + ' h'; };
  function coverFor(g, small) {
    const box = el('span', { class: 'hh-cover' });
    if (g && g.thumb) { box.append(el('img', { src: g.thumb, alt: '' })); }
    else {
      // no picture yet: a cartridge label made from the title in the Eye's colours
      const c = el('canvas', { 'aria-hidden': 'true' }); c.width = 60; c.height = 40;
      const x = c.getContext('2d');
      const a = (H.init && H.init.palette && H.init.palette.acc) || [111, 193, 202], b = (H.init && H.init.palette && H.init.palette.acc2) || [150, 140, 250];
      let hsh = 7; for (const ch of String(g ? g.title : '?')) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
      x.fillStyle = '#05090b'; x.fillRect(0, 0, 60, 40);
      for (let i = 0; i < 9; i++) {
        const r = ((hsh >>> (i * 3)) & 7) + 3, px = (hsh >>> i) % 60, py = ((hsh >>> (i + 5)) % 40);
        x.fillStyle = `rgba(${(i % 2 ? a : b).join(',')},${0.18 + (i % 3) * 0.1})`;
        x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
      }
      x.fillStyle = `rgb(${a.join(',')})`; x.font = 'bold 15px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(g ? g.title : '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?', 30, 21);
      box.append(c);
    }
    if (!small && g && g.hasResume) box.append(el('span', { class: 'hh-badge', text: 'PAUSED HERE' }));
    return box;
  }

  // ---------- the library (the console's own menu, on its screen) ----------
  function current() { return H.games[H.sel] || null; }
  function renderLibrary() {
    const lib = $('hhLib');
    const keepScroll = lib.querySelector('.hh-carts') ? lib.querySelector('.hh-carts').scrollLeft : 0;
    lib.replaceChildren();
    const addBtn = addControl('hh-iconbtn', [svg(ICON.plus), el('span', { text: 'Add game' })], 'rom');
    const head = el('div', { class: 'hh-head' },
      el('button', { type: 'button', class: 'hh-iconbtn', 'aria-label': 'Back to ' + H.name, onclick: () => exitTo('eye') }, svg(ICON.eye)),
      el('h1', {}, el('small', { text: 'Handheld · GBA' }), el('span', { text: H.name + '’s games' })),
      addBtn);
    lib.append(head);
    if (!H.games.length) {
      const empty = el('div', { class: 'hh-empty' },
        el('p', { text: 'No games inside yet.' }),
        el('p', { text: H.importMode === 'none' ? 'Adding games needs the EYES Android update with the game picker (see the build notes).' : 'Add a .gba file you own. It stays on this device, and so do its saves.' }),
        H.importMode === 'none' ? null : addControl('hh-go', [svg(ICON.plus), el('span', { text: 'Add a game' })], 'rom'),
        el('button', { type: 'button', class: 'hh-link', onclick: addTestCart, text: 'Try the EYES test cartridge' }),
        el('p', { class: 'hh-fine', text: 'EYES never downloads games. Use only games you’re allowed to play.' }));
      lib.append(empty);
      H.focus = 0;
      return;
    }
    H.sel = clamp(H.sel, 0, H.games.length - 1);
    const row = el('div', { class: 'hh-carts', role: 'list' });
    H.games.forEach((g, i) => {
      const card = el('button', { type: 'button', class: 'hh-cart' + (i === H.sel ? ' sel' : ''), role: 'listitem', 'aria-label': g.title + (g.hasResume ? ', paused here' : '') },
        coverFor(g), el('span', { class: 'hh-cart-title', text: g.title }),
        el('span', { class: 'hh-cart-sub', text: g.lastPlayed ? ago(g.lastPlayed) + (g.playMs > 60000 ? ' · ' + hours(g.playMs) : '') : 'New' }));
      card.addEventListener('click', () => { if (H.sel === i) primary(); else { H.sel = i; selectCard(); } });
      row.append(card);
    });
    lib.append(row);
    const g = current();
    const go = el('button', { type: 'button', class: 'hh-go', onclick: primary }, svg(ICON.play), el('span', { text: g && g.hasResume ? 'Continue' : 'Play' }));
    const more = el('button', { type: 'button', class: 'hh-iconbtn', 'aria-label': 'Game options', onclick: () => openOptions() }, svg(ICON.dots));
    lib.append(el('div', { class: 'hh-foot' }, el('span', { class: 'hh-grow', text: g ? (g.saveAt ? 'Saved ' + ago(g.saveAt) : 'No save yet') : '' }), more, go));
    row.scrollLeft = keepScroll;
    requestAnimationFrame(() => scrollToSel(false));
  }
  function scrollToSel(smooth) {
    const card = $('hhLib').querySelectorAll('.hh-cart')[H.sel];
    if (card) card.scrollIntoView({ behavior: smooth && !H.still ? 'smooth' : 'auto', inline: 'center', block: 'nearest' });
  }
  function selectCard() {
    const cards = $('hhLib').querySelectorAll('.hh-cart');
    cards.forEach((c, i) => c.classList.toggle('sel', i === H.sel));
    const g = current();
    const go = $('hhLib').querySelector('.hh-go span'); if (go && g) go.textContent = g.hasResume ? 'Continue' : 'Play';
    const info = $('hhLib').querySelector('.hh-grow'); if (info && g) info.textContent = g.saveAt ? 'Saved ' + ago(g.saveAt) : 'No save yet';
    scrollToSel(true);
  }
  function primary() { const g = current(); if (g) { Sfx.play('select'); launch(g, !!g.hasResume); } }

  // "Add game" and "Restore save": on Android the picker is EYES' own (native); in a browser it must be a real
  // <label> for the file input, so Safari opens the picker inside the same tap
  function addControl(cls, kids, kind, forId) {
    if (H.importMode === 'file') {
      const lab = el('label', { class: cls, for: 'hhFile', role: 'button', tabindex: '0' }, ...kids);
      lab.addEventListener('click', () => { H.fileKind = kind; H.fileFor = forId || null; $('hhFile').accept = kind === 'save' ? '.sav,.srm,application/octet-stream' : '.gba,.agb,.bin,application/octet-stream'; });
      return lab;
    }
    return el('button', { type: 'button', class: cls, onclick: () => pick(kind, forId) }, ...kids);
  }
  async function pick(kind, forId) {
    if (H.importMode === 'none') { toast('Adding files needs the EYES Android update.', true, 3200); return; }
    if (H.busy) return;
    H.busy = true;
    try {
      const r = await ask('import', { kind, id: forId || null }, null, 10 * 60 * 1000);
      afterImport(r, kind);
    } catch (e) { toast('That didn’t come through. Try again.', true); }
    finally { H.busy = false; }
  }
  $('hhFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 40 * 1024 * 1024) { toast('That file is too big to be a GBA game.', true, 3000); return; }
    H.busy = true;
    try {
      const data = await f.arrayBuffer();
      const r = await ask('import-bytes', { kind: H.fileKind, id: H.fileFor, name: f.name, data }, [data], 120000);
      afterImport(r, H.fileKind);
    } catch (err) { toast('That file couldn’t be read.', true); }
    finally { H.busy = false; }
  });
  function afterImport(r, kind) {
    if (!r || r.cancelled) return;
    if (!r.ok) { toast(r.error || 'That couldn’t be added.', true, 3600); return; }
    if (r.games) H.games = r.games;
    if (kind === 'rom' && r.game) {
      const i = H.games.findIndex((g) => g.id === r.game.id);
      if (i >= 0) H.sel = i;
      toast(r.duplicate ? 'Already here: ' + r.game.title : 'Swallowed: ' + r.game.title, false, 2600);
    } else if (kind === 'save') toast('Save restored.', false, 2400);
    closeSheet(true);
    renderLibrary();
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = () => resolve(); s.onerror = () => { s.remove(); reject(new Error('load ' + src)); };
      document.head.append(s);
    });
  }
  async function addTestCart() {
    if (H.busy) return;
    H.busy = true;
    try {
      if (!self.EYES_GBA_TEST_CART) await loadScript('test/eyes-test-cart.js');
      const data = b64(self.EYES_GBA_TEST_CART).buffer;
      const r = await ask('import-bytes', { kind: 'rom', name: 'EYES Test Cartridge.gba', data }, [data], 60000);
      afterImport(r, 'rom');
    } catch (e) { toast('The test cartridge is missing from this build.', true); }
    finally { H.busy = false; }
  }

  // ---------- sheets (game options, pause menu, save slots, confirmations) ----------
  function openSheet(parent, node, onBack) {
    closeSheet(true);
    const wrap = parent === 'lib' ? el('div', { class: 'hh-sheet-wrap' }, node) : node;
    if (parent === 'lib') $('hhLib').append(wrap);
    else { const m = $('hhMenu'); m.replaceChildren(node); m.hidden = false; }
    H.sheet = { parent, wrap, onBack };
    H.focus = 0;
    focusPaint();
  }
  function closeSheet(silent) {
    if (!H.sheet) return;
    const s = H.sheet;
    H.sheet = null;
    if (s.parent === 'lib') s.wrap.remove();
    else { $('hhMenu').hidden = true; $('hhMenu').replaceChildren(); }
    if (!silent && s.onBack) s.onBack();
  }
  function focusables() {
    const root = H.sheet ? (H.sheet.parent === 'lib' ? H.sheet.wrap : $('hhMenu')) : null;
    return root ? [...root.querySelectorAll('button:not([disabled]), label[role="button"]')] : [];
  }
  function focusPaint() {
    const list = focusables();
    list.forEach((b, i) => b.classList.toggle('sel', i === H.focus));
  }
  function navigate(bits) {
    if (H.mode === 'boot') return;
    if (H.sheet) {
      const list = focusables();
      if (!list.length) { if (bits & BIT(K.B)) closeSheet(); return; }
      if (bits & (BIT(K.DOWN) | BIT(K.RIGHT))) { H.focus = (H.focus + 1) % list.length; focusPaint(); Sfx.play('tick'); }
      else if (bits & (BIT(K.UP) | BIT(K.LEFT))) { H.focus = (H.focus - 1 + list.length) % list.length; focusPaint(); Sfx.play('tick'); }
      else if (bits & (BIT(K.A) | BIT(K.START))) { const b = list[H.focus]; if (b) b.click(); }
      else if (bits & BIT(K.B)) { if (H.mode === 'paused' && H.sheet.kind === 'pause') resume(); else closeSheet(); }
      return;
    }
    if (H.mode === 'library') {
      if (!H.games.length) { if (bits & (BIT(K.A) | BIT(K.START))) { if (H.importMode === 'native') pick('rom'); } return; }
      if (bits & (BIT(K.RIGHT) | BIT(K.DOWN))) { H.sel = (H.sel + 1) % H.games.length; selectCard(); Sfx.play('tick'); }
      else if (bits & (BIT(K.LEFT) | BIT(K.UP))) { H.sel = (H.sel - 1 + H.games.length) % H.games.length; selectCard(); Sfx.play('tick'); }
      else if (bits & (BIT(K.A) | BIT(K.START))) primary();
      else if (bits & BIT(K.SELECT)) openOptions();
    } else if (H.mode === 'paused' && !H.sheet) openPause();
  }
  function opt(text, fn, cls, extra) { return el('button', Object.assign({ type: 'button', class: 'hh-opt' + (cls ? ' ' + cls : ''), text, onclick: fn }, extra || {})); }
  function confirmBtn(text, armedText, fn) {
    const b = opt(text, () => {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = armedText; setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.textContent = text; } }, 4000); return; }
      fn();
    }, 'danger');
    return b;
  }
  function openOptions() {
    const g = current();
    if (!g) return;
    const sheet = el('div', { class: 'hh-sheet', role: 'dialog', 'aria-label': g.title },
      el('h2', { text: g.title }),
      el('p', { text: [g.size ? (g.size / 1048576).toFixed(1) + ' MB' : '', g.saveAt ? 'saved ' + ago(g.saveAt) : 'no battery save yet', g.playMs ? hours(g.playMs) + ' played' : ''].filter(Boolean).join(' · ') }),
      el('div', { class: 'hh-row' }, opt(g.hasResume ? 'Continue' : 'Play', () => { closeSheet(true); launch(g, !!g.hasResume); }, 'primary'),
        g.hasResume ? opt('Start from the title screen', () => { closeSheet(true); launch(g, false); }) : null),
      el('div', { class: 'hh-row' }, opt('Back up save', () => exportSave(g), '', { disabled: g.saveAt ? null : 'disabled' }), addControl('hh-opt', [el('span', { text: 'Restore save' })], 'save', g.id)),
      el('div', { class: 'hh-row' }, confirmBtn('Remove game', 'Tap again: removes it and its saves', () => removeGame(g)), opt('Close', () => closeSheet())));
    openSheet('lib', sheet);
  }
  async function exportSave(g) {
    try {
      const r = await ask('export-save', { id: g.id }, null, 5 * 60 * 1000);
      if (r.cancelled) return;
      toast(r.ok ? 'Save backed up' + (r.name ? ': ' + r.name : '.') : r.error || 'Couldn’t back up the save.', !r.ok, 3000);
    } catch (e) { toast('Couldn’t back up the save.', true); }
  }
  async function removeGame(g) {
    try {
      const r = await ask('delete', { id: g.id });
      if (r.games) H.games = r.games;
      H.sel = clamp(H.sel, 0, Math.max(0, H.games.length - 1));
      closeSheet(true); renderLibrary();
      toast('Removed ' + g.title + '.');
    } catch (e) { toast('Couldn’t remove it.', true); }
  }

  // ---------- the pause menu ----------
  function openPause() {
    const g = H.game;
    const sound = opt(soundOn() ? 'Sound: on' : 'Sound: off', () => { setSound(!soundOn()); sound.textContent = soundOn() ? 'Sound: on' : 'Sound: off'; });
    const sheet = el('div', { class: 'hh-sheet', role: 'dialog', 'aria-label': 'Paused' },
      el('h2', { text: 'Paused' }),
      el('div', { class: 'hh-row' }, opt('Resume', () => resume(), 'primary')),
      el('div', { class: 'hh-row' }, opt('Save state', () => openSlots('save')), opt('Load state', () => openSlots('load'))),
      el('div', { class: 'hh-row' }, sound, confirmBtn('Restart', 'Tap again to restart', () => { closeSheet(true); restart(); })),
      el('div', { class: 'hh-row' }, opt('Back to games', () => quitGame()), opt('Leave', () => exitTo('eye'))),
      el('p', { text: (g ? g.title + ' · ' : '') + 'Your in-game saves are kept as you play.' }));
    openSheet('menu', sheet);
    H.sheet.kind = 'pause';
  }
  async function openSlots(kind) {
    const g = H.game;
    let slots = [];
    try { const r = await ask('states', { id: g.id }); slots = r.slots || []; } catch (e) {}
    if (H.mode !== 'paused') return;
    const box = el('div', { class: 'hh-slots' });
    for (const n of [1, 2, 3]) {
      const s = slots.find((x) => x.slot === n);
      const b = el('button', { type: 'button', class: 'hh-slot', 'aria-label': (kind === 'save' ? 'Save to slot ' : 'Load slot ') + n, disabled: kind === 'load' && !s ? 'disabled' : null },
        coverFor(s ? { thumb: s.thumb, title: String(n) } : { title: String(n) }, true), el('span', { text: s ? 'Slot ' + n + ' · ' + ago(s.at) : 'Slot ' + n + ' · empty' }));
      b.addEventListener('click', () => (kind === 'save' ? saveSlot(n, b) : loadSlot(n)));
      box.append(b);
    }
    const sheet = el('div', { class: 'hh-sheet', role: 'dialog', 'aria-label': kind === 'save' ? 'Save state' : 'Load state' },
      el('h2', { text: kind === 'save' ? 'Save the moment' : 'Go back to a moment' }), box,
      el('p', { text: kind === 'save' ? 'A save state remembers this exact moment. Saving to a full slot replaces it.' : 'Loading replaces what’s on screen now.' }),
      el('div', { class: 'hh-row' }, opt('Back', () => openPause())));
    openSheet('menu', sheet);
    H.sheet.kind = 'slots';
    H.sheet.onBack = () => openPause();
  }
  async function saveSlot(n, btn) {
    if (btn.dataset.saving) return;
    btn.dataset.saving = '1';
    try {
      const st = emuState();
      const thumb = await emuShot();
      const r = await ask('state-save', { id: H.game.id, slot: n, data: st.buffer, thumb }, [st.buffer], 60000);
      if (!r.ok) throw new Error(r.error || 'save');
      toast('Saved to slot ' + n + '.');
      openPause();
    } catch (e) { toast('That moment couldn’t be saved.', true); delete btn.dataset.saving; }
  }
  async function loadSlot(n) {
    try {
      const r = await ask('state-load', { id: H.game.id, slot: n }, null, 60000);
      if (!r.ok || !r.data) throw new Error('none');
      emuLoadState(new Uint8Array(r.data));
      closeSheet(true);
      resume();
      toast('Back to slot ' + n + '.');
    } catch (e) { toast('That slot couldn’t be loaded.', true); }
  }

  // ---------- the emulator core (loaded on the first launch only) ----------
  function webgl2() {
    try { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); if (g) { const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return true; } } catch (e) {}
    return false;
  }
  function b64(s) {
    const bin = atob(s), n = bin.length, out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function ensureCore() {
    if (Emu.Runtime) return;
    const variant = webgl2() ? 'std' : 'legacy';
    for (const src of SYS.core[variant]) await loadScript(src);
    const g = SYS.wasmGlobal[variant];
    if (typeof self[g] !== 'string' || typeof self.EJS_Runtime !== 'function') throw new Error('core missing');
    Emu.wasm = b64(self[g]);
    try { delete self[g]; } catch (e) { self[g] = null; }
    Emu.Runtime = self.EJS_Runtime;
    Emu.variant = variant;
  }
  function mkdirp(FS, path) {
    let cur = '';
    for (const part of path.split('/').filter(Boolean)) { cur += '/' + part; try { FS.mkdir(cur); } catch (e) {} }
  }
  function retroarchCfg() {
    return [
      'savefile_directory = "/data/saves"', 'savestate_directory = "/data/states"', 'screenshot_directory = "/"',
      'video_vsync = "true"', 'video_smooth = "false"', 'video_gpu_screenshot = "false"', 'video_font_enable = "false"',
      'audio_latency = "' + (H.init && H.init.lowPower ? 96 : 64) + '"', 'autosave_interval = "0"', 'block_sram_overwrite = "false"',
      'menu_enable_widgets = "false"', 'notification_show_autoconfig = "false"', 'input_autodetect_enable = "false"',
      'input_menu_toggle = "nul"', 'input_exit_emulator = "nul"', 'input_toggle_fast_forward = "nul"', 'input_hold_fast_forward = "nul"',
      'input_pause_toggle = "nul"', 'input_save_state = "nul"', 'input_load_state = "nul"', 'input_screenshot = "nul"', 'input_toggle_fullscreen = "nul"',
      'rewind_enable = "false"', 'fps_show = "false"', ''
    ].join('\n');
  }
  function coreOptions() { return Object.entries(SYS.options).map(([k, v]) => `${k} = "${v}"`).join('\n') + '\n'; }

  // ---------- 6.9.2: the cartridge goes in. Purely visual and runs beside the real loading, which never waits for
  // it. The game you chose lifts out of its card, is held up to his screen for a beat, and his pupil swallows it.
  // Everything is one compositor animation, scheduled up front, so a busy moment (the core being read) can't
  // stutter it; the sounds are scheduled on the audio clock for the same reason.
  function insertCart(g) {
    const chip = $('hhCartChip'), L = H.L;
    if (H.still || !L || typeof chip.animate !== 'function') return Promise.resolve();
    const card = $('hhLib').querySelectorAll('.hh-cart')[H.sel];
    const cover = card && card.querySelector('.hh-cover');
    const from = cover && cover.offsetParent ? cover.getBoundingClientRect() : null;
    const label = chip.querySelector('.hh-chip-label');
    label.replaceChildren();
    const art = coverFor(g, true).firstChild;
    if (art) label.append(art);
    const S = L.screen, cw = clamp(S.w * 0.36, 70, 200), ch = cw * 0.66;
    const sx = from ? from.left + from.width / 2 : S.x + S.w / 2, sy = from ? from.top + from.height / 2 : S.y + S.h / 2;
    const sk = from ? clamp(from.width / (cw * 0.82), 0.4, 1.4) : 0.6;
    const cx = S.x + S.w / 2, cy = S.y + S.h / 2;
    place(chip, -cw / 2, -ch / 2, cw, ch);
    chip.hidden = false;
    const T = (x, y, k, r) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r || 0}deg) scale(${k})`;
    const DUR = 780, GULP = 0.62;              // the dive starts at 62%: his pupil takes it at the end
    const anim = chip.animate([
      { transform: T(sx, sy, sk), opacity: 0.3, easing: 'cubic-bezier(0.2,0.8,0.3,1)' },
      { transform: T(sx, sy - 12, sk * 1.14, -3), opacity: 1, offset: 0.16, easing: 'cubic-bezier(0.3,0.7,0.2,1)' },
      { transform: T(cx, cy - S.h * 0.1, 1.22, 5), opacity: 1, offset: 0.46, easing: 'ease-in-out' },
      { transform: T(cx, cy - S.h * 0.12, 1.28, 0), opacity: 1, offset: GULP, easing: 'cubic-bezier(0.6,0,0.95,0.5)' },
      { transform: T(cx, cy, 0.04, 0), opacity: 0.6 }
    ], { duration: DUR, fill: 'forwards' });
    // the pupil gulps: a ring of his colour closes in on the cartridge, then the screen flashes and the console jolts
    let ring = $('hhGulp');
    if (!ring) { ring = el('span', { id: 'hhGulp', 'aria-hidden': 'true' }); $('hhScreen').append(ring); }
    const rd = Math.hypot(S.w, S.h);
    place(ring, S.w / 2 - rd / 2, S.h / 2 - rd / 2, rd, rd);
    ring.animate([{ transform: 'scale(1)', opacity: 0 }, { transform: 'scale(0.55)', opacity: 0.9, offset: 0.4 }, { transform: 'scale(0.02)', opacity: 1 }],
      { duration: DUR * (1 - GULP) + 40, delay: DUR * GULP, easing: 'cubic-bezier(0.6,0,0.9,0.6)', fill: 'backwards' });
    const fl = $('hhFlash'), fk = Math.hypot(S.w, S.h) / 10;
    fl.animate([{ opacity: 1, transform: 'scale(0.3)' }, { opacity: 0, transform: `scale(${(fk * 0.8).toFixed(1)})` }], { duration: 460, delay: DUR, easing: 'cubic-bezier(0.2,0.8,0.2,1)' });
    $('hh').animate([{ transform: 'none' }, { transform: 'translateY(3px)', offset: 0.3 }, { transform: 'translateY(-1px)', offset: 0.65 }, { transform: 'none' }], { duration: 220, delay: DUR, easing: 'ease-out' });
    Sfx.at('lift', 0); Sfx.at('gulp', DUR / 1000); Sfx.at('chime', DUR / 1000 + 0.45);
    setTimeout(() => eyeMood('gulp', true, 420), DUR * GULP);
    setTimeout(() => { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} }, DUR);
    return anim.finished.catch(() => {}).then(() => { chip.hidden = true; anim.cancel(); });
  }

  async function boot(g, resumeIt) {
    H.mode = 'boot';
    $('hh').dataset.mode = 'boot';
    H.cartDone = insertCart(g);
    $('hhWake').classList.add('splash'); $('hhWake').classList.remove('saving');
    wake(true, 'Waking ' + g.title + '…');
    let data;
    try {
      data = await ask('boot-data', { id: g.id, resume: !!resumeIt }, null, 120000);
      if (!data.ok || !data.rom) throw new Error(data.error || 'The game file is missing.');
    } catch (e) { return bootFailed(e.message || 'The game file is missing.'); }
    try { await ensureCore(); } catch (e) { return bootFailed('The emulator didn’t load. Close and try again.'); }
    const canvas = $('hhGame');
    let M;
    try {
      M = await Emu.Runtime({
        noInitialRun: true, arguments: [], preRun: [], postRun: [], canvas, callbacks: {}, parent: $('hhScreen'), totalDependencies: 0,
        wasmBinary: Emu.wasm, locateFile: (f) => f, getSavExt: () => '.srm',
        print: () => {}, printErr: (t) => { if (/\[ERROR\]/.test(t)) Emu.errors.push(String(t).slice(0, 200)); }
      });
    } catch (e) { return bootFailed('The emulator couldn’t start on this device.'); }
    Emu.M = M;
    Emu.wasm = null;     // the compiled module keeps what it needs
    const FS = M.FS;
    mkdirp(FS, '/home/web_user/.config/retroarch'); mkdirp(FS, '/data/saves/' + SYS.coreName); mkdirp(FS, '/data/states');
    FS.writeFile('/home/web_user/.config/retroarch/retroarch.cfg', retroarchCfg());
    M.callbacks.setupCoreSettingFile = (p) => { mkdirp(FS, p.slice(0, p.lastIndexOf('/'))); FS.writeFile(p, coreOptions()); };
    const rom = new Uint8Array(data.rom);
    FS.writeFile('/game.gba', rom);
    if (data.sram && data.sram.byteLength) {
      const s = new Uint8Array(data.sram);
      FS.writeFile('/data/saves/' + SYS.coreName + '/game.srm', s);
      FS.writeFile('/data/saves/game.srm', s);
      Emu.lastLen = s.length; Emu.lastHash = hash(s);
    }
    const F = {
      sim: M.cwrap('simulate_input', 'null', ['number', 'number', 'number']),
      frames: M.cwrap('get_current_frame_count', 'number', ['']),
      saveFiles: M.cwrap('cmd_savefiles', '', []), savePath: M.cwrap('save_file_path', 'string', []),
      stateInfo: M.cwrap('save_state_info', 'string', []), loadState: M.cwrap('load_state', 'number', ['string', 'number']),
      loop: M.cwrap('toggleMainLoop', 'null', ['number']), restart: M.cwrap('system_restart', '', []),
      shot: M.cwrap('cmd_take_screenshot', '', []), keyboard: M.cwrap('ejs_set_keyboard_enabled', 'null', ['number'])
    };
    Emu.F = F;
    try { M.callMain(['/game.gba']); } catch (e) {
      if (e !== 'unwind' && !(e && (e.name === 'ExitStatus' || e === Infinity))) return bootFailed('That file didn’t start. It may not be a GBA game.');
    }
    if (Emu.errors.some((t) => /content|load|ROM/i.test(t))) return bootFailed('That file didn’t start. It may not be a GBA game.');
    try { M.resumeMainLoop(); } catch (e) {}
    try { F.keyboard(0); } catch (e) {}       // keys are mapped here; the core's own hotkeys (menu, quit…) stay off
    Emu.running = true; Emu.paused = false; Emu.booted = true;
    try { Emu.savePath = F.savePath() || ''; } catch (e) { Emu.savePath = ''; }
    setSound(soundOn(), true);
    // the first frames prove it's alive; a state to resume is applied once the core has settled
    const t0 = ms();
    while (safeFrames() < 3) {
      await new Promise((r) => setTimeout(r, 50));
      if (ms() - t0 > 6000) return bootFailed('The cartridge didn’t wake up. It may not be a GBA game.');
    }
    if (data.state && data.state.byteLength) {
      try { emuLoadState(new Uint8Array(data.state)); } catch (e) { toast('Started fresh: the paused spot couldn’t be restored.', true, 3200); }
    }
    // the cartridge is surely in by now (the core takes longer than the little push); never wait more than a beat
    if (H.cartDone) { await Promise.race([H.cartDone, new Promise((r) => setTimeout(r, 300))]); H.cartDone = null; }
    H.game = g;
    H.mode = 'play';
    $('hh').dataset.mode = 'play';
    wake(false);
    powerOn();
    H.playStart = Date.now();
    sramLoop();
    blinkLater();
    post('playing', { id: g.id, variant: Emu.variant });
    if (H.music && !H.prefs.soundWithMusic) toast('Game sound is off while your music plays. Menu → Sound.', false, 3600);
  }
  function safeFrames() { try { return Emu.F.frames() || 0; } catch (e) { return 0; } }
  function bootFailed(text) {
    Emu.running = false;
    $('hhWake').classList.remove('splash', 'saving');
    try { if (Emu.F) Emu.F.loop(0); } catch (e) {}
    wake(true, text);
    $('hhWake').querySelector('.hh-wake-iris').style.animation = 'none';
    post('boot-failed', { text });
    const back = el('button', { type: 'button', class: 'hh-go', text: 'Back to games', onclick: () => reloadToLibrary() });
    $('hhWake').append(back);
    H.mode = 'failed';
  }
  function wake(on, text) {
    if (!on) $('hhWake').classList.remove('splash', 'saving');
    $('hhWake').hidden = !on;
    if (text) $('hhWakeText').textContent = text;
    $('hhLib').hidden = !!on || H.mode === 'play';
  }
  function powerOn() {
    eyeMood('glad', true, 900);
    if (H.still) return;
    const hh = $('hh');
    hh.classList.remove('hh-powering'); void hh.offsetWidth;
    hh.classList.add('hh-powering');
    setTimeout(() => hh.classList.remove('hh-powering'), 640);
  }
  function emuSet(id, v) { try { Emu.F.sim(0, id, v); } catch (e) {} }
  function emuPause() {
    if (!Emu.running || Emu.paused) return;
    Emu.paused = true;
    for (let i = 0; i < 12; i++) if (H.cur & (1 << i)) emuSet(i, 0);
    try { Emu.F.loop(0); } catch (e) {}
    audio((c) => c.suspend());
  }
  function emuResume() {
    if (!Emu.running || !Emu.paused) return;
    Emu.paused = false;
    try { Emu.F.loop(1); } catch (e) {}
    audio((c) => c.resume());
  }
  function audio(fn) {
    try { const c = Emu.M && Emu.M.AL && Emu.M.AL.currentCtx; if (c && c.audioCtx) fn(c.audioCtx, c); } catch (e) {}
  }
  function unlockAudio() { if (Emu.running && !Emu.paused) audio((c) => { if (c.state === 'suspended') c.resume().catch(() => {}); }); }
  function soundOn() { return H.music ? !!H.prefs.soundWithMusic : H.prefs.sound !== false; }
  function setSound(on, quiet) {
    if (!quiet) {
      if (H.music) H.prefs.soundWithMusic = !!on; else H.prefs.sound = !!on;
      post('prefs', { prefs: H.prefs });
    }
    audio((c, al) => { if (al.gain && al.gain.gain) al.gain.gain.value = on ? 1 : 0; });
  }
  function emuState() {
    const info = Emu.F.stateInfo().split('|');
    if (info[2] !== '1') throw new Error('no state');
    const size = parseInt(info[0], 10), at = parseInt(info[1], 10);
    return new Uint8Array(Emu.M.HEAPU8.subarray(at, at + size));    // a copy
  }
  function emuLoadState(bytes) {
    const FS = Emu.M.FS;
    try { FS.unlink('/game.state'); } catch (e) {}
    FS.writeFile('/game.state', bytes);
    Emu.F.loadState('game.state', 0);
    setTimeout(() => { try { FS.unlink('/game.state'); } catch (e) {} }, 4000);
  }
  async function emuShot() {
    // the core writes a PNG of the current frame; it becomes the cover and the slot picture
    try {
      const FS = Emu.M.FS;
      try { FS.unlink('/screenshot.png'); } catch (e) {}
      const wasPaused = Emu.paused;
      if (wasPaused) { try { Emu.F.loop(1); } catch (e) {} }
      Emu.F.shot();
      const t0 = ms();
      let png = null;
      while (ms() - t0 < 1200) {
        try { FS.stat('/screenshot.png'); png = FS.readFile('/screenshot.png'); if (png && png.length > 60) break; } catch (e) {}
        await new Promise((r) => setTimeout(r, 40));
      }
      if (wasPaused) { try { Emu.F.loop(0); } catch (e) {} }
      if (!png || png.length < 60) return null;
      let s = '';
      for (let i = 0; i < png.length; i += 0x8000) s += String.fromCharCode.apply(null, png.subarray(i, i + 0x8000));
      return 'data:image/png;base64,' + btoa(s);
    } catch (e) { return null; }
  }
  function hash(u8) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 16777619) >>> 0; }
    return h;
  }
  // battery saves: whatever the game writes to its cartridge memory is copied out to EYES within ~2 seconds
  function readSram() {
    try {
      Emu.F.saveFiles();
      const p = Emu.savePath || Emu.F.savePath();
      if (!p) return null;
      const FS = Emu.M.FS;
      try { FS.stat(p); } catch (e) { return null; }
      return FS.readFile(p);
    } catch (e) { return null; }
  }
  function checkSram(force) {
    if (!Emu.running || !H.game) return null;
    const s = readSram();
    if (!s || !s.length) return null;
    const h = hash(s);
    if (!force && h === Emu.lastHash && s.length === Emu.lastLen) return null;
    Emu.lastHash = h; Emu.lastLen = s.length;
    const copy = new Uint8Array(s);
    post('sram', { id: H.game.id, data: copy.buffer }, [copy.buffer]);
    return true;
  }
  function sramLoop() {
    clearTimeout(H.sramT);
    if (!Emu.running) return;
    if (!Emu.paused && !document.hidden) checkSram(false);
    H.sramT = setTimeout(sramLoop, 2000);
  }
  // everything worth keeping, right now: the battery save, the exact moment (to continue from), and a cover
  async function flush(withState) {
    if (!Emu.running || !H.game) return;
    emuPause();
    const sram = readSram();
    let st = null, thumb = null;
    if (withState) { try { st = emuState(); } catch (e) {} thumb = await emuShot(); }
    const playMs = H.playMs + (H.playStart ? Date.now() - H.playStart : 0);
    H.playStart = 0; H.playMs = 0;
    const tr = [];
    const sramCopy = sram && sram.length ? new Uint8Array(sram) : null;
    if (sramCopy) tr.push(sramCopy.buffer);
    if (st) tr.push(st.buffer);
    try { await ask('flush', { id: H.game.id, sram: sramCopy ? sramCopy.buffer : null, state: st ? st.buffer : null, thumb, playMs }, tr, 15000); } catch (e) {}
    if (sramCopy) { Emu.lastHash = hash(sramCopy); Emu.lastLen = sramCopy.length; }
  }

  // ---------- moving between modes ----------
  function launch(g, resumeIt) {
    if (H.mode !== 'library' || H.busy) return;
    closeSheet(true);
    if (Emu.booted) { reloadToLibrary(g.id, resumeIt); return; }     // one game per core: a fresh document for the next
    boot(g, resumeIt);
  }
  function pause(reason) {
    if (H.mode !== 'play') return;
    H.mode = 'paused';
    $('hh').dataset.mode = 'paused';
    releaseAll();
    emuPause();
    sleepy(true);
    if (H.playStart) { H.playMs += Date.now() - H.playStart; H.playStart = 0; }
    checkSram(false);
    if (reason !== 'quiet') { openPause(); Sfx.play('pause'); }
  }
  function resume() {
    if (H.mode !== 'paused') return;
    closeSheet(true);
    H.mode = 'play';
    $('hh').dataset.mode = 'play';
    sleepy(false);
    releaseAll();
    emuResume();
    Sfx.play('resume');
    if (!H.playStart) H.playStart = Date.now();
  }
  async function restart() {
    try { Emu.F.restart(); } catch (e) {}
    H.mode = 'paused';
    resume();
    toast('Restarted.');
  }
  async function quitGame() {
    if (H.quitting) return;
    H.quitting = true;
    closeSheet(true);
    saving(true);
    await flush(true);
    reloadToLibrary();
  }
  function saving(on) {
    $('hhWake').classList.remove('splash');
    $('hhWake').classList.toggle('saving', !!on);
    eyeMood('think', !!on);
    if (on) wake(true, 'Saving…');
  }
  // saved and about to fold away: the last frame of the game shows again, so EYES can switch it off
  function showFrozen() {
    $('hhWake').hidden = true;
    $('hhWake').classList.remove('saving', 'splash');
    eyeMood('think', false);
  }
  function reloadToLibrary(nextId, resumeIt) {
    Emu.running = false;
    clearTimeout(H.sramT);
    post('reload', { next: nextId || null, resume: !!resumeIt });     // EYES opens a fresh handheld document
  }
  async function exitTo(where) {
    if (H.quitting) return;
    H.quitting = true;
    closeSheet(true);
    if (Emu.running) { saving(true); await flush(true); Sfx.play('saved'); showFrozen(); }
    post('exit', { to: where });
  }
  function backPressed() {
    if (H.mode === 'boot') return;
    if (H.mode === 'failed') { reloadToLibrary(); return; }
    if (H.sheet) {
      if (H.mode === 'paused' && H.sheet.kind === 'pause') { resume(); return; }
      closeSheet();
      return;
    }
    if (H.mode === 'play') { pause('back'); return; }
    if (H.mode === 'paused') { openPause(); return; }
    exitTo('eye');
  }

  // ---------- messages from EYES ----------
  function applyPalette(p) {
    if (!p) return;
    const hh = $('hh').style;
    const j = (a) => a.map((v) => Math.round(clamp(v, 0, 255))).join(', ');
    const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    if (p.acc) { hh.setProperty('--acc', j(p.acc)); hh.setProperty('--body', j(mixc(p.acc, [12, 16, 20], 0.84))); hh.setProperty('--body2', j(mixc(p.acc, [5, 8, 10], 0.92))); }
    if (p.acc2) hh.setProperty('--acc2', j(p.acc2));
  }
  function onHost(m) {
    switch (m.type) {
      case 'init': {
        H.init = m;
        H.games = m.games || [];
        H.name = m.name || 'Your Eye';
        H.prefs = Object.assign(H.prefs, m.prefs || {});
        H.music = !!m.music; H.still = !!m.still; H.importMode = m.importMode || 'none'; H.lowPower = !!m.lowPower;
        $('hh').classList.toggle('still', H.still);
        $('hh').classList.toggle('hh-lowpower', H.lowPower);
        $('hhBrandName').textContent = H.name;
        applyPalette(m.palette);
        layout();
        $('hh').classList.remove('hh-off');
        renderLibrary();
        post('initialized', { startupId: m.startupId, width: innerWidth, height: innerHeight, layout: H.L });
        if (m.next) {
          const i = H.games.findIndex((g) => g.id === m.next);
          if (i >= 0) { H.sel = i; renderLibrary(); boot(H.games[i], !!m.resume); break; }
        }
        renderLibrary();
        blinkLater();
        if (m.note) toast(m.note, false, 3000);
        break;
      }
      case 'library': H.games = m.games || H.games; if (H.mode === 'library' && !H.sheet) renderLibrary(); break;
      case 'layout': if (H.init) { H.init.insets = m.insets || H.init.insets; } layout(); post('geometry', { layout: H.L }); break;
      case 'back': backPressed(); break;
      case 'pause': if (H.mode === 'play') pause('menu'); break;
      case 'shutdown': (async () => {
        if (Emu.running) {
          const show = H.mode !== 'failed' && !H.quitting;      // leaving from the menu has already shown its saving
          if (show) saving(true);
          await flush(true);
          if (H.mode !== 'failed') showFrozen();
        }
        post('flushed', {});
      })(); break;
      case 'music': H.music = !!m.on; if (Emu.running) setSound(soundOn(), true); break;
      case 'note': toast(m.text || '', !!m.bad, m.dur || 2600); break;
    }
  }

  // ---------- life of the document ----------
  if (!self.EyesHandheldLayout) { post('startup-failed', { reason: 'script' }); return; }
  const hh = $('hh');
  hh.addEventListener('pointerdown', onDown, { passive: false });
  hh.addEventListener('pointermove', onMove, { passive: false });
  hh.addEventListener('pointerup', onUp);
  hh.addEventListener('pointercancel', onUp);
  hh.addEventListener('lostpointercapture', onUp);
  hh.addEventListener('contextmenu', (e) => e.preventDefault());
  $('hhEye').addEventListener('click', () => {
    if (H.mode === 'play') pause('menu');
    else if (H.mode === 'paused' && !H.sheet) openPause();
    else if (H.mode === 'library' && !H.sheet && H.games.length) openOptions();
  });
  addEventListener('resize', () => { if (H.init) { layout(); post('geometry', { layout: H.L }); if (H.mode === 'library' && !H.sheet) scrollToSel(false); } });
  addEventListener('pointerdown', () => { if (H.mode !== 'play') Sfx.wake(); }, true);
  addEventListener('pagehide', () => Sfx.close());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      releaseAll();
      if (H.mode === 'play') pause('quiet');
      if (Emu.running) checkSram(true);
    } else if (H.mode === 'paused' && !H.sheet) openPause();      // coming back never resumes by itself
  });
  addEventListener('pagehide', () => { if (Emu.running) checkSram(true); });
  addEventListener('blur', () => releaseAll());
  addEventListener('error', (e) => {
    if (!Emu.running && H.mode !== 'boot') return;
    // a crashing cartridge: keep what was saved, then go back to the library
    post('crashed', { text: String((e && e.message) || 'crash').slice(0, 160) });
    if (H.mode === 'boot') bootFailed('That file didn’t start. It may not be a GBA game.');
    else { Emu.running = false; wake(true, 'The game stopped. Your saves are safe.'); H.mode = 'failed'; $('hhWake').append(el('button', { type: 'button', class: 'hh-go', text: 'Back to games', onclick: () => reloadToLibrary() })); }
  });
  window.EyesHandheld = {   // for automated tests only
    diagnostics: () => ({ mode: H.mode, games: H.games.length, sel: H.sel, cur: H.cur, ptrs: H.ptrs.size, running: Emu.running, paused: Emu.paused, variant: Emu.variant, frames: Emu.F ? safeFrames() : 0, layout: H.L, sheet: H.sheet ? H.sheet.kind || H.sheet.parent : null, audio: (() => { let s = 'none'; audio((c) => { s = c.state; }); return s; })() })
  };
  post('ready', { v: 1 });
})();
