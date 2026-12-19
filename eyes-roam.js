/* EYES 5.1 · Free Roam protocol, phone side (freeRoamV1). No UI here; slingshot.js drives it.
   5.5: Shared Backyard, guest side. A friend's computer shows an invitation (EYESYARD1:<id>); this phone claims
   it, the host approves on the computer, and this phone then writes a TEMPORARY grant (freeRoamV1/guest/<me>/<computer>,
   6 h, revocable any time) that lets that computer host this creature, and only that. It is never a pairing: the
   computer gets no device registration and no journal access. Backyards are listed apart from your own computers.
   5.3: remembers which visit (transferId) he is away on / coming home from (lastVisit), and asks
   eyes-experience.js to write that visit's custody receipt right after a launch commits.

   One creature, one authoritative record: freeRoamV1/roam/<owner uid> { activeDeviceId, generation, transferId,
   phase, leaseExpiresAt, ... }. The phone is the owner; its anonymous uid (the same Eye Contact device session,
   eyes-firebase.js) is the home device id. A paired computer is a separate anonymous uid registered under
   freeRoamV1/dev/<owner>/<device> after approval on BOTH screens.

   Launch:  request {k:launch, to, eg} -> the computer prepares and answers rdy -> compare-and-set (ETag) the
            record to generation+1 / computer -> only then does the phone show him leaving.
   Recall:  request {k:recall, from, eg} -> the computer plays its departure and answers rel -> compare-and-set
            to generation+1 / home. If the computer is silent, its lease (<= 90 s) runs out and the rules let the
            owner take him home; we never show him at home while the record says he is elsewhere.
   Battery: no standing connection. Short polls only while a transfer is in flight, a slow check while away
            and the app is visible. All writes are validated by the rules, never trusted from the client. */
