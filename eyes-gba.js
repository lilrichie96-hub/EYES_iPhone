/* EYES 6.9 · the handheld: Game Boy Advance games, played inside the Eye.

   Chosen from the Eye Arcade's shelf, the Eye's cabinet stretches out sideways and becomes a little handheld
   console in his own colours, with a real D-pad, A/B, L/R and Start/Select. Your own .gba files live in it.

   Layers
     arcade.js            the shelf entry ("GBA"), and the Eye underneath (his cabinet stays open, at rest)
     eyes-gba.js (this)   the console's storage, file picking/backup, its lifecycle and the transformation
     gba/handheld.html    the console itself, in an isolated iframe: body, controls, library screen, emulator
     gba/core/*           mGBA (libretro, WebAssembly), loaded inside the iframe only when a game starts

   Isolation (by design, nothing else in EYES is involved):
     • storage: its own IndexedDB "eyes-gba-v1" (games, roms, saves, states) and two localStorage keys
       (eyes.gba.prefs.v1, eyes.gba.count.v1). No haven.* / eyes.* life data is read or written.
     • input: touches and keys are handled inside the iframe and go only to the emulator.
     • audio and the emulator's memory live in the iframe; closing removes it, which frees all of it.
     • network: none. Firebase, Eye Contact, the companion and EYES Party are never touched; a companion
       session simply keeps running underneath.
   Android file access goes through the optional native bridge window.EyesGbaNative (native/GbaBridge.java);
   in a browser (the iPhone web app) an ordinary file input is used instead.

   6.9.2 · the transformation (eyes-gba-morph.js, drawn here above the console's frame, using the console's own
   layout from gba/handheld-layout.js). It is choreography only and is driven by the real lifecycle:
     open()          the Eye starts turning into the console at once; the console's document loads underneath
     'initialized'   the console is drawn and listening: the drawing fades away over it (never before)
     close()         the console saves first (flushFirst, unchanged); only then does it fold back into the Eye
     'reload'        a fresh console document for the next game: the formed console is drawn over the swap
   Reduced motion, a failed start, Home (interrupt) and a missing module all skip it: behaviour is then exactly
   6.9.1's. Startup checks, deadlines, retries and diagnostics are untouched. */
