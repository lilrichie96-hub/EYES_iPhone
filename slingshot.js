/* EYES 5.1 · Slingshot (Free Roam). A utility ability: pull the Eye back in a slingshot and let go, and he
   flies to a paired computer and lives there for a while; call him back and he comes home.

   Everything is the real creature: the launcher paints him with his own DNA and skin (eye-render.js); this
   file only shapes his pose (dx, dy, squash/stretch, tilt, pupil, glow, lids) and paints the slingshot, the
   elastic, the trail and the empty socket into the Eye's canvas. No new art.

   States (central machine in ability-wheel.js):
     SLING_OPEN -> SLING_PULL -> SLING_HOLD -> SLING_FIRE -> AWAY -> RECALL -> ARRIVE -> IDLE
     SLING_PULL -> SLING_OPEN (short pull / cancel)      SLING_HOLD -> SLING_REBOUND -> SLING_OPEN (no answer)
     SLING_OPEN <-> PAIRING      SLING_OPEN | PAIRING -> SLING_CLOSING -> IDLE      AWAY is also claimable at boot.
   Promises kept: he disappears only after the computer said ready AND the server committed the move; a
   failure rebounds him with a clear retry; nothing blocks input for long (every wait is bounded); reduced
   motion and buttons do everything gestures do. The camera is never opened here: "Aim with camera" hands
   over to Vision, whose own lifecycle starts and stops it. */
