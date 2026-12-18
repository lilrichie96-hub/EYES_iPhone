/* EYES 6.9.2 · the Eye becomes the handheld, and the handheld becomes the Eye again.

   Drawn by EYES (not the console's document) on one canvas above the handheld's frame, so it can start the instant
   GBA is chosen while the console is still loading behind it, and so it can play after the console has saved
   and is about to be removed. Every rectangle it lands on comes from gba/handheld-layout.js, the same numbers the
   console uses, so when the real console fades in underneath, nothing moves.

   Opening   the cabinet's screen tightens into his pupil, his iris gathers round it; he turns on his side (when
             the phone is upright), his iris stretches into the console's body in his own colours, the pupil dilates
             into the screen, the controls bud out of his body one by one, the little Eye on top opens, the screen
             lights from a line. Then he waits, breathing, until the console says it is ready (eyes-gba.js decides).
   Closing   only after the game has saved: the screen switches off like an old handheld (the last frame of your
             game squeezes into a line, then a dot), the controls sink back in, the body draws in to an iris and
             turns upright, and the iris opens back out into the cabinet he came from.

   It never decides anything: eyes-gba.js tells it when to start, when the console is ready and when saving is
   done. Reduced motion: never used. Low power: fewer details, a lighter canvas. Sounds: only when the handheld's
   Sound setting allows, never over your music unless you said so. */