'use strict';
(function () {
  const STARTUP_TIMEOUT = 12000;
  const DB_TIMEOUT = 7000;
  const DB_NAME = 'eyes-gba-v1';
  const PREFS_KEY = 'eyes.gba.prefs.v1', COUNT_KEY = 'eyes.gba.count.v1';
  const MAX_ROM = 32 * 1024 * 1024 + 4096, MAX_SAVE = 1024 * 1024;
  const CHUNK = 768 * 1024;                 // native reads/writes in pieces (base64 across the bridge)
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ms = () => performance.now();

  const G = {
    open: false, closing: false, opts: null, root: null, shell: null, frame: null, ready: false, gen: 0,
    rotate: 0, alertHidden: false, watchT: 0, fullscreenSet: false, pendingInit: null, music: false,
    startup: 'idle', frameSeq: 0, startupTimer: 0, status: null, initializing: false, startedAt: 0,
    morph: null, shot: null, layout: null, softShown: false,
    stats: { opened: 0, closed: 0, imports: 0, boots: 0, flushes: 0, srams: 0, errors: 0 }
  };
  let prefs = { sound: true, soundWithMusic: false, turn: 1 };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY)) || {}); } catch (e) {}
  const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} };

  // ---------------------------------------------------------------- storage (IndexedDB, this module only)
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    const opened = new Promise((resolve, reject) => {
      let r;
      try { r = indexedDB.open(DB_NAME, 1); } catch (e) { dbp = null; reject(e); return; }
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('games')) d.createObjectStore('games', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('roms')) d.createObjectStore('roms', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('saves')) d.createObjectStore('saves', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('states')) d.createObjectStore('states', { keyPath: 'key' });
      };
      let settled = false;
      const deadline = setTimeout(() => { if (settled) return; settled = true; dbp = null; reject(new Error('storage timeout')); }, DB_TIMEOUT);
      const fail = () => { if (settled) return; settled = true; clearTimeout(deadline); dbp = null; reject(new Error('storage unavailable')); };
      r.onsuccess = () => { if (settled) { r.result.close(); return; } settled = true; clearTimeout(deadline); const d = r.result; d.onversionchange = () => { d.close(); dbp = null; }; resolve(d); };
      r.onerror = fail;
      r.onblocked = fail;
    });
    dbp = opened;
    opened.catch(() => { if (dbp === opened) dbp = null; });
    return opened;
  }
  function run(stores, mode, fn) {
    return db().then((d) => new Promise((resolve, reject) => {
      const t = d.transaction(stores, mode);
      let out;
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error || new Error('storage'));
      t.onabort = () => reject(t.error || new Error('storage'));
      const S = {}; for (const s of [].concat(stores)) S[s] = t.objectStore(s);
      Promise.resolve(fn(S, t)).then((v) => { out = v; }, (e) => { try { t.abort(); } catch (x) {} reject(e); });
    }));
  }
  const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const getOne = (store, key) => run(store, 'readonly', (S) => req(S[store].get(key)));
  const stateRange = (id) => IDBKeyRange.bound(id + '#', id + '#￿');
  async function listGames() {
    const games = (await run('games', 'readonly', (S) => req(S.games.getAll()))) || [];
    games.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || (b.addedAt || 0) - (a.addedAt || 0));
    try { localStorage.setItem(COUNT_KEY, String(games.length)); } catch (e) {}
    return games.map((g) => ({ id: g.id, title: g.title, size: g.size, addedAt: g.addedAt, lastPlayed: g.lastPlayed || 0, playMs: g.playMs || 0, thumb: g.thumb || null, hasResume: !!g.hasResume, saveAt: g.saveAt || 0 }));
  }
  async function updateGame(id, fn) {
    return run('games', 'readwrite', async (S) => {
      const g = await req(S.games.get(id));
      if (!g) return null;
      fn(g);
      S.games.put(g);
      return g;
    });
  }
  const sameBytes = (a, b) => {
    if (!a || !b || a.byteLength !== b.byteLength) return false;
    const x = new Uint8Array(a), y = new Uint8Array(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  };
  // a battery save: the newest copy, plus the one before it (a quiet safety net against a bad moment)
  async function putSave(id, buf) {
    if (!buf || !buf.byteLength || buf.byteLength > MAX_SAVE) return false;
    const changed = await run('saves', 'readwrite', async (S) => {
      const cur = await req(S.saves.get(id));
      if (cur && sameBytes(cur.data, buf)) return false;
      S.saves.put({ id, data: buf, at: Date.now(), prev: cur ? cur.data : null, prevAt: cur ? cur.at : 0 });
      return true;
    });
    if (changed) await updateGame(id, (g) => { g.saveAt = Date.now(); });
    return changed;
  }
  const quotaText = (e) => (e && /quota/i.test(String(e.name || e.message)) ? 'There isn’t enough free space on this device.' : 'It couldn’t be stored on this device.');

  // ---------------------------------------------------------------- what a GBA file looks like
  function cleanTitle(name, header) {
    let t = String(name || '').replace(/\.[A-Za-z0-9]{1,4}$/, '').replace(/[_]+/g, ' ').replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/\s+/g, ' ').trim();
    if (!t) t = header || 'GBA game';
    return t.slice(0, 60);
  }
  function inspectRom(u8, name) {
    const ext = String(name || '').toLowerCase().split('.').pop();
    if ((u8[0] === 0x50 && u8[1] === 0x4b) || ['zip', '7z', 'rar'].includes(ext)) return { error: 'That’s a zip file. Unzip it first, then add the .gba inside.' };
    if (['gb', 'gbc', 'sgb'].includes(ext)) return { error: 'That’s a Game Boy game. This handheld plays GBA games.' };
    if (['nds', 'nes', 'sfc', 'smc', 'n64', 'iso'].includes(ext)) return { error: 'That isn’t a GBA game. This handheld plays GBA games only.' };
    if (['sav', 'srm'].includes(ext)) return { error: 'That’s a save file. Add the game first, then use Restore save.' };
    if (u8.length < 0xC0) return { error: 'That file is too small to be a GBA game.' };
    if (u8.length > MAX_ROM) return { error: 'That file is too big to be a GBA game.' };
    const fixed = u8[0xB2] === 0x96;
    const branch = u8[3] === 0xEA;           // every GBA cartridge starts with a jump to its code
    if (!fixed && !branch) return { error: 'That doesn’t look like a GBA game.' };
    let header = '';
    for (let i = 0xA0; i < 0xAC; i++) { const c = u8[i]; if (c >= 32 && c < 127) header += String.fromCharCode(c); }
    let code = '';
    for (let i = 0xAC; i < 0xB0; i++) { const c = u8[i]; if (c >= 32 && c < 127) code += String.fromCharCode(c); }
    return { title: cleanTitle(name, header.trim()), header: header.trim(), code };
  }
  async function idOf(u8) {
    try {
      const d = await crypto.subtle.digest('SHA-256', u8);
      return Array.from(new Uint8Array(d).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h1 = 2166136261 >>> 0, h2 = 0x9e3779b9;
      for (let i = 0; i < u8.length; i++) { h1 ^= u8[i]; h1 = Math.imul(h1, 16777619) >>> 0; h2 = (Math.imul(h2 ^ u8[i], 0x85ebca6b) + i) >>> 0; }
      return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + u8.length.toString(16);
    }
  }
  async function addRom(buf, name) {
    const u8 = new Uint8Array(buf);
    const info = inspectRom(u8, name);
    if (info.error) return { ok: false, error: info.error };
    const id = await idOf(u8);
    const exists = await getOne('games', id);
    if (exists) return { ok: true, duplicate: true, game: { id, title: exists.title }, games: await listGames() };
    try {
      await run(['games', 'roms'], 'readwrite', (S) => {
        S.roms.put({ id, data: buf });
        S.games.put({ id, title: info.title, header: info.header, code: info.code, file: String(name || '').slice(0, 120), size: u8.length, addedAt: Date.now(), lastPlayed: 0, playMs: 0, thumb: null, hasResume: false, saveAt: 0 });
      });
    } catch (e) { return { ok: false, error: quotaText(e) }; }
    G.stats.imports++;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    return { ok: true, game: { id, title: info.title }, games: await listGames() };
  }
  async function restoreSave(id, buf, name) {
    const ext = String(name || '').toLowerCase().split('.').pop();
    if (!id || !(await getOne('games', id))) return { ok: false, error: 'Choose a game first.' };
    if (['gba', 'agb', 'zip'].includes(ext)) return { ok: false, error: 'That’s a game, not a save file (.sav or .srm).' };
    if (!buf || !buf.byteLength || buf.byteLength > MAX_SAVE) return { ok: false, error: 'That doesn’t look like a GBA save file.' };
    try {
      await putSave(id, buf);
      // the paused spot holds the old save inside it; continuing from it would undo the restore
      await run(['states', 'games'], 'readwrite', async (S) => {
        S.states.delete(id + '#resume');
        const g = await req(S.games.get(id));
        if (g) { g.hasResume = false; g.saveAt = Date.now(); S.games.put(g); }
      });
    } catch (e) { return { ok: false, error: quotaText(e) }; }
    return { ok: true, games: await listGames() };
  }

  // ---------------------------------------------------------------- files in and out
  const nat = () => window.EyesGbaNative || null;
  const nativeCall = (name, ...args) => {
    const n = nat();
    if (!n || typeof n[name] !== 'function') return undefined;
    try { return n[name](...args); } catch (e) { return undefined; }
  };
  const isAndroidApp = () => !window.EYES_WEB && !!(window.Phone || window.EyesPocketNative || window.EyesVisionNative);
  function importMode() {
    if (nat() && typeof nat().pick === 'function') return 'native';
    if (isAndroidApp()) return 'none';         // this WebView has no file chooser; the native bridge brings one
    return 'file';
  }
  const waiting = { picked: null, saved: null };
  function b64ToBytes(s, out, at) {
    const bin = atob(s), n = bin.length;
    for (let i = 0; i < n; i++) out[at + i] = bin.charCodeAt(i);
    return n;
  }
  function bytesToB64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // Android: the system file picker, then the file is copied in pieces from EYES' private cache
  function nativePick(kind) {
    return new Promise((resolve) => {
      if (waiting.picked) waiting.picked({ cancelled: true });
      waiting.picked = resolve;
      const r = nativeCall('pick', kind);
      if (r === undefined || r === 'busy') { waiting.picked = null; resolve({ error: r === 'busy' ? 'The file picker is already open.' : 'The file picker needs the EYES Android update.' }); }
    }).then(async (m) => {
      waiting.picked = null;
      if (!m || m.cancelled) return { cancelled: true };
      if (m.error || m.ok === false) return { error: String(m.error || 'That file couldn’t be opened.').slice(0, 160) };
      const size = Number(m.size) || 0, token = String(m.token || '');
      const limit = kind === 'save' ? MAX_SAVE : MAX_ROM;
      if (!token || size <= 0) { nativeCall('drop', token); return { error: 'That file is empty.' }; }
      if (size > limit) { nativeCall('drop', token); return { error: kind === 'save' ? 'That’s too big to be a GBA save.' : 'That file is too big to be a GBA game.' }; }
      const out = new Uint8Array(size);
      let at = 0;
      try {
        while (at < size) {
          const part = nativeCall('read', token, at, Math.min(CHUNK, size - at));
          if (typeof part !== 'string' || !part.length) throw new Error('read');
          at += b64ToBytes(part, out, at);
          if (at % (CHUNK * 4) < CHUNK) await new Promise((r) => setTimeout(r, 0));    // let the screen breathe
        }
      } catch (e) { nativeCall('drop', token); return { error: 'That file couldn’t be read.' }; }
      nativeCall('drop', token);
      return { name: String(m.name || 'game.gba'), data: out.buffer };
    });
  }
  function nativeSave(name, mime, u8) {
    return new Promise((resolve) => {
      const token = nativeCall('saveBegin', name, mime);
      if (!token || token === 'busy') { resolve({ ok: false, error: token === 'busy' ? 'Another copy is being saved.' : 'Backing up needs the EYES Android update.' }); return; }
      for (let i = 0; i < u8.length; i += CHUNK) {
        if (nativeCall('saveAppend', token, bytesToB64(u8.subarray(i, i + CHUNK))) !== 'ok') { nativeCall('saveCancel', token); resolve({ ok: false, error: 'The copy couldn’t be prepared.' }); return; }
      }
      if (waiting.saved) waiting.saved({ cancelled: true });
      waiting.saved = (m) => { waiting.saved = null; resolve(m.cancelled ? { cancelled: true } : { ok: !!m.ok, name: m.name || name, error: m.error }); };
      if (nativeCall('saveCommit', token) !== 'ok') { waiting.saved = null; resolve({ ok: false, error: 'The save dialog couldn’t open.' }); }
    });
  }
  function webDownload(name, mime, u8) {
    try {
      const url = URL.createObjectURL(new Blob([u8], { type: mime }));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return { ok: true, name };
    } catch (e) { return { ok: false, error: 'This browser couldn’t save the file.' }; }
  }
  async function exportSave(id) {
    const g = await getOne('games', id);
    const s = await getOne('saves', id);
    if (!g || !s || !s.data) return { ok: false, error: 'There’s no save to back up yet.' };
    const name = (g.title.replace(/[^\w\- ]+/g, '').trim() || 'game') + '.sav';
    const u8 = new Uint8Array(s.data);
    if (nat() && typeof nat().saveBegin === 'function') return nativeSave(name, 'application/octet-stream', u8);
    if (isAndroidApp()) return { ok: false, error: 'Backing up needs the EYES Android update.' };
    return webDownload(name, 'application/octet-stream', u8);
  }

  // ---------------------------------------------------------------- the handheld's palette and name
  function palette() {
    let acc = null, acc2 = null, name = 'Your Eye';
    try {
      const d = window.HavenDNA && HavenDNA.dna();
      if (d) { acc = d.accent; acc2 = d.accent2; name = d.name || name; }
    } catch (e) {}
    const t = G.opts && G.opts.tint;
    if (Array.isArray(t) && t.length >= 3) acc = t.slice(0, 3);          // what he looks like right now (skins, moods)
    if (!acc) acc = [111, 193, 202];
    if (!acc2) acc2 = acc.map((v, i) => clamp(v * [0.75, 0.85, 1.15][i], 0, 255));
    return { acc: acc.map(Math.round), acc2: acc2.map(Math.round), name };
  }
  const css = (a) => 'rgb(' + a.join(',') + ')';
  const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  // ---------------------------------------------------------------- the overlay and its iframe
  function ensureCss() {
    if (document.getElementById('eyesGbaCss')) return;
    const l = document.createElement('link');
    l.id = 'eyesGbaCss'; l.rel = 'stylesheet'; l.href = 'eyes-gba.css';
    document.head.append(l);
  }
  function hostApi() { return G.opts && G.opts.host ? G.opts.host : null; }
  const motionOn = () => { const h = hostApi(); return !h || !h.motion || h.motion(); };
  function insetsNow() {
    const st = getComputedStyle(document.documentElement);
    return { top: parseFloat(st.getPropertyValue('--native-inset-top')) || 0, bottom: parseFloat(st.getPropertyValue('--native-inset-bottom')) || 0 };
  }
  // the console is always landscape: if EYES is upright, the console is drawn turned a quarter, so you turn the
  // phone (or tablet) on its side; a device that already rotates EYES to landscape needs no turning at all
  function geometry() {
    const W = innerWidth, H = innerHeight, ins = insetsNow();
    const rot = H > W * 1.05 ? (prefs.turn === -1 ? -90 : 90) : 0;
    const fw = rot ? H : W, fh = rot ? W : H;
    const transform = rot === 90 ? `translate(${W}px, 0) rotate(90deg)` : rot === -90 ? `translate(0, ${H}px) rotate(-90deg)` : 'none';
    const insets = rot === 90 ? { l: ins.top, r: ins.bottom, t: 0, b: 0 } : rot === -90 ? { l: ins.bottom, r: ins.top, t: 0, b: 0 } : { l: 0, r: 0, t: ins.top, b: ins.bottom };
    return { W, H, rot, fw, fh, transform, insets };
  }
  function placeFrame() {
    if (!G.frame) return;
    const g = geometry();
    G.rotate = g.rot;
    const s = G.frame.style;
    s.width = g.fw + 'px'; s.height = g.fh + 'px'; s.transform = g.transform;
    G.root.dataset.turned = g.rot ? 'yes' : 'no';
    return g;
  }
  function diagnostic(event, reason) {
    const g = geometry();
    console.info('EYES_GBA_DIAG ' + JSON.stringify({ event, reason,
      width: Math.round(g.fw), height: Math.round(g.fh), rotation: g.rot,
      attempt: G.frameSeq, elapsed: Math.round(ms() - G.startedAt) }));
  }
  // 6.9.2: while he is transforming, "Opening handheld…" stays out of the way: only if the console is slow to
  // answer does it appear, as a quiet caption under him. A failure always gets the full, opaque status.
  function statusLook(soft) {
    const st = G.status.style;
    st.background = soft ? 'transparent' : '#101c21';
    st.justifyContent = soft ? 'flex-end' : 'center';
    st.paddingBottom = soft ? '7vh' : '24px';
    st.fontSize = soft ? '15px' : '18px';
    st.pointerEvents = soft ? 'none' : '';
    G.status.querySelector('[data-leave]').style.pointerEvents = 'auto';
  }
  const morphing = () => !!(G.morph && G.morph.mode() !== 'gone');
  function startupStatus(failed, reason) {
    if (!G.status) return;
    statusLook(!failed && morphing());
    if (!failed && morphing() && !G.softShown) { G.status.hidden = true; G.status.style.display = 'none'; return; }
    G.status.hidden = false;
    G.status.style.display = 'flex';
    const title = G.status.querySelector('strong'), text = G.status.querySelector('p');
    title.textContent = failed ? 'The handheld could not start' : 'Opening handheld…';
    text.textContent = !failed ? 'Preparing your cartridge library.' : reason === 'storage'
      ? 'The cartridge library could not be opened. Your saved data has not been cleared. Close and reopen EYES, then try again.'
      : 'The packaged console did not finish loading. Try again, or return to your Eye. Your saved data has not been cleared.';
    G.status.querySelector('[data-retry]').hidden = !failed;
    G.status.querySelector('[data-code]').textContent = failed ? 'Startup check: ' + reason : '';
  }
  function startupError(reason) {
    if (!G.open || G.closing || G.ready || G.startup === 'failed') return;
    const safe = ['frame-load','timeout','storage','initialization','geometry','script','csp'].includes(reason) ? reason : 'initialization';
    G.startup = 'failed'; G.initializing = false; clearTimeout(G.startupTimer);
    if (G.morph) G.morph.stop();
    if (G.shell) G.shell.style.opacity = '';
    diagnostic('startup-failed', safe);
    // Detach the failed document so late ready/storage completions cannot resurrect it.
    if (G.frame) G.frame.remove();
    G.frame = null;
    startupStatus(true, safe);
  }
  function newFrame(init) {
    clearTimeout(G.startupTimer);
    G.frameSeq++; G.startedAt = ms(); G.startup = 'loading'; G.initializing = false;
    const f = document.createElement('iframe');
    f.className = 'eg-frame'; f.title = 'Handheld';
    f.setAttribute('allow', 'autoplay; gamepad; fullscreen'); f.setAttribute('scrolling', 'no');
    G.pendingInit = init || {}; G.retryInit = Object.assign({}, G.pendingInit); G.ready = false;
    if (G.frame) G.frame.remove();
    G.frame = f;
    const seq = G.frameSeq;
    f.onload = () => { if (seq === G.frameSeq && G.frame === f) diagnostic('frame-loaded'); };
    f.onerror = () => { if (seq === G.frameSeq) startupError('frame-load'); };
    G.startupTimer = setTimeout(() => { if (seq === G.frameSeq) startupError('timeout'); }, STARTUP_TIMEOUT);
    startupStatus(false);
    f.src = 'gba/handheld.html';
    G.shell.append(f); placeFrame(); diagnostic('frame-created');
    return f;
  }
  function send(type, data, transfer) {
    if (!G.frame || !G.frame.contentWindow) return;
    try { G.frame.contentWindow.postMessage(Object.assign({ eyesGba: 1, type }, data || {}), '*', transfer || []); }
    catch (e) { try { G.frame.contentWindow.postMessage(Object.assign({ eyesGba: 1, type }, data || {}), '*'); } catch (e2) {} }
  }
  const reply = (m, data, transfer) => send('re', Object.assign({ re: m.req }, data || {}), transfer);
  async function sendInit() {
    if (G.initializing || G.ready || G.startup === 'failed') return;
    G.initializing = true; G.startup = 'storage';
    const frame = G.frame, seq = G.frameSeq;
    diagnostic('storage-start');
    let games, timer;
    try {
      games = await Promise.race([listGames(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('storage timeout')), DB_TIMEOUT); })]);
    } catch (e) { if (G.frame === frame && seq === G.frameSeq) startupError('storage'); return; }
    finally { clearTimeout(timer); }
    if (!G.open || G.closing || G.frame !== frame || seq !== G.frameSeq || G.startup === 'failed') return;
    const p = palette(), g = placeFrame(), h = hostApi();
    if (!g || g.fw <= 0 || g.fh <= 0) { startupError('geometry'); return; }
    const init = Object.assign({ games, palette: { acc: p.acc, acc2: p.acc2 }, name: p.name, prefs,
      importMode: importMode(), music: G.music, still: !motionOn(),
      lowPower: !!(h && h.lowPower && h.lowPower()), insets: g.insets }, G.pendingInit || {}, { startupId: seq });
    G.pendingInit = null; G.startup = 'initializing';
    send('init', init); diagnostic('init-sent');
  }

  // ---------------------------------------------------------------- messages from the console
  addEventListener('message', (e) => {
    if (!G.open || !G.frame || e.source !== G.frame.contentWindow) return;
    const m = e.data;
    if (!m || m.eyesGba !== 1 || typeof m.type !== 'string') return;
    handle(m).catch((err) => { G.stats.errors++; if (m.req) reply(m, { ok: false, error: 'Something went wrong. Try again.' }); if (!G.ready) startupError('initialization'); });
  });
  async function handle(m) {
    switch (m.type) {
      case 'ready': diagnostic('frame-ready'); await sendInit(); return;
      case 'startup-failed': startupError(m.reason); return;
      case 'initialized': {
        if (m.startupId !== G.frameSeq || G.startup !== 'initializing') return;
        if (!(m.width > 0 && m.height > 0)) { startupError('geometry'); return; }
        G.ready = true; G.startup = 'ready'; clearTimeout(G.startupTimer);
        if (m.layout && typeof m.layout === 'object') G.layout = m.layout;
        if (G.status) { G.status.hidden = true; G.status.style.display = 'none'; }
        G.softShown = false;
        const frame = G.frame;
        if (morphing()) G.morph.ready(() => { if (G.frame === frame) frame.classList.add('shown'); }, null);
        else frame.classList.add('shown');
        diagnostic('initialized'); return;
      }
      case 'import': {
        if (importMode() !== 'native') { reply(m, { ok: false, error: 'The file picker needs the EYES Android update.' }); return; }
        const got = await nativePick(m.kind === 'save' ? 'save' : 'rom');
        if (got.cancelled) { reply(m, { cancelled: true }); return; }
        if (got.error) { reply(m, { ok: false, error: got.error }); return; }
        const r = m.kind === 'save' ? await restoreSave(m.id, got.data, got.name) : await addRom(got.data, got.name);
        reply(m, r);
        return;
      }
      case 'import-bytes': {
        const r = m.kind === 'save' ? await restoreSave(m.id, m.data, m.name) : await addRom(m.data, m.name);
        reply(m, r);
        return;
      }
      case 'boot-data': {
        const [rom, save, state] = await Promise.all([getOne('roms', m.id), getOne('saves', m.id), m.resume ? getOne('states', m.id + '#resume') : null]);
        if (!rom || !rom.data) { reply(m, { ok: false, error: 'This game’s file is missing. Remove it and add it again.' }); return; }
        G.stats.boots++;
        const tr = [rom.data];
        if (save && save.data) tr.push(save.data);
        if (state && state.data) tr.push(state.data);
        reply(m, { ok: true, rom: rom.data, sram: save ? save.data : null, state: state ? state.data : null }, tr);
        return;
      }
      case 'playing': await updateGame(m.id, (g) => { g.lastPlayed = Date.now(); }); return;
      case 'geometry': if (m.layout && typeof m.layout === 'object') G.layout = m.layout; return;
      case 'sram': if (m.id && m.data) { G.stats.srams++; await putSave(m.id, m.data); } return;
      case 'flush': {
        G.stats.flushes++;
        if (typeof m.thumb === 'string' && m.thumb.startsWith('data:image/')) G.shot = { url: m.thumb, at: Date.now() };   // the last frame, for switching off
        if (m.sram) await putSave(m.id, m.sram);
        if (m.state) await run('states', 'readwrite', (S) => { S.states.put({ key: m.id + '#resume', id: m.id, slot: 'resume', data: m.state, thumb: m.thumb || null, at: Date.now() }); });
        await updateGame(m.id, (g) => { g.lastPlayed = Date.now(); g.playMs = (g.playMs || 0) + Math.max(0, Math.min(Number(m.playMs) || 0, 24 * 3600e3)); if (m.thumb) g.thumb = m.thumb; if (m.state) g.hasResume = true; });
        reply(m, { ok: true });
        return;
      }
      case 'states': {
        const list = await run('states', 'readonly', (S) => req(S.states.getAll(stateRange(m.id))));
        reply(m, { slots: (list || []).filter((s) => typeof s.slot === 'number').map((s) => ({ slot: s.slot, at: s.at, thumb: s.thumb || null })) });
        return;
      }
      case 'state-save': {
        const slot = clamp(Math.round(Number(m.slot) || 1), 1, 3);
        try { await run('states', 'readwrite', (S) => { S.states.put({ key: m.id + '#' + slot, id: m.id, slot, data: m.data, thumb: m.thumb || null, at: Date.now() }); }); reply(m, { ok: true }); }
        catch (e) { reply(m, { ok: false, error: quotaText(e) }); }
        return;
      }
      case 'state-load': {
        const s = await getOne('states', m.id + '#' + clamp(Math.round(Number(m.slot) || 1), 1, 3));
        if (s && s.data) reply(m, { ok: true, data: s.data }, [s.data]); else reply(m, { ok: false });
        return;
      }
      case 'delete': {
        await run(['games', 'roms', 'saves', 'states'], 'readwrite', (S) => { S.games.delete(m.id); S.roms.delete(m.id); S.saves.delete(m.id); S.states.delete(stateRange(m.id)); });
        reply(m, { ok: true, games: await listGames() });
        return;
      }
      case 'export-save': reply(m, await exportSave(m.id)); return;
      case 'prefs': if (m.prefs && typeof m.prefs === 'object') { prefs.sound = m.prefs.sound !== false; prefs.soundWithMusic = !!m.prefs.soundWithMusic; savePrefs(); } return;
      case 'reload': if (G.morph && motionOn()) G.morph.cover(); newFrame({ next: m.next || null, resume: !!m.resume }); return;
      case 'exit': close(m.to === 'arcade' ? 'arcade' : 'eye'); return;
      case 'boot-failed': case 'crashed': G.stats.errors++; return;
      case 'flushed': if (G.flushWait) G.flushWait(); return;
    }
  }
  // native results arrive here (evaluateJavascript from GbaBridge)
  function fromNative(json) {
    let m;
    try { m = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return; }
    if (!m || typeof m.type !== 'string') return;
    if (m.type === 'picked' && waiting.picked) waiting.picked(m);
    else if (m.type === 'saved' && waiting.saved) waiting.saved(m);
  }

  // ---------------------------------------------------------------- open / close
  function rectClip(r, W, H) {
    if (!r) return `inset(${(H / 2 - 40).toFixed(1)}px ${(W / 2 - 40).toFixed(1)}px ${(H / 2 - 40).toFixed(1)}px ${(W / 2 - 40).toFixed(1)}px round 40px)`;
    return `inset(${Math.max(0, r.y).toFixed(1)}px ${Math.max(0, W - r.x - r.w).toFixed(1)}px ${Math.max(0, H - r.y - r.h).toFixed(1)}px ${Math.max(0, r.x).toFixed(1)}px round ${(r.r || 16).toFixed(1)}px)`;
  }
  function setFullscreen(on) {
    const ph = window.Phone;
    if (!ph || typeof ph.setFullscreen !== 'function') return;
    let pref = true;
    try { pref = JSON.parse(localStorage.getItem('haven.fresh.fullscreen')) !== false; } catch (e) {}
    try {
      if (on && !pref) { ph.setFullscreen(true); G.fullscreenSet = true; }
      else if (!on && G.fullscreenSet) { ph.setFullscreen(pref); G.fullscreenSet = false; }
    } catch (e) {}
  }
  function open(opts) {
    if (G.open) return false;
    ensureCss();
    G.opts = opts || {};
    G.open = true; G.closing = false; G.gen++; G.alertHidden = false;
    G.stats.opened++;
    const h = hostApi();
    G.music = !!(h && h.core && h.core.state && h.core.state.media && h.core.state.media.playing);
    const p = palette();
    const root = document.createElement('div');
    root.id = 'eyesGba';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Handheld');
    const shell = document.createElement('div');
    shell.className = 'eg-shell';
    shell.style.setProperty('--eg-acc', css(p.acc));
    shell.style.setProperty('--eg-body', css(mixc(p.acc, [12, 16, 20], 0.84)));
    shell.style.setProperty('--eg-body2', css(mixc(p.acc, [5, 8, 10], 0.92)));
    root.append(shell);
    // Outside the rotated/clipped iframe, visible even if its CSS, script or navigation fails.
    const status = document.createElement('section');
    status.className = 'eg-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    status.style.cssText = 'position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;gap:12px;text-align:center;background:#101c21;color:#effbff;font:18px sans-serif;';
    const title = document.createElement('strong'), text = document.createElement('p'), code = document.createElement('small');
    const retry = document.createElement('button'), leave = document.createElement('button');
    retry.textContent = 'Retry'; retry.dataset.retry = ''; retry.hidden = true;
    leave.textContent = 'Return to Eye'; code.dataset.code = ''; leave.dataset.leave = '';
    retry.onclick = () => { if (G.open && G.startup === 'failed') { if (G.morph && motionOn()) G.morph.cover(); newFrame(G.retryInit || {}); } };
    leave.onclick = () => close('eye', !G.ready);
    status.append(title, text, code, retry, leave); root.append(status); G.status = status;
    root.style.cssText = 'position:fixed;inset:0;z-index:2147483100;';
    // nothing behind the console hears a touch while it's out
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'click', 'contextmenu', 'wheel', 'keydown'])
      root.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'contextmenu') e.preventDefault(); }, type.startsWith('touch') || type === 'wheel' ? { passive: true } : false);
    // 6.9.2: a tap while he is still transforming finishes it at once (and shows the console if it is ready)
    root.addEventListener('pointerdown', () => { if (G.morph && !G.closing) G.morph.skip(); });
    document.body.append(root);
    G.root = root; G.shell = shell;
    setFullscreen(true);
    const W = innerWidth, H = innerHeight, still = !motionOn();
    G.shot = null; G.layout = null; G.softShown = false;
    G.morph = still ? null : makeMorph(p);
    if (G.morph) {
      // 6.9.2: he transforms while the console loads underneath; the frame stays invisible until it is ready
      root.classList.add('morphing');
      shell.style.opacity = '0';
      G.morph.open();
      newFrame({});
    } else {
      shell.style.clipPath = rectClip(G.opts.from, W, H);
      newFrame({});
    }
    if (still) { shell.style.clipPath = 'inset(0px 0px 0px 0px round 0px)'; root.classList.add('still'); }
    else if (!G.morph) {
      void shell.offsetWidth;
      root.classList.add('opening');
      requestAnimationFrame(() => { shell.style.clipPath = 'inset(0px 0px 0px 0px round 0px)'; });
      setTimeout(() => { if (G.root === root) root.classList.remove('opening'); }, 700);
    }
    clearInterval(G.watchT);
    G.watchT = setInterval(watch, 600);
    return true;
  }
  // 6.9.2: the transformation, if this device can show it (both modules present, motion allowed)
  function makeMorph(p) {
    if (!window.EyesGbaMorph || !window.EyesHandheldLayout || !G.root) return null;
    const h = hostApi();
    try {
      return EyesGbaMorph.create({
        root: G.root,
        geometry,
        layout: (g) => EyesHandheldLayout.compute(g.fw, g.fh, Math.max(1, devicePixelRatio || 1), g.insets),
        palette: { acc: p.acc, acc2: p.acc2 }, name: p.name,
        from: G.opts && G.opts.from,
        lowPower: !!(h && h.lowPower && h.lowPower()),
        gentle: !!(h && h.gentle && h.gentle()),
        sound: () => (G.music ? !!prefs.soundWithMusic : prefs.sound !== false),
        onBackdrop: (a) => { if (G.shell) G.shell.style.opacity = a >= 0.999 ? '1' : a.toFixed(3); }
      });
    } catch (e) { return null; }
  }
  // a call or an alarm: the console pauses and steps aside until it's over
  function watch() {
    if (!G.open || G.closing) return;
    // a console that is slow to answer: say so quietly under him (the full status stays for failures)
    if (!G.ready && G.startup !== 'failed' && morphing() && !G.softShown) {
      const since = G.morph.holdingSince();
      if (since && ms() - since > 1400) { G.softShown = true; startupStatus(false); }
    }
    const h = hostApi();
    let blocked = '';
    try { blocked = h && h.blocked ? h.blocked() : ''; } catch (e) {}
    const alert = blocked === 'alert';
    if (alert && !G.alertHidden) { G.alertHidden = true; send('pause', { reason: 'alert' }); G.root.classList.add('aside'); }
    else if (!alert && G.alertHidden) { G.alertHidden = false; G.root.classList.remove('aside'); }
    try {
      const playing = !!(h && h.core && h.core.state && h.core.state.media && h.core.state.media.playing);
      if (playing !== G.music) { G.music = playing; send('music', { on: playing }); }
    } catch (e) {}
  }
  // closing: the console saves first (battery save, the paused spot, a cover), then folds back into the Eye
  function flushFirst(timeout) {
    return new Promise((resolve) => {
      if (!G.frame || !G.ready) { resolve(); return; }
      const t = setTimeout(() => { G.flushWait = null; resolve(); }, timeout);
      G.flushWait = () => { clearTimeout(t); G.flushWait = null; resolve(); };
      send('shutdown', {});
    });
  }
  async function close(to, fast, instant) {
    if (!G.open || G.closing) return;
    G.closing = true;
    const gen = G.gen, root = G.root, shell = G.shell;
    clearInterval(G.watchT); clearTimeout(G.startupTimer);
    const closeAt = Date.now();
    await flushFirst(fast ? 900 : 2500);       // saving always finishes (or times out) before anything moves
    if (gen !== G.gen) return;
    let done = false;
    const finish = () => {
      if (done || gen !== G.gen) return;
      done = true;
      if (G.frame) { G.frame.src = 'about:blank'; G.frame.remove(); }      // the emulator, its audio and memory go with it
      root.remove();
      if (G.morph) { G.morph.destroy(); G.morph = null; }
      G.frame = null; G.root = null; G.shell = null; G.open = false; G.closing = false; G.ready = false; G.startup = 'idle'; G.status = null;
      G.shot = null; G.layout = null; G.softShown = false;
      diagnostic('closed');
      setFullscreen(false);
      G.stats.closed++;
      const cb = G.opts && G.opts.onClose;
      G.opts = null;
      if (cb) try { cb(to || 'eye'); } catch (e) {}
    };
    // 6.9.2: saved. Now he folds back into the Eye: from the formed console, or from wherever the opening got to
    if (G.morph && !instant && motionOn() && G.startup !== 'failed') {
      if (G.status) { G.status.hidden = true; G.status.style.display = 'none'; }
      const shot = G.shot && G.shot.at >= closeAt - 4000 ? G.shot.url : null;
      const frame = G.frame;
      root.classList.add('closing-morph');
      G.morph.close(shot, finish);
      // the drawing fades in over the console first; only then is the console hidden underneath it
      setTimeout(() => { if (frame && G.frame === frame) frame.classList.remove('shown'); }, 150);
      setTimeout(finish, 4000);                // whatever happens to the drawing, the console always goes
      return;
    }
    if (fast || !motionOn()) { finish(); return; }
    if (G.frame) G.frame.classList.remove('shown');
    root.classList.add('closing');
    setTimeout(() => { if (gen === G.gen) shell.style.clipPath = rectClip(G.opts && G.opts.from, innerWidth, innerHeight); }, 140);
    setTimeout(finish, 520);
  }
  addEventListener('resize', () => {
    if (!G.open || !G.frame) return;
    const g = placeFrame();
    if (G.ready && g) send('layout', { insets: g.insets });
  });
  document.addEventListener('securitypolicyviolation', (e) => {
    if (G.open && !G.ready && ['frame-src','child-src'].includes(e.effectiveDirective)) { diagnostic('csp-blocked', 'csp'); startupError('csp'); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.open && G.ready) send('pause', { reason: 'hidden' }); });

  window.EyesGBA = {
    open,
    isOpen: () => G.open,
    // Android Back: the console decides (closes a sheet, pauses, or leaves from the library)
    back: () => { if (!G.open) return false; if (!G.closing) { if (!G.ready) close('eye', true); else send('back', {}); } return true; },
    close: (to) => close(to || 'eye'),
    // Home, the ability being taken away: save at once and go
    interrupt: () => close('eye', true, true),
    suspend: () => { if (G.open && G.ready) send('pause', { reason: 'hidden' }); },
    fromNative,
    startupError,
    count: () => { try { return Number(localStorage.getItem(COUNT_KEY)) || 0; } catch (e) { return 0; } },
    setTurn: (dir) => { prefs.turn = dir === -1 ? -1 : 1; savePrefs(); if (G.open) { const g = placeFrame(); if (g) send('layout', { insets: g.insets }); } },
    diagnostics: () => ({ open: G.open, closing: G.closing, ready: G.ready, startup: G.startup, attempt: G.frameSeq, rotate: G.rotate, alertHidden: G.alertHidden, importMode: importMode(), music: G.music, prefs: Object.assign({}, prefs), stats: Object.assign({}, G.stats), morph: G.morph ? G.morph.mode() : 'none', morphProgress: G.morph ? G.morph.progress() : 0 }),
    _test: { inspectRom, cleanTitle, addRom, listGames, restoreSave, db }
  };
})();
