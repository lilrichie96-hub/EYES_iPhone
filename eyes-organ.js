/* EYES 7.0 · what Fitness and Care share: the Eye moves aside to make room, an accessible layer sits over it, and the
   creature's own colour reaches the page. Small on purpose; each organ paints and behaves for itself. */
'use strict';
(function (root) {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svg = (d, size = 24) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
  // def: {id, label, icon, available, build(body, o), open(o), closed(o), pose(o, t), paint(ctx, g, o, t), busy(o), back(o)}
  function create(def) {
    const o = { api: null, el: null, u: 0, goal: 0, last: 0, g: null, at: 0, motion: true, gentle: false, gx: 0, gy: 0, tgx: 0, tgy: 0, pupil: 1, tpupil: 1, glow: 1, tglow: 1, lid: 0, tlid: 0, sq: 0, vsq: 0, dx: 0, dy: 0, tint: '', el_: el, svg };
    const redraw = () => { if (o.api) o.api.redraw(); };
    o.redraw = redraw;
    o.wide = () => innerWidth > innerHeight * 1.15;
    o.squash = (v) => { if (o.motion) o.vsq += v; redraw(); };
    function activate(api) {
      const h = api.host(); o.api = api; o.motion = !!(h && h.motion()); o.gentle = !!(h && h.gentle()); o.goal = 1; o.u = o.motion ? 0 : 1; o.last = 0; o.at = performance.now(); o.tint = '';
      Object.assign(o, { gx: 0, gy: 0, tgx: 0, tgy: 0, pupil: 1, tpupil: 1, glow: 1, tglow: 1, lid: 0, tlid: 0, sq: 0, vsq: 0 });
      const s = o.el = el('section', 'or-root'); s.id = def.dom; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', def.label); if (!o.motion) s.classList.add('still');
      const x = el('button', 'or-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close ' + def.label); x.append(svg('M6 6l12 12 M18 6 6 18')); x.onclick = () => close('button');
      const h2 = el('h2', 'or-title', def.label); s.append(h2, x);
      for (const k of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'click', 'wheel']) s.addEventListener(k, (e) => e.stopPropagation(), { passive: true });
      document.body.append(s); def.build(s, o); requestAnimationFrame(() => s.classList.add('in'));
      if (api.keyboard && api.keyboard()) x.focus({ preventScroll: true });
      if (def.open) def.open(o); redraw();
    }
    function close(why) {
      if (!o.api || !o.goal) return !!o.api;
      o.goal = 0; o.el.classList.remove('in'); if (def.leaving) def.leaving(o); redraw(); clearTimeout(o.timer); o.timer = setTimeout(() => finish(why), o.motion ? 330 : 0); return true;
    }
    function finish(why) { clearTimeout(o.timer); const api = o.api; if (!api) return; o.api = null; if (def.closed) def.closed(o); if (o.el) { o.el.remove(); o.el = null; } o.u = 0; api.done(why || 'closed'); }
    function pose(t) {
      const now = performance.now(), dt = clamp((now - (o.last || now)) / 1000, 0, .05); o.last = now;
      const rate = o.motion ? (o.gentle ? 4 : 6.5) : 1e3; o.u = mix(o.u, o.goal, clamp(dt * rate)); if (Math.abs(o.u - o.goal) < .002) o.u = o.goal;
      if (def.pose) def.pose(o, now, dt);
      const f = clamp(dt * 9); for (const k of ['gx', 'gy', 'pupil', 'glow', 'lid']) o[k] = mix(o[k], o['t' + k], k === 'lid' ? clamp(dt * 12) : f);
      o.vsq += (-230 * o.sq - 12 * o.vsq) * dt; o.sq += o.vsq * dt;
      const w = o.wide(), W = innerWidth, H = innerHeight;
      o.dx = (w ? -W * .23 : 0) * o.u; o.dy = (w ? H * .03 : -H * (def.lift || .12)) * o.u;
      return { k: 0, look: 1, gaze: { x: clamp(o.gx, -1, 1), y: clamp(o.gy, -1, 1) }, neutral: .85, hush: 1, open: 0, lens: 0, grow: 0, size: 0, pupil: 0, iris: 0, pupilK: clamp(o.pupil, .4, 2), glow: clamp(o.glow, .3, 1.9), bodySx: clamp(1 + o.sq * .6, .7, 1.4), bodySy: clamp(1 - o.sq, .7, 1.4), lid: clamp(o.lid, 0, .97), dx: o.dx, dy: o.dy, tilt: o.tilt || 0, scale: 1 };
    }
    function frame(ctx, g) {
      o.g = g; const c = g.tint(1.15, 1); if (c !== o.tint && o.el) { o.tint = c; const m = /rgba?\(([^)]+)\)/.exec(c); if (m) o.el.style.setProperty('--or', m[1].split(',').slice(0, 3).map((v) => Math.round(+v)).join(',')); }
      if (def.paint) { ctx.save(); def.paint(ctx, g, o, performance.now()); ctx.restore(); }
    }
    const moving = () => Math.abs(o.u - o.goal) > .002 || Math.abs(o.vsq) > .02 || Math.abs(o.gx - o.tgx) + Math.abs(o.gy - o.tgy) > .02 || Math.abs(o.lid - o.tlid) > .02;
    const ability = { id: def.id, label: def.label, icon: def.icon, available: def.available, entry: def.id.toUpperCase() + '_OPEN', states: { [def.id.toUpperCase() + '_OPEN']: [] }, activate, pose, frame,
      fps: (t, low) => { if (!o.api) return 0; if (moving() || def.busy && def.busy(o)) return low ? 30 : 60; return o.motion ? (low ? 10 : 20) : 0; },
      back: () => (def.back && def.back(o) ? true : close('back')), interrupt: (why) => finish(why || 'interrupt'), suspend: () => finish('suspend') };
    if (root.EyesAbility) EyesAbility.register(ability);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && o.api) { e.preventDefault(); e.stopImmediatePropagation(); ability.back(); } }, true);
    o.close = close; o.launch = () => !!(root.EyesAbility && EyesAbility.launch(def.id, 'api')); return o;
  }
  root.EyesOrgan = { create, el, svg, clamp, mix };
})(window);