'use strict';
(function () {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const out3 = (t) => 1 - Math.pow(1 - t, 3);
  const in2 = (t) => t * t;
  const back = (t, k) => { if (t <= 0) return 0; if (t >= 1) return 1; const c = k == null ? 1.7 : k; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const ms = () => performance.now();
  const TAU = Math.PI * 2;

  function rr(c, x, y, w, h, r) {
    w = Math.max(0, w); h = Math.max(0, h);
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function shoulder(c, x, y, w, h, left) {      // 26px on the outer top corner, 10px elsewhere (handheld.css)
    const big = Math.min(26, h / 2, w / 2), sm = Math.min(10, h / 2);
    const tl = left ? big : sm, tr = left ? sm : big;
    c.beginPath(); c.moveTo(x + tl, y);
    c.arcTo(x + w, y, x + w, y + h, tr); c.arcTo(x + w, y + h, x, y + h, sm);
    c.arcTo(x, y + h, x, y, sm); c.arcTo(x, y, x + w, y, tl); c.closePath();
  }
  const rgba = (a, al) => 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + (al == null ? 1 : al) + ')';
  const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  // ---------------------------------------------------------------- sound (tiny, synthesised, his own key)
  function makeSound(enabled) {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null, out = null, root = 220;
    function ready() {
      if (!enabled() || !AC) return null;
      if (!ctx) {
        try { ctx = new AC({ latencyHint: 'interactive' }); out = ctx.createGain(); out.gain.value = 0.2; out.connect(ctx.destination); } catch (e) { ctx = null; return null; }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    function tone(c, f0, f1, t0, dur, type, vol, glide) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + (glide || dur));
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.4, t0 + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.03);
    }
    function sweep(c, t0, dur, f0, f1, vol) {
      const n = Math.max(1, Math.floor(c.sampleRate * dur)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; f.type = 'bandpass'; f.Q.value = 2.2;
      f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + dur + 0.02);
    }
    const PENTA = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];
    const S = {
      gather: (c, t, k) => { sweep(c, t, 0.55 * k, 500, 2600, 0.16); tone(c, root * 0.5, root, t, 0.7 * k, 'sine', 0.22); },
      stretch: (c, t, k) => { tone(c, root, root * 2, t, 0.45 * k, 'triangle', 0.12); sweep(c, t, 0.35 * k, 1400, 4200, 0.07); },
      pop: (c, t, k, i) => tone(c, root * 2 * PENTA[i % PENTA.length], root * 2 * PENTA[i % PENTA.length] * 1.06, t, 0.09, 'sine', 0.3),
      light: (c, t) => { tone(c, root * 4, root * 4, t, 0.55, 'sine', 0.16); tone(c, root * 6, root * 6, t + 0.05, 0.45, 'sine', 0.08); },
      off: (c, t) => { tone(c, 2400, 180, t, 0.2, 'sine', 0.14, 0.18); sweep(c, t, 0.12, 5000, 900, 0.06); },
      fold: (c, t, k) => { sweep(c, t, 0.6 * k, 2600, 420, 0.13); tone(c, root * 2, root * 0.5, t, 0.65 * k, 'triangle', 0.12); },
      settle: (c, t) => { tone(c, root * 0.5, root * 0.42, t, 0.22, 'sine', 0.3); tone(c, root * 1.5, root * 1.5, t + 0.02, 0.25, 'sine', 0.07); }
    };
    return {
      setRoot(acc) { root = 196 * Math.pow(2, (((acc[0] * 3 + acc[1] * 5 + acc[2] * 7) % 12) / 12)); },
      wake() { try { ready(); } catch (e) {} },
      play(name, k, i) { try { const c = ready(); if (c && c.state === 'running' && S[name]) S[name](c, c.currentTime + 0.01, k || 1, i || 0); } catch (e) {} },
      release() { const c = ctx; ctx = null; if (c) setTimeout(() => { c.close().catch(() => {}); }, 1200); }
    };
  }

  // ---------------------------------------------------------------- the morph
  const SPAWN = [   // when each control buds out (in opening progress), where it comes from
    ['Lb', 0.56], ['Rb', 0.58], ['dpad', 0.62], ['B', 0.66], ['A', 0.69], ['Sel', 0.73], ['Sta', 0.75], ['eye', 0.8]
  ];
  const GROW = 0.17;

  function create(opts) {
    // opts: root (element to put the canvas in), geometry() -> {W,H,rot,fw,fh,insets}, layout(g) -> L,
    //       palette {acc, acc2}, from {x,y,w,h,r}, lowPower, gentle, sound() -> bool, onBackdrop(alpha)
    const cv = document.createElement('canvas');
    cv.className = 'eg-morph';
    cv.setAttribute('aria-hidden', 'true');
    opts.root.append(cv);
    const ctx = cv.getContext('2d', { alpha: true, desynchronized: true }) || cv.getContext('2d');
    const lp = !!opts.lowPower, gentle = !!opts.gentle;
    const K = (gentle ? 1.3 : 1) * (lp ? 0.85 : 1);
    const DUR_OPEN = 1180 * K, DUR_LIGHT = 300, DUR_CLOSE = 900 * K, DUR_OFF = 300, DUR_IN = 130, DUR_FADE = 170;
    const acc = opts.palette.acc, acc2 = opts.palette.acc2;
    const body1 = mixc(acc, [12, 16, 20], 0.84), body2 = mixc(acc, [5, 8, 10], 0.92), dark = mixc(acc, [3, 5, 6], 0.95);
    const snd = makeSound(opts.sound);
    snd.setRoot(acc);
    const M = {
      cv, ctx, raf: 0, mode: 'idle', t0: 0, p: 0, pFrom: 0, alpha: 1, light: 0, off: 0, shot: null,
      spawned: new Set(), sparks: [], onEnd: null, readyCb: null, ready: false, k: 1, w: 0, h: 0, lastPopAt: 0, holdAt: 0, onHold: null
    };
    let shotImg = null;

    function size() {
      const W = innerWidth, H = innerHeight, k = lp ? 1 : Math.min(1.5, Math.max(1, devicePixelRatio || 1));
      if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
      M.k = k; M.w = W; M.h = H;
    }
    // frame coordinates (the console's own, before it is turned) to the screen
    function toScreen(g, x, y) {
      if (g.rot === 90) return { x: g.W - y, y: x };
      if (g.rot === -90) return { x: y, y: g.H - x };
      return { x, y };
    }

    // ------------------------------------------------ one picture of the in-between, for any progress p
    function pose(p) {
      const g = opts.geometry(), L = opts.layout(g);
      const f = opts.from || { x: g.W / 2 - 60, y: g.H / 2 - 40, w: 120, h: 80, r: 18 };
      const apc = { x: f.x + f.w / 2, y: f.y + f.h / 2 };
      const d0 = clamp(Math.min(f.w, f.h) * 1.05, 70, Math.min(g.W, g.H) * 0.55);
      const bc = { x: L.body.x + L.body.w / 2, y: L.body.y + L.body.h / 2 };
      const T = toScreen(g, bc.x, bc.y);
      const g1 = ease(seg(p, 0, 0.22));                        // the cabinet gathers into an iris
      const mv = ease(seg(p, 0.18, 0.62));                     // he travels to the middle and turns
      const sw = back(seg(p, 0.22, 0.64), gentle ? 0.5 : 0.9);  // sideways stretch first…
      const sh = out3(seg(p, 0.3, 0.68));                      // …then up and down
      let w, h, r;
      if (p <= 0.22) { w = lerp(f.w, d0, g1); h = lerp(f.h, d0, g1); r = lerp(f.r || 16, d0 / 2, g1); }
      else { w = lerp(d0, L.body.w, sw); h = lerp(d0, L.body.h, sh); r = lerp(d0 / 2, L.bodyR, ease(seg(p, 0.3, 0.7))); }
      r = Math.min(r, w / 2, h / 2);
      const cx = lerp(apc.x, T.x, mv), cy = lerp(apc.y, T.y, mv);
      const wob = p > 0.15 && p < 0.7 ? Math.sin(seg(p, 0.15, 0.7) * Math.PI) * (gentle ? 0.04 : 0.09) * (g.rot ? 1 : 1.4) : 0;
      const theta = (g.rot * Math.PI) / 180 * ease(seg(p, 0.2, 0.62)) - wob * (g.rot < 0 ? -1 : 1);
      // the pupil: tightens out of the cabinet's screen, then dilates into the console's screen
      const pr0 = d0 * 0.17;
      const bzl = { x: L.bezel.x - bc.x, y: L.bezel.y - bc.y, w: L.bezel.w, h: L.bezel.h };
      const q = back(seg(p, 0.3, 0.74), gentle ? 0.3 : 0.7);
      let pu;
      if (p <= 0.22) {
        const aw = Math.max(0, f.w - 8), ah = Math.max(0, f.h - 8);
        pu = { cx: 0, cy: 0, w: lerp(aw, pr0 * 2, g1), h: lerp(ah, pr0 * 2, g1), r: lerp(Math.max(4, (f.r || 16) - 4), pr0, g1) };
      } else {
        pu = { cx: lerp(0, bzl.x + bzl.w / 2, q), cy: lerp(0, bzl.y + bzl.h / 2, q), w: lerp(pr0 * 2, bzl.w, q), h: lerp(pr0 * 2, bzl.h, q), r: lerp(pr0, 14, ease(seg(p, 0.3, 0.74))) };
      }
      pu.r = Math.min(pu.r, pu.w / 2, pu.h / 2);
      return { g, L, bc, cx, cy, theta, w, h, r, pu, iris: 1 - ease(seg(p, 0.34, 0.74)), irisIn: g1, backdrop: ease(seg(p, 0.06, 0.5)), p };
    }

    // ------------------------------------------------ painting
    function paintBody(c, P) {
      const { w, h, r } = P;
      // the console's body (matches handheld.css: a top glow of his colour over a dark tinted shell)
      rr(c, -w / 2, -h / 2, w, h, r);
      const lg = c.createLinearGradient(0, -h / 2, 0, h / 2);
      lg.addColorStop(0, rgba(body1)); lg.addColorStop(1, rgba(body2));
      c.fillStyle = lg; c.fill();
      const tg = c.createRadialGradient(0, -h / 2, 0, 0, -h / 2, Math.max(w, h) * 0.7);
      tg.addColorStop(0, rgba(acc, 0.16)); tg.addColorStop(1, rgba(acc, 0));
      c.fillStyle = tg; c.fill();
      // still his iris: colour and fibres, fading as he becomes the console
      const ir = P.iris * Math.max(0.15, P.irisIn);
      if (ir > 0.01) {
        const R = Math.max(w, h) / 2;
        const ig = c.createRadialGradient(0, 0, 0, 0, 0, R);
        ig.addColorStop(0, rgba(acc2, ir)); ig.addColorStop(0.42, rgba(acc, ir)); ig.addColorStop(0.8, rgba(mixc(acc, [0, 0, 0], 0.45), ir * 0.95)); ig.addColorStop(1, rgba(dark, ir * 0.9));
        c.save(); c.scale(w / Math.max(w, h), h / Math.max(w, h));
        c.fillStyle = ig; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
        if (!lp) {
          c.strokeStyle = rgba(acc2, 0.22 * ir); c.lineWidth = 1.2;
          c.beginPath();
          const spin = P.p * 1.6;
          for (let i = 0; i < 44; i++) {
            const a = (i / 44) * TAU + spin + (i % 3) * 0.02;
            const r0 = R * 0.3, r1 = R * (0.78 + ((i * 37) % 11) / 60);
            c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a + 0.06) * r1, Math.sin(a + 0.06) * r1);
          }
          c.stroke();
        }
        c.restore();
      }
      // the engraved name and the speaker, once he is a console
      const con = seg(P.p, 0.7, 0.95);
      if (con > 0) {
        const L = P.L, bc = P.bc;
        c.save(); c.globalAlpha *= con;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        const bx = L.brand.x + L.brand.w / 2 - bc.x, by = L.brand.y + L.brand.h / 2 - bc.y;
        c.font = '900 11px system-ui, sans-serif'; c.fillStyle = rgba(acc, 0.6);
        const nm = String(opts.name || '').toUpperCase().slice(0, 14).split('').join(' ');
        const wE = c.measureText('E Y E S').width;
        c.font = '600 10px system-ui, sans-serif'; const wN = c.measureText(nm).width;
        const x0 = bx - (wE + 8 + wN) / 2;
        c.textAlign = 'left'; c.font = '900 11px system-ui, sans-serif'; c.fillText('E Y E S', x0, by);
        c.font = '600 10px system-ui, sans-serif'; c.fillStyle = 'rgba(230,244,244,0.3)'; c.fillText(nm, x0 + wE + 8, by);
        const gx = L.body.x + L.body.w * 0.94 - L.body.w * 0.035 - bc.x, gy = L.body.y + L.body.h * 0.91 - L.body.w * 0.035 - bc.y, gs = L.body.w * 0.07;
        c.fillStyle = 'rgba(0,0,0,0.3)';
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(gx - gs / 2 + gs * (i + 0.5) / 4, gy - gs / 2 + gs * (j + 0.5) / 4, gs * 0.055, 0, TAU); c.fill(); }
        c.restore();
      }
      // his rim: bright while he is an iris, a quiet line once he is a console
      rr(c, -w / 2, -h / 2, w, h, r);
      c.lineWidth = lerp(1.5, 3, P.iris * P.irisIn);
      c.strokeStyle = rgba(acc, lerp(0.34, 0.95, P.iris));
      c.stroke();
      if (!lp && P.iris > 0.05) { c.lineWidth = 10; c.strokeStyle = rgba(acc, 0.12 * P.iris); c.stroke(); }
    }
    function paintPupil(c, P, screenFill) {
      const u = P.pu, x = u.cx - u.w / 2, y = u.cy - u.h / 2;
      rr(c, x, y, u.w, u.h, u.r);
      const pg = c.createLinearGradient(0, y, 0, y + u.h);
      pg.addColorStop(0, '#05080a'); pg.addColorStop(1, '#020304');
      c.fillStyle = pg; c.fill();
      c.lineWidth = 1.5; c.strokeStyle = rgba(acc, 0.28 + 0.4 * P.iris); c.stroke();
      if (!lp) { c.lineWidth = 7; c.strokeStyle = rgba(acc, 0.06 + 0.1 * P.iris); c.stroke(); }
      if (P.iris > 0.2 && P.p > 0.12) {         // the catch-light that makes it an eye
        c.fillStyle = 'rgba(255,255,255,' + (0.55 * P.iris).toFixed(3) + ')';
        c.beginPath(); c.ellipse(u.cx - u.w * 0.22, u.cy - u.h * 0.24, Math.max(1, u.w * 0.09), Math.max(1, u.h * 0.07), -0.5, 0, TAU); c.fill();
      }
      if (screenFill) screenFill(c, P);
    }
    // the screen itself (inside the bezel): lit from a line, then waiting, breathing; or your game switching off
    function paintScreen(c, P, t) {
      const L = P.L, s = { x: L.screen.x - P.bc.x, y: L.screen.y - P.bc.y, w: L.screen.w, h: L.screen.h };
      c.save();
      rr(c, s.x, s.y, s.w, s.h, 3); c.clip();
      c.fillStyle = '#000'; c.fillRect(s.x, s.y, s.w, s.h);
      const midY = s.y + s.h / 2, midX = s.x + s.w / 2;
      if (M.mode === 'closing' && M.off > 0) {
        const o = M.off, sq = in2(seg(o, 0, 0.55)), sx = out3(seg(o, 0.5, 0.9)), fade = seg(o, 0.82, 1);
        const hh = Math.max(2, s.h * (1 - sq)), ww = Math.max(2, s.w * (1 - sx));
        if (shotImg && sq < 1) { c.imageSmoothingEnabled = false; c.drawImage(shotImg, midX - ww / 2, midY - hh / 2, ww, hh); }
        else if (sq < 1) { paintIdleScreen(c, s, 1); c.fillStyle = 'rgba(0,0,0,' + (sq * 0.6).toFixed(3) + ')'; c.fillRect(s.x, s.y, s.w, s.h); }
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = rgba(mixc(acc, [255, 255, 255], 0.55), (0.25 + 0.75 * sq) * (1 - fade));
        c.fillRect(midX - ww / 2, midY - hh / 2, ww, hh);
        c.globalCompositeOperation = 'source-over';
      } else if (M.mode === 'closing') {
        if (shotImg) { c.imageSmoothingEnabled = false; c.drawImage(shotImg, s.x, s.y, s.w, s.h); } else paintIdleScreen(c, s, 1);
      } else {
        const l = M.light;
        if (l > 0) {
          const open = out3(seg(l, 0.15, 1)), hh = Math.max(2, s.h * open);
          c.save(); c.beginPath(); c.rect(s.x, midY - hh / 2, s.w, hh); c.clip();
          paintIdleScreen(c, s, 1, t);
          c.restore();
          // a bright line that opens into the picture, its flash fading as it spreads
          const flash = 1 - seg(l, 0.12, 0.85);
          if (flash > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(mixc(acc, [255, 255, 255], 0.45), 0.6 * flash); c.fillRect(s.x, midY - hh / 2 - 1, s.w, hh + 2); c.globalCompositeOperation = 'source-over'; }
        }
      }
      c.restore();
    }
    function paintIdleScreen(c, s, a, t) {
      const g = c.createRadialGradient(s.x + s.w / 2, s.y + s.h * 1.2, 0, s.x + s.w / 2, s.y + s.h * 1.2, s.h * 1.2);
      g.addColorStop(0, rgba(acc, 0.18)); g.addColorStop(1, rgba(acc, 0));
      c.fillStyle = '#04090c'; c.fillRect(s.x, s.y, s.w, s.h);
      c.fillStyle = g; c.fillRect(s.x, s.y, s.w, s.h);
      if (t != null && M.mode !== 'closing') {     // waiting for the console: his iris breathes in the middle
        const br = 1 + 0.08 * Math.sin(t / 260), R = s.h * 0.13 * br, x = s.x + s.w / 2, y = s.y + s.h / 2;
        const ig = c.createRadialGradient(x, y, 0, x, y, R * 1.45);
        ig.addColorStop(0, '#000'); ig.addColorStop(0.34, '#000'); ig.addColorStop(0.4, rgba(acc2)); ig.addColorStop(0.74, rgba(acc)); ig.addColorStop(1, rgba(acc, 0));
        c.fillStyle = ig; c.beginPath(); c.arc(x, y, R * 1.45, 0, TAU); c.fill();
      }
    }
    function controlScale(key, p) {
      const at = SPAWN.find((s) => s[0] === key)[1];
      return seg(p, at, at + GROW);
    }
    function paintControls(c, P) {
      const L = P.L, bc = P.bc, p = P.p;
      const loc = (x, y) => ({ x: x - bc.x, y: y - bc.y });
      const bz = { l: L.bezel.x - bc.x, r: L.bezel.x + L.bezel.w - bc.x, t: L.bezel.y - bc.y, b: L.bezel.y + L.bezel.h - bc.y };
      const bodyTop = L.body.y - bc.y;
      for (const [key] of SPAWN) {
        const raw = controlScale(key, p);
        if (raw <= 0) continue;
        const s = back(raw, gentle ? 0.9 : 1.9), a = clamp(raw * 3);
        let fin, org;
        if (key === 'dpad' || key === 'A' || key === 'B') {
          const o = L[key]; fin = loc(o.cx, o.cy);
          org = { x: key === 'dpad' ? bz.l : bz.r, y: fin.y };
        } else {
          const o = L[key]; fin = loc(o.x + o.w / 2, o.y + o.h / 2);
          org = key === 'Lb' || key === 'Rb' ? { x: fin.x * 0.7, y: bodyTop + 4 } : key === 'eye' ? { x: fin.x, y: bz.t } : { x: fin.x, y: bz.b };
        }
        const m = out3(clamp(raw * 1.4));
        const x = lerp(org.x, fin.x, m), y = lerp(org.y, fin.y, m);
        if (!M.spawned.has(key) && raw > 0.02) { M.spawned.add(key); if (M.mode === 'opening') spawnFx(key, org, fin); }
        c.save(); c.translate(x, y); c.scale(Math.max(0.001, s), Math.max(0.001, s)); c.globalAlpha = a;
        drawControl(c, key, L);
        c.restore();
      }
    }
    function drawControl(c, key, L) {
      if (key === 'dpad') {
        const d = L.dS, R = d / 2;
        c.fillStyle = 'rgba(0,0,0,0.26)'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
        const arm = d * 0.84, th = d * 0.3;
        const gx = c.createLinearGradient(0, -th / 2, 0, th / 2); gx.addColorStop(0, '#2a3338'); gx.addColorStop(1, '#161c20');
        c.fillStyle = '#05080a'; rr(c, -arm / 2, -th / 2 + 3, arm, th, th * 0.1); c.fill(); rr(c, -th / 2, -arm / 2 + 3, th, arm, th * 0.1); c.fill();
        c.fillStyle = gx; rr(c, -arm / 2, -th / 2, arm, th, th * 0.1); c.fill(); rr(c, -th / 2, -arm / 2, th, arm, th * 0.1); c.fill();
        c.strokeStyle = rgba(acc, 0.35); c.lineWidth = 1; rr(c, -arm / 2, -th / 2, arm, th, th * 0.1); c.stroke(); rr(c, -th / 2, -arm / 2, th, arm, th * 0.1); c.stroke();
        c.fillStyle = rgba(acc, 0.3); c.beginPath(); c.arc(0, 0, d * 0.09, 0, TAU); c.fill();
        c.fillStyle = 'rgba(230,244,244,0.26)';
        for (let i = 0; i < 4; i++) {
          c.save(); c.rotate((i * Math.PI) / 2); c.beginPath();
          c.moveTo(d * 0.36 - 11 + 11, 0); c.lineTo(d * 0.36 - 11, -9); c.lineTo(d * 0.36 - 11, 9); c.closePath(); c.fill(); c.restore();
        }
      } else if (key === 'A' || key === 'B') {
        const R = L.bs / 2, col = key === 'A' ? acc : acc2;
        c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(0, 4, R, 0, TAU); c.fill();
        c.fillStyle = rgba(col); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
        const hg = c.createRadialGradient(-R * 0.24, -R * 0.4, 0, -R * 0.24, -R * 0.4, R * 0.9);
        hg.addColorStop(0, 'rgba(255,255,255,0.35)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = hg; c.fill();
        c.fillStyle = 'rgba(255,255,255,0.9)'; c.font = '800 ' + Math.round(L.bs * 0.34) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(key, 0, 1);
      } else if (key === 'Lb' || key === 'Rb') {
        const o = L[key], w = o.w, h = o.h;
        const sg = c.createLinearGradient(0, -h / 2, 0, h / 2); sg.addColorStop(0, '#2b3439'); sg.addColorStop(1, '#161c1f');
        c.globalAlpha *= 0.62;              // they rest a little in the library, as handheld.css does
        c.fillStyle = sg; shoulder(c, -w / 2, -h / 2, w, h, key === 'Lb');  c.fill();
        c.strokeStyle = rgba(acc, 0.32); c.lineWidth = 1; c.stroke();
        c.fillStyle = 'rgba(230,244,244,0.66)'; c.font = '800 15px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(key === 'Lb' ? 'L' : 'R', 0, 1);
      } else if (key === 'Sel' || key === 'Sta') {
        const o = L[key], w = o.w, h = o.h;
        c.globalAlpha *= 0.62;
        c.fillStyle = '#1c2327'; rr(c, -w / 2, -h / 2, w, h, h / 2); c.fill();
        c.strokeStyle = rgba(acc, 0.3); c.lineWidth = 1; c.stroke();
        c.fillStyle = 'rgba(230,244,244,0.6)'; c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(key === 'Sel' ? 'S E L E C T' : 'S T A R T', 0, 1);
      } else if (key === 'eye') {
        const o = L.eye, w = o.w, h = o.h;
        c.fillStyle = 'rgba(0,0,0,0.26)'; rr(c, -w / 2, -h / 2, w, h, h / 2); c.fill();
        c.strokeStyle = rgba(acc, 0.25); c.lineWidth = 1; c.stroke();
        const ex = -w / 2 + 6 + 13;
        c.fillStyle = '#0c1418'; c.beginPath(); c.ellipse(ex, 0, 13, 9, 0, 0, TAU); c.fill();
        c.strokeStyle = rgba(acc, 0.55); c.stroke();
        const open = seg(M.p, 0.86, 0.98);
        c.save(); c.beginPath(); c.ellipse(ex, 0, 13, 9 * Math.max(0.05, open), 0, 0, TAU); c.clip();
        c.fillStyle = rgba(acc); c.beginPath(); c.arc(ex, 0, 7.5, 0, TAU); c.fill();
        c.fillStyle = '#020405'; c.beginPath(); c.ellipse(ex, 0, 2.5, 3.5, 0, 0, TAU); c.fill();
        c.restore();
        c.fillStyle = 'rgba(230,244,244,0.72)'; c.font = '650 11px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText('M E N U', ex + 21, 1);
      }
    }
    function spawnFx(key, org, fin) {
      const i = SPAWN.findIndex((s) => s[0] === key);
      const now = ms();
      if (now - M.lastPopAt > 28) { snd.play('pop', 1, i); M.lastPopAt = now; }
      if (lp) return;
      for (let n = 0; n < 7; n++) {
        const a = Math.atan2(fin.y - org.y, fin.x - org.x) + (Math.random() - 0.5) * 2.2, v = 0.08 + Math.random() * 0.16;
        M.sparks.push({ x: org.x, y: org.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now, life: 320 + Math.random() * 260, r: 1 + Math.random() * 1.8, c: n % 2 ? acc : acc2 });
      }
    }
    function paintSparks(c, now) {
      if (!M.sparks.length) return;
      c.globalCompositeOperation = 'lighter';
      M.sparks = M.sparks.filter((s) => {
        const age = now - s.t0;
        if (age > s.life) return false;
        const k = age / s.life;
        c.fillStyle = rgba(s.c, 0.9 * (1 - k));
        c.beginPath(); c.arc(s.x + s.vx * age, s.y + s.vy * age, s.r * (1 - k * 0.5), 0, TAU); c.fill();
        return true;
      });
      c.globalCompositeOperation = 'source-over';
    }

    function render(now) {
      size();
      const c = ctx;
      c.setTransform(M.k, 0, 0, M.k, 0, 0);
      c.clearRect(0, 0, M.w, M.h);
      const P = pose(M.p);
      if (opts.onBackdrop) opts.onBackdrop(P.backdrop);
      c.globalAlpha = M.alpha;
      c.save();
      c.translate(P.cx, P.cy); c.rotate(P.theta);
      paintBody(c, P);
      paintControls(c, P);
      paintPupil(c, P, M.p >= 0.999 ? (cc, PP) => paintScreen(cc, PP, now) : null);
      paintSparks(c, now);
      c.restore();
      c.globalAlpha = 1;
    }

    // ------------------------------------------------ the timeline
    function frame() {
      M.raf = 0;
      const now = ms(), t = now - M.t0;
      let next = true;
      if (M.mode === 'opening') {
        M.p = clamp(t / DUR_OPEN);
        if (M.p >= 0.2 && !M.spawned.has('_stretch')) { M.spawned.add('_stretch'); snd.play('stretch', K); }
        if (M.p >= 1) { M.mode = 'light'; M.t0 = now; snd.play('light'); }
      } else if (M.mode === 'light') {
        M.light = clamp(t / DUR_LIGHT);
        if (M.light >= 1) { M.mode = 'hold'; M.holdAt = now; if (M.onHold) M.onHold(); }
      } else if (M.mode === 'hold') {
        M.light = 1;
        if (lp) next = false;                       // a still picture while waiting on slow devices; ready() wakes it
      } else if (M.mode === 'reveal') {
        M.alpha = 1 - clamp((t - 60) / 220);
        if (M.alpha <= 0) { M.mode = 'gone'; cv.style.visibility = 'hidden'; next = false; end(); }
      } else if (M.mode === 'closing') {
        // fade in over the real console, switch the screen off, then fold back into the Eye
        M.alpha = M.pFrom >= 0.999 ? clamp(t / DUR_IN) : 1;
        const tOff = M.pFrom >= 0.999 ? DUR_IN : 0;
        const offLen = M.pFrom >= 0.999 ? DUR_OFF : 0;
        M.off = offLen ? clamp((t - tOff) / offLen) : 0;
        if (offLen && M.off > 0 && !M.spawned.has('_off')) { M.spawned.add('_off'); snd.play('off'); }
        const tFold = tOff + offLen * 0.8, foldLen = DUR_CLOSE * Math.max(0.25, M.pFrom);
        const u = clamp((t - tFold) / foldLen);
        if (u > 0 && !M.spawned.has('_fold')) { M.spawned.add('_fold'); snd.play('fold', K); }
        // quick to draw the controls in, then a soft landing back into the cabinet
        M.p = M.pFrom * (1 - (1 - Math.pow(1 - u, 2.2)));
        if (u >= 1) {
          if (!M.spawned.has('_settle')) { M.spawned.add('_settle'); snd.play('settle'); M.tEnd = now; }
          M.alpha = 1 - clamp((now - M.tEnd) / DUR_FADE);
          if (M.alpha <= 0) { M.mode = 'gone'; cv.style.visibility = 'hidden'; next = false; end(); }
        }
      } else next = false;
      if (M.mode !== 'gone' && M.mode !== 'idle') render(now);
      if (next) M.raf = requestAnimationFrame(frame);
    }
    function kick() { if (!M.raf) M.raf = requestAnimationFrame(frame); }
    function end() { const cb = M.onEnd; M.onEnd = null; if (cb) cb(); }

    return {
      // the transformation starts at once; the console loads underneath
      open() { snd.wake(); snd.play('gather', K); M.mode = 'opening'; M.t0 = ms(); M.p = 0; M.alpha = 1; M.spawned.clear(); cv.style.visibility = ''; kick(); },
      // already formed (a fresh console document is replacing the old one): show him as he is, at once
      cover() { M.mode = 'hold'; M.holdAt = ms(); M.p = 1; M.light = 1; M.alpha = 1; for (const s of SPAWN) M.spawned.add(s[0]); cv.style.visibility = ''; render(ms()); kick(); },
      // the console is drawn and listening: fade out over it (or as soon as the opening has finished)
      ready(onStart, onEnd) {
        const go = () => { if (onStart) onStart(); M.mode = 'reveal'; M.t0 = ms(); M.onEnd = onEnd; kick(); };
        if (M.mode === 'hold') go();
        else if (M.mode === 'opening' || M.mode === 'light') { M.onHold = () => { M.onHold = null; go(); }; }
        else { if (onStart) onStart(); if (onEnd) onEnd(); }
      },
      // saved: fold back into the Eye. From the formed console (screen switches off first) or from wherever he got to
      close(shot, cb) {
        snd.wake();
        const fromP = M.mode === 'gone' || M.mode === 'hold' || M.mode === 'reveal' || M.mode === 'light' ? 1 : M.p;
        M.pFrom = fromP; M.p = fromP; M.light = 1; M.off = 0; M.onHold = null;
        M.spawned = new Set(SPAWN.map((s) => s[0]));
        M.mode = 'closing'; M.t0 = ms(); M.onEnd = cb; M.alpha = fromP >= 0.999 ? 0 : 1;
        cv.style.visibility = '';
        shotImg = null;
        if (shot && fromP >= 0.999) { const im = new Image(); im.onload = () => { shotImg = im; }; im.src = shot; }
        kick();
      },
      // an impatient tap: finish forming at once (and fade away now if the console is already waiting)
      skip() {
        if (M.mode !== 'opening' && M.mode !== 'light') return false;
        M.p = 1; M.light = 1; for (const s of SPAWN) M.spawned.add(s[0]);
        M.mode = 'hold'; M.holdAt = ms();
        if (M.onHold) M.onHold(); else kick();
        return true;
      },
      progress: () => M.p,
      mode: () => M.mode,
      holdingSince: () => (M.mode === 'hold' ? M.holdAt : 0),
      stop() { if (M.raf) cancelAnimationFrame(M.raf); M.raf = 0; M.mode = 'gone'; M.onHold = null; M.onEnd = null; cv.style.visibility = 'hidden'; },
      destroy() { this.stop(); snd.release(); cv.remove(); },
      sound: snd
    };
  }

  window.EyesGbaMorph = { create };
})();
