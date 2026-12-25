'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    { Presence, ease, mix } = HavenPresence;
  const phone = window.Phone,
    start = performance.now();
  const now = () => performance.now() - start;
  let apps = [],
    notifications = [],
    noticeItem = null,
    noticeUntil = 0,
    noticeHideAt = 0;
  // Calm frame rate: what the eye idles at between blinks, glances and reactions.
  const CALM_FPS = 12;
  let wake = 0,
    pointerActive = false,
    calmFrames = 0,
    drawMs = 0,
    eyeStats = null;
  // Eye stats: sampled every few seconds while the home screen is showing, read out in Settings.
  {
    let mark = { frames: 0, calm: 0, ms: 0, at: performance.now() };
    setInterval(() => {
      const at = performance.now(),
        f = frames - mark.frames;
      if (visibility && !panel && f > 0)
        eyeStats = {
          fps: (f * 1000) / (at - mark.at),
          calm: (calmFrames - mark.calm) / f,
          ms: (drawMs - mark.ms) / f
        };
      mark = { frames, calm: calmFrames, ms: drawMs, at };
    }, 5000);
  }
  function showEyeStats() {
    const el = document.getElementById('eyeStats');
    if (!el) return;
    el.textContent = eyeStats
      ? `${eyeStats.fps.toFixed(0)} frames a second · resting ${Math.round(eyeStats.calm * 100)}% of the time · ${eyeStats.ms.toFixed(1)} ms per frame · screen ${Math.round(1000 / pace.vs)} Hz${pace.level ? ` · lighter drawing (step ${pace.level}) because frames were running slow` : ''}`
      : 'Spend a few seconds on the home screen, then check back.';
    const m = personality.diagnostics().mood,
      words = [];
    if (personality.diagnostics().asleep) words.push('asleep');
    else {
      if (m.sleepiness > 0.55) words.push('sleepy');
      else if (m.energy > 0.7) words.push('lively');
      if (m.curiosity > 0.55) words.push('curious');
      if (m.content > 0.65) words.push('content');
      if (m.missing > 0.4) words.push('missed you');
    }
    el.textContent += ' · Mood: ' + (words.join(', ') || 'easygoing');
  }
  // Browser ability controls own their touches, not the home gesture tracker.
  // Safari may cancel a pointer when an overlay is hidden; never retain that touch.
  const isWebAbilityTouch = e => window.EYES_IOS_ABILITIES && (
    !!window.EyesAbility?.owner?.() ||
    !!e.target?.closest?.('#abilitySatellite,#eyesIris,#eyesSolo,#eyesGba,.eo-layer,#eyesSat,#abilityWheel,#arcade,#pocket,#vision,#weather,#wxPlace,#eyesDock,#eyesPlaytime,#eyesPlay,#eyesContact'));
  const clearHomePointer = () => { pointerActive = false; };
  addEventListener('pointerdown', e => { pointerActive = !isWebAbilityTouch(e); }, true);
  addEventListener('pointerup', clearHomePointer, true);
  addEventListener('pointercancel', clearHomePointer, true);
  if (window.EYES_IOS_ABILITIES) {
    addEventListener('lostpointercapture', clearHomePointer, true);
    addEventListener('touchend', clearHomePointer, true);
    addEventListener('touchcancel', clearHomePointer, true);
    addEventListener('blur', clearHomePointer);
    addEventListener('pagehide', clearHomePointer);
    document.addEventListener('visibilitychange', clearHomePointer);
  }
  let motion = read('haven.fresh.motion', 'auto'),
    systemMotion = true,
    visibility = true,
    panel = null,
    raf = 0,
    lastFrame = -1000,
    frames = 0;
  // 4.5.1 · Smoothness. Frames are timed by the display's own beat (the requestAnimationFrame timestamp), and a
  // frame rate is turned into "every n-th refresh" of whatever the screen is actually running at (60, 90, 120 Hz
  // or an adaptive rate that changes), so frames come evenly instead of in uneven pairs. If drawing the Eye keeps
  // costing more than the phone's frame budget (after an OS update, say), the drawing gets lighter for the rest of
  // the session: first fewer pixels and no soft shadows, then fewer pixels again. Nothing is stored.
  const pace = { vs: 1000 / 60, lastTs: 0, level: 0, ema: null, over: 0 };
  const DPR_CAP = [1.75, 1.4, 1.1];
  window.EyesPace = () => ({ hz: Math.round(1000 / pace.vs), level: pace.level, ms: pace.ema == null ? null : Math.round(pace.ema * 10) / 10 });   // read-only, for diagnostics
  let w = 0,
    h = 0,
    dpr = 1,
    model = null,
    lastState = {},
    touchStart = null,
    longTimer = null;
  const canvas = $('world'),
    ctx = canvas.getContext('2d', { alpha: true });
  let musicTone = null,
    captureState = 'off',
    mediaHold = 0;
  // Paused music keeps its controls in the eye for a while, so play is one tap away.
  const PAUSE_LINGER_MS = 180000;
  // 4.4.2: the music controls only come up for music that is really playing.
  //  · A new play has to hold for PLAY_SETTLE_MS before the Eye switches to music (buffering blips, a
  //    video peeking, a voice note or an app grabbing the session for a moment no longer pull it up).
  //  · Paused controls only linger after something actually played for a while.
  //  · Put-away controls only come back on their own for a real resume, not a stutter (audio-focus
  //    hiccups, Bluetooth reconnects), and tapping the Eye, Home or Back only bring back music that is
  //    playing or was paused recently. Older paused sessions leave the Eye alone.
  const PLAY_SETTLE_MS = 2500,
    LINGER_MIN_PLAY_MS = 12000,
    RESUME_UNHIDE_GAP_MS = 8000,
    USER_PRESS_MS = 4000;
  let mediaPlaySince = 0,
    mediaPausedAt = 0,
    mediaUserAt = 0,
    mediaSettle = 0,
    mediaStale = 0;
  const pausedLongAgo = (m) => !m?.playing && Date.now() - mediaPausedAt > PAUSE_LINGER_MS;
  const captureNoticeSeen = new Set();
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }
  const core = new Presence(present);
  let living = null;   // 4.8 The Living Eye (eyes-living.js), created once personality and play exist
  // 4.4.8: the charging heartbeat that lives inside the iris (eyes-heartbeat.js). Absent, nothing changes.
  const heartbeat = window.createEyesHeartbeat ? createEyesHeartbeat() : null;
  // 4.7.2: the Volume Iris (eyes-volume-iris.js). Created at the end, once everything it checks exists.
  let volumeIris = null;
  const eyeDive = createEyeDive();
  const appManager = createHavenAppManager({
    $,
    read,
    save,
    native,
    toast,
    getApps: () => apps,
    dive: (point) => diveInto(point),
    openDrawer: () => openPanel('drawer'),
    hideDrawerForDrag: () => hideDrawerForDrag(),
    hidePanelForOverlay: () => hidePanelForOverlay(),
    restorePanelAfterOverlay: (id) => restorePanelAfterOverlay(id),
    react: livingEvent
  });
  // Tips: each hidden gesture is explained once, when it first matters, while the eye looks at it.
  const tips = createHavenTips({
    read,
    save,
    now,
    look: (point) => {
      const x = Math.max(-1, Math.min(1, (point.x - innerWidth * 0.5) / (innerWidth * 0.39))),
        y = Math.max(-1, Math.min(1, (point.y - innerHeight * 0.49) / (innerHeight * 0.34)));
      core.aim(x, y, now(), 220);
      schedule();
    }
  });
  const eyeCentre = () => ({
    x: innerWidth * 0.5,
    y: innerHeight * 0.49,
    size: Math.min(innerWidth * 0.235, 101, innerHeight * 0.125)
  });
  // 4.4.9 polish (eyes-polish.js): the drawer that pours from the pupil, the clock face, remarks.
  window.EyesPolishHost = {
    core,
    tips,
    now,
    eyeCentre,
    panel: () => panel,
    react: (name) => {
      const ok = core.react(name, now());
      draw(now());
      schedule();
      return ok;
    },
    motion: () => !!core.motion,
    visible: () => visibility
  };
  // Personality: temperament, idle habits, greetings, touch and sleep (personality.js).
  const personality = createPersonality({
    core,
    read,
    save,
    now,
    eye: () => eyeCentre(),
    schedule: () => schedule()
  });
  for (const [type, name] of [
    ['pointerdown', 'down'],
    ['pointermove', 'move'],
    ['pointerup', 'up'],
    ['pointercancel', 'cancel']
  ])
    addEventListener(type, (e) => visibility && !panel && personality.pointer(name, e), true);
  const iris = createIris({
    $,
    now,
    core,
    draw,
    native,
    read,
    save,
    showNotice,
    getIrisApps: () => appManager.irisItems(),
    activateShortcut: (item, point) => appManager.activate(item, null, point),
    dismissMusic: () => dismissMusic(),
    used: (id) => tips.used(id),
    dismissItem: (item) => dismissFromEye(item)
  });
  const skins = createHavenSkins({ read, save, draw, now });
  const eyeDetail = createEyeDetail();
  const link = createHavenLinkUI({
    $,
    native,
    core,
    iris,
    now,
    openPanel,
    getPanel: () => panel,
    draw,
    schedule
  });
  // 3.2 senses: tilt to look, bedside sleep, their eye resting nearby (eyes-senses.js)
  const senses = window.createEyesSenses
    ? createEyesSenses({ core, personality, now, schedule: () => schedule(), eyeCentre, panelOpen: () => !!panel, visible: () => visibility })
    : null;
  // 4.0 play: chase the light, staring contest (eyes-play.js)
  const play = window.createEyesPlay ? createEyesPlay({ core, personality, now, schedule: () => schedule(), eyeCentre }) : null;
  // 4.8 The Living Eye: emotions, curiosity, independent play, reunions and rare moments. It lives only inside
  // draw() and steps aside at once for anything the owner is doing (or any screen that isn't the Eye).
  living = window.createEyesLiving
    ? createEyesLiving({
        core, personality, now, read, save, eyeCentre, schedule: () => schedule(),
        lowPower: () => !!(core.state.saver || core.state.battery <= 20),
        blocked() {
          if (!visibility || document.hidden || !HavenDNA.has() || !$('install').hidden || !$('welcome').hidden) return 'hidden';
          if (window.HavenAwakening && HavenAwakening.open) return 'awakening';
          if (homeHeld) return 'scene';
          if (window.EyesBreach && EyesBreach.active()) return 'breach';   // 9.0
          if (window.EyesGlass && EyesGlass.out) return 'glass';   // 8.0 experiment: he is through the glass
          if (panel) return 'panel';
          if (window.EyesAbility && EyesAbility.state() !== 'IDLE') return 'ability';
          if (window.EyesContact && EyesContact.isOpen && EyesContact.isOpen()) return 'contact';
          if (window.EyesHangout && EyesHangout.busy && EyesHangout.busy()) return 'hangout';
          if (window.EyesDuel && EyesDuel.isOpen && EyesDuel.isOpen()) return 'duel';
          if (window.EyesPlaytime && EyesPlaytime.active && EyesPlaytime.active()) return 'play';
          if (play && play.busy()) return 'play';
          if (eyeDive.active(now())) return 'dive';
          if (!$('notice').hidden) return 'notification';
          if (folderOpen() || iris.reachOpen() || iris.busy() || iris.flinging()) return 'iris';
          if (appManager.dragActive() || pointerActive) return 'touch';
          if ($('home').classList.contains('music-focus')) return 'focus';
          if (typeof volumeIris !== 'undefined' && volumeIris && volumeIris.active(now())) return 'volume';
          return '';
        }
      })
    : null;
  // a game needs the home screen: close The Optic (or any panel) first, which also restarts the draw loop
  if (play) for (const k of ['startLight', 'startStare']) { const f = play[k]; play[k] = (...a) => { if (panel) closePanel(); return f(...a); }; }
  function native(method, ...args) {
    try {
      if (phone && typeof phone[method] === 'function') phone[method](...args);
    } catch {
      toast('Reopen EYES to reconnect to your phone.');
    }
  }
  // Gesture coordinates become an eye direction, not another global color/state mode.
  function livingEvent(kind, point) {
    const t = now(),
      sx = Number(point?.x),
      sy = Number(point?.y);
    const x = Number.isFinite(sx)
      ? Math.max(-1, Math.min(1, (sx - innerWidth * 0.5) / Math.max(1, innerWidth * 0.39)))
      : 0;
    const y = Number.isFinite(sy)
      ? Math.max(-1, Math.min(1, (sy - innerHeight * 0.49) / Math.max(1, innerHeight * 0.34)))
      : 0;
    if (kind === 'inspect' && personality.observe) personality.observe('explore');
    if (kind === 'follow') core.follow(x, y, t);
    else if (kind === 'place' || kind === 'release') core.releaseFollow(t, kind === 'place');
    else if (kind === 'inspect') core.watch(point?.id || 'target', x, y, t);
    else core.notice(kind, x, y, t);
    if (window.EyesLivingUI) EyesLivingUI.drag(kind, point);   // 8.6: the weight of what is being carried
    if (!core.motion) draw(t);
    schedule();
  }
  function escTime(ms) {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function formatDuration(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function toast(text) {
    $('toast').textContent = window.EyesBrand ? EyesBrand.text(text) : text;
    $('toast').hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => ($('toast').hidden = true), 3500);
  }
  function resize() {
    w = innerWidth;
    h = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, DPR_CAP[pace.level]);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(now());
  }
  function setMotion(value) {
    motion = ['auto', 'on', 'gentle', 'off'].includes(value) ? value : 'auto';
    save('haven.fresh.motion', motion);
    $('motion').value = motion;
    syncMotion();
  }
  function syncMotion() {
    // Only Off stops him. Reduced motion (Auto) or Gentle keeps him alive, just calmer.
    const on = motion !== 'off',
      gentle = motion === 'gentle' || (motion === 'auto' && !systemMotion);
    document.documentElement.dataset.motion = on ? 'on' : 'off';
    core.setGentle(gentle);
    core.setMotion(on, now());
    stopLoop();
    raf = 0;
    draw(now());
    schedule();
  }
  let homeHeld = false;   // 4.1: a full-screen scene (Eye Contact) covers him; nothing to draw
  function eyeCanAnimate() {
    if (homeHeld) return false;
    if (window.EyesLivingUI && EyesLivingUI.needs()) return true;   // 8.6: a flourish is still crossing the screen
    return (
      !panel ||
      panel === 'inbox' ||
      panel === 'linkSheet' ||
      (panel === 'drawer' && !$('drawer').classList.contains('expanded'))
    );
  }
  function schedule() {
    if (wake) {
      clearTimeout(wake);
      wake = 0;
      raf = 0;
    }
    if (!raf && visibility && core.motion && eyeCanAnimate()) raf = requestAnimationFrame(loop);
  }
  function loop(ts) {
    raf = 0;
    if (!visibility || !core.motion || !eyeCanAnimate()) return;
    // the display's real refresh interval, learned from back-to-back callbacks (adaptive refresh moves it)
    const tsNow = typeof ts === 'number' ? ts : performance.now(), gap = tsNow - pace.lastTs;
    if (pace.lastTs && gap > 4 && gap < 45 && !wake) pace.vs += (Math.min(gap, 34) - pace.vs) * 0.08;
    pace.lastTs = tsNow;
    eyeDive.check(now(), visibility);
    const t = Math.min(now(), tsNow - start),
      grooving =
        core.mode === 'music' &&
        core.state.media?.playing &&
        !core.state.saver &&
        core.state.battery > 20,
      profileFps = HavenPresence.profile(core.state).fps,
      // 4.4.3: abilities ask for frames only while they move (wheel unfolding, Vision's transformation)
      abilityFps = window.EyesAbility
        ? EyesAbility.fps(t, { lowPower: core.state.saver || core.state.battery <= 20 })
        : 0,
      // 4.4.8: frames only while a heartbeat is actually travelling through the iris; 0 between beats
      beatFps = heartbeat
        ? heartbeat.fps(t, { lowPower: core.state.saver || core.state.battery <= 20, asleep: core.asleep })
        : 0,
      // 4.7.2: frames only while the Volume Iris is showing; 0 otherwise
      volFps = volumeIris ? volumeIris.fps(t, core.state.saver || core.state.battery <= 20 || pace.level > 0) : 0,
      // 8.0 experiment: how often the world behind the glass is worth drawing; 0 in Classic
      glassFps = window.EyesGlass ? EyesGlass.fps(t, core.state.saver || core.state.battery <= 20) : 0,
      // 8.6: frames only while something of the Living Interface is moving; 0 otherwise
      livingFps = window.EyesLivingUI ? EyesLivingUI.fps() : 0,
      // 9.0: frames only while a BREACH scene is running; 0 otherwise
      breachFps = window.EyesBreach ? EyesBreach.fps() : 0,
      calm =
        !pointerActive &&
        !iris.flinging() &&
        !eyeDive.active(t) &&
        !(core.mode === 'music' && core.state.media?.playing) &&
        !core.busy(t) &&
        !(window.HavenLife && HavenLife.busy(t)) &&
        !(window.EyesVisits && EyesVisits.active(t)) &&
        !(play && play.busy()) &&
        !abilityFps &&
        !beatFps &&
        !volFps &&
        !livingFps &&
        !breachFps &&
        glassFps <= 30,
      ownFps = eyeDive.active(t)
        ? 60
        : abilityFps
          ? abilityFps
          : volFps
          ? Math.max(volFps, beatFps)
          : beatFps
          ? beatFps
          : grooving
          ? 45
          : calm
            ? Math.min(core.asleep ? CALM_FPS / 2 : CALM_FPS, profileFps)
            : core.stage === 'rest' && !core.activeReaction(t)
              ? profileFps
              : core.state.saver || core.state.battery <= 20
                ? profileFps
                : 45,
      fps = Math.max(ownFps, glassFps, livingFps, breachFps);
    // Asleep, even his dreams stay gentle on the battery.
    const rate = core.asleep && !volFps && !breachFps ? Math.min(fps, 15) : fps;
    // every n-th refresh, so the spacing is even at any refresh rate
    const n = Math.max(1, Math.round(1000 / rate / pace.vs)), every = n * pace.vs;
    if (t - lastFrame >= every - pace.vs * 0.5) {
      lastFrame = t;
      const started = performance.now();
      draw(t);
      const cost = performance.now() - started;
      drawMs += cost;
      frames++;
      if (calm) calmFrames++;
      else govern(cost, every);
    }
    // At low frame rates, sleep until the next frame instead of waking on every display refresh.
    const wait = lastFrame + every - now();
    if (wait > 20) {
      raf = -1;
      wake = setTimeout(() => {
        wake = 0;
        raf = 0;
        schedule();
      }, wait - 10);
    } else schedule();
  }
  // 4.5.1: if moving frames keep costing more than ~70 % of their slot for about 3 s, draw lighter (one step at a time)
  function govern(cost, every) {
    if (pace.level >= 2) return;
    pace.ema = pace.ema == null ? cost : pace.ema + (cost - pace.ema) * 0.08;
    const budget = Math.max(7, Math.min(every, 1000 / 45) * 0.7), t = performance.now();
    if (pace.ema > budget) { if (!pace.over) pace.over = t; else if (t - pace.over > 3000) { pace.level++; pace.over = 0; pace.ema = null; resize(); } }
    else pace.over = 0;
  }
  // Anything that calls schedule() wakes a sleeping loop at once, so reactions start without delay.
  function stopLoop() {
    cancelAnimationFrame(raf);
    clearTimeout(wake);
    raf = 0;
    wake = 0;
  }
  const musicBeat = { on: false, n: 0 };
  function draw(t) {
    model = core.sample(t);
    if (!ctx || !w) return;
    if (window.EyesBreach) EyesBreach.before(t);   // 9.0: may begin or must stop, before anybody draws
    // 8.0 experiment: true while he is through the glass and painted there instead of here
    const glassBody = !!(window.EyesGlass && EyesGlass.running) && EyesGlass.step(t, { w, h, blocked: glassBlocked(), still: !core.motion, low: core.state.saver || core.state.battery <= 20 }),
      glassOut = glassBody && EyesGlass.out;   // 8.5: glassBody: he is drawn solid, at home too. glassOut: he has left
    // 4.4.3: an ability (Vision) that owns the iris shapes the Eye here. Idle, this is null and nothing changes.
    const ab = window.EyesAbility ? EyesAbility.pose(t) : null;
    // The body grooves: a bob on the beat and a sway every two beats, shaped by Music energy.
    const groove = model.music > 0.001 ? iris.groove(t) : null;
    // 4.4: it blinks while you listen, on a phrase boundary (every 4th beat), never during a press or drag
    core.music.touch = pointerActive || iris.busy() || iris.flinging();
    if (groove && groove.playing) {
      const up = groove.beat > 0.8 && !musicBeat.on;
      if (groove.beat > 0.8) musicBeat.on = true; else if (groove.beat < 0.4) musicBeat.on = false;
      if (up && ++musicBeat.n % 4 === 0) core.musicBeat(t);
    }
    model.groove = groove;
    if (groove) {
      const mm = HavenPresence.ease(model.music),
        shape = { drift: [0.45, 0.05, 4], flow: [0.75, 0.032, 3], pulse: [1.05, 0.02, 2] }[
          groove.mood
        ] || [0.75, 0.03, 3];
      const [bob, sway, swayPx] = shape,
        pp = model.pose,
        b = groove.beat * bob * mm;
      pp.sy *= 1 - 0.06 * b;
      pp.sx *= 1 + 0.042 * b;
      pp.y += 4 * b;
      pp.tilt += sway * groove.sway * mm * groove.play;
      pp.x += swayPx * groove.sway * mm * groove.play;
      pp.glow *= 1 + 0.12 * b + 0.35 * groove.drop + 0.1 * groove.resume;
      pp.focus *= 1 + 0.03 * b + 0.06 * groove.drop;
    }
    // Quirks: its own little habits, only while it is resting and nothing else is happening.
    // 4.8: its feelings and its own little sequences, on this frame's body (eyes-living.js)
    if (living) living.apply(model, t, ab);
    if (window.HavenLife)
      HavenLife.apply(
        model,
        t,
        core.motion &&
          core.stage === 'rest' &&
          core.mode !== 'music' &&
          core.mode !== 'alert' &&
          !core.asleep &&
          !core.activeReaction(t) &&
          !eyeDive.active(t) &&
          !panel &&
          !ab &&
          !(window.EyesBreach && EyesBreach.active())
      );
    if (ab) {
      const p0 = model.pose, n = ab.neutral;
      p0.tilt = mix(p0.tilt, 0, n);
      p0.sx = mix(p0.sx, 1, n);
      p0.sy = mix(p0.sy, 1, n);
      p0.x = mix(p0.x, 0, n);
      p0.y = mix(p0.y, 0, n);
      p0.focus = mix(p0.focus, 1, n);
      model.gaze = { x: mix(model.gaze.x, ab.gaze.x, ab.look), y: mix(model.gaze.y, ab.gaze.y, ab.look) };
      model.lift = mix(model.lift || 0, 0, n);
      // 4.4.4: an ability may also flinch or brighten the body (Arcade). Absent, nothing changes.
      if (ab.bodySx) p0.sx *= ab.bodySx;
      if (ab.bodySy) p0.sy *= ab.bodySy;
      if (ab.glow) p0.glow *= ab.glow;
      // 4.6.6: Play moves the whole creature (a lean, a hop, hiding at an edge). Absent, nothing changes.
      if (ab.dx) p0.x += ab.dx;
      if (ab.dy) p0.y += ab.dy;
      if (ab.tilt) p0.tilt += ab.tilt;
    }
    const diveHome = { x: w * 0.5, y: h * 0.49 },
      diveSize = Math.min(w * 0.235, 101, h * 0.125),
      dived = eyeDive.apply(model.pose, t, diveHome, diveSize);
    model.dive = eyeDive.phase;
    if (window.EyesGlass && EyesGlass.easing) EyesGlass.carry(model.pose, diveSize);   // 8.0: called home mid-flight
    if (window.EyesBreach && EyesBreach.easing) EyesBreach.carry(model.pose);   // 9.0: the same, let go in mid-scene
    const br = window.EyesBreach ? EyesBreach.step(t, { w, h }) : null;   // 9.0: where he is in a BREACH scene; null when there is none
    // 4.7.2: the Volume Iris shapes the body a hair (alert at high volume, settling toward silence).
    // Neutral once it has dissolved; it never touches music, ability or reaction state.
    const vol = volumeIris && !ab ? volumeIris.shape(t) : null;
    if (vol) {
      model.pose.sx *= vol.sx;
      model.pose.sy *= vol.sy;
      model.pose.y += vol.dy;
    }
    model.volumeIris = vol ? { a: vol.a, level: vol.level, muted: vol.muted } : null;
    // 8.6 Living Interface (living-ui.js): what your touch does to him this frame. null at Original: nothing changes.
    if (window.EyesLivingUI) EyesLivingUI.volume(vol ? vol.level : null);
    const li = window.EyesLivingUI ? EyesLivingUI.shape(t, {
      pose: model.pose, w, h, size: diveSize, quiet: !!ab, touch: pointerActive, tint: (intensity, alpha) => color(model, intensity, alpha),
      busy: !!glassBlocked() || glassOut || !!br
    }) : null;
    if (li && !ab) {
      const gl = (n) => Math.max(-1, Math.min(1, n));
      model.gaze = { x: gl(model.gaze.x * li.gk + li.gx), y: gl(model.gaze.y * li.gk + li.gy) };
    }
    const v = model,
      p = v.pose,
      breathing = v.breathe,
      m = ease(v.music) * (ab ? 1 - ab.hush : 1),
      cx = w * 0.5 + v.gaze.x * 3 + p.x,
      cy = h * 0.49 + v.gaze.y * 2 - v.lift * 7 + p.y;
    const focusAmount = iris.focusAmount(t);
    const liveAudio = iris.capturedFrame(t);
    model.musicCapture = iris.captureInfo(t);
    musicTone = iris.toneAt(t);
    model.musicPalette = {
      source: musicTone.source,
      primary: musicTone.primary,
      secondary: musicTone.secondary,
      strength: musicTone.strength
    };
    model.musicMood = iris.moodShape();
    model.eyeSkin = skins.value;
    const size =
        mix(
          Math.min(w * 0.235, 101, h * 0.125) *
            (1 + focusAmount * 0.115) *
            (1 + (liveAudio?.bass || 0) * 0.06),
          ab ? ab.size : 0,
          ab ? ab.grow : 0
        ) * (ab && ab.scale ? ab.scale : 1),
      rx = mix(size, size * 1.18, m) * (1 + breathing * 0.014 + v.lift * 0.025) * (ab && ab.rxK ? ab.rxK : 1),
      ry = mix(size * 1.055, size * 1.015, m) * (1 + breathing * 0.021 + v.lift * 0.035) * (ab && ab.ryK ? ab.ryK : 1);
    ctx.clearRect(0, 0, w, h);
    const tintNow = (intensity, alpha) => color(v, intensity, alpha),
      material = skins.palette(),
      DNA = window.HavenDNA,
      ownColours = skins.value === 'original',
      lowPower = core.state.saver || core.state.battery <= 20 || pace.level > 0;
    // Lids open fully while music controls live inside the eye.
    const vibe = groove
      ? (() => {
          const b = groove.beat,
            q = { drift: [0.24, 0.1, 0.15], flow: [0.1, 0.04, 0.3], pulse: [0.05, 0.02, 0.42] }[
              groove.mood
            ] || [0.1, 0.04, 0.3];
          const playing = [q[0], q[1] + q[2] * b],
            paused = [0.3, 0.06];
          return [
            mix(paused[0], playing[0], groove.play),
            mix(paused[1], playing[1], groove.play)
          ].map((x) => x * (1 - focusAmount));
        })()
      : [0, 0];
    const mblink = (v.eye?.blink || 0) * m;          // 4.4: a blink still closes the lids while music lives in the eye
    const lids = {
        upper: Math.max(mix(Math.min(1, (v.eye?.upper || 0) + (DNA ? DNA.lid() : 0)), vibe[0], m), mblink),
        lower: Math.max(mix(v.eye?.lower || 0, vibe[1], m), mblink * 0.92)
      },
      pupilScale = mix(v.eye?.pupil || 1, 1, m) * (DNA ? DNA.looks().pupil : 1);
    // 4.4.8: the heartbeat tightens the pupil and swells the iris a hair on each beat. It steps aside for
    // music, abilities and alerts, which own the iris while they're up.
    const beatOn = !!heartbeat && core.motion && !ab && m < 0.5 && core.mode !== 'alert',
      beatBody = beatOn ? heartbeat.shape(t, { gentle: core.gentle }) : { pupil: 1, iris: 1 },
      eyePupil = (ab ? mix(pupilScale, ab.pupil, ab.k) : pupilScale) * beatBody.pupil * (ab && ab.pupilK ? ab.pupilK : 1);
    if (vol) {
      // awake enough to show you, even from a nap; wider at high volume, relaxed toward silence
      if (core.asleep) lids.upper = mix(lids.upper, Math.min(lids.upper, 0.48), vol.peek);
      lids.upper = Math.max(lids.upper * (1 - vol.lidOpen), vol.lidRest);
      lids.lower *= 1 - vol.lidOpen * 0.5;
    }
    if (ab) {
      lids.upper *= 1 - ab.open;
      lids.lower *= 1 - ab.open;
      if (ab.lid) lids.upper = Math.max(lids.upper, ab.lid);   // 4.4.4: a disappointed droop
    }
    if (li && !ab) {
      lids.upper = Math.max(Math.min(1, lids.upper * (1 - li.lid) + li.up * (li.up > 0 ? 1 : lids.upper)), li.blink);
      lids.lower = Math.max(lids.lower * (1 - li.lid), li.blink * 0.8);
    }
    model.lids = lids;
    const volumeShading = iris.shading(t);
    // One renderer for every eye (eye-render.js): the home screen adds its music and skin layers.
    // 5.1: Free Roam. While he is away on another device the socket is empty (ab.vacant): nothing of him is
    // painted and Slingshot draws the quiet empty socket itself. ab.reveal lets an ability form or dissolve him.
    const painter = glassBody ? (c, P) => EyesGlass.paint(P, c) : window.EyesGlass && EyesGlass.running ? (c, P) => EyesGlass.home(c, P) : HavenRender.paintEye;   // 8.0 experiment
    if (li) EyesLivingUI.behind(ctx, { cx, cy, rx, ry, pose: p, back: window.EyesAbility && EyesAbility.paintBehind && EyesAbility.hasBehind() ? EyesAbility.paintBehind : null });
    // 9.2: Gloop's own lids are painted over him (skins.paintAround); as those fade out the usual ones take over
    const gooK = skins.gooey && !glassBody && !(ab && ab.vacant) ? Math.max(m, ab ? ab.k : 0) : 1;
    // 9.0: in a BREACH scene the very same picture of him is painted a moment later, wherever he is, on the scene's own canvas
    let eyeP = null;
    const drawn = ab && ab.vacant ? { gx: 0, gy: 0, irisRadius: 0, irisOpacity: 0, pupilR: 0, light: 0, size, rx, ry } : (br ? (c, P) => { eyeP = P; return { gx: 0, gy: 0, irisRadius: 0, irisOpacity: 0, pupilR: 0, light: 0, size, rx, ry }; } : painter)(ctx, {
      cx, cy, size, rx, ry, pose: p, gaze: v.gaze, lids: gooK < 1 && !br ? { upper: lids.upper * gooK, lower: lids.lower * gooK } : lids, lidColor: skins.lidColor(), gooey: skins.gooey, t, music: m, reveal: ab && ab.reveal ? ab.reveal : undefined,
      pupilScale: eyePupil * (vol ? vol.pupil : 1) * (li && !ab ? li.pupil : 1),
      pupilAlpha: ab ? 1 - ab.lens : li ? 1 - li.open : 1,
      light: v.light * (vol ? vol.light : 1) * (li ? li.light : 1), breathing, sleepDim: v.eye?.sleep || 0, energy: v.energy,
      color: tintNow, material, own: ownColours, motion: core.motion, lowPower,
      haloBoost: (groove?.beat || 0) * 0.6 + (groove?.drop || 0) + (vol ? vol.halo : 0),
      irisLightK: (volumeShading === null ? 1 : mix(1, 0.44 + 0.56 * volumeShading.level, volumeShading.amount)) * (vol ? vol.irisLight : 1),
      irisScaleK:
        (volumeShading === null ? 1 : mix(1, 0.82 + volumeShading.level * 0.32, volumeShading.amount)) *
        (vol ? vol.irisScale : 1) *
        (ab ? mix(1, ab.iris / (0.62 * (DNA ? DNA.looks().iris : 1)), ab.k) : 1) *
        beatBody.iris * (li && !ab ? li.iris : 1),
      hooks: {
        paintBody: (c, o) => skins.paintBody(c, { ...o, motion: core.motion, lowPower }),
        paintSkinIris: (c, o) => skins.paintIris(c, { ...o, motion: core.motion, gaze: v.gaze, pose: p, music: m, lowPower }),
        paintMaterial: (c, o) => {
          (paintLivingMaterial(c, { ...o, v, music: m, lowPower }), living && living.paintIris(c, { ...o, music: m, lowPower, tint: (intensity, alpha) => color(v, intensity, alpha) }));
          if (beatOn)
            heartbeat.paint(c, {
              ...o, pupilR: o.size * 0.17 * eyePupil, lowPower, alpha: 1 - m * 2,
              tint: (intensity, alpha) => color(v, intensity, alpha)
            });
          if (li && !ab) EyesLivingUI.inside(c, o);
        },
        // Music filaments are painted inside the existing clipped iris, not layered above it.
        paintMusic: (c, o) => {
          model.musicVisualizer = iris.paintMusic(c, {
            t, morph: m, size, gx: o.gx, gy: o.gy,
            tint: (intensity, alpha) => color(v, intensity, alpha),
            accentTint: (intensity, alpha) => color(v, intensity, alpha, true),
            still: !core.motion, lowPower
          });
        },
        paintMusicPupil: (ctx, { gx, gy, light }) => {
      // The pupil divides into two soft luminous lobes; there is no button disc.
          ctx.save();
          ctx.globalAlpha = m;
          const lobeLight = ctx.createLinearGradient(0, gy - size * 0.14, 0, gy + size * 0.14);
          lobeLight.addColorStop(0, color(v, 0.94, light * 0.45));
          lobeLight.addColorStop(0.5, `rgba(222,253,246,${light * 0.94})`);
          lobeLight.addColorStop(1, color(v, 0.94, light * 0.4));
          ctx.fillStyle = lobeLight;
          ctx.shadowColor = color(v, 0.9, 0.55);
          ctx.shadowBlur = size * 0.1;
          const play = groove ? groove.play : 1,
            beatPop = groove ? groove.beat * 0.14 : 0,
            slide = groove ? groove.skip * size * 0.13 : 0,
            px = gx + slide;
          const split = size * 0.064 * m,
            barW = mix(size * 0.12, size * 0.052, m),
            barH = mix(size * 0.04, size * 0.245, m) * (1 + beatPop) * mix(0.35, 1, play) * (vol ? vol.bars : 1);
          ctx.globalAlpha = m * play * (1 - 0.5 * Math.abs(groove ? groove.skip : 0));
          capsule(px - split - barW / 2, gy - barH / 2, barW, barH, ctx);
          ctx.fill();
          capsule(px + split - barW / 2, gy - barH / 2, barW, barH, ctx);
          ctx.fill();
          // Paused: the two lobes melt into a soft play triangle that breathes while it waits.
          if (play < 0.999) {
            const k = 1 - play,
              s = size * (0.6 + 0.4 * k) * (1 + 0.035 * breathing);
            ctx.globalAlpha = m * k;
            ctx.beginPath();
            ctx.moveTo(px - s * 0.075, gy - s * 0.12);
            ctx.lineTo(px + s * 0.12, gy);
            ctx.lineTo(px - s * 0.075, gy + s * 0.12);
            ctx.closePath();
            ctx.lineJoin = 'round';
            ctx.lineWidth = size * 0.05;
            ctx.strokeStyle = lobeLight;
            ctx.stroke();
            ctx.fill();
          }
          ctx.restore();
          const spread = size * 0.66 * ease(m),
            fold = size * 0.125 * ease(m),
            foldAlpha = ease((m - 0.18) / 0.82);
          for (const side of [-1, 1]) {
            ctx.save();
            const disabled =
              side < 0 ? core.state.media?.previous === false : core.state.media?.next === false;
            ctx.globalAlpha = foldAlpha * (disabled ? 0.24 : 1);
            const foldLight = ctx.createRadialGradient(gx, gy, 0, gx, gy, size * 1.05);
            foldLight.addColorStop(0, color(v, 1.08, light * 0.8));
            foldLight.addColorStop(0.55, color(v, 1.04, light * 0.7));
            foldLight.addColorStop(0.85, color(v, 0.75, light * 0.26));
            foldLight.addColorStop(1, color(v, 0.55, 0));
            ctx.fillStyle = foldLight;
            ctx.shadowColor = color(v, 0.85, 0.2);
            ctx.shadowBlur = size * 0.018;
            irisFold(gx + side * spread, gy, fold, side, ctx);
            ctx.fill();
            // Luminous veins grow with each petal: directions without pasted-on buttons.
            if (foldAlpha > 0.1) {
              const px = gx + side * spread;
              ctx.beginPath();
              ctx.moveTo(px - side * size * 0.035, gy - size * 0.048);
              ctx.lineTo(px + side * size * 0.03, gy);
              ctx.lineTo(px - side * size * 0.035, gy + size * 0.048);
              ctx.lineWidth = Math.max(1.3, size * 0.018);
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.strokeStyle = color(v, 1.35, foldAlpha * (disabled ? 0.2 : 0.6));
              ctx.stroke();
            }
            ctx.restore();
          }
                }
      }
    });
    const { gx, gy, irisOpacity } = drawn;
    if (glassBody) { const q = skins.gooey && EyesGlass.goo; if (q && !br) skins.paintAround(ctx, { ...q, motion: core.motion, lowPower, alpha: (1 - m) * (ab ? 1 - ab.k : 1) }); }
    else if (!br && !(ab && ab.vacant)) skins.paintAround(ctx, { cx, cy, rx, ry, pose: p, motion: core.motion, lowPower, lids: gooK < 1 ? lids : null, alpha: (1 - m) * (ab ? 1 - ab.k : 1) });      // 9.2: a skin that does not stay inside its own outline
    if (li) EyesLivingUI.front(ctx, { cx, cy, rx, ry, pose: p, gx, gy, t, away: glassOut || !!br || !!(ab && ab.k > 0.02), sat: window.EyesAbility && EyesAbility.moon ? EyesAbility.moon() : null, rain: !!(EyesGlass.raining && EyesGlass.raining()) });
    eyeDive.paint(ctx, t, diveHome, diveSize, (intensity, alpha) => color(v, intensity, alpha));
    if (groove && !(ab && ab.k > 0.5))
      iris.paintRings(ctx, {
        t,
        cx,
        cy,
        size: size * mix(1, 1.12, m),
        tint: (intensity, alpha) => color(v, intensity, alpha),
        lowPower: core.state.saver || core.state.battery <= 20 || pace.level > 0
      });
    // 4.7.2: the Volume Iris ring and number, around the body, above the music rings
    if (vol)
      model.volumeIris.visual = volumeIris.paint(ctx, {
        t, cx, cy, size, music: m, focus: focusAmount,
        tint: (intensity, alpha) => color(v, intensity, alpha),
        accent: (intensity, alpha) => color(v, intensity, alpha, true),
        lowPower: core.state.saver || core.state.battery <= 20 || pace.level > 0
      });
    const signal =
      core.activeReaction(t) && core.reaction?.name?.startsWith('link-') ? core.reaction : null;
    model.linkEffect = signal
      ? { name: signal.name, amount: clamp((t - signal.at) / signal.duration) }
      : null;
    // 4.4 Distant Visits (eyes-visits.js): a friend's Eye that came by while you were away
    const visiting = !!(window.EyesVisits && EyesVisits.active(t));
    if (senses && !glassOut && !br) senses.paint(ctx, { t, cx, cy, size, linkActive: !!signal || visiting });
    if (visiting) EyesVisits.paint(ctx, { t, cx, cy, size });
    if (play) { play.tick(t); play.paint(ctx, t); }
    if (signal) paintLinkEnergy(t, cx, cy, size, signal, v);
    if (!glassOut && !br) paintPersonality(t, cx, cy, size, v);
    if (living && !glassOut && !br) living.paint(ctx, { t, cx, cy, size, tint: (intensity, alpha) => color(v, intensity, alpha), lowPower: core.state.saver || core.state.battery <= 20 });
    // Folder connections extend the iris outward into actual touchable app nodes.
    const orbit = appManager.constellation();
    model.constellation = orbit
      ? { active: true, count: orbit.points.length, points: orbit.points }
      : null;
    if (orbit) paintConstellation(orbit, t, v, cx, cy, size);
    // A real-media progress ring sits just outside the eye's clipped edge.
    model.musicFocus = iris.focusState(t);
    if (focusAmount > 0.002)
      model.musicFocus.visual = iris.paintFocus(ctx, {
        t,
        cx,
        cy,
        size,
        gx,
        gy,
        pose: p,
        tint: (intensity, alpha) => color(v, intensity, alpha),
        amount: focusAmount
      });
    const detail = $('musicFocusDetails');
    const showFocus = focusAmount > 0.008 && m > 0.5 && !$('music').hidden;
    detail.hidden = !showFocus;
    $('home').classList.toggle('music-focus', showFocus);
    $('playPause').setAttribute('aria-expanded', String(showFocus));
    if (showFocus) {
      const belowEye = h * 0.49 + size * 1.48;
      const lowest = h - (h < 650 ? 105 : 160);
      detail.style.top = Math.max(h * 0.49 + size * 1.22, Math.min(belowEye, lowest)) + 'px';
      detail.style.opacity = String(Math.min(1, focusAmount * 1.3));
      const timeline = iris.musicProgress(t);
      $('focusTimeline').hidden = !timeline;
      if (timeline) {
        const elapsed = formatDuration(timeline.positionMs),
          duration = formatDuration(timeline.durationMs);
        if ($('focusElapsed').textContent !== elapsed) $('focusElapsed').textContent = elapsed;
        if ($('focusDuration').textContent !== duration) $('focusDuration').textContent = duration;
      }
    }
    const screen = (x, y) => ({
      x: cx + x * p.sx * Math.cos(p.tilt) - y * p.sy * Math.sin(p.tilt),
      y: cy + x * p.sx * Math.sin(p.tilt) + y * p.sy * Math.cos(p.tilt)
    });
    const glint = screen(size * 0.74, -size * 0.74);
    iris.layout({
      cx: w * 0.5,
      cy: h * 0.49,
      size,
      width: w,
      height: h,
      glintX: glint.x,
      glintY: glint.y,
      eyeX: cx,
      eyeY: cy,
      eyeRX: rx * p.sx,
      eyeRY: ry * p.sy,
      tilt: p.tilt,
      music: m,
      diving: dived.diving
    });
    if (!(ab && ab.k > 0.5)) iris.paint(ctx, (intensity, alpha) => color(v, intensity, alpha));
    syncIrisMode(screen(-size * 0.9, size * 0.9));
    // 4.4.3: the Ability Satellite and wheel are painted into the Eye, and an active ability paints its parts
    if (window.EyesAbility)
      EyesAbility.frame(ctx, {
        t, cx, cy, size, rx: rx * p.sx, ry: ry * p.sy, pose: p, screen, drawn, w, h,
        insets: abilityInsets(),
        lids,                                   // 4.4.6: weather moments fade out while he blinks
        tint: (intensity, alpha) => color(v, intensity, alpha),
        motion: core.motion,
        lowPower
      });
    if (v.music > 0.001 || !$('music').hidden) {
      const positions = [
        screen(gx - size * 0.66 * ease(m), gy),
        screen(gx, gy),
        screen(gx + size * 0.66 * ease(m), gy)
      ];
      ['previous', 'playPause', 'next'].forEach((id, i) => {
        $(id).style.left = positions[i].x + 'px';
        $(id).style.top = positions[i].y + 'px';
        $(id).style.pointerEvents = $(id).disabled || (i !== 1 && v.music < 0.7) ? 'none' : 'auto';
      });
      $('track').style.top = h * 0.49 + size * 1.37 + 'px';
      $('artist').style.top = h * 0.49 + size * 1.37 + 19 + 'px';
      model.musicGeometry = {
        irisOpacity,
        bodyWidth: rx * 2 * p.sx,
        bodyHeight: ry * 2 * p.sy,
        controls: positions
      };
    }
    if (core.ripple && core.motion) {
      const u = clamp((t - core.ripple.at) / 650);
      if (u >= 1) core.ripple = null;
      else {
        ctx.beginPath();
        ctx.arc(core.ripple.x, core.ripple.y, 3 + ease(u) * 47, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(161,217,222,${(1 - u) * 0.23})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    if (noticeUntil && t > noticeUntil) hideNotice(t);
    if (noticeHideAt && t >= noticeHideAt) {
      $('notice').hidden = true;
      noticeHideAt = 0;
    }
    if (window.EyesGlass && EyesGlass.running) EyesGlass.render(t);
    if (br && eyeP) EyesBreach.render(ctx, (c, lit) => {
      const u = br.m, P = eyeP, q = P.pose;
      const Q = { ...P, lit, cx: mix(P.cx, br.x, u), cy: mix(P.cy, br.y, u),
        pose: { ...q, tilt: mix(q.tilt, br.rot, u), sx: mix(q.sx, br.k * br.sx, u), sy: mix(q.sy, br.k * br.sy, u), glow: q.glow * mix(1, br.glow, u) },
        gaze: { x: mix(P.gaze.x, br.gx, u), y: mix(P.gaze.y, br.gy, u) }, pupilScale: P.pupilScale * mix(1, br.pupil, u), sleepDim: P.sleepDim * (1 - u),
        lids: { upper: Math.max(mix(P.lids.upper, br.up, u), br.blink * u), lower: Math.max(mix(P.lids.lower, br.low, u), br.blink * 0.85 * u) } };
      (window.EyesGlass && EyesGlass.running ? EyesGlass.home : HavenRender.paintEye)(c, skins.gooey ? { ...Q, lids: { upper: 0, lower: 0 } } : Q);
      skins.paintAround(c, { ...Q, motion: core.motion, lowPower: Q.lowPower });      // 9.2
    });
  }
  // 8.0 experiment: why he should be at home right now ('' = he may be through the glass). Classic never asks.
  function glassBlocked(arriving) {
    if (!visibility || document.hidden || !HavenDNA.has() || !$('install').hidden || !$('welcome').hidden) return 'hidden';
    if (!core.motion) return 'still';
    if (window.HavenAwakening && HavenAwakening.open) return 'awakening';
    if (homeHeld) return 'scene';
    if (panel) return 'panel';
    if (window.EyesAbility && EyesAbility.state() !== 'IDLE') return 'ability';
    if (window.EyesContact && EyesContact.isOpen && EyesContact.isOpen()) return 'contact';
    if (window.EyesHangout && EyesHangout.busy && EyesHangout.busy()) return 'hangout';
    if (window.EyesDuel && EyesDuel.isOpen && EyesDuel.isOpen()) return 'duel';
    if (window.EyesPlaytime && EyesPlaytime.active && EyesPlaytime.active()) return 'play';
    if (play && play.busy()) return 'play';
    if (core.mode === 'alert' || (core.event && ['call', 'alarm', 'timer'].includes(core.event.kind))) return 'alert';
    if (core.mode === 'music' || core.value.music > 0.02 || !$('music').hidden) return 'music';
    if (!arriving && eyeDive.active(now())) return 'dive';
    if (folderOpen() || iris.reachOpen() || iris.flinging()) return 'iris';
    if (appManager.dragActive() || core.attention.active) return 'drag';
    if ($('home').classList.contains('music-focus')) return 'focus';
    if (volumeIris && volumeIris.active(now())) return 'volume';
    if (!$('notice').hidden) return 'notification';
    if (window.EyesVisits && EyesVisits.active(now())) return 'visit';
    if (core.activeReaction(now()) && core.reaction.name && core.reaction.name.startsWith('link-')) return 'visit';
    if (window.EyesBreach && EyesBreach.active()) return 'breach';   // 9.0: after every real reason
    if (core.asleep) return 'asleep';
    if (!arriving && (pointerActive || iris.busy())) return 'touch';
    return '';
  }
  // Living material, driven by the same reaction clock as the body and lids.
  // This light is *inside* the iris clip: no separate rings or icons pasted on top.
  // Nearly invisible at rest; dimmed on low battery and absent when Motion is Off.
  function paintLivingMaterial(ctx, { gx, gy, irisRadius, size, t, v, music, lowPower }) {
    const material = v.material;
    if (!core.motion || !material || music > 0.85) return;
    const amount = clamp(material.activity * (1 - music) * (lowPower ? 0.42 : 1));
    if (amount < 0.035) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(gx, gy, irisRadius * 0.95, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    // A directed light pool moves through the translucent material rather than
    // changing the entire eye's brightness. More curious / excited = more depth.
    const lightX = gx + material.direction * irisRadius * 0.29,
      lightY = gy - irisRadius * (0.13 + material.depth * 0.18);
    const bloom = ctx.createRadialGradient(lightX, lightY, irisRadius * 0.045,
      lightX, lightY, irisRadius * 0.96);
    bloom.addColorStop(0, color(v, 1.2, 0.16 * amount));
    bloom.addColorStop(0.45, color(v, 0.93, 0.095 * amount));
    bloom.addColorStop(1, color(v, 0.65, 0));
    ctx.fillStyle = bloom;
    ctx.fillRect(gx - irisRadius, gy - irisRadius, irisRadius * 2, irisRadius * 2);
    // Charging feeds light upward through the glass: a travelling current,
    // never a permanently spinning screensaver swirl.
    if (material.charging || material.kind === 'charge') {
      const y = gy + irisRadius * (0.85 - 1.7 * material.flow),
        feed = ctx.createRadialGradient(gx, y, 0, gx, y, irisRadius * 0.75);
      feed.addColorStop(0, color(v, 1.3, 0.24 * amount));
      feed.addColorStop(0.55, color(v, 1.05, 0.08 * amount));
      feed.addColorStop(1, color(v, 0.7, 0));
      ctx.fillStyle = feed;
      ctx.fillRect(gx - irisRadius, gy - irisRadius, irisRadius * 2, irisRadius * 2);
    }
    // Short translucent veining bends toward his attention. It appears only
    // during meaningful reactions and remains very cheap to render.
    if (!lowPower && material.pulse > 0.12) {
      const rotation = material.direction * 0.26 + material.pulse * 0.13;
      ctx.translate(gx, gy);
      ctx.rotate(rotation);
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        const r = irisRadius * (0.49 + i * 0.18);
        ctx.ellipse(0, 0, r, r * (0.82 + 0.05 * i), 0,
          -1.25 + i * 1.5, 0.1 + i * 1.55);
        ctx.strokeStyle = color(v, 1.38, (0.09 - i * 0.017) * amount);
        ctx.lineWidth = Math.max(1, size * 0.018);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Personality light: the firefly he watches, and the warm ripple when he's petted.
  function paintPersonality(t, cx, cy, size, v) {
    if (!core.activeReaction(t)) return;
    const r = core.reaction,
      u = clamp((t - r.at) / r.duration);
    if (r.name !== 'firefly' && r.name !== 'pet') return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const dot = (x, y, rad, rgb, a) => {
      if (a <= 0.004) return;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(0.35, `rgba(${rgb},${a * 0.4})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    };
    if (r.name === 'firefly') {
      const f = HavenPresence.fireflyAt(u),
        x = cx + f.x * size * 1.5,
        y = cy + f.y * size * 1.3,
        blinkOn = 0.45 + 0.55 * Math.abs(Math.sin(t / 210)),
        fade = Math.min(1, u / 0.08, (1 - u) / 0.08);
      dot(x, y, size * 0.34, '215,255,160', 0.42 * blinkOn * fade);
      dot(x, y, size * 0.085, '250,255,225', 1 * blinkOn * fade);
    } else {
      for (let i = 0; i < 2; i++) {
        const k = clamp((u - 0.15 - i * 0.22) / 0.55);
        if (k <= 0 || k >= 1) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, size * (0.3 + 0.75 * k), 0, Math.PI * 2);
        ctx.lineWidth = size * 0.12 * (1 - k);
        ctx.strokeStyle = color(v, 1.25, 0.16 * (1 - k));
        ctx.stroke();
      }
      dot(cx, cy, size * 1.6, '255,225,200', 0.12 * Math.sin(Math.PI * u));
    }
    ctx.restore();
  }
  // HAVEN LINK light, drawn by link-effects.js in the eye's own soft-glass style.
  const linkFx = createLinkEffects();
  function paintLinkEnergy(t, cx, cy, size, r, v) {
    const spark = r.name.includes('spark'),
      calm = r.name.includes('calm');
    let hue = spark ? [255, 200, 126] : calm ? [169, 190, 255] : skins.palette().link;
    // LINK friends: their signals arrive in their HAVEN's colours, yours leave in yours,
    // and their real HAVEN peeks in from the friend's corner while a signal travels.
    const F = window.HavenFriend,
      kind = spark ? 'spark' : calm ? 'calm' : 'pulse',
      incoming = /-in$|receive|hello/.test(r.name),
      ownColours = skins.value === 'original';
    let friendHue = null;
    if (F) {
      if (r.name === 'link-resonance') {
        if (ownColours) hue = F.ownHue('pulse', hue);
        friendHue = F.has() ? F.hueFor('pulse', [255, 214, 150]) : null;
      } else if (incoming) hue = F.hueFor(kind, hue);
      else if (ownColours) hue = F.ownHue(kind, hue);
      F.paintCameo(ctx, { t, r, cx, cy, size });
      if (incoming && senses) senses.friendSignal();
    }
    linkFx.paint(ctx, { t, r, cx, cy, size, hue, friendHue });
  }
  function paintConstellation(orbit, t, v, cx, cy, size) {
    if (!orbit.points.length) return;
    const opening = core.motion ? ease((performance.now() - orbit.openedAt) / 680) : 1;
    const radius = size * 0.97;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineCap = 'round';
    for (let i = 0; i < orbit.points.length; i++) {
      const node = orbit.points[i],
        dist = Math.hypot(node.x, node.y) || 1;
      const ux = node.x / dist,
        uy = node.y / dist;
      const startX = cx + ux * radius,
        startY = cy + uy * radius;
      const endX = cx + node.x * 0.83,
        endY = cy + node.y * 0.83;
      const bend = (i % 2 ? 1 : -1) * size * 0.11;
      const ctrlX = (startX + endX) / 2 - uy * bend,
        ctrlY = (startY + endY) / 2 + ux * bend;
      const gradient = ctx.createLinearGradient(startX, startY, endX, endY);
      gradient.addColorStop(0, color(v, 1.12, 0.25 * opening));
      gradient.addColorStop(1, color(v, 0.9, 0.025 * opening));
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(endX, endY, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = color(v, 1.3, 0.38 * opening);
      ctx.fill();
    }
    // A single organic reveal ripple moves outward, then becomes still.
    if (core.motion) {
      const travel = clamp((performance.now() - orbit.openedAt) / 830);
      if (travel < 1) {
        ctx.beginPath();
        ctx.arc(cx, cy, size * (0.74 + 1.04 * ease(travel)), -Math.PI * 0.92, -Math.PI * 0.08);
        ctx.lineWidth = 1.5 * (1 - travel);
        ctx.strokeStyle = color(v, 1.2, 0.24 * (1 - travel));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function capsule(x, y, width, height, c = ctx) {
    const r = Math.min(width, height) / 2;
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + width - r, y);
    c.quadraticCurveTo(x + width, y, x + width, y + r);
    c.lineTo(x + width, y + height - r);
    c.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    c.lineTo(x + r, y + height);
    c.quadraticCurveTo(x, y + height, x, y + height - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function irisFold(x, y, h, side, c = ctx) {
    c.beginPath();
    c.moveTo(x - side * h * 0.35, y - h);
    c.bezierCurveTo(
      x - side * h * 0.6,
      y - h * 0.94,
      x - side * h * 0.2,
      y - h * 0.45,
      x + side * h * 0.48,
      y
    );
    c.bezierCurveTo(
      x - side * h * 0.2,
      y + h * 0.45,
      x - side * h * 0.6,
      y + h * 0.94,
      x - side * h * 0.35,
      y + h
    );
    c.quadraticCurveTo(x - side * h * 0.1, y + h * 0.98, x + side * h * 0.81, y + h * 0.09);
    c.quadraticCurveTo(x + side * h * 0.88, y, x + side * h * 0.81, y - h * 0.09);
    c.quadraticCurveTo(x - side * h * 0.1, y - h * 0.98, x - side * h * 0.35, y - h);
    c.closePath();
  }
  function clamp(n, a = 0, b = 1) {
    return Math.max(a, Math.min(b, n));
  }
  function color(v, mult, alpha, alternate = false) {
    return skins.color(v, mult, alpha, alternate, musicTone, v.music);
  }
  function present(event, mode) {
    const music = mode === 'music';
    clearTimeout(present.musicTimer);
    if (music) {
      $('music').hidden = false;
      $('coreHit').hidden = true;
      void $('music').offsetWidth;
      $('music').classList.add('shown');
      updateTrack();
    } else {
      $('music').classList.remove('shown');
      const finish = () => {
        $('music').hidden = true;
        $('coreHit').hidden = false;
      };
      if (!core.motion) finish();
      else present.musicTimer = setTimeout(finish, 420);
    }
    if (['call', 'alarm', 'timer'].includes(event?.kind)) {
      clearTimeout(present.alertTimer);
      present.alertTimer = setTimeout(() => {
        if (core.mode === 'alert') {
          core.mode = core.desired;
          core.until = 0;
          core.request({ kind: 'state', mode: core.desired, vector: { x: 0, y: 0 } }, now());
          if (!core.motion) draw(now());
          schedule();
        }
      }, 5500);
    }
    if (event?.item) showNotice(event.item, event.important ? 7000 : 4500);
    if (event?.kind === 'morning') {
      showNotice(
        {
          app: 'Good morning',
          title: new Date().toLocaleDateString([], {
            weekday: 'long',
            month: 'short',
            day: 'numeric'
          }),
          text: lastState.alarm
            ? `Next alarm at ${escTime(lastState.alarm)}`
            : 'A quiet start. Your day is here.'
        },
        6500
      );
    }
  }
  function showNotice(item, ms) {
    // 6.8.4: an update to the notification already on screen changes its words, without unfolding the card again
    const card = $('notice'),
      same = !card.hidden && card.classList.contains('shown') && !!item.key && noticeItem?.key === item.key;
    clearTimeout(hideNotice.timer);            // an earlier card's goodbye must not take this one with it
    $('home').dataset.notice = 'shown';
    noticeItem = item;
    $('noticeApp').textContent = item.app || '';
    $('noticeTitle').textContent = item.title || 'New notification';
    $('noticeText').textContent = item.text || '';
    if (!same) {
      card.hidden = false;
      card.classList.remove('shown');
      void card.offsetWidth;
      card.classList.add('shown');
    }
    noticeUntil = now() + ms;
    noticeHideAt = 0;
    if (!same) setTimeout(() => {
      if ($('notice').hidden || !noticeItem) return;
      const r = $('notice').getBoundingClientRect();
      tips.offer(
        'swipeNotice',
        'Swipe it away to clear it',
        { x: r.left + r.width / 2, y: r.bottom },
        'below',
        { force: true }
      );
    }, 600);
    clearTimeout(showNotice.timer);
    showNotice.timer = setTimeout(() => {
      hideNotice(now());
      if (!core.motion) {
        $('notice').hidden = true;
        noticeHideAt = 0;
      }
    }, ms);
  }
  function hideNotice(t) {
    $('home').dataset.notice = '';
    noticeUntil = 0;
    $('notice').classList.remove('shown');
    noticeHideAt = t + (core.motion ? 420 : 0);
    clearTimeout(hideNotice.timer);
    hideNotice.timer = setTimeout(
      () => {
        $('notice').hidden = true;
        noticeHideAt = 0;
      },
      core.motion ? 420 : 0
    );
  }
  function updateTrack() {
    const m = core.state.media || {};
    $('track').textContent = m.title || 'Now playing';
    $('artist').textContent = m.artist || '';
    $('focusTitle').textContent = m.title || 'Now playing';
    $('focusArtist').textContent = m.artist || '';
    $('previous').disabled = m.previous === false;
    $('next').disabled = m.next === false;
    $('playPause').setAttribute('aria-label', m.playing ? 'Pause' : 'Play');
  }
  function updateTime() {
    const d = new Date();
    const clockText = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (!(window.EyesPolish && EyesPolish.clock(clockText))) $('clock').textContent = clockText;
    $('date').textContent = d.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  }
  function receive(data) {
    const t = now();
    switch (data.type) {
      case 'system': {
        const previousHour = lastState.hour;
        lastState = data;
        systemMotion = data.systemMotion !== false;
        syncMotion();
        // 4.2.2: a phone that can't read its battery (iPhone web) says so with battery: null. The Eye then
        // lives at an ordinary, unremarkable level instead of reacting to a number nobody measured.
        const batteryKnown = Number.isFinite(data.battery);
        core.update(
          {
            battery: batteryKnown ? data.battery : 60,
            charging: batteryKnown && data.charging === true,
            saver: data.saver === true,
            batteryKnown,
            hour: data.hour
          },
          t
        );
        if (window.EyesLivingUI && batteryKnown) EyesLivingUI.charge(data.charging === true);   // 8.6
        if (heartbeat) {
          heartbeat.update(
            {
              known: batteryKnown, charging: core.state.charging, battery: core.state.battery,
              saver: core.state.saver, asleep: core.asleep, gentle: core.gentle
            },
            t
          );
          schedule();
        }
        $('battery').hidden = !batteryKnown;
        $('battery').textContent = batteryKnown ? `${data.charging ? '↳ ' : ''}${data.battery}%` : '';
        $('nextAlarm').hidden = !data.alarm;
        $('nextAlarm').textContent = data.alarm ? `Alarm · ${escTime(data.alarm)}` : '';
        $('homeStatus').textContent = data.isHome
          ? 'Your default home'
          : 'Choose your default launcher';
        $('accessStatus').textContent = data.access
          ? 'Connected · notifications & music'
          : 'Allow notifications & music';
        updateTime();
        if (panel === 'inbox') renderInbox();
        if (
          data.hour >= 6 &&
          data.hour < 11 &&
          (previousHour === undefined || previousHour < 6 || previousHour >= 11)
        ) {
          const key = 'haven.fresh.morning.' + new Date().toDateString();
          if (!read(key, false)) {
            save(key, true);
            core.request({ kind: 'morning', vector: { x: 0, y: -0.4 }, important: true }, t);
          }
        }
        break;
      }
      case 'media': {
        const prev = core.state.media || {};
        const sameTrack =
          (prev.title || '') === (data.title || '') && (prev.artist || '') === (data.artist || '');
        // Put-away controls stay away until a new song or a fresh press of play.
        // 4.2.2: Shortcuts Mode (chosen with the iris switch) also survives a new song, so the next track
        // never pulls the music controls back over a folder or shortcut someone is reaching for.
        const wall = Date.now(),
          started = data.playing && !prev.playing,
          stopped = !data.playing && prev.playing,
          userAsked = wall - mediaUserAt < USER_PRESS_MS;
        const playedFor = stopped ? wall - mediaPlaySince : 0;
        // a resume after a real pause (or one pressed in EYES) counts as a fresh press of play
        const freshPlay =
          started && (userAsked || !mediaPausedAt || wall - mediaPausedAt > RESUME_UNHIDE_GAP_MS);
        if (started) mediaPlaySince = wall;
        if (stopped) mediaPausedAt = wall;
        const hidden = Boolean(
          prev.hidden && data.available && (sameTrack || prev.shortcuts) && !freshPlay
        );
        const showing = core.mode === 'music' && !$('music').hidden;
        // a new play waits a moment before it takes over the Eye (unless it was pressed here, or the
        // controls are already up)
        const pending = Boolean(
          data.playing && !hidden && !userAsked && !showing && (started || prev.pending)
        );
        const holdUntil =
          hidden || data.playing || !data.available
            ? 0
            : stopped
              ? !prev.pending && (playedFor >= LINGER_MIN_PLAY_MS || userAsked)
                ? wall + PAUSE_LINGER_MS
                : 0
              : prev.holdUntil || 0;
        const media = { ...data, holdUntil, hidden, pending, shortcuts: hidden && !!prev.shortcuts };
        clearTimeout(mediaSettle);
        if (pending)
          mediaSettle = setTimeout(() => {
            const m = core.state.media;
            if (!m?.pending) return;
            core.update({ media: { ...m, pending: false } }, now());
            if (core.mode === 'music') updateTrack();
            if (!core.motion) draw(now());
            schedule();
          }, Math.max(60, mediaPlaySince + PLAY_SETTLE_MS - wall));
        // Shortcuts Mode for music that has stayed paused a long while quietly expires, so the switch
        // and Home stop offering to bring the old controls back.
        clearTimeout(mediaStale);
        if (media.shortcuts && !data.playing)
          mediaStale = setTimeout(() => {
            const m = core.state.media;
            if (!m?.shortcuts || m.playing) return;
            core.update({ media: { ...m, shortcuts: false } }, now());
            syncIrisMode();
            if (!core.motion) draw(now());
            schedule();
          }, Math.max(60, mediaPausedAt + PAUSE_LINGER_MS - wall + 60));
        clearTimeout(mediaHold);
        if (holdUntil)
          mediaHold = setTimeout(
            () => {
              core.update({ media: { ...core.state.media, holdUntil: 0 } }, now());
              if (!core.motion) draw(now());
              schedule();
            },
            holdUntil - Date.now() + 60
          );
        iris.updateVolume(data.playing ? data.volume : null);
        iris.updateMusic(data, t);
        const old = core.state.media?.playing;
        core.update({ media }, t);
        if (data.playing && !tips.seen('music'))
          setTimeout(() => {
            if (panel || !visibility || core.mode !== 'music') return;
            const e = eyeCentre();
            tips.offer(
              'music',
              'Swipe sideways to skip · Back to put it away',
              { x: e.x, y: e.y - e.size * 1.25 },
              'above'
            );
          }, 1600);
        // 4.2.2: once the music tip has been seen, point out the switch to shortcuts (once)
        else if (data.playing && !tips.seen('irisMode') && appManager.irisItems().length)
          setTimeout(() => {
            if (panel || !visibility || core.mode !== 'music' || $('irisMode').hidden) return;
            const r = $('irisMode').getBoundingClientRect();
            tips.offer('irisMode', 'Tap here for your shortcuts. The music keeps playing', { x: r.left + r.width / 2, y: r.bottom + 4 }, 'below');
          }, 2400);
        if (old === data.playing && core.mode === 'music') updateTrack();
        break;
      }
      case 'mediaVolume':
        iris.updateVolume(data.volume, true);
        break;
      // 4.7.2: a hardware volume key that Android already applied (current/max STREAM_MUSIC)
      case 'volumeKey':
        if (volumeIris) volumeIris.receive(data);
        else native('showSystemVolume');
        break;
      case 'havenLink':
        link.handle(data);
        break;
      case 'audioCapture': {
        const oldCaptureState = captureState;
        iris.updateCapture(data, t);
        captureState = data.state;
        if (captureState === 'permission' && oldCaptureState !== 'permission')
          captureNoticeSeen.clear();
        const labels = {
          off: 'Off · The iris uses its usual music animation',
          permission: 'Android audio permission requested',
          consent: 'Android capture approval requested',
          starting: 'Starting on-device playback analysis…',
          ready: 'Listening · Checking whether playback is capturable',
          live: 'Live · The iris reacts to actual playback frequencies',
          silent: 'No capturable playback · Using the usual music animation',
          unavailable: 'Playback capture unavailable · Using the usual animation',
          denied: 'Permission not granted · Using the usual animation',
          unsupported: 'Requires Android 10 or newer'
        };
        const pending = ['permission', 'consent', 'starting'].includes(captureState);
        const engaged = ['ready', 'live', 'silent'].includes(captureState);
        $('liveAudioStatus').textContent = labels[captureState] || labels.off;
        $('liveAudioToggle').disabled = pending;
        $('liveAudioToggle').textContent = engaged
          ? 'Stop Live Audio'
          : pending
            ? 'Requesting…'
            : 'Start Live Audio';
        $('liveAudioToggle').dataset.on = String(engaged);
        $('liveAudioToggle').setAttribute(
          'aria-label',
          engaged ? 'Stop live playback capture' : 'Start live playback capture'
        );
        // Say what happened once per session; never leave the user facing a silent prompt.
        const announcement = {
          ready: 'Playback capture started. Return to the eye to watch it react.',
          live: 'Real audio detected. The Eye is reacting to the music.',
          silent: 'No sound is capturable. The Eye is using its usual music animation.',
          unavailable:
            'Playback capture could not start. Try again; normal music controls still work.',
          denied: 'Android capture was not approved. Normal music animations still work.'
        }[captureState];
        if (announcement && !captureNoticeSeen.has(captureState)) {
          captureNoticeSeen.add(captureState);
          toast(announcement);
        }
        break;
      }
      case 'attention':
        // 6.8.4: some system notifications (a screen recorder's "System UI" one) have no title and no text: there is
        // nothing to show in a banner. They stay in the Iris list; calls, alarms and timers are never skipped.
        if (data.kind === 'notification' && data.item && !String(data.item.title || '').trim() && !String(data.item.text || '').trim()) break;
        core.request(
          {
            kind: data.kind,
            item: data.item,
            important: data.important,
            vector: { x: 0, y: -0.9 }
          },
          t
        );
        break;
      case 'notifications':
        {
          // Something new arrived while he sleeps: he stirs (gently, not a startle).
          const known = new Set(notifications.map((n) => n.key));
          if ((data.items || []).some((n) => !known.has(n.key))) personality.wake('stir');
        }
        if (living) living.signal('notifications', data);
        notifications = data.items || [];
        iris.notifications(notifications);
        if (panel === 'inbox') renderInbox();
        setTimeout(() => {
          const glow = $('irisGlint');
          if (panel || !visibility || glow.hidden) return;
          const r = glow.getBoundingClientRect();
          tips.offer(
            'peek',
            'Hold the glow to peek',
            { x: r.left + r.width / 2, y: r.bottom },
            'below'
          );
        }, 900);
        break;
      case 'apps':
        apps = Array.isArray(data.apps) ? data.apps : [];
        appManager.onAppsChanged();
        break;
      case 'appShortcuts':
        appManager.receivedShortcuts(data);
        break;
      case 'visibility':
        if (data.visible !== false) window.EyesSlingshot?.resume?.();
        visibility = data.visible;
        if (window.EyesGlass) EyesGlass.visible(!!visibility);   // 8.0 experiment
        if (window.EyesBackyard) EyesBackyard.visibility(visibility);
        if (window.EyesLivingUI) { if (visibility) EyesLivingUI.returned(); else EyesLivingUI.settle(); }   // 8.6
        if (!visibility) {
          iris.cancel();
          core.releaseFollow(t, false);
          iris.updateCapture({ state: 'off' }, t);
          captureState = 'off';
        }
        stopLoop();
        raf = 0;
        if (!visibility) personality.hidden();
        if (visibility) {
          eyeDive.emerge(t);
          personality.greet(t);
          draw(t);
          schedule();
          offerReachTip();
        }
        break;
      case 'edgeInsets':
      case 'insets': {
        // Edge-to-edge: keep text and buttons clear of the camera cutout and gesture bar.
        const root = document.documentElement.style;
        for (const side of ['top', 'bottom', 'left', 'right'])
          root.setProperty('--native-inset-' + side, Math.max(0, Number(data[side]) || 0) + 'px');
        resize();
        break;
      }
      case 'home':
        goHome();
        break;
      case 'error':
        toast(data.message);
        break;
    }
    if (!core.motion) draw(t);
    schedule();
  }
  // Back, or a downward swipe on the eye while paused, puts the music controls away. Tapping the eye brings them back.
  function dismissMusic() {
    if (core.mode !== 'music' || panel) return false;
    clearTimeout(mediaHold);
    iris.closeFocus(now());
    core.update({ media: { ...core.state.media, hidden: true, holdUntil: 0 } }, now());
    core.react('fold', now());
    if (!core.motion) draw(now());
    schedule();
    return true;
  }
  function restoreMusic(explicit = false) {
    const media = core.state.media;
    if (!media?.hidden || !media.available) return false;
    // 4.4.2: only the iris switch can bring back music that was paused long ago
    if (!explicit && pausedLongAgo(media)) return false;
    clearTimeout(shortcutsIdle);
    core.update(
      {
        media: {
          ...media,
          hidden: false,
          shortcuts: false,
          holdUntil: media.playing ? 0 : Date.now() + PAUSE_LINGER_MS
        }
      },
      now()
    );
    if (!media.playing) {
      clearTimeout(mediaHold);
      mediaHold = setTimeout(() => {
        core.update({ media: { ...core.state.media, holdUntil: 0 } }, now());
        if (!core.motion) draw(now());
        schedule();
      }, PAUSE_LINGER_MS + 60);
    }
    if (!core.motion) draw(now());
    schedule();
    return true;
  }
  // ---------- 4.2.2 Music Mode ↔ Shortcuts Mode ----------
  // Music controls are a temporary iris mode, not a takeover. The switch on the Eye's lower rim folds the
  // controls away (the same fold as Back) and opens the shortcut ring; folders and apps then work exactly
  // as without music. Playback is never paused, skipped or changed by switching. Tapping the Eye, the
  // switch again, Back, Home, or a quiet minute brings the controls back with the live session.
  const SHORTCUTS_IDLE_MS = 60000;
  let shortcutsIdle = 0;
  const folderOpen = () => !$('livingConstellation').hidden || appManager.overlayOpen();
  function showShortcuts(openRing = true) {
    if (core.mode !== 'music' || panel) return false;
    clearTimeout(mediaHold);
    iris.closeFocus(now());
    core.update({ media: { ...core.state.media, hidden: true, holdUntil: 0, shortcuts: true } }, now());
    core.react('fold', now());
    tips.used('irisMode');
    armShortcutsIdle();
    if (openRing && appManager.irisItems().length) {
      // after the controls have folded (immediately when Motion is Off)
      setTimeout(() => {
        if (core.state.media?.shortcuts && !panel && !iris.reachOpen()) iris.openReach(false);
        syncIrisMode();
      }, core.motion ? 430 : 0);
    }
    if (!core.motion) draw(now());
    schedule();
    syncIrisMode();
    return true;
  }
  function armShortcutsIdle() {
    clearTimeout(shortcutsIdle);
    if (!core.state.media?.shortcuts) return;
    shortcutsIdle = setTimeout(function check() {
      const m = core.state.media;
      if (!m?.shortcuts) return;
      // someone is still busy with a folder, the ring, a panel or a drag: look again later
      if (!visibility || panel || folderOpen() || iris.reachOpen() || iris.busy() || appManager.dragActive() || pointerActive) {
        shortcutsIdle = setTimeout(check, 15000);
        return;
      }
      if (m.playing) restoreMusic();
    }, SHORTCUTS_IDLE_MS);
  }
  const irisModeBox = { x: -1, y: -1, mode: '', shown: null, playing: null };
  function syncIrisMode(geo) {
    const btn = $('irisMode');
    if (!btn || window.EYES_WEB) return;
    const m = core.state.media || {};
    const musicShown = core.mode === 'music' && !$('music').hidden;
    const away = !!(m.hidden && m.available && (m.playing || m.shortcuts));
    const mode = musicShown ? 'music' : 'shortcuts';
    const show =
      (musicShown && appManager.irisItems().length > 0) ||
      (!musicShown && away && core.mode !== 'music');
    const blocked = !!panel || folderOpen() || iris.reachOpen() || eyeDive.active(now());
    if (geo) {
      if (Math.abs(geo.x - irisModeBox.x) > 0.5 || Math.abs(geo.y - irisModeBox.y) > 0.5) {
        btn.style.left = geo.x + 'px';
        btn.style.top = geo.y + 'px';
        irisModeBox.x = geo.x;
        irisModeBox.y = geo.y;
      }
    }
    const visible = show && !blocked && irisModeBox.x >= 0;
    if (btn.hidden === visible) btn.hidden = !visible;
    btn.classList.toggle('shown', visible);
    if (irisModeBox.mode !== mode) {
      irisModeBox.mode = mode;
      btn.dataset.mode = mode;
      btn.setAttribute(
        'aria-label',
        mode === 'music' ? 'Show shortcuts. Music keeps playing' : 'Back to music controls'
      );
    }
    const playing = String(!!m.playing);
    if (irisModeBox.playing !== playing) btn.dataset.playing = irisModeBox.playing = playing;
  }
  $('irisMode').addEventListener('click', (event) => {
    event.stopPropagation();
    if (personality.eyeTapSuppressed && personality.eyeTapSuppressed()) return;
    if (core.mode === 'music') showShortcuts(true);
    else if (restoreMusic(true)) iris.cancel();
    syncIrisMode();
  });
  addEventListener('pointerdown', () => armShortcutsIdle(), true);
  // Folders, sheets and the ring open and close on their own schedules (and with Motion Off nothing
  // redraws by itself), so the switch follows them directly.
  try {
    const watch = new MutationObserver(() => syncIrisMode());
    for (const id of ['livingConstellation', 'folderSheet', 'organizeSheet', 'pinSheet', 'folderPicker', 'irisReach', 'music'])
      if ($(id)) watch.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
  } catch (e) {}
  function diveInto(point) {
    tips.count('launches');
    if (!core.motion || panel || !visibility || !point) return false;
    const ok = eyeDive.start(point, now());
    if (ok) schedule();
    return ok;
  }
  // After a handful of launches from the dock or drawer, mention the quick apps around the eye.
  function offerReachTip() {
    if (tips.seen('reach') || (tips.diagnostics().counts.launches || 0) < 8) return;
    setTimeout(() => {
      if (panel || !visibility || core.mode === 'music') return;
      const e = eyeCentre();
      tips.offer(
        'reach',
        'Hold me for your shortcuts',
        { x: e.x, y: e.y - e.size * 1.2 },
        'above'
      );
    }, 1400);
  }
  // 4.2.2: the notification gesture starts at the top edge: the strip from the screen's edge to just
  // under EYES's own header (wordmark and The Optic), below any status bar or camera cutout.
  function inboxEdge() {
    const header = document.querySelector('#home > header');
    const inset = header ? Math.max(0, header.getBoundingClientRect().top - 13) : 0;
    return inset + Math.max(56, Math.min(88, h * 0.085));
  }
  // Someone swiped down mid-screen the old way: say once where notifications live now.
  function offerInboxEdgeTip() {
    if (window.EYES_WEB || tips.seen('inboxEdge')) return;
    tips.offer('inboxEdge', 'Swipe down from the top edge for notifications', { x: w * 0.5, y: inboxEdge() + 6 }, 'below');
  }
  function abilityInsets() {
    const st = document.documentElement.style;
    // 4.6.6: the larger of the native insets (Android) and the browser's safe area (iPhone, cutouts, landscape)
    const env = safeAreaProbe();
    return {
      top: Math.max(parseFloat(st.getPropertyValue('--native-inset-top')) || 0, env.top),
      bottom: Math.max(parseFloat(st.getPropertyValue('--native-inset-bottom')) || 0, env.bottom),
      left: env.left,
      right: env.right
    };
  }
  let safeProbe = null, safeCache = null, safeKey = '';
  function safeAreaProbe() {
    const key = innerWidth + 'x' + innerHeight;
    if (safeCache && safeKey === key) return safeCache;
    try {
      if (!safeProbe) {
        safeProbe = document.createElement('div');
        safeProbe.setAttribute('aria-hidden', 'true');
        safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
          'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
        document.body.appendChild(safeProbe);
      }
      const cs = getComputedStyle(safeProbe);
      safeCache = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
    } catch { safeCache = { top: 0, right: 0, bottom: 0, left: 0 }; }
    safeKey = key;
    return safeCache;
  }
  function goHome() {
    if (window.EyesBreach) EyesBreach.cancel('home');   // 9.0: Home is Home
    if (window.EyesBackyard) EyesBackyard.close();
    if (window.EyesAbility) EyesAbility.interrupt('home');
    eyeDive.emerge(now());
    touchStart = null;
    iris.cancel();
    appManager.closeAll();
    // 4.2.2: Home puts the Eye back at rest, which with music playing means the music controls
    if (core.state.media?.shortcuts) restoreMusic();
    closePanel();
    $('search').value = '';
    hideNotice(now());
    if (window.EyesGlass) EyesGlass.summon();   // 8.0 experiment: Home calls him home
    livingEvent('welcome');
  }
  function renderDock() {
    appManager.renderDock();
  }
  function renderApps() {
    appManager.renderApps();
  }
  function hideDrawerForDrag() {
    if (panel === 'drawer') {
      $('drawer').hidden = true;
      panel = null;
      stopLoop();
      raf = 0;
      draw(now());
      schedule();
    }
  }
  function hidePanelForOverlay() {
    if (!panel || !['drawer', 'settings', 'inbox', 'linkSheet'].includes(panel)) return null;
    const old = {
      id: panel,
      expanded: panel === 'drawer' && $('drawer').classList.contains('expanded')
    };
    $(panel).hidden = true;
    panel = null;
    stopLoop();
    raf = 0;
    draw(now());
    schedule();
    return old;
  }
  function setDrawerExpanded(on) {
    $('drawer').classList.toggle('expanded', on);
    $('drawerExpand').textContent = on ? 'Collapse' : 'Expand';
    $('drawerExpand').setAttribute('aria-expanded', String(on));
    if (!on) {
      core.react('reach', now());
      draw(now());
    }
    stopLoop();
    raf = 0;
    schedule();
  }
  function restorePanelAfterOverlay(state) {
    const id = typeof state === 'string' ? state : state?.id;
    if (!id || !['drawer', 'settings', 'inbox', 'linkSheet'].includes(id)) return;
    for (const name of ['drawer', 'settings', 'inbox', 'linkSheet']) $(name).hidden = name !== id;
    panel = id;
    if (id === 'drawer') {
      renderApps();
      setDrawerExpanded(Boolean(state?.expanded));
    }
    if (id === 'inbox') renderInbox();
    stopLoop();
    raf = 0;
    draw(now());
    schedule();
  }
  function openPanel(id) {
    if (living) living.yieldNow('panel');   // 4.8: the Living Eye lets go before the panel covers it
    if (window.EyesAbility) EyesAbility.interrupt('panel');
    // EYES for iPhone has no apps, notifications or folders: those panels never open there
    if (window.EYES_WEB && ['drawer', 'inbox', 'organizeSheet', 'folderSheet'].includes(id)) return;
    closePanel();
    panel = id;
    if (volumeIris) { volumeIris.reset(); volumeIris.sync(); }   // 4.7.2: Android's panel while one is open
    if (id === 'settings') { showEyeStats(); if (window.EyesLivingUI) EyesLivingUI.opticOpen(); }
    $(id).hidden = false;
    syncIrisMode();
    stopLoop();
    raf = 0;
    if (id === 'drawer') {
      renderApps();
      setDrawerExpanded(false);
      if (window.EyesPolish) EyesPolish.drawerOpened();
    }
    if (id === 'inbox') {
      renderInbox();
      core.react('reach', now());
      draw(now());
      schedule();
    }
  }
  function closePanel() {
    if (panel === 'drawer' && window.EyesPolish) EyesPolish.drawerClosing();
    iris.cancel();
    link.cancelGesture();
    appManager.closeAll();
    for (const id of ['settings', 'drawer', 'inbox', 'linkSheet']) $(id).hidden = true;
    panel = null;
    if (volumeIris) volumeIris.sync();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    draw(now());
    schedule();
  }
  function renderInbox() {
    const hour = lastState.hour ?? new Date().getHours();
    $('greeting').textContent =
      hour < 6
        ? 'A quiet night'
        : hour < 12
          ? 'Good morning'
          : hour < 18
            ? 'Your afternoon'
            : 'Your evening';
    $('dayAhead').replaceChildren();
    const date = document.createElement('div');
    date.textContent = new Date().toLocaleDateString([], {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
    $('dayAhead').append(date);
    const alarm = document.createElement('button');
    alarm.textContent = lastState.alarm
      ? `Next alarm · ${new Date(lastState.alarm).toLocaleDateString([], { weekday: 'short' })} ${escTime(lastState.alarm)}`
      : 'No upcoming alarm';
    alarm.onclick = () => native('setup', 'alarm');
    $('dayAhead').append(alarm);
    $('notificationList').replaceChildren();
    if (!notifications.length) {
      const p = document.createElement('p');
      p.className = 'detail';
      p.textContent = lastState.access
        ? 'All quiet. Nothing needs you right now.'
        : 'Turn on notification access in The Optic to see notifications here.';
      $('notificationList').append(p);
    }
    const dismissible = canDismiss();
    $('clearAll').hidden = !dismissible || !notifications.some(isClearable);
    for (const n of notifications) {
      const b = document.createElement('button');
      b.className = 'notification-item';
      const app = document.createElement('small');
      app.textContent = n.app + ' · ' + escTime(n.time);
      const title = document.createElement('strong');
      title.textContent = n.title || 'Notification';
      const text = document.createElement('p');
      text.textContent = n.text;
      b.append(app, title, text);
      b.onclick = () => {
        if (b.dataset.swiped) return;
        iris.seenItem(n);
        native('notification', n.key);
      };
      if (dismissible && isClearable(n)) {
        const row = document.createElement('div');
        row.className = 'notification-row';
        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'notification-dismiss';
        x.textContent = '×';
        x.setAttribute('aria-label', 'Dismiss ' + (n.title || 'notification') + ' from ' + n.app);
        x.onclick = () => dismissRow(row, n, 1);
        row.append(b, x);
        swipeToDismiss(row, b, n);
        $('notificationList').append(row);
      } else $('notificationList').append(b);
    }
    const firstRow = document.querySelector('#notificationList .notification-row');
    if (firstRow && !tips.seen('swipeClear'))
      setTimeout(() => {
        if (panel !== 'inbox' || !firstRow.isConnected) return;
        const r = firstRow.getBoundingClientRect();
        tips.offer(
          'swipeClear',
          'Swipe a notification away to clear it',
          { x: r.left + r.width / 2, y: r.top },
          'above',
          { force: true }
        );
      }, 700);
  }
  // ---- Clearing notifications (needs the Android side's dismissNotification) ----
  function canDismiss() {
    return Boolean(phone && typeof phone.dismissNotification === 'function');
  }
  function isClearable(n) {
    return n && n.key && !n.ongoing && n.clearable !== false;
  }
  // Remove it here right away; the phone confirms with a fresh list a moment later.
  function forget(keys) {
    const gone = new Set(keys);
    notifications = notifications.filter((n) => !gone.has(n.key));
    iris.notifications(notifications);
    $('clearAll').hidden = !notifications.some(isClearable);
    if (!notifications.length) setTimeout(() => panel === 'inbox' && renderInbox(), 320);
  }
  function dismissRow(row, n, direction) {
    if (row.dataset.leaving) return;
    row.dataset.leaving = '1';
    row.style.setProperty('--leave', direction < 0 ? '-110%' : '110%');
    row.classList.add('leaving');
    native('dismissNotification', n.key);
    setTimeout(() => row.remove(), 300);
    forget([n.key]);
  }
  function swipeToDismiss(row, item, n) {
    let start = null;
    item.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, horizontal: null };
      delete item.dataset.swiped;
    });
    item.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x,
        dy = e.clientY - start.y;
      if (start.horizontal === null && Math.hypot(dx, dy) > 10)
        start.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (!start.horizontal) return;
      start.dx = dx;
      item.dataset.swiped = '1';
      item.setPointerCapture?.(e.pointerId);
      row.style.setProperty('--swipe', dx + 'px');
      row.style.opacity = String(1 - Math.min(0.7, Math.abs(dx) / 300));
      row.classList.add('swiping');
    });
    const finish = (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = start.dx,
        far = Math.abs(dx) > row.clientWidth * 0.33;
      start = null;
      row.classList.remove('swiping');
      if (far) dismissRow(row, n, Math.sign(dx));
      else {
        row.style.setProperty('--swipe', '0px');
        row.style.opacity = '';
      }
      setTimeout(() => delete item.dataset.swiped, 50);
    };
    item.addEventListener('pointerup', finish);
    item.addEventListener('pointercancel', finish);
  }
  // Clearing from the eye itself: a flicked waiting light, or a peek card swiped away.
  // Notifications that can't be cleared (or an older Android side) are just put away from the eye.
  function dismissFromEye(item) {
    if (!item?.key) return false;
    const n = notifications.find((x) => x.key === item.key) || item;
    if (noticeItem?.key === n.key) hideNotice(now());
    if (canDismiss() && isClearable(n)) {
      native('dismissNotification', n.key);
      forget([n.key]);
    } else iris.seenItem(n);
    tips.used('swipeNotice');
    draw(now());
    schedule();
    return true;
  }
  {
    const card = $('notice');
    let start = null;
    card.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, horizontal: null };
      delete card.dataset.swiped;
    });
    card.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x,
        dy = e.clientY - start.y;
      if (start.horizontal === null && Math.hypot(dx, dy) > 10)
        start.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (!start.horizontal) return;
      start.dx = dx;
      card.dataset.swiped = '1';
      card.setPointerCapture?.(e.pointerId);
      card.style.translate = dx + 'px 0';
      card.style.opacity = String(1 - Math.min(0.8, Math.abs(dx) / 260));
      // Keep it on screen while you're holding it.
      clearTimeout(showNotice.timer);
    });
    const finish = (e) => {
      if (!start || e.pointerId !== start.id) return;
      const far = Math.abs(start.dx) > card.clientWidth * 0.3,
        dir = Math.sign(start.dx);
      start = null;
      if (far && noticeItem) {
        card.style.translate = dir * 120 + '% 0';
        card.style.opacity = '0';
        const item = noticeItem;
        setTimeout(() => {
          card.style.translate = '';
          card.style.opacity = '';
        }, 450);
        dismissFromEye(item);
      } else {
        card.style.translate = '';
        card.style.opacity = '';
        if (card.dataset.swiped && noticeItem)
          showNotice.timer = setTimeout(() => hideNotice(now()), 2500);
      }
      setTimeout(() => delete card.dataset.swiped, 50);
    };
    card.addEventListener('pointerup', finish);
    card.addEventListener('pointercancel', finish);
  }
  $('clearAll').onclick = () => {
    const rows = [...document.querySelectorAll('#notificationList .notification-row')];
    const keys = notifications.filter(isClearable).map((n) => n.key);
    rows.forEach((row, i) =>
      setTimeout(() => {
        row.style.setProperty('--leave', '110%');
        row.classList.add('leaving');
      }, i * 40)
    );
    if (phone && typeof phone.clearNotifications === 'function') native('clearNotifications');
    else keys.forEach((key) => native('dismissNotification', key));
    setTimeout(() => rows.forEach((r) => r.remove()), rows.length * 40 + 300);
    forget(keys);
  };
  $('settingsOpen').onclick = () => openPanel('settings');
  $('drawerOpen').onclick = () => openPanel('drawer');
  // 5.3: touching the Eye is touching HIM. It no longer opens notifications (those open from the notification
  // glow beside him, the top-corner swipe, or the screen-reader "Notifications" button); instead he answers, in a
  // way that fits who he is and how he feels. Rapid taps can't stack reactions or open anything.
  const eyeTap = { taps: [], last: -1e9, quietUntil: 0, count: 0, by: {} };
  function eyeTapReaction(e) {
    const t = now();
    if (t < eyeTap.quietUntil || t - eyeTap.last < 420) return null;
    eyeTap.taps = eyeTap.taps.filter((x) => t - x < 3000);
    eyeTap.taps.push(t);
    eyeTap.last = t;
    const n = eyeTap.taps.length;
    if (n >= 6) { eyeTap.quietUntil = t + 2200; eyeTap.taps = []; }      // he stops answering a drumroll
    const T = (window.HavenDNA && HavenDNA.dna && HavenDNA.dna() && HavenDNA.dna().T) || {};
    const m = core.mood || {};
    const v = (k, d = 0.5) => (typeof T[k] === 'number' ? T[k] : d);
    const box = $('coreHit').getBoundingClientRect();
    const vec = e && e.clientX != null && box.width ? { x: Math.max(-1, Math.min(1, (e.clientX - (box.left + box.width / 2)) / (box.width / 2))), y: Math.max(-1, Math.min(1, (e.clientY - (box.top + box.height / 2)) / (box.height / 2))) } : { x: 0, y: 0 };
    let name;
    if (n >= 3) name = v('grump') > 0.55 ? 'annoyed' : v('energy') + v('drama') > 1.15 ? 'greet-big' : 'touch';
    else {
      const w = {
        touch: 1.0,
        'greet-familiar': 0.35 + 0.9 * (1 - v('shyness')) * (0.5 + (m.content || 0.4)),
        peek: 0.15 + 1.1 * v('shyness'),
        'greet-big': 0.1 + 0.8 * v('energy') * v('drama'),
        stir: 0.1 + 0.9 * (m.sleepiness || 0)
      };
      let x = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
      name = 'touch';
      for (const [k, wk] of Object.entries(w)) { if ((x -= wk) <= 0) { name = k; break; } }
    }
    const ok = core.react(name, t, false, vec) || core.react('touch', t, false, vec);
    eyeTap.count++;
    eyeTap.by[name] = (eyeTap.by[name] || 0) + 1;
    if (!core.motion) draw(now());
    schedule();
    return ok ? name : null;
  }
  $('coreHit').onclick = (e) => {
    if (personality.eyeTapSuppressed()) return;
    if (restoreMusic()) return;                    // unchanged: a tap brings back the music controls he was showing
    eyeTapReaction(e);
  };
  $('coreHit').onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      eyeTapReaction(null);
    }
  };
  if ($('inboxA11y')) { $('inboxA11y').onclick = () => openPanel('inbox'); if (window.EYES_WEB) $('inboxA11y').hidden = true; }
  for (const b of document.querySelectorAll('.close')) b.onclick = closePanel;
  $('drawerExpand').onclick = () => setDrawerExpanded(!$('drawer').classList.contains('expanded'));
  $('focusClose').onclick = () => {
    iris.closeFocus(now());
    draw(now());
  };
  $('musicMotion').value = iris.options.motion;
  $('musicTint').checked = iris.options.tint;
  $('skinStyle').value = skins.value;
  $('skinStyle').onchange = (e) => {
    skins.set(e.target.value);
    schedule();
  };
  $('musicMotion').onchange = (e) => iris.setMood(e.target.value);
  $('musicTint').onchange = (e) => iris.setAlbumTint(e.target.checked);
  // Full screen: the status bar is redundant with HAVEN's own clock, date and battery.
  // Only offered when the Android side supports it; older builds keep the status bar.
  let fullscreen = read('haven.fresh.fullscreen', true) !== false;
  function applyFullscreen() {
    document.documentElement.classList.toggle('fullscreen', fullscreen);
    native('setFullscreen', fullscreen);
  }
  if (phone && typeof phone.setFullscreen === 'function') {
    $('fullscreenRow').hidden = false;
    $('fullscreen').checked = fullscreen;
    applyFullscreen();
  }
  // Quiet, local learning is optional and can be erased without changing the Eye's DNA.
  if ($('mindEnabled')) {
    $('mindEnabled').checked = personality.learning();
    $('mindEnabled').onchange = (e) => { personality.setLearning(e.target.checked);
      $('mindStatus').textContent = e.target.checked ? 'Its habits grow through time, only on this device.' : 'Learning paused. Existing habits stay saved.';
    };
    let forgetReadyUntil = 0;
    $('mindForget').onclick = () => {
      if (Date.now() > forgetReadyUntil) {
        forgetReadyUntil = Date.now() + 6000;
        $('mindForget').textContent = 'Confirm forget';
        $('mindStatus').textContent = 'Tap again to erase learned habits, not the Eye itself.';
        setTimeout(() => {
          if (Date.now() >= forgetReadyUntil && forgetReadyUntil) {
            forgetReadyUntil = 0;
            $('mindForget').textContent = 'Forget habits';
            $('mindStatus').textContent = personality.learning() ? 'Its habits grow through time, only on this device.' : 'Learning paused.';
          }
        }, 6200);
        return;
      }
      forgetReadyUntil = 0;
      personality.forgetLearning();
      $('mindForget').textContent = 'Forget habits';
      $('mindStatus').textContent = 'Learned habits cleared. Its original temperament is unchanged.';
    };
  }
  $('tipsReset').onclick = () => {
    tips.reset();
    $('tipsStatus').textContent = "Done. You'll see each tip again when it comes up.";
  };
  $('fullscreen').onchange = (e) => {
    fullscreen = e.target.checked;
    save('haven.fresh.fullscreen', fullscreen);
    applyFullscreen();
  };
  $('liveAudioToggle').onclick = () => {
    if (['ready', 'live', 'silent'].includes(captureState)) {
      native('stopLiveAudio');
      receive({ type: 'audioCapture', state: 'off' });
    } else {
      native('startLiveAudio');
      receive({ type: 'audioCapture', state: 'permission' });
    }
  };
  $('setHome').onclick = () => native('setup', 'home');
  // Your HAVEN: its birth card, and a fresh frame whenever its DNA arrives or changes.
  if ($('yourHaven')) $('yourHaven').onclick = () => window.HavenAwakening && window.HavenAwakening.showSaved();
  const showDnaInfo = () => {
    const s = window.HavenDNA && window.HavenDNA.summary();
    if ($('yourHavenInfo'))
      $('yourHavenInfo').textContent = s
        ? s.name + ' · ' + s.tierLabel + (s.growth ? ' · ' + s.growth.stageName + (s.growth.branchName ? ' ' + s.growth.branchName : '') : '')
        : 'Not awake yet';
  };
  showDnaInfo();
  addEventListener('haven:dna', () => {
    showDnaInfo();
    draw(now());
    schedule();
  });
  $('setAccess').onclick = () => native('setup', 'notifications');
  $('nextAlarm').onclick = $('clock').onclick = () => native('setup', 'alarm');
  $('motion').onchange = (e) => setMotion(e.target.value);
  $('search').oninput = renderApps;
  for (const [id, command] of [
    ['previous', 'previous'],
    ['playPause', 'toggle'],
    ['next', 'next']
  ])
    $(id).onclick = () => {
      native('media', command);
      mediaUserAt = Date.now();
      iris.transport(command, now());
      core.react(command === 'toggle' ? 'transport' : command, now());
      if (!core.motion) draw(now());
      schedule();
    };
  $('notice').onclick = () => {
    if ($('notice').dataset.swiped) return;
    if (noticeItem?.key) {
      iris.seenItem(noticeItem);
      native('notification', noticeItem.key);
    } else openPanel('inbox');
  };
  // App management buttons, folders and organizer are owned by app-management.js.
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (panel || appManager.overlayOpen() || appManager.dragActive() || (window.EYES_IOS_ABILITIES && e.target.closest?.('#eyesPlay,#eyesPlaytime'))) return;
      if (window.EyesLivingUI && !(window.EyesAbility && EyesAbility.state() !== 'IDLE') && e.target?.closest?.('#coreHit,#music')) EyesLivingUI.press(e.clientX, e.clientY, false);
      const gesture = iris.begin(e);
      if (gesture && gesture !== 'reach') {
        touchStart = null;
        return;
      }
      touchStart = { x: e.clientX, y: e.clientY, edge: e.clientY <= inboxEdge() };
      const x = (e.clientX - w * 0.5) / (w * 0.4),
        y = (e.clientY - h * 0.49) / (h * 0.4);
      const target = e.target?.closest?.('.home-app,.dock-app,#irisGlint,#notice');
      if (target) core.watch(target.dataset.id || target.id, x / 0.975, y / 0.85, now());
      else core.touch(x, y, now());
      if (core.motion) core.ripple = { x: e.clientX, y: e.clientY, at: now() };
      else draw(now());
      schedule();
    },
    { passive: true }
  );
  document.addEventListener(
    'pointerover',
    (e) => {
      if (panel || appManager.dragActive() || !core.motion || e.pointerType !== 'mouse') return;
      const target = e.target?.closest?.(
        '.home-app,.dock-app,.constellation-node,#irisGlint,#notice'
      );
      if (!target) return;
      const box = target.getBoundingClientRect(),
        px = box.left + box.width / 2,
        py = box.top + box.height / 2;
      core.watch(
        target.dataset.id || target.getAttribute('aria-label') || target.id,
        (px - w * 0.5) / (w * 0.4),
        (py - h * 0.49) / (h * 0.35),
        now()
      );
      schedule();
    },
    { passive: true }
  );
  document.addEventListener('pointermove', (e) => {
    iris.move(e);
    // 8.6: his pupil opens as far as you have pulled; pull back and it closes. The swipe itself is judged below, as before.
    if (touchStart && window.EyesLivingUI && !panel && !iris.reachOpen() && !appManager.overlayOpen() && !appManager.dragActive()) {
      if (Math.hypot(e.clientX - touchStart.x, e.clientY - touchStart.y) > 11) EyesLivingUI.lift();
      // iPhone has no app drawer.
    }
  }, { passive: true });
  document.addEventListener(
    'pointerup',
    (e) => {
      if (window.EyesLivingUI) { EyesLivingUI.lift();  }
      if (iris.end(e)) {
        touchStart = null;
        return;
      }
      if (!touchStart || panel || appManager.overlayOpen() || appManager.dragActive()) return;
      const dy = e.clientY - touchStart.y,
        dx = e.clientX - touchStart.x;
      const fromEdge = touchStart.edge;
      touchStart = null;
      // 4.2.2: deliberate, mostly vertical swipes only. Notifications open from the top edge (where every
      // phone keeps them), never from an ordinary downward swipe across the Eye or the home screen.
      const vertical = Math.abs(dx) < 90 && Math.abs(dy) > Math.abs(dx) * 1.4;
      if (vertical && dy < -65) openPanel('drawer');
      else if (vertical && dy > 80 && fromEdge) {
        tips.used('inboxEdge');
        openPanel('inbox');
      } else if (vertical && dy > 120) offerInboxEdgeTip();
    },
    { passive: true }
  );
  document.addEventListener('pointercancel', () => {
    touchStart = null;
    if (window.EyesLivingUI) { EyesLivingUI.lift(); EyesLivingUI.pullEnd(false); }
    iris.cancel();
    draw(now());
  });
  $('home').addEventListener('contextmenu', (event) => {
    if (event.target.closest('#coreHit,#irisGlint,#irisVolume,#irisReach')) event.preventDefault();
  });
  window.addEventListener('resize', () => {
    if (window.EyesLivingUI) EyesLivingUI.settle();
    iris.cancel();
    appManager.cancelDrag();
    appManager.resizeConstellation();
    resize();
  });
  document.addEventListener('visibilitychange', () => {
    visibility = !document.hidden;
    if (!visibility) iris.cancel();
    if (window.EyesLivingUI) { if (visibility) EyesLivingUI.returned(); else EyesLivingUI.settle(); }
    if (!visibility) personality.hidden();
    else personality.greet(now());
    stopLoop();
    raf = 0;
    if (visibility) {
      eyeDive.emerge(now());
      native('refresh');
      draw(now());
      schedule();
    }
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!phone) systemMotion = !reduced.matches;
  reduced.addEventListener('change', (e) => {
    if (!phone) {
      systemMotion = !e.matches;
      syncMotion();
    }
  });
  // 4.7.2: Volume Iris. Android only; it steps aside (Android's own volume panel) whenever the Eye
  // isn't the thing on screen: panels, abilities (Vision, Arcade, Play, Pocket, Weather), Eye Contact and
  // Hangout, duels, the birth, dives, calls and alarms, open folders or the shortcut ring.
  volumeIris = window.createVolumeIris
    ? createVolumeIris({
        now, native, phone, read, save, schedule,
        draw: () => draw(now()),
        motion: () => !!core.motion,
        gentle: () => !!core.gentle,
        lowPower: () => !!(core.state.saver || core.state.battery <= 20),
        // after the presses stop, let the music controls' own slider catch up with the real level
        onSettle: () => { if (core.state.media?.playing) native('readMediaVolume'); },
        blocked() {
          if (!visibility || document.hidden || !HavenDNA.has() || !$('install').hidden || !$('welcome').hidden) return 'hidden';
          if (window.HavenAwakening && HavenAwakening.open) return 'awakening';
          if (homeHeld) return 'scene';
          if (panel) return 'panel';
          if (window.EyesAbility && EyesAbility.state() !== 'IDLE') return 'ability';
          if (window.EyesContact && EyesContact.isOpen && EyesContact.isOpen()) return 'contact';
          if (window.EyesHangout && EyesHangout.busy && EyesHangout.busy()) return 'hangout';
          if (window.EyesDuel && EyesDuel.isOpen && EyesDuel.isOpen()) return 'duel';
          if (play && play.busy()) return 'play';
          if (eyeDive.active(now())) return 'dive';
          if (window.EyesBreach && EyesBreach.active()) return 'breach';   // 9.0: Android's own panel meanwhile
          if (core.mode === 'alert') return 'alert';
          if (folderOpen() || iris.reachOpen() || iris.busy()) return 'iris';
          if (appManager.dragActive()) return 'drag';
          return '';
        }
      })
    : null;
  if (volumeIris && volumeIris.android() && $('volumeIrisRow')) {
    $('volumeIrisRow').hidden = false;
    $('volumeIrisToggle').checked = volumeIris.enabled();
    const status = () => {
      $('volumeIrisStatus').textContent = !volumeIris.supported()
        ? 'Needs the matching Android update. Android\'s volume panel is used until then.'
        : volumeIris.enabled()
          ? 'The volume buttons flow through the Eye. Android\'s panel is used everywhere else.'
          : "Off · Android's usual volume panel.";
    };
    status();
    $('volumeIrisToggle').onchange = (e) => { volumeIris.setEnabled(e.target.checked); status(); };
  }
  let quietHost = null;   // 9.0
  window.Haven = {
    receive,
    setMotion,
    goHome,
    // 4.4: what Distant Visits need from the home screen. quiet() is true only while nobody is busy with
    // anything: no panel, folder, ring, drag, finger down, notification card, call/alarm, music controls,
    // full-screen scene, game, eye dive, or a reaction that matters more than an idle habit.
    livingHost() {
      return {
        core, now, schedule, draw: () => draw(now()), eyeCentre,
        name: () => (window.HavenDNA && HavenDNA.dna() ? HavenDNA.dna().name : 'Your Eye'),
        quiet() {
          const t = now();
          if (!visibility || document.hidden || !HavenDNA.has() || !$('install').hidden || !$('welcome').hidden) return 'hidden';
          if (homeHeld) return 'scene';
          if (window.EyesBreach && EyesBreach.active()) return 'breach';   // 9.0
          if (window.EyesGlass && EyesGlass.out) return 'glass';   // 8.0 experiment
          if (window.EyesAbility && EyesAbility.state() !== 'IDLE') return 'ability';
          if (panel) return 'panel';
          if (!$('notice').hidden) return 'notification';
          if (core.mode === 'alert') return 'alert';
          if (core.mode === 'music' || (core.state.media && core.state.media.playing && !core.state.media.hidden)) return 'music';
          if (folderOpen() || iris.reachOpen() || iris.busy() || iris.flinging()) return 'iris';
          if (appManager.dragActive() || pointerActive || core.attention.active) return 'touch';
          if (eyeDive.active(t)) return 'dive';
          if (play && play.busy()) return 'play';
          if (core.asleep) return 'asleep';
          if (core.stage !== 'rest') return 'moving';
          if (core.activeReaction(t) && core.reaction.priority >= 50 && core.reaction.name !== 'visit') return 'reacting';
          return '';
        }
      };
    },
    // 4.4.3: what the Ability Wheel and its abilities need from the home screen
    abilityHost() {
      return {
        resetInput() { if (window.EYES_IOS_ABILITIES) { clearHomePointer(); touchStart = null; iris.cancel(); } },
        core, now, schedule, native, toast,
        draw: () => draw(now()),
        motion: () => !!core.motion,
        gentle: () => !!core.gentle,
        lowPower: () => !!(core.state.saver || core.state.battery <= 20),
        look: (point) => livingEvent('inspect', { ...point, id: 'ability' }),
        // why the satellite should stay hidden right now ('' = the home screen is free)
        blocked() {
          // 4.6.6: no blanket iPhone block any more. Each ability says whether it can run there
          // (Eye Contact and Play can; Vision, Arcade, Pocket and Weather still say no on iPhone).
          if (!visibility || document.hidden || !HavenDNA.has() || !$('install').hidden || !$('welcome').hidden) return 'hidden';
          if (homeHeld) return 'scene';
          if (panel) return 'panel';
          if (folderOpen() || iris.reachOpen() || iris.busy() || iris.flinging()) return 'iris';
          if (appManager.dragActive()) return 'drag';
          if (eyeDive.active(now())) return 'dive';
          if (play && play.busy()) return 'play';
          if (core.mode === 'alert') return 'alert';
          if ($('home').classList.contains('music-focus')) return 'focus';
          if (volumeIris && volumeIris.active(now())) return 'volume';   // 4.7.2: the satellite rests while the ring is up
          return '';
        }
      };
    },
    // 4.6.6: open Play from somewhere other than the satellite (The Optic's Play row): close any panel first
    playtime(reason) {
      if (!window.EyesAbility) return false;
      if (panel) closePanel();
      return EyesAbility.launch('play', reason || 'optic');
    },
    holdHome(on) {
      if (on && living) living.yieldNow('scene');   // 4.8
      if (on && window.EyesAbility) EyesAbility.interrupt('scene');
      homeHeld = !!on;
      if (!homeHeld) { draw(now()); schedule(); }
    },
    back() {
      if (window.EyesIris && EyesIris.back()) return true;      // 7.0: the controller is on top of everything
      if (window.EyesBreach && EyesBreach.back()) return true;  // 9.0
      if (window.EyesSatellites && EyesSatellites.isOpen()) return EyesSatellites.back();
      if (window.EyesNear && EyesNear.isOpen()) return EyesNear.close();
      if (window.EyesSolo && EyesSolo.isOpen()) return EyesSolo.close();
      if (window.EyesAbility && EyesAbility.back()) return true;
      if (appManager.back()) return true;
      if (iris.back()) return true;
      if (dismissMusic()) return true;
      // 4.2.2: Back from Shortcuts Mode returns to the music controls (playback was never touched)
      if (!panel && core.state.media?.shortcuts && restoreMusic()) return true;
      if (panel === 'linkSheet') {
        openPanel('settings');
        return true;
      }
      if (panel) {
        closePanel();
        return true;
      }
      return false;
    },
    // Test hooks: trigger a habit or sleep without waiting.
    debug: {
      habit: (name) => core.react(name, now()),
      eyeTaps: () => ({ count: eyeTap.count, by: { ...eyeTap.by } }),
      sleep: () => personality.sleepNow(),
      setSleepAfter: (ms) => personality.setSleepAfter(ms),
      bedside: () => senses && senses.enterBedside(),
      play: () => play
    },
    diagnostics() {
      return {
        mode: core.mode,
        desired: core.desired,
        stage: core.stage,
        motion: core.motion,
        gentle: !!core.gentle,
        frames,
        calmFrames,
        eyeStats,
        model,
        history: core.history,
        gazes: core.gazes,
        apps: apps.length,
        ...appManager.diagnostics(),
        notifications: notifications.length,
        visible: visibility,
        panel,
        link: link.diagnostics(),
        personality: personality.diagnostics(),
        skin: skins.diagnostics(),
        senses: senses ? senses.diagnostics() : null,
        attentionEvents: [...core.attentionEvents],
        following: core.attention.active,
        power: { battery: core.state.battery, charging: !!core.state.charging, saver: !!core.state.saver }
      };
    }
  };
  updateTime();
  renderDock();
  resize();
  setMotion(motion);
  setInterval(() => {
    if (visibility) {
      updateTime();
      if (!core.motion) draw(now());
    }
  }, 30000);
  native('refresh');
  schedule();
  // 8.0 experiment: Through the Glass. In Classic this only adds its row to The Optic.
  try {
    if (window.EyesGlass) EyesGlass.init({
      core, now, toast, schedule: () => schedule(), redraw: () => draw(now()), visible: () => visibility,
      blocked: glassBlocked, diving: () => eyeDive.active(now()), undive: () => eyeDive.cancel()
    });
  } catch (e) { try { window.EyesGlassBoot && EyesGlassBoot.classic('start'); } catch {} }
  // 8.6: the Living Interface. Without it, or at Original, every earlier animation is as it was.
  try {
    if (window.EyesLivingUI) EyesLivingUI.init({
      schedule: () => schedule(), motion: () => !!core.motion, gentle: () => !!core.gentle,
      low: () => !!(core.state.saver || core.state.battery <= 20), lite: () => pace.level > 0,
      panel: () => !!panel, mood: () => core.mood, temper: () => (window.HavenDNA && HavenDNA.dna && HavenDNA.dna() && HavenDNA.dna().T) || {},
      quick: () => [], icons: () => []
    });
  } catch (e) {}
  // 9.0: BREACH. Without it, or with nothing going on, every frame above is as it was.
  try {
    let hushed = false;
    quietHost = Haven.livingHost();
    window.EyesBreachHost = {
      schedule: () => schedule(), redraw: () => draw(now()), visible: () => visibility, blocked: () => glassBlocked(), quiet: () => quietHost.quiet(),
      motion: () => !!core.motion, gentle: () => !!core.gentle, low: () => !!(core.state.saver || core.state.battery <= 20), lite: () => pace.level, toast,
      goHome: () => { goHome(); if (core.asleep) core.touch(0, 0, now()); hushed = dismissMusic() || hushed; },
      look: { get chosen() { return skins.chosen; }, set: (id) => skins.set(id), preview: (id) => skins.preview(id) },      // 9.2: the look a Gloop leaves behind
      hold: (on) => Haven.holdHome(on),
      changed: () => { if (volumeIris) volumeIris.sync(); if (hushed && !EyesBreach.active()) { hushed = false; setTimeout(() => { if (visibility && !panel && !EyesBreach.active() && core.state.media?.playing) restoreMusic(); }, 300); } }
    };
  } catch (e) {}
  window.HavenSafety?.ready();
})();