'use strict';
(function (root) {
  const STORE = 'eyes.roam.v1';
  const QR_PREFIX = 'EYESROAM1:';
  const LEASE_MS = 90000;
  const ONLINE_MS = 150000;           // a computer that wrote presence in the last 2.5 min counts as reachable
  const enc = encodeURIComponent;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const err = (msg, code, extra) => Object.assign(new Error(msg), { code }, extra || {});

  let offset = 0;                     // server clock - local clock
  const now = () => Date.now() + offset;
  const local = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } };
  const save = (patch) => { const s = Object.assign(local(), patch); try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {} return s; };
  const rid = (n) => { const b = crypto.getRandomValues(new Uint8Array(n)); const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; return Array.from(b, (x) => A[x & 63]).join(''); };
  const cleanName = (s) => String(s || '').replace(/[<>&"\u0000-\u001f]/g, '').trim().slice(0, 32);

  function fb() {
    if (!root.EyesFirebase) throw err('Eye Contact service unavailable', 'nofirebase');
    return root.EyesFirebase;
  }
  async function session() { return fb().session(); }
  // Transport failures never prove that conditional headers are unsupported. Keep CAS intact.
  let lastSuccess = 0, yardWarning = null, lastUid = null, lastAuthority = null;
  let recoveryTrace = [];
  try { const saved=JSON.parse(localStorage.getItem('eyes.roam.diagnostics.v1'));if(Array.isArray(saved))recoveryTrace=saved.slice(-24); } catch (_) {}
  function trace(row) {
    recoveryTrace=[...recoveryTrace,{at:Date.now(),...row}].slice(-24);
    try {localStorage.setItem('eyes.roam.diagnostics.v1',JSON.stringify(recoveryTrace));} catch (_) {}
  }
  function safeProblem(e) {return {code:e?.code || 'error',kind:e?.kind || null,phase:e?.phase || null,status:e?.status || 0,response:e?.response || null};}
  async function diagnostics() {
    const hash=async value=>{if(!value || !crypto?.subtle)return null;try{return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,12);}catch(_){return null;}};
    const c=local(), pending=c.pending;
    return {build:root.EyesBuild?.version || '6.8.2',uid_fingerprint:await hash(lastUid),authority:lastAuthority,
      cached:{away:!!c.away,confirmedHome:c.confirmed?.home===true,pending:pending ? {kind:pending.kind || null,stage:pending.stage || null,eg:pending.eg,age_ms:Date.now()-pending.at,until:pending.until || null} : null},trace:recoveryTrace};
  }
  const check = (ctx) => {
    if (ctx?.signal?.aborted) throw err('Attempt cancelled', 'cancelled', {kind:'cancelled', phase:ctx.phase});
    if (ctx?.deadline && Date.now() >= ctx.deadline) throw err('Request timed out', 'offline', {kind:'timeout', phase:ctx.phase});
  };
  // Authentication is shared with friendship/Party. Bound this waiter without cancelling their refresh.
  function bounded(promise, ctx) {
    check(ctx);
    if (!ctx?.signal && !ctx?.deadline) return promise;
    return new Promise((resolve, reject) => {
      let timer;
      const finish = (fn, value) => { clearTimeout(timer); ctx.signal?.removeEventListener('abort', abort); fn(value); };
      const abort = () => finish(reject, err('Attempt cancelled', 'cancelled', {kind:'cancelled', phase:ctx.phase}));
      ctx.signal?.addEventListener('abort', abort, {once:true});
      if (ctx.deadline) timer = setTimeout(() => finish(reject, err('Request timed out', 'offline', {kind:'timeout', phase:ctx.phase})), Math.max(1, ctx.deadline-Date.now()));
      promise.then(v => finish(resolve,v), e => finish(reject,e));
    });
  }
  async function call(method, path, body, opts = {}) {
    const ctx = opts.ctx || opts;
    check(ctx);
    let user;
    try {user=await bounded(session(),ctx);if(lastUid && lastUid!==user.uid)lastAuthority=null;lastUid=user.uid;}
    catch(e) {trace({operation:'authentication',...safeProblem(e)});throw e;}
    for (let attempt = 0; attempt < 2; attempt++) {
      check(ctx);
      const started = Date.now(), phase = ctx.phase || path.split('/')[0];
      const headers = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (opts.etag) headers['X-Firebase-ETag'] = 'true';
      if (opts.ifMatch) headers['if-match'] = opts.ifMatch;
      if (opts.strictCAS && !opts.etag && !opts.ifMatch) throw err('Conditional request required', 'conditional');
      const ctl = new AbortController();
      const abort = () => ctl.abort();
      ctx.signal?.addEventListener('abort', abort, {once:true});
      const limit = Math.max(1, Math.min(opts.timeout || 12000, ctx.deadline ? ctx.deadline-Date.now() : Infinity));
      const timer = setTimeout(abort, limit);
      let res, data;
      try {
        res = await fetch(fb().project + '/freeRoamV1/' + path + '.json?auth=' + enc(user.token), {
          method, headers, body:body === undefined ? undefined : JSON.stringify(body), cache:'no-store', signal:ctl.signal
        });
        data = await res.json();
      } catch (e) {
        trace({operation:path.split('/')[0],method,conditional:!!(opts.etag || opts.ifMatch),status:res?.status || 0,phase,elapsed_ms:Date.now()-started,kind:e.name==='AbortError' ? 'timeout' : 'network'});
        if (ctx.signal?.aborted) throw err('Attempt cancelled', 'cancelled', {kind:'cancelled',phase});
        throw err(e.name === 'AbortError' ? 'Connection request timed out' : 'Could not reach EYES service', 'offline', {
          kind:e.name === 'AbortError' ? 'timeout' : e instanceof SyntaxError ? 'protocol' : 'network', phase, method, status:res?.status || 0,
          elapsed:Date.now()-started, lastSuccess, onlineHint:navigator.onLine
        });
      } finally { clearTimeout(timer); ctx.signal?.removeEventListener('abort', abort); }
      const tag = res.headers.get('ETag');
      const responseError=typeof data?.error==='string' && /^(Permission denied|Auth token is expired|Invalid auth token|Expired token)$/i.test(data.error) ? data.error : res.ok ? null : 'server_rejected';
      if(path.startsWith('roam/')) trace({operation:'roam',method,conditional:!!(opts.etag || opts.ifMatch),status:res.status,etag_present:!!tag,response:responseError});
      if (res.ok) {
        lastSuccess = Date.now();
        const serverTime = Date.parse(res.headers.get('Date'));
        if (Number.isFinite(serverTime)) learn(serverTime, started);
        return {data, etag:tag};
      }
      if (res.status === 412) throw err('Changed meanwhile', 'conflict', {data,etag:tag,phase,status:412});
      if (res.status === 401 && attempt === 0 && /expired|auth.*token/i.test(String(data?.error))) {
        fb().invalidateAccessToken(user.token); user = await bounded(session(), ctx); continue;
      }
      if (res.status === 401 || res.status === 403) throw err('Service access was denied','denied',{kind:res.status===403 || /permission denied/i.test(String(data?.error)) ? 'permission' : 'authentication',status:res.status,phase,response:responseError});
      throw err('Service returned '+res.status, 'server', {status:res.status,phase});
    }
  }
  // A transfer journal must be durable BEFORE a write can change custody. Never clear identity data.
  function persist(patch) {
    const value = Object.assign(local(), patch), text = JSON.stringify(value);
    try { localStorage.setItem(STORE,text); if (localStorage.getItem(STORE) !== text) throw Error(); }
    catch (_) { throw err('Cannot safely save this transfer. Free some storage and try again.', 'storage'); }
    return value;
  }
  function attempt(signal, ms = 11000) { return {signal, deadline:Date.now()+ms, phase:'preparation', tid:null}; }
  const learn = (t, sent) => { if (typeof t === 'number' && t > 1e12) offset = Math.round(t - (sent + Date.now()) / 2); };

  // ---------------------------------------------------------------- identity of the creature
  function look() {
    const D = root.HavenDNA;
    const p = D && D.profile ? D.profile() : null;
    const skin = (document.documentElement.dataset.skin || 'original');
    // + how far his iris pattern has grown in (a baby's pattern fills in over its first week); the profile alone
    // doesn't carry it, and the companion must paint exactly this eye
    const own = D && D.dna ? D.dna() : null;
    if (p && own && Number.isFinite(own.growthPattern)) p.gp = Math.round(own.growthPattern * 1000) / 1000;
    const ps = p ? JSON.stringify(p) : '';
    let h = 2166136261;
    for (const c of ps + '|' + skin) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return { p: ps, skin: ['original', 'ember', 'frost', 'nebula'].includes(skin) ? skin : 'original', av: h };
  }
  function creatureId() {
    const D = root.HavenDNA, s = D && D.summary ? D.summary() : null;
    return s && /^[A-Za-z0-9#_-]{1,40}$/.test(s.id) ? s.id : 'eye';
  }
  function phoneName() {
    const D = root.HavenDNA, n = D && D.dna && D.dna() ? D.dna().name : '';
    return cleanName(n ? n + "'s phone" : 'EYES phone') || 'EYES phone';
  }

  // ---------------------------------------------------------------- pairing (phone half)
  function parseCode(text) {
    let s = String(text || '').trim();
    if (/^EYESROAM1:T:/i.test(s)) return null;
    if (s.toUpperCase().startsWith(QR_PREFIX)) s = s.slice(QR_PREFIX.length);
    s = s.replace(/[\s.]/g, '');
    return /^[A-Za-z0-9_-]{32}$/.test(s) ? s : null;
  }
  async function confirmCode(pid, uid) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pid + ':' + uid)));
    const n = (((h[0] << 24) >>> 0) + (h[1] << 16) + (h[2] << 8) + h[3]) % 1000000;
    const s = String(n).padStart(6, '0');
    return s.slice(0, 3) + ' ' + s.slice(3);
  }
  // Step 1: read the computer's challenge and show the user who it is and the comparison code.
  async function inspect(code) {
    const pid = parseCode(code);
    if (!pid) throw err("That isn't an EYES pairing code", 'badcode');
    let me;
    try { me = await session(); }
    catch (e) { trace({operation:'authentication',...safeProblem(e)}); throw e; }
    const { data } = await call('GET', 'pair/' + pid);
    if (!data || !data.dev) throw err('That code has expired. Start pairing again on the computer.', 'expired');
    if (data.exp < now() - 2000 || data.claim) throw err(data.claim ? 'That code was already used. Start again on the computer.' : 'That code has expired. Start pairing again on the computer.', 'expired');
    if (data.dev === me.uid) throw err('That code belongs to this phone', 'badcode');
    return { pid, device: data.dev, name: cleanName(data.name) || 'Computer', exp: data.exp, code: await confirmCode(pid, me.uid) };
  }
  // Step 2 (after the user tapped Pair on the phone): claim, wait for approval on the computer, register.
  async function pair(info, onStage, signal) {
    const me = await session();
    const sent = Date.now();
    const r = await call('PUT', 'pair/' + info.pid + '/claim', { uid: me.uid, name: phoneName(), at: { '.sv': 'timestamp' } });
    learn(r.data && r.data.at, sent);
    onStage && onStage('waiting');
    while (true) {
      if (signal && signal.aborted) throw err('Cancelled', 'cancelled');
      if (now() > info.exp + 2000) throw err('The computer did not approve in time', 'expired');
      await sleep(1200);
      let d;
      try { d = (await call('GET', 'pair/' + info.pid)).data; } catch (e) { if (e.code === 'offline') continue; throw e; }
      if (!d) throw err('The computer declined or cancelled pairing', 'declined');
      if (d.ok && d.ok.uid === me.uid) break;
    }
    await call('PUT', 'dev/' + me.uid + '/' + info.device, { name: info.name, kind: 'desktop', pair: info.pid, at: { '.sv': 'timestamp' } });
    const devs = Object.assign({}, local().devices, { [info.device]: { name: info.name, at: Date.now() } });
    save({ devices: devs, last: info.device });
    await ensureRecord();
    await publishLook(true);
    // 5.3: ask the browser to keep this site's storage (iPhone Safari may otherwise trim it after weeks unused;
    // a Home Screen app is normally granted). Best effort; Android's WebView keeps it anyway.
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    onStage && onStage('paired');
    return { device: info.device, name: info.name };
  }
  async function devices(refresh) {
    const me = await session();
    if (!refresh) return local().devices || {};
    const { data } = await call('GET', 'dev/' + me.uid);
    const out = {};
    for (const [id, v] of Object.entries(data || {})) out[id] = { name: (local().deviceLabels || {})[id] || cleanName(v && v.name) || 'Computer', at: v && v.at };
    save({ devices: out });
    if (root.EYES_SHARED_WORLD_CLOUD_READY || Object.values(local().yards || {}).some(y => y.remembered)) {
      try { await refreshYards(true); yardWarning = null; } catch (e) { yardWarning = {code:e.code,kind:e.kind || 'server'}; }
    }
    return out;
  }
  function renameComputer(device, name) {
    const label = cleanName(name);if (!label || !(local().devices || {})[device]) throw err('Choose a saved computer and a name.', 'name');
    const deviceLabels = {...local().deviceLabels, [device]:label}, computers = {...local().devices};computers[device] = {...computers[device],name:label};
    save({deviceLabels,devices:computers});
    if (local().deviceLabels?.[device] !== label) throw err('This phone could not save that name.', 'storage');
  }
  async function unpair(device) {
    const me = await session();
    if(root.EyesLife?.enabled?.())await root.EyesLife.prepareDetach(device);
    await call('DELETE', 'dev/' + me.uid + '/' + device);
    const devs = Object.assign({}, local().devices); delete devs[device];
    save({ devices: devs });
  }
  async function presence(device) {
    const me = await session();
    const { data } = await call('GET', 'pres/' + me.uid + '/' + device);
    const fresh = !!(data && data.on && typeof data.at === 'number' && now() - data.at < ONLINE_MS && data.at <= now() + 30000);
    return { online: fresh, seen: data && data.at, version: data && data.v, checkedAt:Date.now(), confidence:'confirmed' };
  }
  async function heartbeat(ctx) {
    const me = await bounded(session(),ctx);
    const sent = Date.now();
    const r = await call('PUT', 'pres/' + me.uid + '/' + me.uid, { at: { '.sv': 'timestamp' }, on: true, v: (root.EyesBuild?.version || '6.8.2').slice(0, 10) + (root.EyesIris ? '+iris1' : '') }, {ctx});
    learn(r.data && r.data.at, sent);
  }

  // ---------------------------------------------------------------- the record
  async function read(ctx, conditional = true) {
    const me = await bounded(session(),ctx);
    const r = await call('GET', 'roam/' + me.uid, undefined, { etag: conditional, ctx });
    lastAuthority=r.data && !r.data.error ? {observed_at:Date.now(),home:r.data.activeDeviceId===me.uid,owner_matches:r.data.ownerUid===me.uid,creature_matches:r.data.creatureId===creatureId(),generation:r.data.generation,phase:r.data.phase,lease:r.data.leaseExpiresAt,updated:r.data.lastUpdatedAt} : null;
    return { rec: r.data, etag: r.etag, me: me.uid };
  }
  async function ensureRecord(ctx) {
    const s = await read(ctx);
    if (s.rec) {
      if(s.rec.creatureId===creatureId())return s;
      if(s.rec.activeDeviceId!==s.me)throw err('Call the visiting Eye home before changing creatures.','away');
      const next={...s.rec,creatureId:creatureId(),generation:s.rec.generation+1,transferId:rid(20),sourceDeviceId:s.me,destinationDeviceId:s.me,leaseExpiresAt:0,lastUpdatedAt:{'.sv':'timestamp'},appearanceVersion:look().av};
      const updated=await call('PUT','roam/'+s.me,next,{ifMatch:s.etag,ctx});return {rec:updated.data,etag:updated.etag,me:s.me};
    }
    const L = look();
    const rec = { creatureId: creatureId(), ownerUid: s.me, activeDeviceId: s.me, generation: 1, transferId: rid(20), phase: 'home',
      sourceDeviceId: s.me, destinationDeviceId: s.me, leaseExpiresAt: 0, lastUpdatedAt: { '.sv': 'timestamp' }, appearanceVersion: L.av };
    try {
      const sent = Date.now();
      const r = await call('PUT', 'roam/' + s.me, rec, { ifMatch: s.etag || undefined, ctx });
      learn(r.data && r.data.lastUpdatedAt, sent);
      return { rec: r.data, etag: r.etag, me: s.me };
    } catch (e) { if (e.code === 'conflict') return read(); throw e; }
  }
  async function publishLook(force, ctx) {
    const me = await bounded(session(),ctx);
    const L = look();
    if (!force && local().av === L.av) return L;
    if (!L.p) return L;
    await call('PUT', 'look/' + me.uid, { p: L.p, skin: L.skin, av: L.av, at: { '.sv': 'timestamp' } }, {ctx});
    save({ av: L.av });
    return L;
  }
  // Observe authority without creating records, creatures or identities during recovery.
  function validate(s) {
    if (s.rec && (s.rec.ownerUid !== s.me || (s.rec.activeDeviceId !== s.me && s.rec.creatureId !== creatureId()))) throw err('Custody belongs to a different Eye. No changes made.', 'identity');
    if (!s.rec && (local().away || local().pending || Object.keys(local().devices || {}).length)) throw err('Custody could not be confirmed. Reconnecting…', 'uncertain');
  }
  function remember(s) {
    validate(s);
    const r = s.rec, home = !r || r.activeDeviceId === s.me;
    const pending = local().pending;
    if (pending?.stage === 'commit' && r?.generation === pending.eg && (!pending.until || pending.until > now()-1500)) {
      throw err('Checking the interrupted transfer. Reconnecting…','uncertain');
    }
    // A preparation request cannot move the Eye. A committed generation fences every older attempt.
    if (pending && (home || r.generation > pending.eg)) {
      root.EyesLife?.visitResult?.(pending.tid, r?.transferId === pending.tid && !home ? 'committed' : 'cancelled').catch(()=>{});
    }
    persist({away:home ? null : {device:r.activeDeviceId,gen:r.generation,lease:r.leaseExpiresAt,tid:r.transferId},
      pending:null, confirmed:{home,cid:r?.creatureId || creatureId(),generation:r?.generation,at:Date.now()}, ...(home ? {} : {lastVisit:{tid:r.transferId,device:r.activeDeviceId}})});
    return {home,rec:r,etag:s.etag,me:s.me,device:home ? null : r.activeDeviceId,leaseLeft:home ? 0 : r.leaseExpiresAt-now()};
  }
  async function where() { return remember(await read(undefined,false)); }
  let recovery = null;
  // Compare-and-set plus the EXISTING server lease rules fence a desktop that renews/races recovery.
  // No auto-recall of a live visit, no request replay, and never infer home from a failed read.
  async function settleInterruptedHome(s) {
    const p=local().pending;
    if(s.rec?.activeDeviceId!==s.me || p?.stage!=='commit' || s.rec.generation!==p.eg) return;
    if(p.kind!=='launch' || !p.tid || (typeof p.until==='number' && p.until>0 && p.until<now()-1500)) return;
    // A launch with no live request cannot commit under the unchanged rules. Read only;
    // never delete/replay it, and never clear an uncertain journal after a failed request read.
    const request=(await call('GET','req/'+s.me+'/'+p.tid)).data;
    if(!request || (typeof request.exp==='number' && request.exp<now()-1500)) {
      persist({pending:null});trace({operation:'journal',result:'expired_launch_fenced',generation:s.rec.generation});
    }
  }
  function reconcile() {
    if (recovery) return recovery;
    recovery = (async () => {
      // Observation requires no conditional header/preflight. A custody write still requires
      // a NEW tagged read and ETag CAS; an untagged observation is never used for a write.
      let s = await read(undefined,false); validate(s);
      await settleInterruptedHome(s);
      if (s.rec && s.rec.activeDeviceId !== s.me && s.rec.leaseExpiresAt < now()-1500) {
        s=await read();validate(s);
        if(s.rec?.activeDeviceId!==s.me && s.rec?.leaseExpiresAt<now()-1500) {
          try {await commitHome(s,rid(20),s.rec.activeDeviceId);}
          catch(e) {trace({operation:'return-home',...safeProblem(e)});if(e.code!=='conflict')throw e;}
          s=await read(undefined,false);validate(s);
        }
      }
      // 6.8.4: an answer that was already on its way when a launch or recall committed is older than what this phone
      // knows. Ask again rather than undo the move; the server's fresh answer always wins.
      const known=local().confirmed;
      if(s.rec && known && known.cid===s.rec.creatureId && s.rec.generation<known.generation) {s=await read(undefined,false);validate(s);}
      const result=remember(s);trace({operation:'reconcile',result:result.home ? 'confirmed_home' : 'confirmed_away',generation:s.rec?.generation});return result;
    })().catch(e=>{trace({operation:'reconcile',...safeProblem(e)});throw e;}).finally(()=>{recovery=null;});
    return recovery;
  }

  // ---------------------------------------------------------------- launch
  async function prepare(device, ctx = attempt()) {
    check(ctx); ctx.phase = 'preparation';
    // Metadata refresh cannot write grants. A remembered guest renews only on this explicit launch.
    await bounded(renewRemembered(device, ctx), ctx); check(ctx);
    await heartbeat(ctx); check(ctx);
    const initial = await read(ctx); check(ctx);
    if (!initial.rec) throw err('Custody could not be confirmed. No launch sent.','uncertain');
    const s = initial.rec.creatureId === creatureId() ? initial : await ensureRecord(ctx); check(ctx); validate(s);
    if (s.rec.activeDeviceId !== s.me) {remember(s);throw err('He is already away','away');}
    await publishLook(false,ctx); check(ctx);
    const t = rid(20); ctx.tid = t; ctx.phase = 'request';
    const P = {tid:t,device,eg:s.rec.generation,me:s.me,cid:s.rec.creatureId};
    persist({pending:{...P,kind:'launch',stage:'request',at:Date.now()}});
    await call('PUT','req/'+s.me+'/'+t,{k:'launch',from:s.me,to:device,eg:P.eg,at:{'.sv':'timestamp'},exp:now()+45000},{ctx});
    check(ctx); return P;
  }
  async function awaitReady(P, ms, signal, ctx = attempt(signal,ms || 9000)) {
    ctx.phase = 'acknowledgement';
    const end = Math.min(ctx.deadline,Date.now()+(ms || 9000));
    let lastError = null;
    while (Date.now() < end) {
      check(ctx);
      try {
        const {data} = await call('GET','req/'+P.me+'/'+P.tid,undefined,{timeout:6000,ctx:{...ctx,deadline:end}});
        lastError = null;
        if (!data) return 'gone';
        if (data.nack) return 'nack:'+data.nack.why;
        if (data.rdy?.by === P.device) return 'ready';
      } catch (e) { if (e.code !== 'offline') throw e; lastError = e; }
      if (Date.now() < end) await bounded(sleep(Math.min(350,end-Date.now())),{...ctx,deadline:end}).catch(e=>{if(e.code!=='offline')throw e;});
    }
    if (lastError) throw lastError;
    return 'timeout';
  }
  function requireTag(s) { if (!s.etag) throw err('The server did not supply a conditional custody token. No move was made.', 'conditional'); }
  async function resolveWrite(error, wanted) {
    // A lost PUT response is uncertain. This read has its own bounded request; never resend the move.
    let s;
    try { s = await read(); validate(s); } catch (_) { throw err('Checking the interrupted transfer. Keep EYES open to reconnect.', 'uncertain', {phase:'reconciliation'}); }
    if (s.rec && s.rec.transferId === wanted.transferId && s.rec.generation >= wanted.generation && s.rec.activeDeviceId === wanted.activeDeviceId) return s;
    if(error.code==='conflict') persist({pending:null});
    remember(s);
    throw error;
  }
  async function commitLaunch(P, ctx = attempt()) {
    check(ctx); ctx.phase = 'commit';
    const s = await read(ctx); validate(s); check(ctx); requireTag(s);
    if (!s.rec || s.rec.activeDeviceId !== s.me || s.rec.generation !== P.eg || (P.cid && P.cid !== s.rec.creatureId)) throw err('Something changed; try again', 'conflict');
    const rec = {...s.rec,activeDeviceId:P.device,generation:P.eg+1,transferId:P.tid,phase:'away',sourceDeviceId:s.me,
      destinationDeviceId:P.device,leaseExpiresAt:now()+LEASE_MS,lastUpdatedAt:{'.sv':'timestamp'},appearanceVersion:local().av || 0};
    if(root.EyesLife?.enabled?.()) await bounded(root.EyesLife.trackVisit(P.tid,P.device,P.eg),ctx);
    check(ctx);
    persist({pending:{...P,kind:'launch',stage:'commit',until:rec.leaseExpiresAt,at:Date.now()}});
    let r;
    try { r = await call('PUT','roam/'+s.me,rec,{ifMatch:s.etag,strictCAS:true,ctx}); }
    catch (e) {
      if (e.code === 'denied') {persist({pending:null});throw e;}
      if (!['offline','cancelled','conflict','server'].includes(e.code)) throw e;
      const current = await resolveWrite(e,rec); r = {data:current.rec};
    }
    await root.EyesLife?.visitResult?.(P.tid,'committed').catch(()=>{});
    remember({rec:r.data,me:s.me});
    call('DELETE','req/'+s.me+'/'+P.tid).catch(()=>{});
    try { root.EyesExperience?.custody(P.tid,P.device,isYard(P.device)); } catch (_) {}
    return r.data;
  }
  async function cancel(P) {
    const pending = local().pending;
    if (pending?.stage === 'commit') return; // reconcile before discarding an uncertain custody write
    if (!P || !pending || pending.tid === P.tid) persist({pending:null});
    if (P?.tid) await call('DELETE','req/'+P.me+'/'+P.tid).catch(()=>{});
  }

  // ---------------------------------------------------------------- recall
  async function recall(onStage, signal) {
    let s = await read(); validate(s);
    if (!s.rec || s.rec.activeDeviceId === s.me) {remember(s); return {home:true,already:true};}
    const device = s.rec.activeDeviceId, gen = s.rec.generation, t = rid(20);
    persist({lastVisit:{tid:s.rec.transferId,device},pending:{tid:t,device,eg:gen,kind:'recall',stage:'request',at:Date.now()}});
    const ctx = attempt(signal); ctx.phase = 'recall';
    let asked = false, lastError = null;
    try {await call('PUT','req/'+s.me+'/'+t,{k:'recall',from:device,to:s.me,eg:gen,at:{'.sv':'timestamp'},exp:now()+45000},{ctx});asked=true;}
    catch(e) {if(e.code !== 'denied') throw e;}
    onStage?.('asking');
    let released = false;
    while (asked && Date.now() < ctx.deadline) {
      check(ctx);
      try {
        const {data} = await call('GET','req/'+s.me+'/'+t,undefined,{timeout:6000,ctx});
        lastError = null;
        if (data?.rel?.gen === gen) {released=true;break;}
        const cur = await read(ctx); validate(cur);
        if (cur.rec?.activeDeviceId === s.me) {remember(cur);return {home:true,by:'computer'};}
      } catch(e) {if(e.code !== 'offline') throw e;lastError=e;}
      if(Date.now()<ctx.deadline) await bounded(sleep(Math.min(400,ctx.deadline-Date.now())),ctx).catch(e=>{lastError=e;});
    }
    s = await read(); validate(s);
    if (s.rec?.activeDeviceId === s.me) {remember(s);return {home:true,by:'computer'};}
    // Never apply a release acknowledgement to a different visit or a renewed generation.
    if (s.rec?.activeDeviceId !== device || s.rec.generation !== gen) {remember(s);throw err('The visit changed. Checking its current location.','conflict');}
    if (released || s.rec.leaseExpiresAt < now()-1500) return commitHome(s,t,device);
    if(lastError) throw lastError;
    remember(s);
    return {waiting:true,until:s.rec.leaseExpiresAt,device};
  }
  async function commitHome(s,t,device) {
    validate(s); requireTag(s);
    const rec = {...s.rec,activeDeviceId:s.me,generation:s.rec.generation+1,transferId:t,phase:'home',sourceDeviceId:device,
      destinationDeviceId:s.me,leaseExpiresAt:0,lastUpdatedAt:{'.sv':'timestamp'}};
    persist({pending:{tid:t,device,eg:s.rec.generation,kind:'recall',stage:'commit',until:s.rec.leaseExpiresAt,at:Date.now()}});
    let r;
    try {r=await call('PUT','roam/'+s.me,rec,{ifMatch:s.etag,strictCAS:true});}
    catch(e) {if(e.code==='denied'){persist({pending:null});throw e;}if(!['offline','conflict','server'].includes(e.code))throw e;const current=await resolveWrite(e,rec);r={data:current.rec};}
    remember({rec:r.data,me:s.me});
    call('DELETE','req/'+s.me+'/'+t).catch(()=>{});
    return {home:true,by:'recall'};
  }

  // ---------------------------------------------------------------- 5.5 Shared Backyard (guest side)
  const YARD_PREFIX = 'EYESYARD1:';
  const HOME_MS = 11.5 * 3600000;                 // a remembered computer: just inside the rules' 12 h, renewed at every launch
  const GRANT_MS = 6 * 3600000;                   // how long a backyard may host him (rules cap: 12 h); revocable
  function parseYard(text) {
    let s = String(text || '').trim();
    if (!s.toUpperCase().startsWith(YARD_PREFIX)) {
      s = s.replace(/[\s.]/g, '');
      return /^Y[A-Za-z0-9_-]{32}$/.test(s) ? s.slice(1) : null;           // typed: "Y" + the 32-character code
    }
    s = s.slice(YARD_PREFIX.length).replace(/[\s.]/g, '');
    return /^[A-Za-z0-9_-]{32}$/.test(s) ? s : null;
  }
  // 7.1 · the Room: one QR (or its short code) for everybody on the sofa. room_code.py is the other half.
  const ROOM_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', ROOM_SPARES = 4, ROOM_ROUNDS = 150000;
  function parseRoomCode(text) {
    const s = String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    return s.length === 8 && [...s].every((c) => ROOM_ALPHABET.includes(c)) ? s : null;
  }
  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function roomSecret(code) {
    const t = new TextEncoder(), k = await crypto.subtle.importKey('raw', t.encode(code), 'PBKDF2', false, ['deriveBits']);
    return b64url(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: t.encode('eyes-room-1'), iterations: ROOM_ROUNDS }, k, 192));
  }
  async function roomSlots(secret) {
    const out = [secret];
    for (let k = 1; k <= ROOM_SPARES; k++) out.push(b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret + ':' + k))).slice(0, 32));
    return out;
  }
  let codeTries = [];
  const stopped = (signal) => { if (signal && signal.aborted) throw err('Cancelled', 'cancelled'); };
  /** One scan -> connected. Safe to repeat: a computer this phone already knows answers "already" and nothing changes.
      -> { device, name, already, own } */
  async function connect(text, prefs, signal, onStage) {
    let secret = parseYard(text);
    if (!secret) {
      const code = parseRoomCode(text);
      if (!code) throw err('That isn’t an EYES room code. It is the code under the QR on the computer.', 'badcode');
      codeTries = codeTries.filter((t) => Date.now() - t < 60000);
      if (codeTries.length >= 6) throw err('Too many codes in a minute. Wait a moment, then check the code on the computer.', 'slow');
      codeTries.push(Date.now());
      secret = await roomSecret(code);
    }
    const me = await session(), ids = await roomSlots(secret);
    let seen = null, busy = false;
    for (let round = 0; round < 8; round++) {
      for (const iid of ids) {
        stopped(signal);
        let d = null;
        try { d = (await call('GET', 'yinv/' + iid)).data; } catch (e) { if (e.code !== 'denied') throw e; busy = true; continue; }
        if (!d || !d.dev || d.exp < now() + 4000) continue;
        if (d.dev === me.uid) throw err('That code belongs to this phone.', 'badcode');
        const info = seen = { iid, device: d.dev, name: cleanName(d.name) || 'Computer', exp: d.exp };
        const known = await knownComputer(info);
        if (known) return known;
        if (d.claim) { busy = true; continue; }
        try { await yardClaim(info, prefs); } catch (e) { if (e.code !== 'denied') throw e; busy = true; continue; }     // someone else was quicker: take the next place
        onStage && onStage('waiting', info);
        const r = await yardAwait(info, signal);
        if (r === 'cancelled') throw err('Cancelled', 'cancelled');
        if (r === 'no') throw err('“' + info.name + '” didn’t let this phone in. Ask the person at the computer, then scan again.', 'declined');
        if (r === 'ok') { const y = await yardGrant(info, prefs); save({ last: info.device }); return { device: info.device, name: info.name, exp: y.exp, remembered: y.remembered, already: false }; }
      }
      if (!busy) break;
      await sleep(900 + Math.random() * 600);
    }
    throw err(seen || busy ? 'Lots of people are joining. Scan the code again in a moment.' : 'That code has been replaced. Scan the one on the computer now.', seen || busy ? 'busy' : 'expired');
  }
  // Is this computer already connected, in a way the server still agrees with?
  async function knownComputer(info) {
    const me = await session();
    if ((await call('GET', 'dev/' + me.uid)).data?.[info.device]) {
      save({ devices: { ...local().devices, [info.device]: (local().devices || {})[info.device] || { name: info.name, at: Date.now() } }, last: info.device });
      return { device: info.device, name: info.name, own: true, already: true };
    }
    const y = (local().yards || {})[info.device];
    if (!y || !y.remembered || (local().revoking || {})[info.device]) return null;
    try { await renewRemembered(info.device); } catch (e) { if (!['revoked', 'denied'].includes(e.code)) throw e; return null; }      // forgotten over there: connect afresh
    save({ last: info.device });
    return { device: info.device, name: info.name, remembered: true, already: true };
  }
  async function yardInspect(code) {
    const iid = parseYard(code);
    if (!iid) throw err("That isn't a Shared Backyard invitation", 'badcode');
    const me = await session();
    let data = null;
    try { data = (await call('GET', 'yinv/' + iid)).data; } catch (e) { if (e.code !== 'denied') throw e; }
    if (!data || !data.dev) throw err('That invitation has expired. Ask the host for a new one.', 'expired');
    if (data.claim || data.exp < now() - 2000) throw err(data.claim ? 'That invitation was already used. Ask the host for a new one.' : 'That invitation has expired. Ask the host for a new one.', 'expired');
    const own = (local().devices || {})[data.dev];
    if (own) throw err('“' + cleanName(data.name) + '” is already one of your own computers. Send him there from your list.', 'own');
    if (data.dev === me.uid) throw err('That invitation belongs to this phone', 'badcode');
    return { iid, device: data.dev, name: cleanName(data.name) || 'a computer', exp: data.exp };
  }
  // ask to visit; the host sees his name and look and decides on the computer
  async function yardClaim(info, prefs) {
    const me = await session();
    const L = look();
    const D = root.HavenDNA, n = D && D.dna && D.dna() ? cleanName(D.dna().name).slice(0, 24) : '';
    const claim = { uid: me.uid, name: phoneName(), cn: n || 'Eye', at: { '.sv': 'timestamp' }, skin: L.skin, sp: !(prefs && prefs.spar === false), bt: !(prefs && prefs.battle === false) };
    if (prefs && prefs.remember) claim.rm = true; // host sees and approves the durable scope before trust creation
    if (L.p && L.p.length <= 4000) claim.p = L.p;
    await call('PUT', 'yinv/' + info.iid + '/claim', claim);
    return true;
  }
  // 'ok' | 'no' | 'expired' | 'cancelled'
  async function yardAwait(info, signal, ms) {
    const end = Date.now() + (ms || 180000);
    while (Date.now() < end) {
      if (signal && signal.aborted) return 'cancelled';
      try {
        const { data } = await call('GET', 'yinv/' + info.iid, undefined, { timeout: 6000 });
        if (!data) return 'expired';
        if (data.no) return 'no';
        if (data.ok) return 'ok';
        if (data.exp < now()) return 'expired';
      } catch (e) { if (e.code !== 'offline') throw e; }
      await sleep(1200);
    }
    return 'expired';
  }
  async function yardGrant(info, prefs) {
    await retryRevocations();
    if ((local().revoking || {})[info.device]) throw err('Finish removing the previous connection before pairing again.', 'pending');
    const me = await session();
    const exp = now() + (prefs && prefs.remember ? HOME_MS : GRANT_MS);
    let remembered = false;
    if (prefs && prefs.remember) {
      // Separate durable HOSTING trust: this never creates a dev registration or ownership entry.
      await call('PUT', 'ytrust/' + me.uid + '/' + info.device, {inv:info.iid,name:info.name.slice(0,32),at:{'.sv':'timestamp'}});
      remembered = true;
    }
    const r = await call('PUT', 'guest/' + me.uid + '/' + info.device, { inv: info.iid, name: info.name.slice(0, 32), exp, at: { '.sv': 'timestamp' } });
    const yards = Object.assign({}, local().yards);
    yards[info.device] = { name: info.name, inv:info.iid, remembered, exp: (r.data && r.data.exp) || exp, at: Date.now() };
    save({ yards });
    // 7.1: pairing used to be the only road that created a brand-new phone's record. Without it the first launch was refused.
    await ensureRecord();
    await publishLook(true);
    return yards[info.device];
  }
  async function renewRemembered(device, ctx) {
    if ((local().revoking || {})[device]) throw err('This connection is being removed.', 'revoked');
    const y=(local().yards||{})[device];if(!y?.remembered)return;
    const me=await session();
    const t=(await call('GET','ytrust/'+me.uid+'/'+device,undefined,{ctx})).data;
    if(!t||t.inv!==y.inv)throw err('This desktop connection was revoked. Pair again.','revoked');
    const exp=now()+HOME_MS;
    await call('PUT','guest/'+me.uid+'/'+device,{inv:t.inv,name:t.name,exp,at:{'.sv':'timestamp'}},{ctx});
    await call('PUT','ydoor/'+device+'/'+me.uid,{at:{'.sv':'timestamp'}},{ctx});
    const all=Object.assign({},local().yards);all[device]={...y,name:t.name,exp};save({yards:all});
  }
  async function renameYard(device,name) {
    const me=await session(),n=cleanName(name).slice(0,32);if(!n)throw err('Name required','name');
    await call('PUT','ytrust/'+me.uid+'/'+device+'/name',n);
    const all=Object.assign({},local().yards);if(all[device])all[device].name=n;save({yards:all});
  }
  function yards() {
    const out = {}, t = now();
    for (const [id, y] of Object.entries(local().yards || {})) if (y && (y.remembered || y.exp > t)) out[id] = y;
    return out;
  }
  async function refreshYards(readOnly = false) {
    if (!readOnly) await retryRevocations();
    const me = await session(), trusts = (await call('GET','ytrust/'+me.uid)).data || {}, all = {...local().yards};
    for (const [id,y] of Object.entries(all)) if (y.remembered && !trusts[id]) delete all[id];
    for (const [id,t] of Object.entries(trusts)) {
      if (!t || typeof t.inv !== 'string' || (local().revoking || {})[id]) continue;
      all[id] = {...all[id],name:cleanName(t.name) || 'Desktop',inv:t.inv,remembered:true,exp:all[id]?.exp || 0,at:t.at};
    }
    save({yards:all});return yards();
  }
  function saveRevocations(revoking, yards) {
    save({revoking,yards});
    if (JSON.stringify(local().revoking) !== JSON.stringify(revoking)) throw err('This phone cannot save connection changes. Free some storage and try again.', 'storage');
  }
  let revocationPass = null;
  function retryRevocations() {
    if (revocationPass) return revocationPass;
    revocationPass = (async () => {
      const jobs = {...local().revoking};if (!Object.keys(jobs).length) return;
      const me = await session();
      for (const [device,job] of Object.entries(jobs)) {
        try {
          for (const branch of ['ytrust','guest']) {
            const path = branch+'/'+me.uid+'/'+device;
            const result = await call('GET',path,undefined,{etag:true,strictCAS:true});
            if (!result.data || result.data.inv !== job.inv) continue;
            if (!result.etag) throw err('The server did not supply a conditional cleanup token.', 'offline');
            await call('DELETE',path,undefined,{ifMatch:result.etag,strictCAS:true});
          }
          const pending = {...local().revoking};
          if (pending[device]?.inv === job.inv) { delete pending[device];saveRevocations(pending,local().yards || {}); }
        } catch (error) { if (error.code === 'storage') throw error; }
      }
    })().finally(() => {revocationPass = null;});return revocationPass;
  }
  // leave a backyard for good: he must be home first; the grant goes away at once
  async function yardRevoke(device) {
    const current = await where();
    if (!current.home && current.device === device) throw err('He’s visiting there right now. Call him home first.', 'away');
    let target = (local().yards || {})[device];if (!target) return {pending:!!local().revoking?.[device]};
    if (!target.inv) {
      const me = await session(), grant = (await call('GET','guest/'+me.uid+'/'+device)).data;
      target = {...target,inv:grant?.inv};
      if (!target.inv) { const y = {...local().yards};delete y[device];save({yards:y});return {pending:false}; }
    }
    const revoking = {...local().revoking,[device]:{inv:target.inv}};
    const y = Object.assign({}, local().yards); delete y[device];
    saveRevocations(revoking,y);
    await retryRevocations();
    return {pending:!!local().revoking?.[device]};
  }
  const isYard = (device) => !!(local().yards || {})[device];

  // an aiming code: 'EYESROAM1:T:<device uid>' (shown by a paired computer). It only selects a computer this
  // phone already paired with; it can't introduce a new one.
  function parseTarget(text) {
    const m = /^EYESROAM1:T:([A-Za-z0-9]{6,128})$/i.exec(String(text || '').trim());
    return m ? m[1] : null;
  }
  root.EyesRoam = {
    QR_PREFIX, parseCode, parseTarget, creatureId,
    isCode: (t) => { const s = String(t || '').trim().toUpperCase(); return (s.startsWith(QR_PREFIX) && (!!parseCode(t) || !!parseTarget(t))) || (s.startsWith(YARD_PREFIX) && !!parseYard(t)); },
    renewRemembered, renameYard, renameComputer, refreshYards, retryRevocations, YARD_PREFIX, parseYard, yardInspect, yardClaim, yardAwait, yardGrant, yards, yardRevoke, isYard,
    connect, parseRoomCode, roomSecret, roomSlots,
    yardCall: (method, path, body) => call(method, path, body, { timeout: 8000 }).then((r) => r.data),      // 5.5: desktop battles (eyes-yard-battle.js)
    me: () => session().then((u) => u.uid),
    inspect, pair, devices, unpair, presence, heartbeat,
    announce: async () => heartbeat(attempt()),                  // 7.0: tell the computer what this EYES understands, without a new launch
    where, reconcile, diagnostics, attempt, prepare, awaitReady, commitLaunch, cancel, recall,
    connection: () => ({lastSuccess, backyard:yardWarning}),
    cached: () => local(), now, look, phoneName,
    _offset: () => offset,
    _etagBlocked: () => false
  };
})(window);
