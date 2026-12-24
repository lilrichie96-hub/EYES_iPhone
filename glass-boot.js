/* EYES 8.0 experiment · Through the Glass: which home this is, and how to get back.
   Loads straight after safety.js, before anything else can fail. It draws nothing.

   Classic is the home screen exactly as it was. Through the Glass is optional, chosen in The Optic.
   What it stores, and nothing else (none of these keys belong to an Eye, a friend, a save, a backup or a Passport):
     glass.v1.prefs   { v:1, mode:'classic'|'glass', roam:'little'|'some'|'lots', sound:false, scene:'auto'|'light',
                             dim:'sanctuary', liked:[ids], turn:'off'|'daily', clock:true, weather:true, air:false }
     glass.v1.life    what he has tried in there and his little book (glass-mind.js)
     glass.v1.guard   { v:1, trying:n, open:0|1, late:[times], at, why }   starts and visits that have not ended cleanly
   Deleting both keys returns EYES to Classic with nothing lost.

   How it falls back by itself
     Every start in glass mode is written down BEFORE a graphics context is asked for, and only crossed off after the
     world has really been drawn for a while. A crash, a freeze, a lost context or the web view being restarted leaves
     the mark. Two marks in a row and the next start is Classic, with a line saying so. A visit that proved itself and
     died later is caught too: three of those inside fifteen minutes and it is Classic again.
   How a person gets out, even if the picture is broken: The Optic > Home screen; hold the EYES wordmark for two
   seconds; or "Use Classic home" on the safe screen. None of them needs the renderer. */
'use strict';
(function (root) {
  const PREFS = 'glass.v1.prefs', GUARD = 'glass.v1.guard', LIMIT = 2, LATE = 3, WINDOW = 15 * 60000, PROVEN = 15000;
  const get = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && v.v === 1 ? v : null; } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  function prefs() {
    const p = get(PREFS) || {};
    const ident = (x) => typeof x === 'string' && /^[a-z]{3,16}$/.test(x);
    return { v: 1, mode: pick(p.mode, ['classic', 'glass'], 'glass'), roam: pick(p.roam, ['little', 'some', 'lots'], 'some'), sound: p.sound === true, scene: pick(p.scene, ['auto', 'light'], 'auto'),
      dim: ident(p.dim) ? p.dim : 'sanctuary', liked: Array.isArray(p.liked) ? p.liked.filter(ident).slice(0, 20) : [], turn: pick(p.turn, ['off', 'daily'], 'off'), clock: p.clock !== false, weather: p.weather !== false, air: p.air === true, solid: p.solid !== false };
  }
  const set = (change) => put(PREFS, Object.assign(prefs(), change));
  const guard = () => { const g = get(GUARD) || {}; return { v: 1, trying: Math.max(0, Math.min(9, g.trying | 0)), at: +g.at || 0, open: g.open ? 1 : 0, late: Array.isArray(g.late) ? g.late.filter((x) => Number.isFinite(x) && Math.abs(Date.now() - x) < WINDOW).slice(-6) : [], why: String(g.why || '').slice(0, 160), fell: String(g.fell || '').slice(0, 160), fellAt: +g.fellAt || 0 }; };
  let fell = '';
  // Too many starts that never settled: go home to Classic before anything heavy is touched.
  if (prefs().mode === 'glass') {
    const g = guard(); if (g.open) { g.open = 0; if (!g.trying) g.late.push(Date.now()); put(GUARD, g); }      // the last visit never said goodbye
    if (g.trying >= LIMIT || g.late.length >= LATE) {
      fell = g.why || (g.trying >= LIMIT ? 'it did not start properly twice in a row' : 'it stopped three times in a short while');
      set({ mode: 'classic' }); put(GUARD, { v: 1, trying: 0, at: Date.now(), why: fell, fell, fellAt: Date.now() });
    }
  }
  const Boot = {
    PROVEN, LIMIT, prefs, set, guard,
    glass: () => prefs().mode === 'glass',
    /** Write the mark. False means it could not be written, and then the experiment must not start: it could never be caught. */
    trying(why) { const g = guard(); return put(GUARD, Object.assign(g, { trying: g.trying + 1, open: 1, at: Date.now(), why: why || 'it closed unexpectedly' })) && guard().trying > 0; },
    note(why) { const g = guard(); put(GUARD, Object.assign(g, { why: String(why || '').slice(0, 160) })); },
    proven() { put(GUARD, Object.assign(guard(), { trying: 0, at: Date.now(), why: '' })); },
    /** Leaving the screen in good order, and coming back to it. */
    closed(fine) { const g = guard(); g.open = 0; if (fine) { g.trying = 0; g.why = ''; } put(GUARD, g); },
    opened() { put(GUARD, Object.assign(guard(), { open: 1 })); },
    /** Why this start is Classic although glass was chosen. Said once. */
    fellBack() { const f = fell; fell = ''; return f; },
    classic(why) { set({ mode: 'classic' }); const own = !why || why === 'chosen'; put(GUARD, { v: 1, trying: 0, at: Date.now(), why: why || '', fell: own ? '' : why, fellAt: own ? 0 : Date.now() }); try { if (root.EyesGlass) root.EyesGlass.stop('classic'); } catch (e) {} },
    forget() { try { localStorage.removeItem(PREFS); localStorage.removeItem(GUARD); } catch (e) {} }
  };
  root.EyesGlassBoot = Boot;

  // The wordmark, held for two seconds. Capture phase and no dependency on the launcher, so it works when little else does.
  let hold = 0, sx = 0, sy = 0;
  const off = () => { clearTimeout(hold); hold = 0; };
  addEventListener('pointerdown', (e) => {
    off(); if (!Boot.glass() || !(e.target && e.target.closest && e.target.closest('.wordmark'))) return;
    sx = e.clientX; sy = e.clientY;
    hold = setTimeout(() => { hold = 0; Boot.classic('chosen'); try { if (navigator.vibrate) navigator.vibrate(20); } catch (x) {} if (root.EyesGlass) root.EyesGlass.say('Classic home. Through the Glass is still in The Optic.'); }, 2000);
  }, true);
  addEventListener('pointermove', (e) => { if (hold && Math.hypot(e.clientX - sx, e.clientY - sy) > 14) off(); }, true);
  addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true);

  // The safe screen gets a way out of its own, but only while glass mode is the one that is on.
  function safeButton() {
    const box = document.querySelector('#safeMode .safe-actions'); if (!box || !Boot.glass() || box.querySelector('[data-glass]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.dataset.glass = '1'; b.className = 'safe-primary'; b.textContent = 'Use Classic home';
    b.onclick = () => { Boot.classic('chosen'); location.reload(); }; box.prepend(b);
  }
  try { new MutationObserver(safeButton).observe(document.documentElement, { childList: true, subtree: false }); document.addEventListener('DOMContentLoaded', () => { new MutationObserver(safeButton).observe(document.body, { childList: true }); safeButton(); }); } catch (e) {}
})(window);
