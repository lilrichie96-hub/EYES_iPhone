/* Eye Contact for EYES. Room names are derived locally from the private invite.
   Anonymous device credentials stay on this installation, outside Eye Passport. */
(function (root) {
  'use strict';
  const build=root.EyesBuild;if(!build)throw Error('EYES build configuration is missing; connection stopped safely.');
  const isolated=build.isolated===true;
  let origin='';
  if(isolated){
    const url=new URL(build.serviceOrigin);
    if((url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname))) || url.origin!==build.serviceOrigin || (location.protocol!=='file:'&&url.origin!==location.origin)) throw Error('Invalid isolated EYES service origin');
    origin=url.origin;
    root.EYES_SHARED_WORLD_CLOUD_READY=true;root.EYES_RESONANCE_CLOUD_READY=true;
    root.EYES_LIFE_CLOUD_READY=build.portableLife===true;
  }
  // Production feature gates: the release must be installed only after the matching rules are published.
  if(!isolated && build.sharedWorld===true){
    root.EYES_SHARED_WORLD_CLOUD_READY=true;root.EYES_RESONANCE_CLOUD_READY=true;
    root.EYES_LIFE_CLOUD_READY=build.portableLife===true;
  }
  const project = isolated ? origin+'/_eyes/db' : 'https://eyes-b0d38-default-rtdb.firebaseio.com';
  const apiKey = isolated ? 'demo-eyes-world' : 'AIzaSyAqtB_vn3lnqgZjhje1a7y-KwQX0jXAyLg';
  const credentialKey = isolated ? 'fray.firebase.auth.demo.v1' : 'fray.firebase.auth.v1';
  let identity = null, pendingAuth = null;
  const error = (message, status) => Object.assign(new Error(message), { status });

  async function request(url, options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal, cache: 'no-store' });
      if (!response.ok) {
        let detail = '';
        try { const body = await response.json(); detail = body.error?.message || body.error || ''; } catch (_) {}
        throw Object.assign(error('Eye Contact service returned ' + response.status + (detail ? ': ' + String(detail).slice(0, 80) : ''), response.status),
          { denied: response.status === 403 || /permission denied/i.test(String(detail)), limited: /TOO_MANY_ATTEMPTS|QUOTA_EXCEEDED/i.test(String(detail)) });
      }
      return await response.json();
    } catch (e) {
      if (e.status) throw e;
      throw Object.assign(error(e.name === 'AbortError' ? 'Sign-in request timed out' : 'Could not reach sign-in service', 0), {code:'offline', kind:e.name === 'AbortError' ? 'timeout' : 'network', phase:'authentication', onlineHint:navigator.onLine});
    } finally { clearTimeout(timeout); }
  }

  async function authenticate() {
    const saved = localStorage.getItem(credentialKey);
    const url = isolated ? origin+(saved ? '/_eyes/auth/refresh' : '/_eyes/auth/signup') : saved ? 'https://securetoken.googleapis.com/v1/token' :
      'https://identitytoolkit.googleapis.com/v1/accounts:signUp';
    const form = saved ? new URLSearchParams({ grant_type: 'refresh_token', refresh_token: saved }).toString() :
      JSON.stringify({ returnSecureToken: true });
    let data;
    try {
      data = await request(url + '?key=' + apiKey, { method:'POST',
        headers:{'Content-Type':saved ? 'application/x-www-form-urlencoded' : 'application/json'},body:form });
    } catch(e) {
      // 6.8.4: "too many attempts" is a wait, not a rejected sign-in; pairing keeps its place and tries again.
      if(e.limited) throw Object.assign(error('Sign-in is busy; trying again',0),{code:'offline',kind:'rate-limit',phase:'authentication',onlineHint:navigator.onLine});
      if(e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) {
        throw Object.assign(error('Saved device sign-in could not be renewed',e.status), {code:'denied',kind:'authentication',phase:'authentication'});
      }
      throw e;
    }
    const token = data.id_token || data.idToken, refresh = data.refresh_token || data.refreshToken;
    const uid = data.user_id || data.localId;
    if (!uid || !token || !refresh) throw error('Device sign-in failed', 401);
    localStorage.setItem(credentialKey, refresh);
    identity = { uid, token, until: Date.now() + Number(data.expires_in || data.expiresIn || 3600) * 1000 };
    return identity;
  }
  // A rejected access token may be refreshed without changing the device UID.
  // Never silently create a replacement anonymous account: doing so loses room ownership.
  function invalidateAccessToken(rejectedToken) {
    if (!rejectedToken || (identity && identity.token === rejectedToken)) identity = null;
  }
  function session() {
    if (identity && identity.until > Date.now() + 120000) return Promise.resolve(identity);
    if (!pendingAuth) pendingAuth = authenticate().finally(() => { pendingAuth = null; });
    return pendingAuth;
  }

  // 6.8.4: friendships must never starve pairing. A WebView allows six HTTP/1.1
  // connections to one host, and every live Eye Contact stream holds one for good. At most three friend rooms listen at once;
  // Eyes Party and Eye Exchange may add one each, so a request always has a connection. With more friends than that,
  // rooms take turns: a turn lasts 20 s (30 s for a friend you are actively in touch with, who goes before anyone who
  // hasn't already waited 30 s: nobody is shut out), and
  // the mailbox replays what was missed (receivers already deduplicate). Sending never waits for a turn. With three friends or fewer nothing changes.
  const turns = (() => {
    const MAX = 3, TURN_MS = 20000, BUSY_MS = 30000, PATIENCE_MS = 30000, SOON_MS = 5000, held = new Set(), waiting = [];
    let timer = 0;
    const busy = (x) => { try { return !!x.engaged(); } catch (e) { return false; } };
    function pump() {
      clearTimeout(timer); timer = 0;
      while (held.size < MAX && waiting.length) {
        const late = Date.now() - waiting[0].asked >= PATIENCE_MS, i = late ? 0 : Math.max(0, waiting.findIndex(busy)), w = waiting.splice(i, 1)[0];
        w.since = Date.now(); held.add(w); w.grant(true);
      }
      if (!waiting.length) return;
      const urgent = waiting.some(busy), now = Date.now();
      const spare = [...held].filter((h) => h.yield && now - h.since >= (busy(h) ? BUSY_MS : urgent ? SOON_MS : TURN_MS))
        .sort((a, b) => busy(a) - busy(b) || a.since - b.since)[0];
      if (spare) { const y = spare.yield; spare.yield = null; y(); }
      timer = setTimeout(pump, 1000);
    }
    return {
      pump,
      // resolves to a turn, or null when the room stopped listening while it waited
      take(signal, engaged) {
        return new Promise((resolve) => {
          const turn = { engaged: engaged || (() => false), asked: Date.now(), since: 0, yield: null, grant: null };
          const abort = () => { const i = waiting.indexOf(turn); if (i >= 0) { waiting.splice(i, 1); resolve(null); } };
          turn.grant = () => { signal.removeEventListener('abort', abort); resolve(turn); };
          if (signal.aborted) return resolve(null);
          signal.addEventListener('abort', abort, { once: true });
          waiting.push(turn); pump();
        });
      },
      release(turn) { if (held.delete(turn)) pump(); },
      state: () => ({ listening: held.size, waiting: waiting.length })
    };
  })();

  function channel(room, joined) {
    if (!/^haven_link_[0-9a-f]{44}$/.test(room)) throw Error('Invalid Eye Contact room');
    const side = joined ? 'guest' : 'host', other = joined ? 'host' : 'guest';
    const base = project + '/eyeContactV1/' + room + '/';
    let claimed = null, claiming = null;
    const endpoint = (path, user) => base + path + '.json?auth=' + encodeURIComponent(user.token);
    const put = (path, user, value) => request(endpoint(path, user), { method: 'PUT', body: JSON.stringify(value) });
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    async function writeWithRecovery(path, value, suppliedUser) {
      let user = suppliedUser;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { await put(path, user, value); return user; }
        catch (e) {
          // 6.8.4: Firebase answers 401 for a RULES denial too. That says nothing about this phone's sign-in, which
          // computer pairing shares: discarding it here made one unreachable friend room keep signing pairing out.
          if (e.status === 401 && !e.denied && attempt === 0) {
            invalidateAccessToken(user.token);
            user = await session();
            continue;
          }
          // 403 means a rules/ownership problem, not a connectivity problem.
          if (e.status === 403 || (e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429)) throw e;
          if (attempt === 2 || navigator.onLine === false) throw e;
          await delay(350 * (attempt + 1));
        }
      }
      return user;
    }
    async function ready() {
      const user = await session();
      if (claimed !== user.uid) {
        if (!claiming) claiming = writeWithRecovery(side, user.uid, user).then((current) => { claimed = current.uid; }).finally(() => { claiming = null; });
        await claiming;
      }
      return user;
    }
    async function publish(payload, nonce) {
      const user = await ready();
      // Each sender owns a bounded mailbox. Include the nonce in every record:
      // the existing receiver deduplicates the initial snapshot on each reconnect.
      const key = 'fray.firebase.slot.' + room + '.' + side;
      const slot = (Number(localStorage.getItem(key) || 0) + 1) % 64;
      localStorage.setItem(key, String(slot));
      await writeWithRecovery('mail/' + side + '/' + slot, { id: nonce, body: payload, at: { '.sv': 'timestamp' } }, user);
    }
    // resolves 'turn' when it made room for another friend's stream (see turns above); the caller just listens again
    async function listen(signal, onReady, onMessage, engaged) {
      await ready();
      if (signal.aborted) return;
      const turn = await turns.take(signal, engaged);
      if (!turn) return;
      try {
      const user = await ready();
      if (signal.aborted) return;
      return await new Promise((resolve, reject) => {
        const source = new EventSource(endpoint('mail/' + other, user));
        let chain = Promise.resolve(), closed = false;
        const renewal = setTimeout(() => finish(), Math.max(1000, user.until - Date.now() - 110000));
        turn.yield = () => finish(null, 'turn');
        function finish(problem, why) {
          if (closed) return;
          closed = true; source.close(); clearTimeout(renewal); signal.removeEventListener('abort', stop);
          if (problem) reject(problem); else resolve(why);
        }
        const stop = () => finish();
        signal.addEventListener('abort', stop, { once: true });
        source.onerror = () => finish(error('Connection interrupted', 0));
        source.addEventListener('cancel', () => finish(error('Room access denied', 403)));
        source.addEventListener('auth_revoked', () => { invalidateAccessToken(user.token); finish(error('Device sign-in expired', 401)); });
        function receive(event) {
          chain = chain.then(async () => {
            if (closed) return;
            const frame = JSON.parse(event.data);
            const records = frame.path === '/' ? Object.values(frame.data || {}) : [frame.data];
            for (const entry of records.filter(Boolean).sort((a, b) => a.at - b.at)) {
              if (closed) return;
              if (typeof entry.body === 'string' && typeof entry.id === 'string') await onMessage(entry.id, entry.body);
            }
            if (!closed) onReady();
          }).catch(finish);
        }
        source.addEventListener('put', receive);
        source.addEventListener('patch', receive);
      });
      } finally { turn.yield = null; turns.release(turn); }
    }
    return { publish, listen, ready };
  }
  // 4.9 Eye Exchange uses the same project and the same anonymous device session
  root.EyesFirebase = { channel, session, project, invalidateAccessToken, turns };
})(window);