'use strict';
(function (root) {
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const easeIn = (x) => Math.pow(clamp(x), 3);
  const ms = () => performance.now();
  const R = () => root.EyesRoam;
  const ICON = 'M7 21v-6.5M7 14.5 3.6 6.2M7 14.5l3.4-8.3M3.6 6.2c3 2.4 5.6 2.6 8.4 2.2M10.4 6.2c2.2.9 4.4.8 6.2-.6M16.6 5.6a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0M18.5 9.6l-1 2.2M20.6 10l.4 2.4';
  const STATES = {
    SLING_OPEN: ['SLING_PULL', 'SLING_HOLD', 'PAIRING', 'SLING_CLOSING'],
    SLING_PULL: ['SLING_OPEN', 'SLING_HOLD', 'SLING_CLOSING'],
    SLING_HOLD: ['SLING_FIRE', 'SLING_REBOUND', 'AWAY'],
    SLING_FIRE: ['AWAY'],
    SLING_REBOUND: ['SLING_OPEN', 'SLING_CLOSING'],
    PAIRING: ['SLING_OPEN', 'SLING_CLOSING'],
    AWAY: ['RECALL', 'ARRIVE'],
    RECALL: ['AWAY', 'ARRIVE'],
    ARRIVE: [],
    SLING_CLOSING: []
  };
  const nativeV = () => root.EyesVisionNative || null;
  // haptics only where EYES' Android bridge is present (same rule as Vision); never on iPhone
  const buzz = (p) => { if (!nativeV() || S.gentleHaptics) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };

  // ---------------------------------------------------------------- state
  const S = {
    epoch:0, directorySeq:0, presenceSeq:0, messageSeq:0, warning:null, recoveryTimer:0, reconnectTries:0, uncertain:false, bootError:null, bootTimer:0, bootTries:0,
    api: null, state: 'IDLE', at: 0, el: null, g: null,
    target: null, devices: {}, presence: {}, P: null, readyP: null, ready: '', abort: null,
    pull: null, aim: { x: 0, y: -1 }, tension: 0, ticks: 0,
    fire: null, rebound: null, arrive: null, pulses: [], trail: [], note: '', away: null,
    pollTimer: 0, recallTimer: 0, pollSeq: 0, unreachable: false, layoutKey: '', layoutSeen: '', layoutAt: 0, layoutDue: true, musicAt: -1e9, report: '', waitUntil: 0, pairInfo: null, pairAbort: null, gentleHaptics: false,
    stats: { opened: 0, launched: 0, rebounds: 0, recalls: 0, arrivals: 0, cancels: 0 }
  };
  // a small spring body for his pose
  const B = { dx: 0, dy: 0, vdx: 0, vdy: 0, sq: 0, vsq: 0, tilt: 0, vt: 0, scale: 1, vs: 0, pupil: 1, glow: 1, lid: 0, gx: 0, gy: 0, tdx: 0, tdy: 0, ttilt: 0, tscale: 1, tpupil: 1, tglow: 1, tlid: 0, tgx: 0, tgy: 0, stretch: 0, stretchA: 0 };
  function resetBody() { Object.assign(B, { dx: 0, dy: 0, vdx: 0, vdy: 0, sq: 0, vsq: 0, tilt: 0, vt: 0, scale: 1, vs: 0, pupil: 1, glow: 1, lid: 0, gx: 0, gy: 0, tdx: 0, tdy: 0, ttilt: 0, tscale: 1, tpupil: 1, tglow: 1, tlid: 0, tgx: 0, tgy: 0, stretch: 0, stretchA: 0 }); }
  let lastStep = 0;
  function stepBody(dt) {
    const k = S.gentle ? 90 : 170, d = S.gentle ? 16 : 19;
    const spr = (x, v, to, kk = k, dd = d) => { v += (-kk * (x - to) - dd * v) * dt; return [x + v * dt, v]; };
    if (!S.pull && !S.fire && !S.arrive) {
      [B.dx, B.vdx] = spr(B.dx, B.vdx, B.tdx);
      [B.dy, B.vdy] = spr(B.dy, B.vdy, B.tdy);
    }
    [B.sq, B.vsq] = spr(B.sq, B.vsq, 0, 260, 12);
    [B.tilt, B.vt] = spr(B.tilt, B.vt, B.ttilt, 120, 14);
    if (!S.fire && !S.arrive) [B.scale, B.vs] = spr(B.scale, B.vs, B.tscale, 200, 18);
    const f = clamp(dt * 8);
    B.pupil = mix(B.pupil, B.tpupil, f); B.glow = mix(B.glow, B.tglow, f); B.lid = mix(B.lid, B.tlid, f);
    B.gx = mix(B.gx, B.tgx, clamp(dt * 10)); B.gy = mix(B.gy, B.tgy, clamp(dt * 10));
  }
  const host = () => (S.api ? S.api.host() : (root.Haven && Haven.abilityHost ? Haven.abilityHost() : null));
  const motion = () => { const h = host(); return h ? h.motion() : true; };
  const gentle = () => { const h = host(); return h ? h.gentle() : false; };
  const redraw = () => { if (S.api) S.api.redraw(); };
  const say = (text, sticky) => {
    S.messageSeq++; S.warning = null;
    const l = S.el && S.el.querySelector('.sl-line');
    if (!l) return;
    l.textContent = text || '';
    l.classList.toggle('show', !!text);
    clearTimeout(say.t);
    if (text && !sticky) say.t = setTimeout(() => l.classList.remove('show'), 4200);
  };
  const go = (to, why) => {
    if (!S.api || !S.api.go(to, why)) return false;
    S.state = to; S.at = ms();
    if (S.el) S.el.dataset.state = to;
    syncDom();
    redraw();
    return true;
  };
  const feel = (kind, data) => { try { if (root.EyesFeel) EyesFeel.report(kind, data); } catch (e) {} };

  // ---------------------------------------------------------------- DOM (touch layer + accessible controls)
  function connectionText(e, service = 'EYES') {
    if (e?.code === 'uncertain') return 'Checking the interrupted transfer. Reconnecting…';
    if (e?.code === 'storage') return e.message;
    if (e?.kind === 'authentication') return 'Your saved sign-in could not be renewed. Try again; your Eye and pairing are preserved.';
    if (e?.code === 'denied') return service + ' access was denied. Your pairing has not been changed.';
    if (e?.code === 'conditional') return 'A safe connection could not be established. No move was made.';
    if (e?.code === 'identity') return e.message;
    if (e?.kind === 'timeout') return service + ' connection timed out. Reconnecting…';
    return 'Could not reach ' + service + '. Reconnecting…';
  }
  function warnConnection(scope,e,revision) {
    if (revision !== undefined && revision !== S.messageSeq) return;
    say(connectionText(e,scope === 'backyard' ? 'Shared Backyard' : 'EYES'),true);
    S.warning = {scope,revision:S.messageSeq};
  }
  function clearConnection(scope) {
    if (S.warning?.scope === scope && S.warning.revision === S.messageSeq) say('',false);
  }
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'text') e.textContent = v; else if (k === 'hidden') e.hidden = !!v; else e.setAttribute(k, v);
    }
    for (const c of kids) if (c) e.append(c);
    return e;
  }
  function build() {
    if (S.el) return S.el;
    const root_ = el('div', { id: 'eyesSling', class: 'sl', role: 'dialog', 'aria-label': 'Slingshot' });
    root_.innerHTML = `
      <div class="sl-top"><span></span><button type="button" class="sl-icon sl-close" aria-label="Close Slingshot"><span aria-hidden="true">×</span></button></div>
      <p class="sl-line" role="status" aria-live="polite"></p>
      <div class="sl-catch" aria-hidden="true"></div>
      <div class="sl-card sl-main">
        <p class="sl-eyebrow">Slingshot</p>
        <div class="sl-targets" role="radiogroup" aria-label="Send him to"></div>
        <p class="sl-hint">Pull him back and let go.</p>
        <div class="sl-actions">
          <button type="button" class="sl-btn primary sl-launch">Launch</button>
          <button type="button" class="sl-btn sl-aim">Aim with camera</button>
        </div>
        <div class="sl-links"><button type="button" class="sl-link sl-pairbtn">Connect to computer</button><button type="button" class="sl-link sl-details-main">Connection details</button></div>
        <div class="sl-diagnostics" hidden>
          <p class="sl-report-summary" role="status"></p>
          <textarea class="sl-report-main" aria-label="Connection diagnostic report" readonly></textarea>
          <button type="button" class="sl-link sl-copy-report">Copy report</button>
        </div>
      </div>
      <div class="sl-card sl-pair" hidden>
        <p class="sl-eyebrow">Pair a computer</p>
        <div class="sl-pair-body"></div>
        <div class="sl-actions sl-pair-actions"></div>
      </div>
      <div class="sl-away" hidden>
        <div class="sl-away-cap"><p class="sl-away-where"></p><p class="sl-away-note"></p></div>
        <button type="button" class="sl-btn primary sl-recall">Call him home</button>
        <button type="button" class="sl-link sl-journal">His journal</button>
        <button type="button" class="sl-link sl-details">Connection details</button>
        <button type="button" class="sl-socket" aria-label="Call him home"></button>
      </div>
      <div class="sl-info" role="group" aria-label="Connection details" hidden>
        <p class="sl-eyebrow">Connection details</p>
        <p class="sl-info-summary" role="status"></p>
        <div class="sl-info-actions"><button type="button" class="sl-link sl-info-copy">Copy report</button><button type="button" class="sl-link sl-info-close">Close</button></div>
      </div>`;
    document.body.appendChild(root_);
    S.el = root_;
    root_.querySelector('.sl-close').addEventListener('click', (e) => { e.stopPropagation(); close('button'); });
    root_.querySelector('.sl-launch').addEventListener('click', (e) => { e.stopPropagation(); buttonLaunch(); });
    root_.querySelector('.sl-aim').addEventListener('click', (e) => { e.stopPropagation(); aimWithCamera(); });
    root_.querySelector('.sl-pairbtn').addEventListener('click', (e) => { e.stopPropagation(); openPairing(); });
    root_.querySelector('.sl-recall').addEventListener('click', (e) => { e.stopPropagation(); recall(); });
    root_.querySelector('.sl-socket').addEventListener('click', (e) => { e.stopPropagation(); recall(); });
    root_.querySelector('.sl-journal').addEventListener('click', (e) => { e.stopPropagation(); if (root.EyesJournal) EyesJournal.open('lately'); });   // 5.3
    root_.querySelector('.sl-details-main').addEventListener('click',async()=>{
      const panel=root_.querySelector('.sl-diagnostics'),area=root_.querySelector('.sl-report-main');
      const report={ui:{state:S.state,note:S.note,bootError:S.bootError ? {code:S.bootError.code,kind:S.bootError.kind,phase:S.bootError.phase,status:S.bootError.status} : null},...await R().diagnostics()};
      const last=report.trace?.at(-1);
      root_.querySelector('.sl-report-summary').textContent=last ? `Last request: ${last.operation || 'unknown'} · ${last.kind || last.response || 'response'}${last.status ? ' · HTTP '+last.status : ''}` : 'No request recorded yet.';
      area.value=JSON.stringify(report,null,2);panel.hidden=false;area.scrollTop=0;
    });
    root_.querySelector('.sl-copy-report').addEventListener('click',async()=>{
      const area=root_.querySelector('.sl-report-main'),button=root_.querySelector('.sl-copy-report');
      try {await navigator.clipboard.writeText(area.value);button.textContent='Copied';}
      catch (_) {area.focus();area.select();button.textContent=document.execCommand?.('copy') ? 'Copied' : 'Select and copy the report';}
    });
    root_.querySelector('.sl-details').addEventListener('click', (e) => { e.stopPropagation(); if (closeInfo()) return; openInfo(); });
    root_.querySelector('.sl-info-close').addEventListener('click', (e) => { e.stopPropagation(); closeInfo(); });
    root_.querySelector('.sl-info-copy').addEventListener('click', (e) => { e.stopPropagation(); copyReport(e.currentTarget); });
    const c = root_.querySelector('.sl-catch');
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', cancelPull);
    c.addEventListener('lostpointercapture', (e) => { if (S.pull && S.pull.id === e.pointerId) up(e); });
    requestAnimationFrame(() => root_.classList.add('sl-in'));
    return root_;
  }
  // 6.8.4: the away view's own small panel. It used to be a raw, auto-selected textarea that landed on the dock and
  // could not be put away. The summary is for reading; the full report is only ever copied.
  async function openInfo() {
    const box = S.el.querySelector('.sl-info'), epoch = S.epoch;
    setText(box.querySelector('.sl-info-summary'), 'Checking…');
    box.hidden = false;
    const report = { ui: { state: S.state, note: S.note }, ...await R().diagnostics() };
    if (epoch !== S.epoch || !S.el) return;
    S.report = JSON.stringify(report, null, 2);
    const last = report.trace?.at(-1), L = { home: 'At home', departing: 'Leaving', exploring: 'Exploring', returning: 'Coming home', reconnecting: 'Reconnecting' };
    setText(box.querySelector('.sl-info-summary'), (L[phase()] || '') + (last ? ` · last check: ${last.operation || 'connection'} · ${last.result || last.kind || last.response || 'ok'}${last.status ? ' · HTTP ' + last.status : ''}`.replace(/_/g, ' ') : ''));
  }
  function closeInfo() {
    const box = S.el && S.el.querySelector('.sl-info');
    if (!box || box.hidden) return false;
    box.hidden = true; setText(box.querySelector('.sl-info-copy'), 'Copy report');
    return true;
  }
  async function copyReport(button) {
    let ok = false;
    try { await navigator.clipboard.writeText(S.report); ok = true; }
    catch (_) {                                        // an off-screen field, gone again at once
      const t = el('textarea', { readonly: '', 'aria-hidden': 'true' });
      t.value = S.report; t.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
      document.body.append(t); t.select();
      try { ok = !!document.execCommand('copy'); } catch (e) {}
      t.remove();
    }
    setText(button, ok ? 'Copied' : 'Could not copy');
  }
  const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  // 6.8.4: where he is, in one word. The machine's own states (STATES above) stay the only thing that moves.
  //   home -> departing -> exploring <-> reconnecting -> returning -> home
  function phase() {
    const st = S.state;
    if (st === 'SLING_HOLD' || st === 'SLING_FIRE') return 'departing';
    if (st === 'AWAY') return S.uncertain || S.unreachable ? 'reconnecting' : 'exploring';
    if (st === 'RECALL' || st === 'ARRIVE') return 'returning';
    return 'home';
  }
  // Idempotent: called with the same facts it changes nothing, so a heartbeat can't disturb the screen.
  function syncDom() {
    const e = S.el;
    if (!e) return;
    const st = S.state, away = st === 'AWAY' || st === 'RECALL';
    S.layoutDue = true;                                // re-checked on the next painted frame; moved only if it must
    const D = document.documentElement.dataset;
    if (away) { if (D.eyeAway !== '1') D.eyeAway = '1'; } else { delete D.eyeAway; closeInfo(); }
    if (e.dataset.phase !== phase()) e.dataset.phase = phase();
    e.classList.toggle('sl-away-mode', away || st === 'ARRIVE');
    e.querySelector('.sl-main').hidden = !(st === 'SLING_OPEN' || st === 'SLING_PULL' || st === 'SLING_HOLD' || st === 'SLING_REBOUND');
    e.querySelector('.sl-pair').hidden = st !== 'PAIRING';
    e.querySelector('.sl-away').hidden = !away;
    e.querySelector('.sl-top').hidden = away || st === 'ARRIVE' || st === 'SLING_FIRE';
    e.querySelector('.sl-catch').style.pointerEvents = st === 'SLING_OPEN' || st === 'SLING_PULL' ? 'auto' : 'none';
    const busy = st === 'SLING_HOLD' || st === 'SLING_FIRE' || st === 'SLING_REBOUND';
    e.querySelectorAll('.sl-main button').forEach((b) => { b.disabled = busy; });
    const launch = e.querySelector('.sl-launch');
    launch.disabled = busy || !S.target;
    const rb = e.querySelector('.sl-recall');
    rb.disabled = st === 'RECALL';
    setText(rb, st === 'RECALL' ? 'Calling him home…' : 'Call him home');
    if (away) {
      const name = (S.away && S.away.name) || 'your computer';
      const yard = S.away && R() && R().isYard && R().isYard(S.away.device);          // 5.5: a friend's computer
      const where = S.uncertain ? 'Checking his location…' : (yard ? 'Visiting ' : 'Exploring ') + name;
      const w = e.querySelector('.sl-away-where'), n = e.querySelector('.sl-away-note');
      setText(w, where); if (w.title !== where) w.title = where;
      setText(n, S.note || ''); if (n.title !== (S.note || '')) n.title = S.note || '';
    }
  }
  function renderTargets() {
    const box = S.el && S.el.querySelector('.sl-targets');
    if (!box) return;
    box.replaceChildren();
    const ids = Object.keys(S.devices);
    if (!ids.length) {
      box.append(el('p', { class: 'sl-empty', text: 'Open EYES on a computer and scan the code in its Room.' }));
      S.target = null;
    }
    if (S.target && !S.devices[S.target]) S.target = null;
    if (!S.target && ids.length) S.target = (R().cached().last && S.devices[R().cached().last]) ? R().cached().last : ids[0];
    for (const id of ids) {
      const p = S.presence[id];
      const fresh = p?.confidence === 'confirmed' && Date.now()-p.checkedAt < 150000;
      const state = id === S.target && S.ready === 'ready' ? 'ready' : fresh ? (p.online ? 'online' : 'offline') : p?.confidence === 'unknown' ? 'unknown' : 'checking';
      const yard = !!S.devices[id].yard;          // 5.5: a temporary Shared Backyard, never one of your own computers
      const until = yard ? new Date(Date.now() + Math.max(0, S.devices[id].exp - R().now())).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const chip = el('button', { type: 'button', class: 'sl-chip' + (id === S.target ? ' on' : '') + (yard ? ' sl-chip-yard' : ''), role: 'radio', 'aria-checked': String(id === S.target), 'data-state': state,
        'aria-label': S.devices[id].name + (yard ? S.devices[id].remembered ? ', remembered' : ', until ' + until : '') },
        el('span', { class: 'sl-dot', 'aria-hidden': 'true' }), el('span', { class: 'sl-chip-name', text: S.devices[id].name }),
        yard ? el('span', { class: 'sl-chip-tag', text: S.devices[id].remembered ? 'remembered' : 'until ' + until }) : '',
        el('span', { class: 'sl-chip-state', text: { ready: 'ready', online: 'awake', offline: 'not running', unknown:'could not check', checking: '…' }[state] }));
      chip.addEventListener('click', (ev) => { ev.stopPropagation(); select(id); });
      box.append(chip);
    }
    syncDom();
  }
  function select(id) {
    if (S.state !== 'SLING_OPEN' || !S.devices[id]) return;
    if (S.target !== id) dropPrepared();
    S.target = id;
    S.ready = '';
    renderTargets();
    lockOn();
  }

  // ---------------------------------------------------------------- open / close
  function activate(api, opts) {
    S.epoch++; S.reconnectTries=0;
    S.api = api;
    S.gentle = gentle();
    S.stats.opened++;
    resetBody();
    build();
    S.el.classList.toggle('sl-gentle', S.gentle);
    const away = R() && R().cached().away;
    if (away) {           // opened from the wheel while the record says he is away (shouldn't happen): show away
      enterAway({ device: away.device, name: deviceName(away.device) }, 'open');
      return;
    }
    go('SLING_OPEN', 'open');
    S.devices = withYards((R() && R().cached().devices) || {});
    renderTargets();
    // he settles back into the pouch: a little lower, attentive, looking up the way he'd fly
    B.tdy = 0; B.tpupil = 1.08; B.tgx = 0; B.tgy = -0.55; B.sq = -0.06;
    say(Object.keys(S.devices).length ? 'Pick where he goes, then pull him back.' : 'Pair a computer first.', false);
    if(S.bootError) warnConnection('custody',S.bootError);
    refreshDevices();
    if (opts && opts.code) setTimeout(() => handleCode(opts.code), 60);
  }
  async function refreshDevices() {
    const epoch=S.epoch, seq=++S.directorySeq, revision=S.messageSeq;
    try {
      const devices=await R().devices(true);
      if(epoch!==S.epoch || seq!==S.directorySeq || S.state!=='SLING_OPEN') return;
      S.devices=withYards(devices); clearConnection('directory');
      const optional=R().connection?.().backyard;
      if(optional) { if(!S.warning) warnConnection('backyard',optional); } else clearConnection('backyard');
      renderTargets(); const checked=await lockOn();
      if(!optional && checked) {
        S.reconnectTries=0; clearTimeout(S.recoveryTimer);
        S.recoveryTimer=setTimeout(()=>{if(!document.hidden && S.state==='SLING_OPEN')refreshDevices();},45000);
      }
      else if(optional && checked) retryMetadata();
    } catch(e) {
      if(epoch!==S.epoch || seq!==S.directorySeq || S.state!=='SLING_OPEN') return;
      warnConnection('directory',e,revision); retryMetadata();
    }
  }
  async function lockOn() {
    const id=S.target, epoch=S.epoch, seq=++S.presenceSeq, revision=S.messageSeq;
    if(!id) return;
    try {
      const p=await R().presence(id);
      if(epoch!==S.epoch || seq!==S.presenceSeq || S.target!==id || S.state!=='SLING_OPEN') return;
      S.presence[id]={...p,checkedAt:Date.now(),confidence:'confirmed'};
      clearConnection('presence'); clearConnection('directory'); renderTargets();
      if(p.online) {S.lock=ms();B.tpupil=0.92;buzz(6);redraw();}
      return true;
    } catch(e) {
      if(epoch!==S.epoch || seq!==S.presenceSeq || S.target!==id || S.state!=='SLING_OPEN') return;
      S.presence[id]={confidence:'unknown',checkedAt:Date.now()}; renderTargets();
      warnConnection('presence',e,revision); retryMetadata();
    }
  }
  function retryMetadata() {
    if(S.reconnectTries>=4 || document.hidden || S.state!=='SLING_OPEN') return;
    clearTimeout(S.recoveryTimer);
    S.recoveryTimer=setTimeout(()=>refreshDevices(),Math.min(15000,1000*Math.pow(3,S.reconnectTries++)));
  }
  function resume() {
    if(document.hidden) return;
    if(S.state==='AWAY') {schedulePoll(100);return;}
    if(S.state==='IDLE') {S.bootTries=0;clearTimeout(S.bootTimer);boot();return;}
    if(S.state!=='SLING_OPEN') return;
    S.reconnectTries=0; clearTimeout(S.recoveryTimer);
    S.recoveryTimer=setTimeout(()=>{if(S.state==='SLING_OPEN')refreshDevices();},200);
  }
  // 5.5: your own computers, then the Shared Backyards you may currently visit (temporary, marked as such)
  function withYards(devs) {
    const out = Object.assign({}, devs);
    try { for (const [id, y] of Object.entries(R().yards ? R().yards() : {})) if (!out[id]) out[id] = { name: y.name, yard: true, exp: y.exp, remembered:y.remembered }; } catch (e) {}
    return out;
  }
  function deviceName(id) {
    const y = R() && R().yards ? R().yards()[id] : null;
    if (y) return y.name;
    const d = (S.devices[id]) || ((R() && R().cached().devices) || {})[id];
    return d ? d.name : 'your computer';
  }
  function close(reason) {
    if (!S.api || !['SLING_OPEN', 'PAIRING', 'SLING_REBOUND', 'SLING_PULL'].includes(S.state)) return false;
    dropPrepared();
    if (S.pairAbort) S.pairAbort.abort();
    S.pull = null;
    if (!go('SLING_CLOSING', reason)) return false;
    S.el && S.el.classList.remove('sl-in');
    B.tdy = 0; B.tgx = 0; B.tgy = 0; B.tpupil = 1;
    const api = S.api;
    setTimeout(() => { teardown(); api.done(reason || 'closed'); }, S.gentle ? 340 : 240);
    return true;
  }
  function teardown() {
    S.epoch++; clearTimeout(S.recoveryTimer);
    clearTimeout(S.pollTimer); clearTimeout(S.recallTimer);
    S.pollSeq++; S.unreachable = false; S.layoutKey = ''; S.report = '';
    delete document.documentElement.dataset.eyeAway;
    if (S.el) { S.el.remove(); S.el = null; }
    S.pull = null; S.fire = null; S.arrive = null; S.rebound = null; S.pulses = []; S.trail = [];
    S.state = 'IDLE';
    S.api = null;
  }

  // ---------------------------------------------------------------- pulling
  function home(g) { return { x: g.w * 0.5, y: g.h * 0.49 }; }
  function down(e) {
    if (S.state !== 'SLING_OPEN' || !S.g) return;
    const g = S.g, d = Math.hypot(e.clientX - g.cx, e.clientY - g.cy);
    if (d > g.size * 1.35) return;
    if (!S.target) { say(Object.keys(S.devices).length ? 'Choose a computer first.' : 'Pair a computer first.'); return; }
    e.preventDefault();
    try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
    S.pull = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ox: B.dx, oy: B.dy, started: false, t: ms() };
    S.ticks = 0;
    go('SLING_PULL', 'touch');
  }
  function move(e) {
    const P = S.pull;
    if (!P || P.id !== e.pointerId || !S.g) return;
    const g = S.g, max = g.size * 2.1;
    let dx = e.clientX - P.x0 + P.ox, dy = e.clientY - P.y0 + P.oy;
    const len = Math.hypot(dx, dy);
    // elastic: resistance grows with the stretch
    const soft = len > 0 ? max * (1 - Math.exp(-len / max)) / len : 0;
    dx *= soft; dy *= soft;
    B.dx = dx; B.dy = dy;
    const L = Math.hypot(dx, dy);
    S.tension = clamp(L / max);
    if (L > 3) S.aim = { x: -dx / L, y: -dy / L };
    if (!P.started && L > 12) { P.started = true; prepare(); }
    // ticks of tension as it tightens (Android haptics only)
    const tick = Math.floor(S.tension * 3.2);
    if (tick > S.ticks) { S.ticks = tick; buzz(tick >= 3 ? 14 : 7); }
    redraw();
  }
  function up(e) {
    const P = S.pull;
    if (!P || (e && P.id !== e.pointerId)) return;
    S.pull = null;
    if (S.tension < 0.42 || !S.target) return cancelPull();
    release();
  }
  function cancelPull() {
    S.pull = null;
    S.tension = 0;
    B.tdx = 0; B.tdy = 0;
    B.sq = 0.12;                   // a small boing back into place
    S.stats.cancels++;
    dropPrepared();
    if (S.state === 'SLING_PULL') go('SLING_OPEN', 'short-pull');
    say('Pull further to launch him.');
  }
  function prepare() {
    if (S.readyP || !S.target) return;
    const device = S.target, abort = new AbortController();
    S.abort = abort;
    const ctx=R().attempt(abort.signal); S.attempt=ctx;
    S.ready = 'asking';
    S.readyP = (async () => {
      const P = await R().prepare(device,ctx);
      if (abort.signal.aborted) { R().cancel(P); return { ok: false, why: 'cancelled' }; }
      S.P = P;
      const r = await R().awaitReady(P, 9500, abort.signal,ctx);
      if(abort.signal.aborted) return {ok:false,why:'cancelled',P};
      if (r === 'ready') { S.ready = 'ready'; if (S.state === 'SLING_PULL' || S.state === 'SLING_OPEN') { renderTargets(); buzz(10); } return { ok: true, P }; }
      return { ok: false, why: r, P };
    })().catch((e) => ({ ok: false, why: e.code || 'error', error: e, P:S.P }));
  }
  function dropPrepared() {
    if (S.abort) S.abort.abort();
    if (S.P) R().cancel(S.P);
    S.readyP = null; S.P = null; S.abort = null; S.attempt=null; S.ready = '';
  }
  function buttonLaunch() {
    if (S.state !== 'SLING_OPEN' || !S.target) return;
    prepare();
    if (!motion()) { S.tension = 1; S.aim = { x: 0, y: -1 }; return release(); }
    // the same gesture, played for you: draw back over half a second, then let go
    go('SLING_PULL', 'button');
    const t0 = ms(), g = S.g, max = g ? g.size * 2.1 : 160;
    S.aim = { x: 0, y: -1 };
    const step = () => {
      if (S.state !== 'SLING_PULL') return;
      const u = clamp((ms() - t0) / (S.gentle ? 700 : 480));
      B.dx = 0; B.dy = easeOut(u) * max * 0.78;
      S.tension = easeOut(u) * 0.78 / 0.63 > 1 ? 1 : easeOut(u);
      redraw();
      if (u < 1) requestAnimationFrame(step); else release();
    };
    requestAnimationFrame(step);
  }

  // ---------------------------------------------------------------- release -> hold -> fire | rebound
  async function release() {
    if (!go('SLING_HOLD', 'release')) return;
    prepare();
    S.hold = { t: ms(), x: B.dx, y: B.dy };
    say('Waiting for ' + deviceName(S.target) + '…', true);
    feel('slingshot', { phase: 'release' });
    const started = ms();
    let res = await S.readyP; // one deadline spans preparation, publication, ACK and commit
    if (S.state !== 'SLING_HOLD') return;
    if (res.ok) {
      try {
        await R().commitLaunch(res.P,S.attempt);
      } catch (e) {
        res = { ok: false, why:e.code || 'error', P:res.P, error:e };
      }
    }
    // let the compress beat finish so a fast answer still reads as a launch
    const wait = Math.max(0, (S.gentle ? 220 : 150) - (ms() - started));
    if (wait) await new Promise((r) => setTimeout(r, wait));
    if (S.state !== 'SLING_HOLD') return;
    if (res.ok) fire(res.P);
    else if(res.why==='uncertain' || R().cached().pending?.stage==='commit' || R().cached().away) {
      const known=R().cached().away, device=known?.device || res.P?.device || S.target;
      S.uncertain=!known; S.note=S.uncertain ? connectionText(res.error) : '';
      enterAway({device,name:deviceName(device)},'reconcile');
      schedulePoll(500);
    } else rebound(res.why,res.P,res.error);
  }
  function fire(P) {
    const g = S.g;
    S.readyP = null; S.P = null; S.abort = null;
    S.stats.launched++;
    S.away = { device: P.device, name: deviceName(P.device), at: Date.now() };
    go('SLING_FIRE', 'committed');
    buzz([10, 30, 22]);
    feel('slingshot', { phase: 'fire' });
    const dist = g ? Math.hypot(g.w, g.h) * 0.75 : 900;
    S.fire = { t: ms(), x0: B.dx, y0: B.dy, dist, dur: motion() ? (S.gentle ? 560 : 420) : 260 };
    say('', false);
  }
  function rebound(why, P, error) {
    if(S.abort) S.abort.abort();
    S.stats.rebounds++;
    R().cancel(P).catch(()=>{});
    S.readyP = null; S.P = null; S.abort = null; S.attempt=null; S.ready = '';
    go('SLING_REBOUND', why);
    S.rebound = { t: ms(), x0: B.dx, y0: B.dy };
    buzz([18, 40, 18]);
    const name = deviceName(S.target);
    const msg = {
      'nack:paused': name + ' has EYES paused. Resume it there, then try again.',
      'nack:fullscreen': name + ' is in a full-screen app. Try again when it’s back on the desktop.',
      'nack:hidden': name + ' has him hidden. Show him there, then try again.',
      'nack:full': 'All four places on ' + name + ' are taken. When someone goes home, sling again: you’re still connected.',
      'nack:already-here': 'He’s already there.',
      'nack:not-ready': name + ' couldn’t get ready. Try again.',
      timeout: name + ' didn’t answer. Is the EYES companion running there?',
      gone: 'That launch expired. Try again.',
      offline:connectionText(error, {acknowledgement:'Launch acknowledgement',request:'Launch request publication',commit:'Custody confirmation',authentication:'Saved sign-in',preparation:'Phone launch preparation'}[error?.phase] || 'EYES'),
      cancelled:'Launch cancelled. No new launch will be sent.',
      conditional:connectionText(error),
      storage:connectionText(error),
      conflict: 'Something changed meanwhile. Try again.',
      denied:connectionText(error),
      away: 'He’s already away.'
    }[why] || 'He bounced back. Try again.';
    say(msg, true);
  }

  // ---------------------------------------------------------------- away
  function enterAway(info, why) {
    S.away = Object.assign({}, S.away, info);
    if (S.state !== 'AWAY') go('AWAY', why);
    B.dx = B.dy = 0; B.scale = 1;
    S.trail = [];
    S.note = S.note || '';
    syncDom();
    schedulePoll(20000);
  }
  // One check in flight counts; an answer that arrives after he was called, came home or left again is dropped.
  function schedulePoll(msFor) {
    clearTimeout(S.pollTimer);
    const seq = ++S.pollSeq, current = () => S.state === 'AWAY' && seq === S.pollSeq;
    S.pollTimer = setTimeout(async () => {
      if (!current()) return;
      if (document.hidden) return schedulePoll(20000);
      let w = null, error = null;
      try { w = await R().reconcile(); } catch (e) { error = e; }
      if (!current()) return;
      observe(w, error);
      if (current()) schedulePoll(25000);
    }, msFor);
  }
  // The heartbeat. It becomes a transition only when the record says he is home; otherwise it may correct a word.
  function observe(w, error) {
    if (w && w.home) return arrive('returned');
    const next = error ? { away: S.away, uncertain: S.uncertain, unreachable: true, note: connectionText(error) }
      : { away: { device: w.device, name: deviceName(w.device) }, uncertain: false, unreachable: false, note: w.leaseLeft < 0 ? 'Checking the expired visit safely…' : '' };
    if (S.uncertain === next.uncertain && S.unreachable === next.unreachable && S.note === next.note
      && S.away && next.away && S.away.device === next.away.device && S.away.name === next.away.name) return;
    if (next.away && S.away && S.away.device === next.away.device) next.away = Object.assign({}, S.away, next.away);
    Object.assign(S, next);
    syncDom();
  }
  async function recall() {
    if (S.state !== 'AWAY') return;
    go('RECALL', 'button');
    clearTimeout(S.pollTimer); S.pollSeq++; closeInfo();
    S.stats.recalls++;
    S.pulseAt = 0;
    buzz(12);
    S.note = 'Calling him back…';
    syncDom();
    try {
      const r = await R().recall(() => {}, null);
      if (S.state !== 'RECALL') return;
      if (r.home) return arrive('recalled');
      if (r.waiting) {
        const when = new Date(Date.now() + Math.max(0, r.until - R().now()) + 2000);
        S.note = (S.away && S.away.name ? S.away.name : 'Your computer') + ' isn’t answering. We can check again after ' + when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '.';
        S.unreachable = true;
        go('AWAY', 'waiting');
        clearTimeout(S.recallTimer);
        const again = Math.max(1500, r.until - R().now() + 2500);
        S.recallTimer = setTimeout(() => { if (S.state === 'AWAY') schedulePoll(1); }, again);
        schedulePoll(Math.min(again, 25000));
      }
    } catch (e) {
      if (S.state !== 'RECALL') return;
      S.note=connectionText(e); S.uncertain=e.code==='uncertain'; S.unreachable=true;
      go('AWAY', 'recall-failed');
      syncDom(); schedulePoll(2000);
    }
  }
  function arrive(why) {
    clearTimeout(S.pollTimer); clearTimeout(S.recallTimer);
    if (!go('ARRIVE', why)) return;
    S.pollSeq++;
    S.stats.arrivals++; S.uncertain=false; S.unreachable=false;
    S.note = '';
    const g = S.g;
    S.arrive = { t: ms(), from: g ? -(g.h * 0.49 + g.size * 2.2) : -500, dur: motion() ? (S.gentle ? 900 : 760) : 300 };
    // 5.3: while he falls home, look (once, briefly) at what that visit left in his journal; the landing never waits
    try { const lv = R() && R().cached().lastVisit; if (root.EyesHomecoming) EyesHomecoming.expect(lv && lv.tid); } catch (e) {}
    buzz([8, 60, 14]);
    feel('slingshot', { phase: 'arrive' });
    redraw();
  }

  // ---------------------------------------------------------------- pairing
  function openPairing(code, step) {
    if (S.state !== 'SLING_OPEN' && S.state !== 'PAIRING') return;
    dropPrepared();
    if (S.state !== 'PAIRING') go('PAIRING', 'pair');
    pairStep(code ? 'checking' : (step || 'intro'), code);
  }
  function pairStep(step, data) {
    S.pairView = (S.pairView || 0) + 1;
    const body = S.el.querySelector('.sl-pair-body'), acts = S.el.querySelector('.sl-pair-actions');
    body.replaceChildren(); acts.replaceChildren();
    const btn = (label, cls, fn) => { const b = el('button', { type: 'button', class: 'sl-btn ' + (cls || ''), text: label }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); acts.append(b); return b; };
    let focus = null;
    S.el.querySelector('.sl-pair .sl-eyebrow').textContent = 'Connect to computer';
    if (/^yard/.test(step)) { focus = yardStep(step, data, body, btn); if (focus && S.api && S.api.keyboard()) setTimeout(() => focus.focus({ preventScroll: true }), 30); return; }
    if (step === 'joining') {
      body.append(el('p', { text: data ? 'Joining “' + data.name + '”…' : 'Finding that room…' }));
      btn('Cancel', '', () => { if (S.pairAbort) S.pairAbort.abort(); backToMain(); });
    } else if (step === 'intro') {
      body.append(el('p', { text: 'Open EYES on the computer. Scan the big code in its Room, or type the short one under it.' }));
      const rows = Object.entries(S.devices);
      if (rows.length) {
        const list = el('div', { class: 'sl-known', role: 'list', 'aria-label': 'Your computers' });
        for (const [id, d] of rows) {
          const manage = el('button', { type: 'button', class: 'sl-link', 'aria-label': 'Manage ' + d.name, text: 'Manage' });
          manage.addEventListener('click', (e) => { e.stopPropagation(); pairStep(d.yard ? (d.remembered ? 'yard-manage' : 'yard-forget') : 'computer-manage', { id, name: d.name }); });
          list.append(el('div', { class: 'sl-known-row', role: 'listitem' }, el('span', { text: d.name + (d.yard && !d.remembered ? ' · temporary' : '') }), manage));
        }
        body.append(list);
      }
      if (Object.keys(R().cached().revoking || {}).length) body.append(el('p', { class: 'sl-small', text: 'A connection removal is saved on this phone. It retries when Slingshot reconnects.' }));
      const p = roomPrefs(), opt = (label, key) => { const l = el('label', { class: 'sl-opt' }), c = el('input', { type: 'checkbox' }); c.checked = p[key] !== false; c.addEventListener('change', () => setRoomPref(key, c.checked)); l.append(c, el('span', { text: label })); return l; };
      body.append(opt('Other Eyes there may play-spar with mine', 'spar'), opt('I may be invited to battles there', 'battle'));
      if (root.EyesAbility && EyesAbility.order().includes('vision')) focus = btn('Scan the code', 'primary', () => aimWithCamera(true));
      const t = btn('Type the code', focus ? '' : 'primary', () => pairStep('type'));
      focus = focus || t;
      btn('Back', '', backToMain);
    } else if (step === 'computer-manage' || step === 'computer-forget') {
      focus = connectionStep(step,data,body,btn,false);
    } else if (step === 'type') {
      const input = el('input', { type: 'text', class: 'sl-input', inputmode: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Room code', placeholder: 'XXXX XXXX' });
      body.append(el('p', { text: 'Type the short code under the QR on the computer. Spaces and capitals don’t matter.' }), input);
      const go_ = () => handleCode(input.value);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go_(); });
      btn('Continue', 'primary', go_);
      btn('Back', '', () => pairStep('intro'));
      focus = input;
    } else if (step === 'checking') {
      body.append(el('p', { text: 'Checking the code…' }));
      btn('Cancel', '', backToMain);
    } else if (step === 'confirm') {
      const info = data;
      body.append(el('p', { text: 'Pair with “' + info.name + '”?' }),
        el('p', { class: 'sl-code', text: info.code }),
        el('p', { class: 'sl-small', text: 'Check that the computer shows exactly this code before you pair. It will ask for approval too.' }));
      focus = btn('Pair', 'primary', () => doPair(info));
      btn('Cancel', '', backToMain);
    } else if (step === 'waiting') {
      body.append(el('p', { text: 'Now approve on “' + data.name + '”.' }), el('p', { class: 'sl-code', text: data.code }));
      btn('Cancel', '', () => { if (S.pairAbort) S.pairAbort.abort(); backToMain(); });
    } else if (step === 'done') {
      body.append(el('p', { text: 'Paired with “' + data.name + '”. Pull him back and let go to send him there.' }));
      focus = btn('Done', 'primary', backToMain);
    } else if (step === 'error') {
      body.append(el('p', { class: 'sl-warn', text: data }));
      focus = btn('Try again', 'primary', () => pairStep('intro'));
      btn('Back', '', backToMain);
    }
    if (focus && S.api && S.api.keyboard()) setTimeout(() => focus.focus({ preventScroll: true }), 30);
  }
  function backToMain() {
    if (S.state !== 'PAIRING') return;
    go('SLING_OPEN', 'back');
    refreshDevices();
  }
  // ---------------------------------------------------------------- 5.5 Shared Backyard: asking to visit
  function connectionStep(step, data, body, btn, yard) {
    const view = S.pairView, active = () => S.state === 'PAIRING' && S.pairView === view;
    const back = () => pairStep('intro');
    if (step.endsWith('forget')) {
      body.append(el('p',{text:'Forget “'+data.name+'”?' }),el('p',{class:'sl-small',text:'Call him home first if he is there. His identity and memories stay with him. Visiting again requires a new invitation and approval.'}));
      btn('Forget connection','primary',async () => {
        try {
          const current = await R().where();
          if (!active()) return;
          if (!current.home && current.device === data.id) throw Object.assign(new Error('Call him home before forgetting this computer.'),{code:'away'});
          const result = yard ? await R().yardRevoke(data.id) : await R().unpair(data.id);
          delete S.devices[data.id];if (S.target === data.id) S.target = null;
          if (!active()) return;
          back();say(result?.pending ? 'Forgotten here. Remote removal is saved and will retry when connected.' : 'Connection forgotten.');
        } catch (error) { say(error.code === 'offline' ? 'Connect to check that he is safely home, then try again.' : error.message || 'Could not forget it.',true); }
      });
      return btn('Cancel','',back);
    }
    body.append(el('p',{text:'Manage “'+data.name+'”'}));
    const input = el('input',{class:'sl-input',type:'text',maxlength:'32','aria-label':'Desktop name',value:data.name});
    body.append(input,el('p',{class:'sl-small',text:yard ? 'This changes the destination label. It never changes your creature’s name or ownership.' : 'This name is remembered on this phone.'}));
    const save = btn('Save name','primary',async () => {
      save.disabled = true;
      try { if (yard) await R().renameYard(data.id,input.value);else R().renameComputer(data.id,input.value);if (active()) { back();say('Name saved.'); } }
      catch (error) { say(error.message || 'Could not save the name.',true); }
      finally { save.disabled = false; }
    });
    btn('Forget connection…','',() => pairStep(yard ? 'yard-forget' : 'computer-forget',data));
    btn('Back','',back);return input;
  }
  function yardStep(step, data, body, btn) {
    let focus = null;
    if (step === 'yard-intro') {
      body.append(el('p', { text: 'A friend can let him visit their computer for a while. On their computer: EYES → Shared Backyard → Open. It shows an invitation.' }),
        el('p', { class: 'sl-small', text: 'Your phone keeps ownership and can call him home any time. Temporary permissions expire; a remembered desktop can welcome him again while its backyard is open.' }));
      const ys = R().yards ? R().yards() : {};
      if (Object.keys(ys).length) {
        const list = el('div', { class: 'sl-known', role: 'list', 'aria-label': 'Backyards he may visit' });
        for (const [id, y] of Object.entries(ys)) {
          const leave = el('button', { type: 'button', class: 'sl-link', 'aria-label': 'Manage ' + y.name, text: 'Manage' });
          leave.addEventListener('click', async (e) => {
            e.stopPropagation();
            pairStep(y.remembered ? 'yard-manage' : 'yard-forget',{id,name:y.name});
          });
          list.append(el('div', { class: 'sl-known-row', role: 'listitem' }, el('span', { text: y.name + (y.remembered ? ' · remembered desktop' : ' · temporary visit') }), leave));
        }
        body.append(list);
      }
      if (Object.keys(R().cached().revoking || {}).length) body.append(el('p',{class:'sl-small',text:'A connection removal is saved on this phone. It retries when Slingshot reconnects.'}));
      if (root.EyesAbility && EyesAbility.order().includes('vision')) focus = btn('Scan with Vision', 'primary', () => aimWithCamera(true));
      const t = btn('Type the code', focus ? '' : 'primary', () => pairStep('yard-type'));
      focus = focus || t;
      btn('Back', '', backToMain);
    } else if (step === 'yard-manage' || step === 'yard-forget') {
      focus = connectionStep(step,data,body,btn,true);
    } else if (step === 'yard-type') {
      const input = el('input', { type: 'text', class: 'sl-input', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Invitation code', placeholder: 'Y xxxx xxxx …' });
      body.append(el('p', { text: 'Type the invitation code shown on your friend’s computer (it starts with Y; spaces don’t matter).' }), input);
      const go_ = () => handleCode(input.value);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go_(); });
      btn('Continue', 'primary', go_);
      btn('Back', '', () => pairStep('yard-intro'));
      focus = input;
    } else if (step === 'yard-confirm') {
      const info = data;
      const prefs = { spar: true, battle: true, remember: !!root.EYES_SHARED_WORLD_CLOUD_READY };
      const opt = (label, key) => { const l = el('label', { class: 'sl-opt' }); const c = el('input', { type: 'checkbox' }); c.checked = true; c.addEventListener('change', () => { prefs[key] = c.checked; }); l.append(c, el('span', { text: label })); return l; };
      body.append(el('p', { text: 'Visit “' + info.name + '”?' }),
        el('p', { class: 'sl-small', text: 'Its owner approves on their computer. If they say yes, he can visit there for up to 6 hours. Your other computers stay as they are.' }),
        ...(root.EYES_SHARED_WORLD_CLOUD_READY ? [opt('Remember this desktop for future visits', 'remember')] : []), opt('He may play-spar with other Eyes there', 'spar'), opt('I may be invited to battles there', 'battle'));
      focus = btn('Ask to visit', 'primary', () => doYard(info, prefs));
      btn('Cancel', '', backToMain);
    } else if (step === 'yard-waiting') {
      body.append(el('p', { text: 'Waiting for “' + data.name + '” to approve…' }), el('p', { class: 'sl-small', text: 'Ask them to look at their computer.' }));
      btn('Cancel', '', () => { if (S.pairAbort) S.pairAbort.abort(); backToMain(); });
    } else if (step === 'yard-done') {
      const until = new Date(Date.now() + data.exp - R().now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      body.append(el('p', { text: data.remembered ? 'Remembered “' + data.name + '”. It will be offered in Slingshot for future visits. Pull him back and let go to send him there.' : 'He may visit “' + data.name + '” until ' + until + '. Pull him back and let go to send him there.' }),
        el('p', { class: 'sl-small', text: 'Call him home whenever you like. Rename or forget this connection under Visit a Shared Backyard → Manage.' }));
      focus = btn('Done', 'primary', backToMain);
    }
    return focus;
  }
  async function doYard(info, prefs) {
    S.pairAbort = new AbortController();
    pairStep('yard-waiting', info);
    try {
      await R().yardClaim(info, prefs);
      const r = await R().yardAwait(info, S.pairAbort.signal);
      if (S.state !== 'PAIRING' || r === 'cancelled') return;
      if (r === 'no') return pairStep('error', '“' + info.name + '” said not this time.');
      if (r !== 'ok') return pairStep('error', 'The invitation expired. Ask for a new one.');
      const y = await R().yardGrant(info, prefs);
      if (S.state !== 'PAIRING') return;
      S.target = info.device;
      S.devices = withYards(S.devices);
      pairStep('yard-done', Object.assign({}, info, y));
      buzz([10, 40, 10]);
    } catch (e) {
      if (S.state !== 'PAIRING') return;
      pairStep('error', e.code === 'offline' ? connectionText(e) : e.message || 'That didn’t work.');
    }
  }
  function pairStep0(text) { if (S.state === 'SLING_OPEN') go('PAIRING', 'code'); pairStep('error', text); }
  // 7.1: one scan (or the short code) -> connected and aimed. Whoever is first, second or fourth gets exactly this.
  async function join(text) {
    if (S.state === 'SLING_OPEN') go('PAIRING', 'code');
    if (S.state !== 'PAIRING' || S.joining) return;
    S.joining = true;
    const abort = S.pairAbort = new AbortController();
    pairStep('joining');
    const prefs = Object.assign({ remember: !!root.EYES_SHARED_WORLD_CLOUD_READY }, roomPrefs());
    try {
      const c = await R().connect(text, prefs, abort.signal, (stage, info) => { if (S.state === 'PAIRING' && !abort.signal.aborted) pairStep('joining', info); });
      if (S.state !== 'PAIRING' || abort.signal.aborted) return;
      S.devices = withYards(Object.assign({}, S.devices, c.own ? { [c.device]: { name: c.name } } : {}));
      S.target = c.device;
      go('SLING_OPEN', 'connected');
      await refreshDevices();
      if (S.state === 'SLING_OPEN') { if (S.devices[c.device]) select(c.device); say('Connected to ' + c.name + ' · Sling to join'); }
      buzz([10, 40, 10]);
    } catch (e) {
      if (e.code === 'cancelled' || S.state !== 'PAIRING' || abort.signal.aborted) return;
      pairStep('error', e.code === 'offline' ? connectionText(e) : e.message || 'That didn’t work. Scan the code again.');
    } finally { S.joining = false; }
  }
  const ROOM_PREFS = 'eyes.room.prefs.v1';
  function roomPrefs() { try { return Object.assign({ spar: true, battle: true }, JSON.parse(localStorage.getItem(ROOM_PREFS) || '{}')); } catch (e) { return { spar: true, battle: true }; } }
  function setRoomPref(key, on) { const p = roomPrefs(); p[key] = on; try { localStorage.setItem(ROOM_PREFS, JSON.stringify(p)); } catch (e) {} }
  async function handleCode(text) {
    if (R().connect && (R().parseYard(text) || R().parseRoomCode(text))) return join(text);
    if (R().parseYard && R().parseYard(text)) {                      // 5.5: a Shared Backyard invitation
      if (S.state === 'SLING_OPEN') go('PAIRING', 'code');
      pairStep('yard-waiting', { name: '…' });
      S.el.querySelector('.sl-pair-body').firstChild.textContent = 'Checking the invitation…';
      try {
        const info = await R().yardInspect(text);
        if (S.state !== 'PAIRING') return;
        pairStep('yard-confirm', info);
      } catch (e) { pairStep('error', e.code === 'offline' ? connectionText(e) : e.message || 'That invitation didn’t work.'); }
      return;
    }
    const target = R().parseTarget(text);
    if (target) {
      if (S.state === 'PAIRING') go('SLING_OPEN', 'aim');
      await refreshDevices();
      if (S.devices[target]) { select(target); say('Aimed at ' + S.devices[target].name + '.'); }
      else pairStep0('That code only aims at a computer you already know. On the computer, open the Room and scan the big code there: it connects and aims in one go.');
      return;
    }
    if (S.state === 'SLING_OPEN') go('PAIRING', 'code');
    pairStep('checking');
    try {
      const info = await R().inspect(text);
      if (S.state !== 'PAIRING') return;
      S.pairInfo = info;
      pairStep('confirm', info);
    } catch (e) {
      pairStep('error', e.code === 'offline' ? connectionText(e) : e.message || 'That code didn’t work.');
    }
  }
  async function doPair(info) {
    S.pairAbort = new AbortController();
    pairStep('waiting', info);
    try {
      await R().pair(info, () => {}, S.pairAbort.signal);
      if (S.state !== 'PAIRING') return;
      S.target = info.device;
      pairStep('done', info);
      buzz([10, 40, 10]);
    } catch (e) {
      if (e.code === 'cancelled' || S.state !== 'PAIRING') return;
      pairStep('error', e.code === 'offline' ? connectionText(e) : e.message || 'Pairing didn’t finish.');
    }
  }
  // Vision is the camera: close Slingshot, open Vision, and Vision hands any EYESROAM code back to us.
  function aimWithCamera(forPairing) {
    if (!root.EyesAbility) return;
    S.wantCode = forPairing ? 'pair' : 'aim';
    const api = S.api;
    dropPrepared();
    go('SLING_CLOSING', 'to-vision');
    teardown();
    api.done('to-vision');
    setTimeout(() => { if (!EyesAbility.launch('vision', 'slingshot')) say('Vision isn’t available here. Type the code instead.'); }, 30);
  }
  // called by vision.js when it decodes an EYESROAM code (Vision closes itself first)
  function fromCode(text) {
    const tries = Date.now() + 2500;
    const attempt = () => {
      if (root.EyesAbility && EyesAbility.state() === 'IDLE' && EyesAbility.launch('slingshot', 'vision')) {
        setTimeout(() => handleCode(text), 80);
        return;
      }
      if (Date.now() < tries) setTimeout(attempt, 120);
    };
    attempt();
  }

  // ---------------------------------------------------------------- pose: what he looks like this frame
  function pose(t) {
    const now = ms(), dt = Math.min(0.05, Math.max(0, (now - (lastStep || now)) / 1000));
    lastStep = now;
    const st = S.state;
    let vacant = false, reveal = null, neutral = 0.85;
    const g = S.g;
    if (st === 'SLING_PULL' && S.pull) {
      B.tpupil = mix(1.05, 0.7, S.tension); B.tglow = 1 + 0.25 * S.tension; B.tlid = 0.18 * S.tension;
      B.tgx = S.aim.x * 0.9; B.tgy = S.aim.y * 0.9;
    } else if (st === 'SLING_PULL' || st === 'SLING_OPEN') {
      B.tgx = S.aim.x * 0.4 * (st === 'SLING_PULL' ? 2 : 1); B.tgy = st === 'SLING_OPEN' ? -0.5 : S.aim.y * 0.8;
      const lockAge = S.lock ? (now - S.lock) / 1000 : 9;
      B.tpupil = 1.04 - (lockAge < 0.6 ? 0.18 * Math.sin(lockAge / 0.6 * Math.PI) : 0);
    } else if (st === 'SLING_HOLD') {
      // compressed against the pouch, quivering while the other side gets ready
      const age = (now - S.hold.t) / 1000;
      const q = Math.sin(age * 38) * (S.gentle ? 0.6 : 1.4) * (1 - Math.exp(-age * 4));
      B.dx = S.hold.x + S.aim.y * q; B.dy = S.hold.y - S.aim.x * q;
      B.tpupil = 0.7; B.tglow = 1.25; B.tgx = S.aim.x; B.tgy = S.aim.y;
    } else if (st === 'SLING_FIRE' && S.fire) {
      const F = S.fire, u = clamp((now - F.t) / F.dur);
      if (motion()) {
        const e = easeIn(u);
        B.dx = mix(F.x0, S.aim.x * F.dist, e); B.dy = mix(F.y0, S.aim.y * F.dist, e);
        B.scale = mix(1, 0.18, easeIn(u));
        S.trail.push({ x: B.dx, y: B.dy, a: 1, r: 1 - 0.7 * u });
      } else {
        B.scale = mix(1, 0.6, u);
        reveal = { body: Math.max(0.06, 1 - u), iris: 1 - u, pupil: 1 - u, pattern: 1, glass: 1, rare: 1 };
      }
      if (u >= 1) { S.fire = null; enterAway(S.away, 'fired'); }
    } else if (st === 'SLING_REBOUND' && S.rebound) {
      const Rb = S.rebound, u = clamp((now - Rb.t) / (motion() ? 700 : 250));
      if (motion()) {
        // a short hop out along the aim, a wobble, and the spring pulls him home
        const out = Math.sin(clamp(u / 0.45) * Math.PI) * (g ? g.size * 1.1 : 80) * (u < 0.45 ? 1 : 0);
        B.dx = mix(Rb.x0, 0, easeOut(u)) + S.aim.x * out; B.dy = mix(Rb.y0, 0, easeOut(u)) + S.aim.y * out;
        if (u > 0.45 && !Rb.boinged) { Rb.boinged = true; B.sq = 0.22; }
      } else { B.dx = mix(Rb.x0, 0, u); B.dy = mix(Rb.y0, 0, u); }
      B.tpupil = 1.15; B.tlid = 0.25; B.tgx = 0; B.tgy = 0.3;
      if (u >= 1) { S.rebound = null; B.tdx = B.tdy = 0; B.dx = B.dy = 0; B.tlid = 0; go('SLING_OPEN', 'rebounded'); }
    } else if (st === 'AWAY' || st === 'RECALL') {
      vacant = true;
    } else if (st === 'ARRIVE' && S.arrive) {
      const A = S.arrive, u = clamp((now - A.t) / A.dur);
      if (motion()) {
        // falls in from above, squashes, overshoots and settles (fall 40%, then two bounces)
        if (u < 0.4) { const e = easeIn(u / 0.4); B.dy = mix(A.from, 0, e); B.dx = 0; B.scale = mix(0.55, 1, e); B.sq = -0.12 * e; B.tgy = 0.8; }
        else {
          const v = (u - 0.4) / 0.6;
          if (!A.landed) { A.landed = true; B.sq = 0.32; buzz(16); }
          B.dy = -Math.abs(Math.sin(v * Math.PI * 2)) * (g ? g.size * 0.35 : 30) * Math.pow(1 - v, 2); B.scale = 1 + 0.12 * Math.sin(v * Math.PI) * (1 - v);
          B.tgy = mix(0.5, 0, v); B.tgx = Math.sin(v * 9) * 0.3 * (1 - v);
        }
      } else {
        B.dy = 0; B.scale = mix(0.85, 1, u);
        reveal = { body: Math.max(0.06, u), iris: u, pupil: u, pattern: 1, glass: 1, rare: 1 };
      }
      if (u >= 1) {
        S.arrive = null;
        const api = S.api;
        B.dx = B.dy = 0; B.scale = 1;
        teardown();
        if (api) api.done('arrived');
        try { const h = host(); if (h && h.core && h.core.react) h.core.react('happy', h.now()); } catch (e) {}
        try { if (root.EyesHomecoming) EyesHomecoming.landed(); } catch (e) {}
        return null;
      }
    } else if (st === 'SLING_CLOSING') {
      B.tdx = B.tdy = 0; B.tgx = B.tgy = 0;
    }
    stepBody(dt);
    // stretch along the pull: rotate the body to the aim axis, lengthen it, then let the gaze correct the turn
    let tilt = B.tilt, sx = 1 + B.sq * 0.6, sy = 1 - B.sq;
    const pulling = st === 'SLING_PULL' || st === 'SLING_HOLD';
    if (pulling || st === 'SLING_FIRE') {
      const a = Math.atan2(S.aim.y, S.aim.x);
      const k = st === 'SLING_FIRE' ? 0.28 : (st === 'SLING_HOLD' ? 0.22 : 0.3 * S.tension);
      tilt = a; sx = 1 + k; sy = 1 - k * 0.55;
    }
    // gaze is expressed in the body's rotated frame
    const c = Math.cos(-tilt), s = Math.sin(-tilt);
    const gx = B.gx * c - B.gy * s, gy = B.gx * s + B.gy * c;
    const fresh = st !== 'AWAY' && st !== 'RECALL';
    return {
      k: 0, look: fresh ? 1 : 0, gaze: { x: clamp(gx, -1, 1), y: clamp(gy, -1, 1) }, neutral, hush: 1, open: 0, lens: 0, grow: 0, size: 0, pupil: 0, iris: 0,
      pupilK: clamp(B.pupil, 0.45, 1.9), glow: clamp(B.glow, 0.3, 1.8), bodySx: clamp(sx, 0.55, 1.6), bodySy: clamp(sy, 0.55, 1.6),
      lid: clamp(B.lid, 0, 0.9), dx: B.dx, dy: B.dy + (st === 'SLING_OPEN' || pulling ? -0 : 0), tilt, scale: clamp(B.scale, 0.05, 1.6),
      vacant, reveal
    };
  }
  function fps(t, low) {
    const st = S.state;
    if (st === 'IDLE') return 0;
    if (st === 'SLING_PULL' || st === 'SLING_FIRE' || st === 'ARRIVE' || st === 'SLING_HOLD' || st === 'SLING_REBOUND') return low ? 30 : 60;
    if (st === 'RECALL') return low ? 15 : 30;                       // the socket's calling pulse
    if (st === 'AWAY') return S.trail.length ? 30 : 0;               // still: nothing moves in an empty socket
    const springing = Math.abs(B.vdx) + Math.abs(B.vdy) + Math.abs(B.vsq) * 40 + Math.abs(B.dx - B.tdx) + Math.abs(B.dy - B.tdy) > 1.5 || Math.abs(B.gx - B.tgx) + Math.abs(B.gy - B.tgy) > 0.02;
    if (ms() - S.at < 700 || springing) return low ? 30 : 45;
    return low ? 6 : 10;
  }

  // 5.5 (owner-reported): while music plays, the launcher writes the song title and artist under the Eye, exactly
  // where the away caption sits. Give each its own place: below the song lines, or, when that would run into the
  // dock (small screens, landscape), the caption above the Eye / the whole card beside it.
  // 6.8.4: the place is decided from things that don't move by themselves (the screen, the dock, the Eye's resting
  // size, whether there is music), always measured in the SAME arrangement, and only when one of them changed.
  // Before, each painted frame measured whatever arrangement the last one had left. The split arrangement is shorter
  // than the stacked one, so on many phones each looked like the better choice from the other and they alternated.
  const MUSIC_LINGER_MS = 12000;           // a banner hides the song lines for a few seconds: that isn't music ending
  function musicShown(t) {
    const m = document.getElementById('music'), track = document.getElementById('track');
    if (m && !m.hidden && m.classList.contains('shown') && track && track.textContent) S.musicAt = t;
    return t - S.musicAt < MUSIC_LINGER_MS;
  }
  function placeAway(card, H, t) {
    const music = musicShown(t);
    const now = [innerWidth, innerHeight, Math.round(H.x), Math.round(H.y), music].join();
    if (!S.layoutDue && now === S.layoutSeen && t - S.layoutAt < 500) return;       // the dock may still be filling
    S.layoutDue = false; S.layoutSeen = now; S.layoutAt = t;
    const size = Math.min(H.x * 2 * 0.235, 101, H.y / 0.49 * 0.125);         // the Eye at rest (launcher.js draw())
    const dock = document.getElementById('dock'), db = dock && dock.getBoundingClientRect();
    const floor = Math.round(db && db.height ? db.top - 8 : innerHeight - 8);
    const battle = !!card.querySelector('.yb-live');              // 5.5: a battle invitation or a battle in progress
    const key = [now, floor, battle, !!card.querySelector('.yb-card')].join();
    if (!battle && key === S.layoutKey) return;
    S.layoutKey = key;
    const cap = card.querySelector('.sl-away-cap');
    const reset = () => { cap.style.position = cap.style.left = cap.style.top = cap.style.width = ''; };
    card.classList.remove('sl-away-snug');
    const mode = (m) => { for (const k of ['sl-away-side', 'sl-away-split', 'sl-away-panel']) card.classList.toggle(k, k === m); };
    S.el.style.setProperty('--sl-eye-x', H.x + 'px'); S.el.style.setProperty('--sl-eye-y', H.y + 'px');
    document.documentElement.style.setProperty('--away-eye-y', H.y + 'px');
    document.documentElement.style.setProperty('--away-eye-right', (innerWidth - H.x - size * 1.4) + 'px');
    const sock = card.querySelector('.sl-socket');
    sock.style.left = (H.x - size) + 'px'; sock.style.top = (H.y - size) + 'px'; sock.style.width = sock.style.height = size * 2 + 'px';
    if (card.querySelector('.yb-resonance.yb-live')) {
      mode('sl-away-panel');reset();
      card.style.left='50%';card.style.width=Math.max(180,Math.min(innerWidth-24,460))+'px';
      card.style.top='max(12px, env(safe-area-inset-top, 0px))';
      card.style.maxHeight='calc('+floor+'px - max(12px, env(safe-area-inset-top, 0px)))';
      return;
    }
    card.classList.toggle('sl-away-music', music);
    const landscape = innerWidth > innerHeight && innerWidth > 520;
    // always measure the stacked card, in its own width, whatever is on screen now
    mode(null); reset();
    card.style.maxHeight = card.style.left = card.style.width = '';
    const sd = sock.style.display;
    sock.style.display = 'none';                                  // the card, not the (invisible) tap-to-recall socket
    const hgt = card.scrollHeight || 120;
    sock.style.display = sd;
    const songs = H.y + size * 1.46 + 48;                         // the lowest the song title and artist ever reach
    const below = music ? songs : H.y + size * 1.35;
    if (!music && !battle && below + hgt <= floor) {              // as always: the whole card under the empty socket
      card.style.top = below + 'px';
      return;
    }
    if (landscape) {                                              // beside the Eye, clear of the song lines and the dock
      mode('sl-away-side');
      card.style.left = (H.x + size * 1.55) + 'px';
      card.style.width = Math.max(180, Math.min(280, innerWidth - (H.x + size * 1.55) - 12)) + 'px';
      card.style.top = Math.max(8, Math.min(floor - hgt, H.y - hgt / 2)) + 'px';
      card.style.maxHeight = (floor - 8) + 'px';
      return;
    }
    if (battle) {                                                 // a compact panel in the largest free band (it may cover the empty socket)
      mode('sl-away-panel');
      const top0 = Math.max(8, H.y - size * 1.55);
      const bands = music ? [[top0, H.y + size * 1.37 - 8], [songs, floor]] : [[top0, floor]];
      const band = bands.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
      const h = Math.min(hgt, band[1] - band[0]);
      card.style.maxHeight = (band[1] - band[0]) + 'px';
      card.style.top = Math.max(band[0], band[1] - h) + 'px';
      return;
    }
    // portrait, music (or not enough room): the caption above the Eye, the buttons in a row underneath
    mode('sl-away-split');
    cap.style.position = 'absolute';
    let rows = card.offsetHeight || 48;
    const snug = Math.min(below, H.y + size * 1.1) + rows > floor;         // a short screen: one row, or it meets the dock
    card.classList.toggle('sl-away-snug', snug);
    if (snug) rows = card.offsetHeight || 40;
    const cardTop = Math.max(H.y + size * 1.1, Math.min(below, floor - rows));
    card.style.top = cardTop + 'px';
    // the card is translated (-50%), which makes it the containing block: place the caption relative to the card.
    // Its first line keeps its place; a note underneath grows down towards the empty socket, never up.
    const w = Math.min(320, innerWidth - 40), cw = card.offsetWidth || w;
    cap.style.width = w + 'px';
    cap.style.left = ((cw - w) / 2) + 'px';
    const clock = document.getElementById('timeBlock'), cb = clock && clock.getBoundingClientRect();
    const high = Math.max(8, H.y - size * 1.45 - 40, Math.min(cb && cb.height ? cb.bottom + 6 : 0, H.y - size * 1.1 - 18));
    cap.style.top = (high - cardTop) + 'px';
  }
  // ---------------------------------------------------------------- painting into the Eye's canvas
  function frame(ctx, g) {
    S.g = g;
    const st = S.state, t = ms();
    const H = home(g), size = g.size, tint = g.tint;
    // keep the away card under the empty socket, and out of the way of panels
    if (S.el) {
      const blocked = (() => { const h = host(); return h ? h.blocked() : ''; })();
      const vis = blocked && (st === 'AWAY' || st === 'RECALL') ? 'hidden' : '';
      if (S.el.style.visibility !== vis) S.el.style.visibility = vis;
      const card = S.el.querySelector('.sl-away');
      if (card && !card.hidden) placeAway(card, H, t);
    }
    ctx.save();
    if (st === 'SLING_OPEN' || st === 'SLING_PULL' || st === 'SLING_HOLD' || st === 'SLING_REBOUND' || st === 'SLING_FIRE' || st === 'SLING_CLOSING') paintSling(ctx, g, H, st, t);
    if (S.trail.length) paintTrail(ctx, g, H);
    if (st === 'AWAY' || st === 'RECALL' || (st === 'SLING_FIRE' && S.fire && (t - S.fire.t) > S.fire.dur * 0.55)) paintSocket(ctx, g, H, st, t);
    ctx.restore();
  }
  function paintSling(ctx, g, H, st, t) {
    const size = g.size, tint = g.tint;
    const open = st === 'SLING_CLOSING' ? 1 - clamp((t - S.at) / 240) : clamp((t - (S.openedAt || (S.openedAt = t))) / 320);
    if (open <= 0.01) return;
    const a = easeOut(open);
    const fy = H.y + size * 1.02, spread = size * 1.32;
    const L = { x: H.x - spread, y: fy - size * 0.1 }, Rr = { x: H.x + spread, y: fy - size * 0.1 };
    const base = { x: H.x, y: fy + size * 0.85 }, foot = { x: H.x, y: fy + size * 1.55 };
    ctx.globalAlpha = a;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // the slingshot sits BEHIND him: everything below is clipped out of his body
    ctx.save();
    if (st !== 'SLING_FIRE' || (S.fire && t - S.fire.t < S.fire.dur * 0.6)) {
      ctx.beginPath(); ctx.rect(0, 0, g.w, g.h);
      ctx.ellipse(g.cx, g.cy, Math.max(1, g.rx * 1.01), Math.max(1, g.ry * 1.01), (g.pose && g.pose.tilt) || 0, 0, TAU);
      ctx.clip('evenodd');
    }
    // the fork: two soft glass strokes rising from a handle, in his own light
    const fork = new Path2D();
    fork.moveTo(foot.x, foot.y); fork.lineTo(base.x, base.y);
    fork.quadraticCurveTo(H.x - spread * 0.2, base.y - size * 0.15, L.x, L.y);
    fork.moveTo(base.x, base.y);
    fork.quadraticCurveTo(H.x + spread * 0.2, base.y - size * 0.15, Rr.x, Rr.y);
    ctx.strokeStyle = tint(0.35, 0.55); ctx.lineWidth = Math.max(5, size * 0.11); ctx.stroke(fork);
    ctx.strokeStyle = tint(0.95, 0.42); ctx.lineWidth = Math.max(1.4, size * 0.028); ctx.stroke(fork);
    for (const p of [L, Rr]) {
      const k = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 0.13);
      k.addColorStop(0, tint(1.2, 0.8)); k.addColorStop(1, tint(0.9, 0));
      ctx.fillStyle = k; ctx.beginPath(); ctx.arc(p.x, p.y, size * 0.13, 0, TAU); ctx.fill();
    }
    // the elastic: from each prong to the back of the eye (the pouch sits opposite the aim)
    const flying = st === 'SLING_FIRE';
    const fu = flying && S.fire ? clamp((t - S.fire.t) / 140) : 0;
    const cx = flying ? mix(H.x + S.fire.x0, H.x, easeOut(fu)) : g.cx, cy = flying ? mix(H.y + S.fire.y0, H.y + size * 0.5, easeOut(fu)) : g.cy;
    const back = { x: cx - S.aim.x * size * 0.92, y: cy - S.aim.y * size * 0.92 };
    const tension = st === 'SLING_HOLD' ? 1 : flying ? 1 - fu : st === 'SLING_PULL' ? S.tension : 0;
    const rest = { x: H.x, y: fy + size * 0.05 };
    const pouch = st === 'SLING_OPEN' || st === 'SLING_REBOUND' || st === 'SLING_CLOSING' ? { x: mix(rest.x, back.x, 0.6), y: Math.max(rest.y, back.y) } : back;
    const w = Math.max(1, size * mix(0.05, 0.022, tension));
    const twang = flying ? Math.sin(fu * 30) * (1 - fu) * size * 0.25 : 0;
    for (const p of [L, Rr]) {
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      const mx = (p.x + pouch.x) / 2 + twang, my = (p.y + pouch.y) / 2 + size * 0.12 * (1 - tension);
      ctx.quadraticCurveTo(mx, my, pouch.x, pouch.y);
      ctx.strokeStyle = tint(1.05, 0.35 + 0.45 * tension); ctx.lineWidth = w; ctx.stroke();
    }
    // pouch cradle
    ctx.beginPath(); ctx.arc(pouch.x, pouch.y, size * 0.2, 0, TAU);
    ctx.fillStyle = tint(0.3, 0.35); ctx.fill();
    ctx.restore();
    // lock-on: a soft ring tightens on the iris when the target is ready
    const ready = S.ready === 'ready' || (S.presence[S.target] && S.presence[S.target].online);
    if (ready && (st === 'SLING_OPEN' || st === 'SLING_PULL' || st === 'SLING_HOLD')) {
      const age = S.lock ? (t - S.lock) / 1000 : 2;
      const r = size * (0.86 + 0.5 * Math.exp(-age * 3) + 0.03 * Math.sin(t / 380));
      ctx.globalAlpha = a * (S.ready === 'ready' ? 0.75 : 0.35);
      ctx.strokeStyle = tint(1.2, 0.6); ctx.lineWidth = 1.2;
      ctx.setLineDash([size * 0.18, size * 0.12]);
      ctx.lineDashOffset = -t / 60;
      ctx.beginPath(); ctx.arc(g.cx, g.cy, r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }
  function paintTrail(ctx, g, H) {
    const size = g.size;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    S.trail = S.trail.filter((p) => (p.a -= 0.09) > 0).slice(-14);
    for (const p of S.trail) {
      const x = H.x + p.x, y = H.y + p.y, r = size * 0.7 * p.r;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, g.tint(1.2, 0.22 * p.a)); grad.addColorStop(1, g.tint(1, 0));
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
    if (S.trail.length) redraw();
  }
  // the empty socket: the glass outline he lives in, dim and still, with a faint ring where his iris sits
  function paintSocket(ctx, g, H, st, t) {
    const size = g.size, tint = g.tint, rx = size, ry = size * 1.055;
    const fade = st === 'SLING_FIRE' && S.fire ? clamp(((t - S.fire.t) / S.fire.dur - 0.55) / 0.45) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    const glow = ctx.createRadialGradient(H.x, H.y, rx * 0.7, H.x, H.y, rx * 1.35);
    glow.addColorStop(0, tint(0.6, 0)); glow.addColorStop(0.5, tint(0.7, 0.05)); glow.addColorStop(1, tint(0.6, 0));
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(H.x, H.y, rx * 1.35, 0, TAU); ctx.fill();
    const inner = ctx.createRadialGradient(H.x, H.y - size * 0.1, size * 0.05, H.x, H.y, rx * 1.05);
    inner.addColorStop(0, tint(0.18, 0.12)); inner.addColorStop(1, tint(0.06, 0.32));
    ctx.fillStyle = inner; ctx.beginPath(); ctx.ellipse(H.x, H.y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = tint(0.9, 0.28); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(H.x, H.y, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = tint(0.8, 0.12); ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]);
    ctx.beginPath(); ctx.arc(H.x, H.y, size * 0.62, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    // catchlight on the empty glass
    ctx.fillStyle = 'rgba(235,255,252,0.10)';
    ctx.beginPath(); ctx.ellipse(H.x - size * 0.34, H.y - size * 0.42, size * 0.16, size * 0.07, -0.5, 0, TAU); ctx.fill();
    // recall: the socket calls him, pulse after pulse
    if (st === 'RECALL') {
      const period = 900;
      for (let i = 0; i < 2; i++) {
        const u = (((t - S.at) / period) + i * 0.5) % 1;
        ctx.strokeStyle = tint(1.15, 0.5 * (1 - u)); ctx.lineWidth = 1.6 * (1 - u) + 0.4;
        ctx.beginPath(); ctx.ellipse(H.x, H.y, rx * (1 + u * 0.9), ry * (1 + u * 0.9), 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- outside events
  function back() {
    if (S.state === 'PAIRING') { backToMain(); return true; }
    if (S.state === 'SLING_PULL') { cancelPull(); return true; }
    if (S.state === 'SLING_OPEN' || S.state === 'SLING_REBOUND') { close('back'); return true; }
    if (S.state === 'SLING_HOLD' || S.state === 'SLING_FIRE' || S.state === 'ARRIVE' || S.state === 'SLING_CLOSING') return true;   // a beat; it ends by itself
    if (closeInfo()) return true;
    return false;                                          // away: Back belongs to the launcher
  }
  function interrupt(reason) {
    // a panel, scene or exclusive mode: a pull is dropped (nothing was committed); away stays away
    if (S.state === 'SLING_PULL') cancelPull();
    if (S.state === 'SLING_OPEN' || S.state === 'PAIRING' || S.state === 'SLING_REBOUND') close(reason || 'interrupt');
  }
  function suspend(reason) {
    if (S.state === 'SLING_PULL' || S.state === 'SLING_OPEN' || S.state === 'PAIRING' || S.state === 'SLING_REBOUND') close(reason || 'hidden');
    // HOLD/FIRE finish on their own (bounded); AWAY keeps its record and simply stops polling while hidden
  }
  document.addEventListener('visibilitychange', resume);
  addEventListener('online',resume);
  addEventListener('pageshow',resume);
  addEventListener('resize', () => { S.layoutDue = true; redraw(); });

  // A network event is not evidence of a departure. Keep a last-confirmed-home Eye
  // visible while observing; only a known remote visit or uncertain commit claims AWAY.
  let booting=false;
  async function boot() {
    if(!R() || booting || S.state!=='IDLE') return;
    const c=R().cached();
    const paired=Object.keys(c.devices || {}).length || c.away || c.pending;
    let trimmed=false;
    try {trimmed=!!root.EYES_WEB && localStorage.getItem('eyes.roam.v1')===null && !!localStorage.getItem('haven.dna.v1');}catch(_){}
    if(!paired && !trimmed) return;
    booting=true;
    const claim=(remaining,observed)=>{
      if(S.state!=='IDLE'){booting=false;return;}
      const api=root.EyesAbility?.claim('slingshot','AWAY','boot');
      if(!api){if(remaining)setTimeout(()=>claim(remaining-1,observed),700);else booting=false;return;}
      const current=R().cached();
      S.api=api;S.epoch++;S.devices=current.devices || {};build();
      S.state='AWAY';S.at=ms();S.uncertain=!observed;
      const device=observed?.device || current.away?.device || current.pending?.device;
      S.away={device,name:deviceName(device)};S.note=observed ? '' : 'Checking where he is…';
      S.el.dataset.state='AWAY';syncDom();redraw();booting=false;schedulePoll(observed ? 20000 : 1);
    };
    const knownHome=c.away===null && c.pending===null && (!c.confirmed || c.confirmed.home && c.confirmed.cid===R().creatureId());
    if(!knownHome) {claim(40);return;}
    try {
      const w=await R().reconcile();S.bootError=null;S.bootTries=0;
      if(!w.home) claim(40,w);
    } catch(e) {
      S.bootError=e;
      // Existing home state is retained. No move is inferred and no transfer is retried.
      if(!document.hidden && S.bootTries<4) {clearTimeout(S.bootTimer);S.bootTimer=setTimeout(boot,Math.min(15000,1000*Math.pow(3,S.bootTries++)));}
    } finally {booting=false;}
  }

  function available() {
    // 5.3: the iPhone web app too (EYES_IOS_ABILITIES: the site that carries the native ability ports). Its
    // browser limits are handled where they matter: no haptics (buzz), Vision's permission-gated camera with a
    // typed-code fallback, and boot() below for refreshes, suspensions and trimmed storage.
    if (root.EYES_WEB && !root.EYES_IOS_ABILITIES) return false;
    return !!(root.EyesFirebase && root.EyesRoam && root.crypto && crypto.subtle);
  }
  const register = () => root.EyesAbility && EyesAbility.register({
    id: 'slingshot', label: 'Slingshot', icon: ICON, available, wheel: false,      // 5.2: reached through Play (play-hub.js)
    entry: 'SLING_OPEN', states: STATES, claims: ['AWAY'],
    activate, pose, fps, frame, back, interrupt, suspend
  });
  if (!register()) addEventListener('DOMContentLoaded', register, { once: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();

  root.EyesSlingshot = {
    fromCode, resume,
    open: (code) => (root.EyesAbility ? EyesAbility.launch('slingshot', code ? 'code' : 'api') && (code ? setTimeout(() => handleCode(code), 80) : true) : false),
    state: () => S.state,
    connectionReport:()=>R().diagnostics(),
    phase,
    diagnostics: () => ({ state: S.state, phase: phase(), target: S.target, ready: S.ready, tension: Math.round(S.tension * 100) / 100, away: S.away, note: S.note, devices: Object.keys(S.devices).length, stats: { ...S.stats } }),
    // test-only hooks (not reachable from any screen)
    _pull: (dx, dy) => { if (S.state === 'SLING_OPEN' && S.g) { const g = S.g; down({ clientX: g.cx, clientY: g.cy, pointerId: 99, preventDefault() {}, target: { setPointerCapture() {} } }); move({ clientX: g.cx + dx, clientY: g.cy + dy, pointerId: 99 }); return true; } return false; },
    _release: () => up({ pointerId: 99 }),
    _recall: () => recall()
  };
})(window);
