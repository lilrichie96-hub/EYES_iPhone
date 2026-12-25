/* EYES 9.1 · BREACH, the props. He is an Eye: what he looks at hard enough is there. Everything he draws is one object made
   the same way: smoked glass inside, a bright line round it in his own colour, and a little light spilling off.
   Each takes plain numbers and paints once. u is always how much of it has been drawn so far, 0 to 1. */
'use strict';
(function (root) {
  const A = root.EyesBreachArt; if (!A) return;
  const TAU = Math.PI * 2, { sin, cos, max } = Math, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k;
  const rgba = A.rgba, tone = A.tone, INK = [9, 10, 30];
  /** the soft light, inside a drawing whose unit is not a pixel */
  const soft = (g, x, y, r, c, a) => { g.save(); g.translate(x, y); g.scale(r / 50, r / 50); A.glow(g, 0, 0, 50, c, a); g.restore(); };
  /** one solid thing: path() leaves a path. len: about how long its edge is, so it can be drawn on */
  function solid(g, path, c, w, u = 1, len = 0, fill = 1) {
    g.save(); g.lineCap = g.lineJoin = 'round';
    if (fill && u > 0.02) { path(); g.fillStyle = rgba(INK, 0.86 * fill * clamp(u * 1.6 - 0.6)); g.fill(); g.fillStyle = rgba(c, 0.20 * fill * clamp(u * 1.6 - 0.6)); g.fill(); }
    if (u < 1 && len) g.setLineDash([len * u, len * 2]);
    g.globalCompositeOperation = 'lighter'; path(); g.strokeStyle = rgba(c, 0.20); g.lineWidth = w * 4; g.stroke(); g.strokeStyle = rgba(c, 0.75); g.lineWidth = w * 1.8; g.stroke(); g.strokeStyle = rgba(tone(c, 0.8), 1); g.lineWidth = w * 0.75; g.stroke(); g.restore();
  }
  const wire = (g, path, c, w, u, len) => solid(g, path, c, w, u, len, 0);
  const put = (g, x, y, rot, s, f) => { g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s); f(); g.restore(); };

  /** A doorway drawn on the glass. y is its foot. deep: 0 it is only a drawing … 1 there is really something in there */
  function door(g, x, y, w, h, u, deep, c, t, hit = 0) {
    const r = w / 2, path = (k = 1, dy = 0) => { g.beginPath(); g.moveTo(-r * k, dy); g.lineTo(-r * k, -(h - r) * k + dy); g.arc(0, -(h - r) * k + dy, r * k, Math.PI, 0); g.lineTo(r * k, dy); g.closePath(); };
    g.save(); g.translate(x + hit * sin(t * 70) * 5, y); solid(g, () => path(), c, 2.6, u, h * 2 + w * 2.2); const a = clamp(u * 2 - 1);
    if (a > 0) { g.save(); path(); g.clip(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) { const q = ((i + (deep ? t * 1.4 : 0)) % 5) / 5, k = 1 - 0.80 * Math.pow(q, 0.7); g.strokeStyle = rgba(c, a * (0.50 - 0.4 * q) * (0.6 + deep)); g.lineWidth = 1.6; path(k, -h * 0.30 * (1 - k)); g.stroke(); }
      A.glow(g, 0, -h * 0.34, w * (0.34 + 0.75 * deep), deep > 0.5 ? A.MINT : tone(c, 0.4), a * (0.45 + 0.55 * deep));
      g.strokeStyle = rgba(tone(c, 0.6), 0.75 * a); g.lineWidth = 2.4; g.setLineDash([h * 0.07, h * 0.05]); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h * 0.24); g.stroke(); g.restore(); }
    g.restore();
  }
  /** a present. lid: 0 shut … 1 gone. y is its foot */
  function present(g, x, y, s, u, lid, c, t, rot = 0) {
    put(g, x, y, rot, s, () => { const w = 0.017 / 0.5; solid(g, () => { g.beginPath(); g.rect(-0.92, -1.36, 1.84, 1.36); }, c, w, u, 6.4); const a = clamp(u * 2 - 1); if (a > 0) { g.globalAlpha *= a; solid(g, () => { g.beginPath(); g.rect(-0.17, -1.36, 0.34, 1.36); }, A.ROSE, w * 0.7); }
      g.save(); g.translate(0.7 * lid, -1.36 - 2.6 * lid); g.rotate(lid * 3.4); g.globalAlpha *= 1 - clamp(lid * 1.5 - 0.5); if (a > 0) { solid(g, () => { g.beginPath(); g.rect(-1.06, -0.36, 2.12, 0.36); }, c, w); solid(g, () => { g.beginPath(); g.rect(-0.17, -0.36, 0.34, 0.36); }, A.ROSE, w * 0.7); for (const d of [-1, 1]) solid(g, () => { g.beginPath(); g.moveTo(0, -0.36); g.bezierCurveTo(d * 0.25, -1.05, d * 0.95, -0.95 + 0.05 * sin(t * 6), d * 0.70, -0.52); g.bezierCurveTo(d * 0.55, -0.34, d * 0.2, -0.36, 0, -0.36); }, A.ROSE, w * 0.8); solid(g, () => A.oval(g, 0, -0.44, 0.13, 0.13), A.ROSE, w * 0.7); } g.restore(); });
  }
  /** a boxing glove on a spring, from (x0, y0) to (x, y) */
  function glove(g, x0, y0, x, y, s, c, squash = 0) {
    const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), n = 9, end = max(0, d - s * 0.9); g.save(); g.translate(x0, y0); g.rotate(a);
    wire(g, () => { g.beginPath(); g.moveTo(0, 0); for (let i = 1; i < n * 2; i++) g.lineTo(end * i / (n * 2), (i % 2 ? 1 : -1) * s * 0.36); g.lineTo(end, 0); }, [210, 222, 250], 1.8, 1);
    g.translate(d, 0); if (Math.abs(a) > Math.PI / 2) g.scale(1, -1); g.scale(s * (1 - squash * 0.4), s * (1 + squash * 0.35)); const w = 0.075;
    solid(g, () => { g.beginPath(); g.moveTo(-0.75, -0.46); g.bezierCurveTo(-0.5, -1.02, 0.86, -1.02, 0.90, -0.10); g.bezierCurveTo(0.92, 0.66, 0.1, 0.82, -0.75, 0.52); g.closePath(); }, c, w); solid(g, () => { g.beginPath(); g.moveTo(-0.55, -0.62); g.bezierCurveTo(-0.3, -1.25, 0.45, -1.02, 0.34, -0.62); g.bezierCurveTo(0.25, -0.35, -0.2, -0.36, -0.42, -0.28); }, c, w * 0.8); solid(g, () => { g.beginPath(); g.rect(-1.08, -0.54, 0.36, 1.12); }, [230, 236, 255], w * 0.8);
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 0.09; g.beginPath(); g.arc(0.15, -0.1, 0.55, -0.9, -0.25); g.stroke(); g.restore();
  }
  /** a butterfly net. (x, y) is the middle of its hoop; grip: which side of the hoop its handle is on */
  function net(g, x, y, s, rot, u, c, t, bag = 1, grip = Math.PI / 2) {
    put(g, x, y, rot, s, () => { const w = 0.055, a = clamp(u * 2 - 1); if (a > 0) { g.save(); g.globalAlpha *= a; g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(c, 0.55); g.lineWidth = 0.022; const tip = [-0.35 + 0.08 * sin(t * 5), -1.7 * bag]; for (let i = 0; i <= 8; i++) { const q = (i / 8 - 0.5) * 1.9; g.beginPath(); g.moveTo(q, -0.30 * Math.sqrt(max(0, 1 - q * q))); g.quadraticCurveTo(q * 0.9, tip[1] * 0.6, tip[0], tip[1]); g.stroke(); } for (const v of [0.22, 0.44, 0.66, 0.84]) { const k = 1 - v * v; g.beginPath(); g.ellipse(tip[0] * v, tip[1] * v - 0.1, 0.97 * k, 0.24 * k, 0, 0, TAU); g.stroke(); } g.restore(); }
      wire(g, () => { g.beginPath(); const a = cos(grip), b = sin(grip); g.moveTo(a, b * 0.32); g.lineTo(a * 2.9, b * (0.32 + 2.1)); }, [255, 214, 160], w * 1.3, u, 2.6); wire(g, () => A.oval(g, 0, 0, 1, 0.32), c, w, u, 4.6); });
  }
  /** a lamp on a cord. on 0…1 */
  function lamp(g, x, y, s, u, on, c, t, top = -9) {
    if (on > 0) { g.save(); g.globalCompositeOperation = 'lighter'; A.glow(g, x, y + s * 0.35, s * 6.5 * on, A.GOLD, 0.42 * on); A.glow(g, x, y + s * 0.35, s * 2.4 * on, [255, 244, 210], 0.9 * on); g.restore(); }
    put(g, x, y, 0.05 * sin(t * 1.7), s, () => { const w = 0.07; wire(g, () => { g.beginPath(); g.moveTo(0, top); g.lineTo(0, -0.95); }, c, w * 0.7, u, -top); if (u < 0.4) return; solid(g, () => { g.beginPath(); g.moveTo(-0.30, -0.60); g.bezierCurveTo(-0.32, -0.25, -0.78, -0.05, -0.78, 0.45); g.bezierCurveTo(-0.78, 1.42, 0.78, 1.42, 0.78, 0.45); g.bezierCurveTo(0.78, -0.05, 0.32, -0.25, 0.30, -0.60); g.closePath(); }, on > 0.3 ? A.GOLD : c, w, clamp(u * 1.6 - 0.6), 5.5); solid(g, () => { g.beginPath(); g.rect(-0.33, -1.0, 0.66, 0.42); }, c, w * 0.8); wire(g, () => { g.beginPath(); g.moveTo(-0.16, -0.55); g.lineTo(-0.22, 0.35); for (let i = 1; i < 5; i++) g.lineTo(-0.22 + i * 0.11, i % 2 ? 0.16 : 0.35); g.lineTo(0.16, -0.55); }, on > 0.3 ? [255, 255, 255] : c, w * 0.5, 1); });
  }
  /** a feather, held by its quill at (x, y) */
  function feather(g, x, y, s, rot, u, c, t) {
    put(g, x, y, rot, s, () => { const b = 0.18 * sin(t * 9), tip = [b * 1.6, -3.0]; solid(g, () => { g.beginPath(); g.moveTo(0, -0.65); g.bezierCurveTo(-0.85, -1.1, -0.70 + b, -2.4, tip[0], tip[1]); g.bezierCurveTo(0.72 + b, -2.3, 0.80, -1.2, 0, -0.65); }, c, 0.055, u, 6); wire(g, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(b * 0.4, -1.6, tip[0], tip[1] + 0.12); }, [255, 255, 255], 0.045, u, 3); if (u > 0.6) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(tone(c, 0.4), 0.6 * (u - 0.6) * 2.5); g.lineWidth = 0.03; g.beginPath(); for (let i = 0; i < 9; i++) { const v = -0.95 - i * 0.2, k = 0.55 * sin((i + 1.5) / 11 * Math.PI); for (const d of [-1, 1]) { g.moveTo(b * 0.5 * i / 9, v); g.lineTo(d * k + b * 0.6 * i / 9, v - 0.26); } } g.stroke(); } });
  }
  /** a plunger. (x, y) is the middle of its mouth; its stick goes the other way from rot. grip: how flat it is pressed */
  function plunger(g, x, y, s, rot, u, c, grip = 0) {
    put(g, x, y, rot, s, () => { const d = 0.95 * (1 - 0.45 * grip), w = 1 + 0.25 * grip; wire(g, () => { g.beginPath(); g.moveTo(-d - 0.2, 0); g.lineTo(-4.1, 0); }, [255, 214, 160], 0.13, u, 4); solid(g, () => { g.beginPath(); g.moveTo(0, -w); g.bezierCurveTo(-d * 0.6, -w, -d, -0.62, -d, -0.24); g.lineTo(-d - 0.34, -0.20); g.lineTo(-d - 0.34, 0.20); g.lineTo(-d, 0.24); g.bezierCurveTo(-d, 0.62, -d * 0.6, w, 0, w); g.closePath(); }, A.ROSE, 0.075, u, 6); });
  }
  /** cardboard eclipse glasses. Two lenses, because that is how they come. In each: what he is looking at */
  function specs(g, x, y, R, rot, c, t, seen = 1, sx = 1, sy = 1) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(R * sx, R * sy); g.lineJoin = 'round'; const w = 0.035;
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 1.22, -0.36); g.lineTo(d * 1.44, -0.50); g.lineTo(d * 1.40, -0.26); g.lineTo(d * 1.22, -0.10); g.closePath(); g.fillStyle = '#a8692c'; g.fill(); }
    // one piece of card: straight along the top, two round bottoms and a place for a nose he has not got
    const card = () => { g.beginPath(); g.moveTo(-1.20, -0.46); g.quadraticCurveTo(0, -0.60, 1.20, -0.46); g.lineTo(1.26, -0.06); g.bezierCurveTo(1.22, 0.52, 0.34, 0.60, 0.17, 0.10); g.quadraticCurveTo(0, -0.14, -0.17, 0.10); g.bezierCurveTo(-0.34, 0.60, -1.22, 0.52, -1.26, -0.06); g.closePath(); };
    card(); const G = g.createLinearGradient(0, -0.55, 0, 0.5); G.addColorStop(0, '#fff0c4'); G.addColorStop(0.45, '#f2bf62'); G.addColorStop(1, '#c27a34'); g.fillStyle = G; g.fill(); wire(g, card, A.GOLD, w * 0.6, 1); g.fillStyle = 'rgba(196,74,58,.9)'; for (const [q, v, z] of [[-1.10, -0.30, 0.07], [1.10, -0.30, 0.07], [0, -0.36, 0.08]]) A.star(g, q, v, z, 0.3, 8, 0.5);
    for (const d of [-1, 1]) { const m = d * 0.64, lens = () => { g.beginPath(); g.moveTo(m - 0.40, -0.30); g.lineTo(m + 0.40, -0.30); g.bezierCurveTo(m + 0.46, 0.36, m - 0.46, 0.36, m - 0.40, -0.30); g.closePath(); }; lens(); g.fillStyle = '#05040c'; g.fill(); g.save(); lens(); g.clip(); g.globalCompositeOperation = 'lighter'; const q = m + 0.03 * sin(t * 1.3); soft(g, q, -0.08, 0.34, A.VIOLET, 0.8 * seen); g.strokeStyle = rgba([255, 236, 200], seen); g.lineWidth = 0.035; A.oval(g, q, -0.08, 0.13, 0.13); g.stroke(); soft(g, q + 0.09, -0.17, 0.09, [255, 255, 255], seen); g.fillStyle = 'rgba(200,215,255,.16)'; g.beginPath(); g.moveTo(m - 0.30, -0.4); g.lineTo(m - 0.12, -0.4); g.lineTo(m - 0.32, 0.4); g.lineTo(m - 0.5, 0.4); g.fill(); g.restore(); lens(); g.strokeStyle = 'rgba(90,44,20,.8)'; g.lineWidth = 0.03; g.stroke(); }
    g.restore();
  }
  /** a window blind, from its rail at y down to u of its height. gap: { y, k } where somebody is holding two slats apart */
  function blind(g, x, y, w, h, u, c, t, rattle = 0, gap = null) {
    const n = 15, sh = h / n, k = clamp(u); g.save(); g.translate(x, y); for (let i = 0; i < n; i++) { const v = (i + 1) * sh * k; let q = v + rattle * 3 * sin(t * 38 + i), bend = 0, th = mix(3, sh * 0.82, k); if (gap && gap.k > 0) { const d = q - gap.y; bend = (d < 0 ? -1 : 1) * 15 * gap.k * Math.exp(-(d * d) / (sh * sh * 2.6)); } const l = 0.86 + 0.14 * sin(i * 1.7 + t * 0.7); g.beginPath(); g.moveTo(-w / 2, q - th / 2); g.quadraticCurveTo(gap ? gap.x : 0, q - th / 2 + bend * 2, w / 2, q - th / 2); g.lineTo(w / 2, q + th / 2); g.quadraticCurveTo(gap ? gap.x : 0, q + th / 2 + bend * 2, -w / 2, q + th / 2); g.closePath(); const G = g.createLinearGradient(0, q - th / 2, 0, q + th / 2); G.addColorStop(0, rgba(tone(c, 0.55).map((m) => m * 0.62 * l), 1)); G.addColorStop(0.5, rgba(c.map((m) => m * 0.34 * l), 1)); G.addColorStop(1, rgba(INK, 1)); g.fillStyle = G; g.fill(); }
    for (const d of [-0.32, 0.32]) { g.strokeStyle = rgba(tone(c, 0.6), 0.6); g.lineWidth = 1.4; g.beginPath(); g.moveTo(w * d, 0); g.lineTo(w * d, h * k); g.stroke(); } solid(g, () => { g.beginPath(); g.rect(-w / 2 - 4, -8, w + 8, 12); }, c, 1.8); solid(g, () => { g.beginPath(); g.rect(-w / 2, h * k + 2, w, 6); }, c, 1.5); g.restore();
  }
  function cord(g, x, y, y1, c) { wire(g, () => { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y1); }, c, 1.4, 1); solid(g, () => A.oval(g, x, y1 + 9, 8, 8), c, 1.8); }
  /** stars going round somebody's head */
  function dizzy(g, x, y, r, a, t, n = 5) { g.save(); for (let i = 0; i < n; i++) { const q = i * TAU / n + t * 5.5, z = sin(q); g.globalAlpha = a * (0.45 + 0.55 * (z * 0.5 + 0.5)); g.fillStyle = rgba(i % 2 ? A.GOLD : [255, 255, 255], 1); A.star(g, x + cos(q) * r, y + z * r * 0.28, r * (0.17 + 0.05 * z), t * 3 + i, 5, 0.46); g.fill(); } g.restore(); }
  /** the look itself, while it is drawing */
  function gaze(g, x0, y0, x, y, c, a, t) { g.save(); g.globalCompositeOperation = 'lighter'; const G = g.createLinearGradient(x0, y0, x, y); G.addColorStop(0, rgba(c, 0)); G.addColorStop(1, rgba(c, 0.34 * a)); g.strokeStyle = G; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); A.glow(g, x, y, 20, c, a); g.fillStyle = '#fff'; g.globalAlpha = a; A.star(g, x, y, 8 + 2 * sin(t * 30), t * 7); g.fill(); g.restore(); }
  /** marks round a bang, the way they are drawn in comics */
  function bang(g, x, y, R, u, c) { const a = 1 - u; g.save(); g.translate(x, y); g.globalAlpha *= a; for (const [k, col] of [[1, c], [0.68, [255, 250, 232]]]) { g.beginPath(); for (let i = 0; i < 22; i++) { const q = i * TAU / 22 + 0.1, r = R * k * (i % 2 ? 0.52 : 0.86 + 0.24 * sin(i * 5.1)) * (0.7 + 0.45 * Math.min(1, u * 5)); g.lineTo(cos(q) * r, sin(q) * r); } g.closePath(); g.fillStyle = rgba(col, k === 1 ? 0.9 : 1); g.fill(); } g.restore(); }

  root.EyesBreachProps = { door, present, glove, net, lamp, feather, plunger, specs, blind, cord, dizzy, gaze, bang };
})(window);
