/* EYES 7.0 · Nearby: two phones in the same room play Eye Contact with no internet, account, desktop or friendship.
   Two ways to find each other, one game on top:
     radio   Bluetooth between Android phones (EyesNearNative, see native/near). The page treats the radio as hostile:
             both sides commit to a fresh key, both people compare four digits, then everything is AES-GCM, in order.
     look    the Eyes look at each other: each phone shows a code and scans the other's, then a WebRTC data channel runs
             straight between them over the Wi-Fi or hotspot they share. No STUN, TURN or server; only private
             addresses are ever tried, and the code seen by the camera carries the other side's key fingerprint.
   Messages: hi {v,name,profile,w} · ready {sd,fr} · d {duel message} · bye. Nothing is recorded or kept afterwards.
   iPhone web apps have no Bluetooth, so they offer only the second way. */
'use strict';
(function (root) {
  const V = 1, sub = () => root.crypto && crypto.subtle, te = new TextEncoder(), td = new TextDecoder();
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const native = () => root.EyesNearNative || null;
  const caps = () => { try { return JSON.parse(native().capabilities()); } catch (e) { return { radio: false, state: 'blocked', on: false }; } };
  const plain = (v, n) => [...String(v == null ? '' : v)].filter((c) => c >= ' ' && !/[\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(c)).slice(0, n).join('').trim();

  // ---------------------------------------------------------------- keys, over the radio
  // Both commit first, so nobody can choose a key after seeing the other's: four digits are then enough to compare.
  async function handshake(raw, host) {
    const inbox = [], waits = []; let dead = null;
    raw.onmessage = (t) => { const w = waits.shift(); if (w) w.ok(t); else if (inbox.length < 8) inbox.push(t); };
    raw.onclose = (why) => { dead = why || 'lost'; waits.splice(0).forEach((w) => w.no(Error(dead))); };
    const next = async (k) => { const t = inbox.length ? inbox.shift() : await new Promise((ok, no) => { if (dead) return no(Error(dead)); waits.push({ ok, no }); setTimeout(() => no(Error('quiet')), 15000); }); const m = JSON.parse(t); if (!m || m.k !== k) throw Error('odd'); return m; };
    const pair = await sub().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']), pub = new Uint8Array(await sub().exportKey('raw', pair.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
    const commit = async (p, n) => b64(await sub().digest('SHA-256', new Uint8Array([...p, ...n])));
    const mine = await commit(pub, salt);
    raw.send(JSON.stringify({ k: 'c', v: V, c: mine }));
    const theirs = (await next('c')).c; if (typeof theirs !== 'string' || theirs.length !== 43 || theirs === mine) throw Error('odd');
    raw.send(JSON.stringify({ k: 'p', p: b64(pub), n: b64(salt) }));
    const r = await next('p'), tp = unb64(r.p), tn = unb64(r.n); if (tp.length !== 65 || tn.length !== 16 || (await commit(tp, tn)) !== theirs) throw Error('odd');
    const bits = await sub().deriveBits({ name: 'ECDH', public: await sub().importKey('raw', tp, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256);
    const base = await sub().importKey('raw', bits, 'HKDF', false, ['deriveBits', 'deriveKey']), both = te.encode(host ? mine + theirs : theirs + mine);
    const kdf = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: both, info: te.encode('eyes-near/1 ' + info) });
    const key = (who) => sub().deriveKey(kdf(who), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const n = new DataView(await sub().deriveBits(kdf('digits'), base, 32)).getUint32(0);
    return { code: String(n % 10000).padStart(4, '0'), line: sealed(raw, inbox, await key(host ? 'host' : 'guest'), await key(host ? 'guest' : 'host')) };
  }
  function sealed(raw, early, out, inn) {
    let a = 0, b = 0, outQ = Promise.resolve(), inQ = Promise.resolve(), shut = false;
    const iv = (n) => { const v = new DataView(new ArrayBuffer(12)); v.setUint32(8, n); return v.buffer; }, line = { onmessage: null, onclose: null };
    const held = []; const give = (m) => { if (line.onmessage) line.onmessage(m); else held.push(m); };
    line.listen = (fn) => { line.onmessage = fn; held.splice(0).forEach(fn); };
    line.send = (m) => { outQ = outQ.then(async () => { if (!shut) raw.send(b64(await sub().encrypt({ name: 'AES-GCM', iv: iv(a++) }, out, te.encode(JSON.stringify(m))))); }).catch(() => {}); return outQ; };
    line.close = () => { outQ = outQ.then(() => { shut = true; raw.close(); }); };
    // out of order, repeated or altered: the link ends, nothing is guessed
    const take = (t) => { inQ = inQ.then(async () => { if (shut) return; let m; try { m = JSON.parse(td.decode(await sub().decrypt({ name: 'AES-GCM', iv: iv(b++) }, inn, unb64(t)))); } catch (e) { shut = true; raw.close(); if (line.onclose) line.onclose('altered'); return; } give(m); }); };
    raw.onmessage = take; early.splice(0).forEach(take); raw.onclose = (why) => { shut = true; if (line.onclose) line.onclose(why); };
    return line;
  }

  // ---------------------------------------------------------------- the look: WebRTC with both codes seen by camera
  const HOST = /^(?:(?:10|127)\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}|[0-9a-f-]{36}\.local)$/;
  function pack(sdp, kind) {
    const g = (re) => (sdp.match(re) || [])[1] || '', c = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)].filter((m) => HOST.test(m[1]) && !m[1].startsWith('127.')).slice(0, 4).map((m) => m[1] + ':' + m[2]);
    const fp = g(/^a=fingerprint:sha-256 ([0-9A-F:]+)/im).split(':').map((h) => parseInt(h, 16));
    return ['EYENEAR1', kind, g(/^a=ice-ufrag:(\S+)/m), g(/^a=ice-pwd:(\S+)/m), b64(fp), c.join(',')].join('~');
  }
  function unpack(text) {
    const p = String(text || '').split('~'); if (p.length !== 6 || p[0] !== 'EYENEAR1' || !/^[oa]$/.test(p[1]) || !/^[A-Za-z0-9+/]{4,64}$/.test(p[2]) || !/^[A-Za-z0-9+/]{20,128}$/.test(p[3]) || !/^[\w-]{43}$/.test(p[4])) return null;
    const c = p[5].split(',').map((x) => { const i = x.lastIndexOf(':'); return [x.slice(0, i), Number(x.slice(i + 1))]; }).filter(([h, q]) => HOST.test(h) && !h.startsWith('127.') && q > 1023 && q < 65536).slice(0, 4); if (!c.length) return null;
    const fp = [...unb64(p[4])].map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':');
    return { kind: p[1], sdp: ['v=0', 'o=- 1 1 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=ice-ufrag:' + p[2], 'a=ice-pwd:' + p[3], 'a=fingerprint:sha-256 ' + fp, 'a=setup:' + (p[1] === 'o' ? 'actpass' : 'active'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:65536', ...c.map(([h, q], i) => `a=candidate:${i + 1} 1 udp ${2113937151 - i} ${h} ${q} typ host`), ''].join('\r\n') };
  }
  function look() {
    const pc = new RTCPeerConnection({ iceServers: [] }), ch = pc.createDataChannel('eyes', { negotiated: true, id: 0 });
    const line = { onmessage: null, onclose: null, send: (m) => { try { ch.send(JSON.stringify(m)); } catch (e) {} }, close: () => setTimeout(() => { try { pc.close(); } catch (e) {} }, 150), onopen: null }; let done = false; const held = [];
    line.listen = (fn) => { line.onmessage = fn; held.splice(0).forEach(fn); };
    const gone = () => { if (!done) { done = true; try { pc.close(); } catch (e) {} if (line.onclose) line.onclose('lost'); } };
    ch.onopen = () => line.onopen && line.onopen(); ch.onclose = gone; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') gone(); };
    ch.onmessage = (e) => { if (typeof e.data !== 'string' || e.data.length > 8192) return gone(); let m; try { m = JSON.parse(e.data); } catch (x) { return gone(); } if (line.onmessage) line.onmessage(m); else if (held.length < 8) held.push(m); };
    const settled = () => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
    const code = async (kind) => { await settled(); const c = pack(pc.localDescription.sdp, kind); return c.endsWith('~') ? null : c; };     // null: not on any network
    return { line, offer: async () => { await pc.setLocalDescription(await pc.createOffer()); return code('o'); },
      answer: async (seen) => { await pc.setRemoteDescription({ type: 'offer', sdp: seen.sdp }); await pc.setLocalDescription(await pc.createAnswer()); return code('a'); },
      finish: (seen) => pc.setRemoteDescription({ type: 'answer', sdp: seen.sdp }) };
  }

  // ---------------------------------------------------------------- who is there
  const myProfile = () => { let p = {}; try { p = HavenDNA.profile() || {}; } catch (e) {} const d = HavenDNA.dna(); return { v: 1, seed: d.seed, name: plain(d.name, 16), stage: p.stage || 0, branch: p.branch || null, mutations: p.mutations || [], born: null }; };
  function cleanProfile(p) {
    if (!p || typeof p !== 'object' || !Number.isInteger(p.seed) || p.seed < 0 || p.seed > 0xffffffff) return null;
    const word = (w) => typeof w === 'string' && /^[\w-]{1,24}$/.test(w);
    const out = { v: 1, seed: p.seed, name: plain(p.name, 16) || 'Eye', stage: Number.isInteger(p.stage) ? Math.max(0, Math.min(4, p.stage)) : 0, branch: word(p.branch) ? p.branch : null, mutations: Array.isArray(p.mutations) ? p.mutations.filter(word).slice(0, 8) : [], born: null };
    try { return HavenDNA.friendDNA(out) ? out : null; } catch (e) { return null; }
  }

  // ---------------------------------------------------------------- the screen
  let N = null, ui = null, raf = 0;
  const say = (text) => { if (ui) ui.say.textContent = text || ''; };
  const shot = (cls, label, fn) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
  function view(name, ...kids) { ui.root.dataset.view = name; ui.body.replaceChildren(...kids); stopCamera(); }
  function open() {
    if (ui || !root.EyesDuel || EyesDuel.isOpen() || !root.HavenDNA || !HavenDNA.has()) return false;
    const r = el('section', 'en-root'), x = shot('en-x', '×', () => close()), top = el('div', 'en-top'); r.id = 'eyesNear'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', 'Nearby duel'); x.setAttribute('aria-label', 'Close');
    top.append(el('h2', '', 'Nearby'), el('p', '', 'Two phones, one room. No internet.'), x);
    ui = { root: r, body: el('div', 'en-body'), say: el('p', 'en-say'), eye: el('canvas', 'en-eye'), them: el('canvas', 'en-eye') }; ui.say.setAttribute('role', 'status'); ui.eye.setAttribute('aria-hidden', 'true'); ui.them.setAttribute('aria-hidden', 'true');
    r.append(top, ui.body, ui.say); document.body.append(r); for (const k of ['pointerdown', 'touchstart', 'wheel']) r.addEventListener(k, (e) => e.stopPropagation(), { passive: true });
    document.documentElement.classList.add('en-open'); try { root.Haven && Haven.holdHome && Haven.holdHome(true); } catch (e) {}
    ui.me = root.HavenEye ? new HavenEye(HavenDNA.dna(), ui.eye) : null; N = { line: null, host: false, them: null, peers: new Map(), fr: root.EyesFrames ? EyesFrames.worn() || '' : '', n: 0 }; raf = requestAnimationFrame(draw);
    home(); return true;
  }
  let last = 0;
  function draw(ms) {
    if (!ui) return; raf = requestAnimationFrame(draw); const t = ms / 1000, dt = last ? Math.min(.05, t - last) : .016; if (last && dt < 1 / 33) return; last = t;
    for (const [e, c] of [[ui.me, ui.eye], [ui.it, ui.them]]) if (e && c.isConnected) { e.resize(); e.step(t, dt); e.draw(t); }
  }
  function home() {
    const c = native() ? caps() : { radio: false }, around = el('div', 'en-around'), pool = el('div', 'en-pool'); ui.pool = pool; around.append(el('i', 'en-ring'), el('i', 'en-ring'), ui.eye, pool);
    const kids = [around];
    if (c.radio) {
      if (c.state === 'granted' && c.on) { native().start(HavenDNA.dna().name || 'Eye'); say('Looking for Eyes nearby. The other phone opens this screen too.'); }
      else { say(''); kids.push(el('p', 'en-note', c.state === 'blocked' ? 'Finding Eyes needs the Nearby devices permission, in Android’s settings for EYES.' : 'EYES can use Bluetooth to find the Eye beside you. It never learns where you are.')); if (c.state !== 'blocked') kids.push(shot('en-go', 'Look around', () => native().request())); }
    } else say('');
    const both = shot(c.radio ? 'en-quiet' : 'en-go', 'Look at each other', () => choose()); kids.push(both);
    if (!c.radio) kids.push(el('p', 'en-note', 'Both phones join the same Wi-Fi, or one phone’s hotspot. It doesn’t need internet.'));
    view('home', ...kids); peers();
  }
  function peers() {
    if (!ui || ui.root.dataset.view !== 'home') return;
    ui.pool.replaceChildren(...[...N.peers].slice(-6).map(([id, name], i) => { const b = shot('en-peer en-p' + i, name, () => { say('Reaching for ' + name + '…'); N.host = false; native().connect(id); }); b.setAttribute('aria-label', 'Play with ' + name); return b; }));
    if (N.peers.size) say('Tap an Eye to look at it.');
  }
  // two codes, two looks
  function choose() {
    hush(); say('');
    view('choose', ui.eye, shot('en-go', 'Show my code', () => show()), shot('en-go en-second', 'Look at theirs', () => scan('o')), el('p', 'en-note', 'One of you shows, the other looks. Then swap.'));
  }
  const codeCanvas = (text) => { const c = el('canvas', 'en-code'); EyesQR.paint(c, text, { size: 320, fg: '#071015', bg: '#eaf5f6' }); c.dataset.code = text; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Your code, for the other phone to look at'); return c; };
  const offline = () => { say(''); N.rtc = null; view('choose', ui.eye, el('p', 'en-note', 'This phone isn’t on a network yet. Join the same Wi-Fi as the other phone, or turn on one phone’s hotspot. It doesn’t need internet.'), shot('en-go', 'Try again', () => choose())); };
  async function show() {
    const me = N, k = N.rtc = look(); N.host = true; attach(k.line); say('Making a code…'); await camera(true); if (N !== me || N.rtc !== k) return;       // the camera is needed next anyway, and lets phones name their own address
    const c = await k.offer(); if (N !== me || N.rtc !== k) return; if (!c) return offline();
    say('Hold this up to the other phone.'); view('code', codeCanvas(c), shot('en-go', 'They’ve seen it. Look at theirs', () => scan('a')));
  }
  async function saw(text) {
    const s = unpack(text), me = N; if (!s || !N || N.busy) return false;
    if (s.kind !== N.want) { say(s.kind === 'o' ? 'That’s their first code. One of you shows, the other looks.' : 'That’s their second code. Start again together.'); return false; }
    N.busy = true; try { if (navigator.vibrate && !root.EYES_WEB) navigator.vibrate(20); } catch (e) {}
    try {
      if (s.kind === 'o') { const k = N.rtc = look(); N.host = false; attach(k.line); const c = await k.answer(s); if (N !== me) return true; if (!c) { offline(); return true; } say('Now let them look at yours.'); view('code', codeCanvas(c)); }
      else { await N.rtc.finish(s); if (N !== me) return true; view('wait', ui.eye); say('Eyes meeting…'); const k = N.rtc; setTimeout(() => { if (N === me && N.rtc === k && !N.them) { broken('They couldn’t reach each other. Check that both phones are on the same Wi-Fi or hotspot.'); } }, 20000); }
    } catch (e) { broken('That didn’t work. Start again together.'); } finally { me.busy = false; }
    return true;
  }
  function attach(line) { N.line = line; line.onopen = () => greet(); line.onclose = () => lost(); }

  // ---- camera (Vision's permission and its offline reader)
  let cam = null;
  const vis = (n, ...a) => { const v = root.EyesVisionNative; try { return v && typeof v[n] === 'function' ? v[n](...a) : undefined; } catch (e) { return undefined; } };
  async function camera(quick) {
    if (cam) return cam; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
    if (root.EyesVisionNative && vis('status') !== 'granted') { vis('request'); for (let i = 0; i < 120 && vis('status') !== 'granted'; i++) { await new Promise((r) => setTimeout(r, 250)); if (!ui || (i > 8 && vis('status') === 'blocked')) return null; } }
    vis('arm', true); try { const s = await Promise.race([navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }), new Promise((_, no) => setTimeout(() => no(Error('slow')), quick ? 9000 : 12000))]); if (!ui) { s.getTracks().forEach((t) => t.stop()); return null; } return (cam = { s }); } catch (e) { return null; }
  }
  function stopCamera() { if (!cam) return; clearInterval(cam.t); cam.s.getTracks().forEach((t) => t.stop()); cam = null; vis('arm', false); }
  async function scan(want) {
    N.want = want; const me = N, v = el('video', 'en-cam'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); const iris = el('div', 'en-iris'); iris.append(v, el('i')); view('scan', iris, el('p', 'en-note', 'Point this phone at the other one’s code.'), shot('en-quiet', 'Start over', () => restart())); say('Opening an eye…');
    const c = await camera(); if (N !== me || !ui || ui.root.dataset.view !== 'scan') { if (N !== me) stopCamera(); return; }
    if (!c) return say('EYES needs the camera to look at the other phone. You can allow it in settings.');
    v.srcObject = c.s; v.play().catch(() => {}); say(''); const g = el('canvas'), x = g.getContext('2d', { willReadFrequently: true });
    c.t = setInterval(() => { if (!v.videoWidth || document.hidden) return; const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); g.width = v.videoWidth * k; g.height = v.videoHeight * k; x.drawImage(v, 0, 0, g.width, g.height); let r = null; try { r = EyesQRScan.scan(x.getImageData(0, 0, g.width, g.height)); } catch (e) {} if (r && r.text) saw(r.text); }, 160);
  }

  // ---------------------------------------------------------------- the radio
  let pipe = null;
  function fromNative(json) {
    let m; try { m = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return; }
    if (m.type === 'data') { if (pipe && pipe.onmessage) pipe.onmessage(m.d); return; }
    if (m.type === 'closed') { const p = pipe; pipe = null; if (p && p.onclose) p.onclose(m.why); else if (ui && !N.line) { say(m.why === 'noanswer' ? 'They didn’t answer. Try once more.' : 'That Eye has gone.'); N.peers.clear(); home(); } return; }
    if (m.type === 'link') { if (!ui || N.line || pipe) { try { native().close(); } catch (e) {} return; } meet(m.role === 'host'); return; }
    if (!ui) return;
    if (m.type === 'peer') { for (const [id, n] of N.peers) if (n === plain(m.name, 16)) N.peers.delete(id); N.peers.set(String(m.id), plain(m.name, 16) || 'Eye'); peers(); }
    else if (m.type === 'state' && ui.root.dataset.view === 'home' && !N.line) home();
    else if (m.type === 'shy') say('This phone can look but can’t be seen. Tap the other Eye here instead.');
    else if (m.type === 'error') say('Bluetooth didn’t start. On older phones, Location also has to be on. You can look at each other instead.');
  }
  async function meet(host) {
    const me = N, raw = pipe = { onmessage: null, onclose: null, send: (t) => native().send(t), close: () => { try { native().close(); } catch (e) {} } }; N.host = host; N.line = { close: raw.close, send() {} };
    view('wait', ui.eye); say('Eyes meeting…');
    try {
      const h = await handshake(raw, host); if (N !== me) return raw.close(); N.line = h.line; N.ok = false; N.theyOk = false; h.line.onclose = () => lost();
      h.line.listen((m) => { if (m && m.t === 'ok') { N.theyOk = true; if (N.ok) greet(); } else if (N.ok && N.theyOk) heard(m); });
      const d = el('div', 'en-digits'); d.setAttribute('aria-label', 'Code ' + h.code.split('').join(' ')); for (const c of h.code) d.append(el('b', '', c));
      const yes = shot('en-go', 'They match', () => { if (N.ok) return; N.ok = true; yes.disabled = true; h.line.send({ t: 'ok' }); say('Waiting for the other phone…'); if (N.theyOk) greet(); });
      say(''); view('match', ui.eye, el('p', 'en-note', 'Both phones should show the same numbers.'), d, yes, shot('en-quiet', 'They don’t', () => { h.line.close(); restart(); }));
    } catch (e) { raw.close(); if (N === me) broken('They lost sight of each other. Try again.'); }
  }

  // ---------------------------------------------------------------- together
  function greet() { if (!N || N.greeted) return; N.greeted = true; if (N.line.onmessage == null && N.line.listen) N.line.listen(heard); N.line.send({ t: 'hi', v: V, p: myProfile(), w: HavenDNA.dna().firstWord || 'calm' }); if (N.early) { const m = N.early; N.early = null; heard(m); } }
  function heard(m) {
    if (!N || !m || typeof m !== 'object') return;
    if (m.t === 'hi' && !N.them) { const p = cleanProfile(m.p); if (!p) return broken('That Eye speaks a language this one doesn’t know. Update EYES on both phones.'); if (!N.greeted) greet(); N.them = { p, w: EyesDuel.RULES.word(m.w) }; ui && (ui.it = root.HavenEye ? new HavenEye(HavenDNA.friendDNA(p), ui.them) : null); lobby(); }
    else if (m.t === 'ready' && N.them && typeof m.sd === 'string' && /^[\w-]{8,16}$/.test(m.sd)) { N.theirs = { sd: m.sd, fr: EyesDuel.RULES.FRAMES[m.fr] ? m.fr : '' }; if (ui && !N.mine) say(N.them.p.name + ' is ready.'); begin(); }
    else if (m.t === 'd' && N.feed && m.d && typeof m.d === 'object') N.feed(m.d);
    else if (m.t === 'bye') { N.left = true; N.line.close(); lost(); }
  }
  function lobby() {
    if (!ui) return; N.mine = null; const I = root.EyesFrames, fr = el('div', 'en-frames'); fr.setAttribute('role', 'radiogroup'); fr.setAttribute('aria-label', 'Your Frame'); const note = el('p', 'en-note');
    const tell = () => { for (const b of fr.children) b.setAttribute('aria-checked', String(b.dataset.frame === N.fr)); note.textContent = N.fr ? I.INFO[N.fr].line + (I.owned().includes(N.fr) ? '' : ' Borrowed for today.') : 'A bare stare. Always respectable.'; };
    for (const id of I ? ['', ...I.IDS] : ['']) { const b = shot('en-f-' + (id || 'none'), id ? I.INFO[id].name : 'Just me', () => { N.fr = id; tell(); }); b.dataset.frame = id; b.setAttribute('role', 'radio'); fr.append(b); }
    const pair = el('div', 'en-pair'), a = el('div'), b = el('div'); a.append(ui.eye, el('b', '', HavenDNA.dna().name || 'You')); b.append(ui.them, el('b', '', N.them.p.name)); pair.append(a, b);
    const go = shot('en-go', 'Ready', () => { if (N.mine) return; go.disabled = true; go.textContent = 'Waiting for ' + N.them.p.name; for (const q of fr.children) q.disabled = true; N.mine = { sd: b64(crypto.getRandomValues(new Uint8Array(9))), fr: N.fr }; N.line.send({ t: 'ready', sd: N.mine.sd, fr: N.fr }); begin(); });
    tell(); view('lobby', pair, fr, note, go); say(N.theirs ? N.them.p.name + ' is ready.' : '');
  }
  async function begin() {
    if (!N.mine || !N.theirs || N.playing) return; const me = N, a = N.mine, b = N.theirs; N.playing = true; N.mine = N.theirs = null; N.waiting = [];
    N.feed = (d) => N.waiting.push(d);                                   // their first choice may arrive while our Frame is still loading
    await Promise.race([Promise.all([a.fr, b.fr].filter(Boolean).map((id) => EyesFrames.load(id))), new Promise((r) => setTimeout(r, 4000))]); if (N !== me || N.left) return;
    const early = N.waiting; hide(); N.feed = EyesDuel.nearby({ profile: N.them.p, name: N.them.p.name, word: N.them.w, host: N.host, mine: a, theirs: b, send: (d) => N && N.line.send({ t: 'd', d }), done: (again) => { if (N !== me) return; N.playing = false; N.feed = null; if (again && !N.left) { if (reveal()) lobby(); } else close(); } });
    if (!N.feed) return close(); early.forEach(N.feed);
  }
  // the screen steps aside for the arena, and comes back for another
  function hide() { if (ui) { cancelAnimationFrame(raf); ui.root.hidden = true; } }
  function reveal() { if (!ui) return false; ui.root.hidden = false; last = 0; raf = requestAnimationFrame(draw); try { Haven.holdHome(true); } catch (e) {} return true; }

  function lost() { if (!N) return; N.left = true; if (N.playing) { if (N.feed && EyesDuel.nearGone) EyesDuel.nearGone(); return; } if (ui && ui.root.dataset.view !== 'home') broken(N.them ? N.them.p.name + ' has gone home.' : 'They lost sight of each other. Try again.'); }
  function broken(text) { if (!ui) return; restart(); say(text); }
  function hush() { try { native() && native().stop(); } catch (e) {} }
  function restart() { const l = N && N.line; if (l && l.close) { l.onclose = null; l.close(); } pipe = null; hush(); if (!ui) return; N = { line: null, host: false, them: null, peers: new Map(), fr: N.fr, n: 0 }; ui.it = null; home(); }
  function close() {
    if (!ui) return false; const n = N; N = null; stopCamera(); hush(); cancelAnimationFrame(raf); if (n && n.line) { n.line.onclose = null; if (n.them && !n.left) n.line.send({ t: 'bye' }); n.line.close(); } pipe = null;
    ui.root.remove(); ui = null; document.documentElement.classList.remove('en-open'); try { root.Haven && Haven.holdHome && Haven.holdHome(false); } catch (e) {} return true;
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui && !ui.root.hidden) { e.stopImmediatePropagation(); close(); } }, true);
  document.addEventListener('visibilitychange', () => { if (!ui || !N) return; if (document.hidden) stopCamera(); else if (ui.root.dataset.view === 'scan') scan(N.want); else if (ui.root.dataset.view === 'home') home(); });
  root.EyesNear = { open, close, back: () => close(), isOpen: () => !!ui && !ui.root.hidden, available: () => !!sub() && (!!root.RTCPeerConnection || (!!native() && caps().radio)), fromNative,
    _test: { saw, unpack, pack, handshake, state: () => N && { view: ui && ui.root.dataset.view, host: N.host, them: N.them && N.them.p, playing: !!N.playing, want: N.want, left: !!N.left }, scan: (w) => { N.want = w; } } };
})(typeof window === 'undefined' ? globalThis : window);
