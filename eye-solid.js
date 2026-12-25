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
  // 8.7: the same shader with things happening to it: up to four lights that stand somewhere, a dent, a ring running out from it.
  // Its own program, made the first time Eye Contact needs it. Every other Eye keeps the one above, untouched.
  const swap = (s, a, b) => { if (s.split(a).length !== 2) throw Error('lit shader: ' + a.slice(0, 30)); return s.replace(a, () => b); };
  const lit = () => { let f = Wd.EYE_F;
    f = swap(f, 'in vec2 v;out vec4 o;', `in vec2 v0;out vec4 o;uniform vec4 uLP[4];uniform vec3 uLC[4],uAura,uRip;uniform vec4 uDent;uniform float uDim;
float hgt(float t){float g=t/uRip.x;return -uDent.w*exp(-g*g)+uRip.y*sin(t*7.-uRip.z)*exp(-t*1.1);}
`);
    f = swap(f, 'if(uPass>.5){if(length(v)>.985)discard;o=vec4(0.);return;}', '');
    f = swap(f, 'float r=length(v),aa=', `vec2 v=v0;bool hurt=uRip.x>0.;if(hurt){float r0=length(v0);v=v0/(1.+hgt(acos(clamp(dot(vec3(v0/max(r0,1e-3),0.),uDent.xyz),-1.,1.)))*smoothstep(.35,1.,r0));}
  float r=length(v),aa=`);
    f = swap(f, 'float flat_=uCut', `vec3 sn=n;float hh=0.;vec3 bend=vec3(0.);if(hurt){float c=clamp(dot(n,uDent.xyz),-1.,1.),t=acos(c);vec3 T=uDent.xyz-n*c;T/=max(length(T),1e-3);hh=hgt(t);bend=T*(hgt(t+.02)-hgt(t-.02))*25.*smoothstep(0.,.05,t);vec2 w=v/(1.+hh*1.15);w*=min(1.,.999/max(length(w),1e-3));sn=vec3(w,sqrt(max(0.,1.-dot(w,w))));}
  float flat_=uCut`);
    f = swap(f, 'flat_*.92));', 'flat_*.92)+bend*1.9);');
    f = swap(f, 'mix(v,v*(1.-.10*uCut),flat_),n.z)', 'mix(sn.xy,sn.xy*(1.-.10*uCut),flat_),sn.z)');
    f = swap(f, 'if(uWater>0.){', `if(hurt)full*=clamp(1.+hh*.75,.5,1.2);
    {vec3 was=full;full*=1.-.40*uDim;vec3 eyeR=reflect(vec3(0.,0.,-1.),nn);for(int i=0;i<4;i++){if(uLP[i].w<=0.)break;vec3 d=uLP[i].xyz-n;float q2=dot(d,d);d/=sqrt(q2);float df=max(0.,(dot(nn,d)+.12)/1.12),at=uLP[i].w/(1.+q2*1.25);
      float sp=pow(max(0.,dot(eyeR,d)),42.);full+=uLC[i]*at*(df*(was*1.7+uBase*.09+.075)+sp*1.05+fr*df*.35);}full+=uAura*(fr*.95+.035);}
    if(uWater>0.){`);
    return f; };
  let G = null, failed = '', litOff = '', allowed = false, askedAt = -1e9, count = 0;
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
    const make = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('shader link');
      const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      gl.useProgram(p); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uSky, 1); gl.uniform1f(u.uSolid, 1); gl.uniform4f(u.uIris, 0, 0, 0.5, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform2f(u.uKeyD, 1, 0); gl.uniform2f(u.uRes, 1, 1); return { p, u }; };
    const tex = (w) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, w, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return t; };
    gl.bindVertexArray(gl.createVertexArray()); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); const A = make(VERT, Wd.EYE_F); gl.activeTexture(gl.TEXTURE1); tex(1); gl.activeTexture(gl.TEXTURE0);
    return (G = { c, gl, plain: A, lit: null, make, tex });
  }
  // the lit program; if this phone won't have it, contact simply looks as it did before
  function litOf(g) {
    if (g.lit || litOff) return g.lit; try { g.lit = g.make(VERT.replace('out vec2 v;', 'uniform float uEdge;out vec2 v0;').replace(`v=c*${EDGE.toFixed(3)}`, 'v0=c*uEdge'), lit()); } catch (e) { litOff = String((e && e.message) || e).slice(0, 120); try { console.warn('solid eyes, contact light: ' + litOff); } catch (x) {} } return g.lit;
  }
  const LP = new Float32Array(16), LC = new Float32Array(12);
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
    const X = P.lit || null, B = (X && litOf(g)) || g.plain, live = B === g.lit, reach = live && X.dent ? 1.12 : EDGE;
    const px = Math.min(MAX, Math.max(16, Math.ceil(dev * 2 * reach))); if (g.c.width < px) { let n = g.c.width; while (n < px) n *= 2; g.c.width = g.c.height = Math.min(MAX, n); }
    const yaw = clamp(turn.x * 0.48, -0.5, 0.5) + (live ? X.yaw : 0), pit = clamp(turn.y * 0.38, -0.36, 0.36) + (live ? X.pit : 0), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), F = [sy * cp, sp, cy * cp], H = [cy, 0, -sy], K = [F[1] * H[2] - F[2] * H[1], F[2] * H[0] - F[0] * H[2], F[0] * H[1] - F[1] * H[0]];
    const base = P.lidColor ? P.lidColor.map((v) => v / 255) : rgb((P.color || R.ownColor(dna))(1, 1)), home = ctx.canvas && (ctx.canvas.id === 'world' || ctx.canvas.id === 'breachFx'), L = home ? light : NEUTRAL, acc = P.own === false || !dna ? base : dna.accent.map((v) => v / 255), u = B.u;
    gl.bindTexture(gl.TEXTURE_2D, s.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, s.c);
    gl.useProgram(B.p); if (live) {
      LP.fill(0); X.l.forEach((l, i) => { LP.set(l.p, i * 4); LP[i * 4 + 3] = l.w; for (let j = 0; j < 3; j++) LC[i * 3 + j] = l.c[j] / 255; });
      gl.uniform4fv(u['uLP[0]'], LP); gl.uniform3fv(u['uLC[0]'], LC); gl.uniform3fv(u.uAura, X.aura); gl.uniform1f(u.uDim, X.dim); gl.uniform1f(u.uEdge, reach);
      const d = X.dent; if (d) { gl.uniform4f(u.uDent, d[0], d[1], d[2], d[3]); gl.uniform3f(u.uRip, d[4], d[5], d[6]); } else gl.uniform3f(u.uRip, 0, 0, 0);
    }
    gl.viewport(0, g.c.height - px, px, px); gl.uniformMatrix3fv(u.uR, false, [H[0], K[0], F[0], H[1], K[1], F[1], H[2], K[2], F[2]]); gl.uniform3fv(u.uBase, base); gl.uniform3fv(u.uSun, L.sun); gl.uniform3fv(u.uMid, L.mid); gl.uniform3fv(u.uAcc, acc); gl.uniform3fv(u.uKeyC, P.key ? P.key.c : ZERO); gl.uniform2fv(u.uKeyD, P.key ? P.key.d : RIGHT); gl.uniform1f(u.uT, ((P.t || 0) / 1000) % 100);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 3. glow first, then him, on the canvas that asked
    flat(ctx, Object.assign({}, P, { part: 'halo' }));
    ctx.save(); if (V && rv < 1) ctx.globalAlpha *= Math.min(1, rv * 1.4); ctx.translate(P.cx, P.cy); ctx.rotate(pose.tilt); ctx.scale(pose.sx, pose.sy); ctx.drawImage(g.c, 0, 0, px, px, -rx * reach, -ry * reach, rx * reach * 2, ry * reach * 2); ctx.restore(); count++;
    if (!drawn) return drawn; const ix = drawn.gx / rx, iy = drawn.gy / ry, iz = Math.sqrt(Math.max(0, 1 - ix * ix - iy * iy)); return Object.assign({}, drawn, { gx: (ix * H[0] + iy * K[0] + iz * F[0]) * rx, gy: (ix * H[1] + iy * K[1] + iz * F[1]) * ry });
  }
  R.paintFlat = flat;
  R.paintEye = function (ctx, P) {
    if (!on() || !ctx || !ctx.getTransform || !P || P.flat) return flat(ctx, P);
    try { return solid(ctx, P); } catch (e) { failed = String((e && e.message) || e).slice(0, 120); if (failed !== 'no WebGL 2') { try { console.warn('solid eyes: ' + failed); } catch (x) {} Boot.note('3D Eyes: ' + failed); } return flat(ctx, P); }
  };
  root.EyesSolid = { on, warm() { try { if (on()) litOf(open()); } catch (e) {} }, set light(l) { light = l || NEUTRAL; }, refresh() { askedAt = -1e9; }, diagnostics: () => ({ on: on(), failed, lit: litOff || !!(G && G.lit), count, sheets: [...skins.keys()], surface: G ? G.c.width : 0 }) };
})(window);
