/* EYES 8.6 · Every Eye is solid.
   eye-render.js paints every Eye in the app from its DNA. This file stands behind that one function: the same painting
   becomes the skin of a round body, with the same shader the home screen's Haven wears (glass-world.js), and the result is
   put back on the caller's own canvas, in the same spot, at the same size. So Care, the abilities, the cards, friends, Hangout,
   Duel and the rest need no changes of their own, and nobody's Eye is converted: DNA is only read.

   On while Glass is the home and "3D Eyes" is on. Classic, and any phone where this cannot work, keep the flat painting.
   One small drawing surface is shared by every Eye on the screen. */
'use strict';
(function (root) {
  const R = root.HavenRender, Wd = root.EyesGlassWorld, Boot = root.EyesGlassBoot; if (!R || !Wd || !Wd.EYE_F || !Boot) return;
  const flat = R.paintEye, clamp = Wd.clamp, mix = Wd.mix, ease = Wd.ease, SPAN = 1.36, EDGE = 1.03, MAX = 1024;
  const VERT = Wd.HEAD + `out vec2 v;void main(){vec2 c=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);v=c*${EDGE.toFixed(3)};gl_Position=vec4(c.x,-c.y,0.,1.);}`;
  let G = null, failed = '', allowed = false, askedAt = -1e9, count = 0;
  const skins = new Map();                                             // one sheet for each size: 64 .. 1024
  const NEUTRAL = { sun: [1, 0.96, 0.90], mid: [0.26, 0.30, 0.38] };
  const ZERO = [0, 0, 0], RIGHT = [1, 0];
  let light = NEUTRAL;                                                 // on the home screen: the light of the place he is in

  function on() {
    if (failed) return false; const n = performance.now();
    if (n - askedAt > 700) { askedAt = n; const p = Boot.prefs(); allowed = p.mode === 'glass' && p.solid; } return allowed && !root.__flat;
  }
  function open() {
    if (G) return G; const c = document.createElement('canvas'); c.width = c.height = 256; const gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL 2');
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G = null; skins.clear(); });       // Android took it back: the next Eye starts a new one
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error('shader ' + gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, Wd.EYE_F)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('shader link');
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    const tex = (w) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, w, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return t; };
    gl.bindVertexArray(gl.createVertexArray()); gl.useProgram(p); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uSky, 1); gl.activeTexture(gl.TEXTURE1); tex(1); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u.uSolid, 1); gl.uniform4f(u.uIris, 0, 0, 0.5, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform2f(u.uKeyD, 1, 0); gl.uniform2f(u.uRes, 1, 1);
    return (G = { c, gl, u, tex });
  }
  function sheet(g, px) {
    let n = 64; while (n < px && n < MAX) n *= 2; let s = skins.get(n); if (!s) { const c = document.createElement('canvas'); c.width = c.height = n; s = { n, c, x: c.getContext('2d'), t: g.tex(n) }; skins.set(n, s); } return s;
  }
  const rgb = (css) => { const m = String(css).match(/[\d.]+/g); return m && m.length > 2 ? [m[0] / 255, m[1] / 255, m[2] / 255] : [0.43, 0.75, 0.79]; };

  function solid(ctx, P) {
    const D = root.HavenDNA, dna = P.dna || (D && D.dna()), V = P.reveal || null, rv = V ? ease(V.body == null ? 1 : V.body) : 1; if (rv <= 0.001) return flat(ctx, P);
    const pose = Object.assign({ tilt: 0, sx: 1, sy: 1, glow: 1, focus: 1 }, P.pose || {}), grow = V ? mix(0.72, 1, rv) * (1 + Math.sin(clamp(V.body == null ? 1 : V.body) * Math.PI) * 0.08) : 1, rx = (P.rx || P.size) * grow, ry = (P.ry || P.size * 1.055) * grow;
    const T = ctx.getTransform(), zoom = Math.sqrt(Math.abs(T.a * T.d - T.b * T.c)), dev = Math.max(rx * Math.abs(pose.sx), ry * Math.abs(pose.sy)) * zoom; if (!(dev > 5)) return flat(ctx, P);      // a speck
    const g = open(), gl = g.gl; if (gl.isContextLost()) { G = null; skins.clear(); return flat(ctx, P); }
    // 1. his own painting, square on, without its glow and without the painted shine
    const s = sheet(g, dev * 2 * SPAN), N = s.n, x = s.x, z = P.gaze || { x: 0, y: 0 }, hold = (1 - 0.62 * clamp(P.music || 0)) * (P.pupilAlpha == null ? 1 : mix(0.3, 1, clamp(P.pupilAlpha))), turn = P.turn || { x: clamp(z.x * hold, -1.05, 1.05), y: clamp(z.y * hold, -1, 1), lx: 0, ly: 0 };
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, N, N); x.setTransform(N / 2 / SPAN / rx, 0, 0, N / 2 / SPAN / ry, N / 2, N / 2);
    const Q = Object.assign({}, P, { part: 'skin', cx: 0, cy: 0, pose: { tilt: 0, sx: 1, sy: 1, glow: pose.glow, focus: pose.focus }, gaze: { x: turn.lx, y: turn.ly }, material: Object.assign({ halo: 1, caustic: 1, rim: 1 }, P.material, { catch: 0 }) });
    if (V) { Q.reveal = Object.assign({}, V, { body: 1 }); Q.size = P.size * grow; Q.rx = rx; Q.ry = ry; }
    const drawn = flat(x, Q);
    // 2. wrapped round a ball
    const px = Math.min(MAX, Math.max(16, Math.ceil(dev * 2 * EDGE))); if (g.c.width < px) { let n = g.c.width; while (n < px) n *= 2; g.c.width = g.c.height = Math.min(MAX, n); }
    const yaw = clamp(turn.x * 0.48, -0.5, 0.5), pit = clamp(turn.y * 0.38, -0.36, 0.36), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), F = [sy * cp, sp, cy * cp], H = [cy, 0, -sy], K = [F[1] * H[2] - F[2] * H[1], F[2] * H[0] - F[0] * H[2], F[0] * H[1] - F[1] * H[0]];
    const base = rgb((P.color || R.ownColor(dna))(1, 1)), home = ctx.canvas && ctx.canvas.id === 'world', L = home ? light : NEUTRAL, acc = P.own === false || !dna ? base : dna.accent.map((v) => v / 255), u = g.u;
    gl.bindTexture(gl.TEXTURE_2D, s.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, s.c);
    gl.viewport(0, g.c.height - px, px, px); gl.uniformMatrix3fv(u.uR, false, [H[0], K[0], F[0], H[1], K[1], F[1], H[2], K[2], F[2]]); gl.uniform3fv(u.uBase, base); gl.uniform3fv(u.uSun, L.sun); gl.uniform3fv(u.uMid, L.mid); gl.uniform3fv(u.uAcc, acc); gl.uniform3fv(u.uKeyC, P.key ? P.key.c : ZERO); gl.uniform2fv(u.uKeyD, P.key ? P.key.d : RIGHT); gl.uniform1f(u.uT, ((P.t || 0) / 1000) % 100);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 3. glow first, then him, on the canvas that asked
    flat(ctx, Object.assign({}, P, { part: 'halo' }));
    ctx.save(); if (V && rv < 1) ctx.globalAlpha *= Math.min(1, rv * 1.4); ctx.translate(P.cx, P.cy); ctx.rotate(pose.tilt); ctx.scale(pose.sx, pose.sy); ctx.drawImage(g.c, 0, 0, px, px, -rx * EDGE, -ry * EDGE, rx * EDGE * 2, ry * EDGE * 2); ctx.restore(); count++;
    if (!drawn) return drawn; const ix = drawn.gx / rx, iy = drawn.gy / ry, iz = Math.sqrt(Math.max(0, 1 - ix * ix - iy * iy)); return Object.assign({}, drawn, { gx: (ix * H[0] + iy * K[0] + iz * F[0]) * rx, gy: (ix * H[1] + iy * K[1] + iz * F[1]) * ry });
  }
  R.paintFlat = flat;
  R.paintEye = function (ctx, P) {
    if (!on() || !ctx || !ctx.getTransform || !P || P.flat) return flat(ctx, P);
    try { return solid(ctx, P); } catch (e) { failed = String((e && e.message) || e).slice(0, 120); if (failed !== 'no WebGL 2') { try { console.warn('solid eyes: ' + failed); } catch (x) {} Boot.note('3D Eyes: ' + failed); } return flat(ctx, P); }
  };
  root.EyesSolid = { on, set light(l) { light = l || NEUTRAL; }, refresh() { askedAt = -1e9; }, diagnostics: () => ({ on: on(), failed, count, sheets: [...skins.keys()], surface: G ? G.c.width : 0 }) };
})(window);
