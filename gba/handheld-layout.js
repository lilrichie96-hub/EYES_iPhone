/* EYES 6.9.2 · where every part of the handheld goes.

   One pure function, shared by the console itself (gba/handheld.js, inside its iframe) and by EYES
   (eyes-gba.js), which draws the Eye turning into exactly this console before the console's document is ready,
   and turning back out of it after the game has saved. Both sides compute the same rectangles from the same
   inputs (the console's CSS size, device pixel ratio and safe insets), so the transformation lands precisely on
   the real controls and the hand-off is invisible. Touch hit-testing in handheld.js uses these numbers too.

   Nothing here touches the DOM, storage or the emulator. */
'use strict';
(function (root) {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const GAME_W = 240, GAME_H = 160;

  function compute(W, Hh, dpr, ins) {
    dpr = Math.max(1, dpr || 1);
    ins = ins || { l: 0, r: 0, t: 0, b: 0 };
    const EDGE = 26;                                   // away from the system's edge gestures
    const pad = { l: Math.max(ins.l || 0, 10), r: Math.max(ins.r || 0, 10), t: Math.max(ins.t || 0, 6), b: Math.max(ins.b || 0, 6) };
    const iw = W - pad.l - pad.r, ih = Hh - pad.t - pad.b;
    const side = clamp(Math.min(iw * 0.215, ih * 0.5), 128, 290);
    const topH = clamp(ih * 0.115, 40, 66), botH = clamp(ih * 0.12, 40, 70);
    // the screen: 3:2, as large as fits between the controls, snapped to whole device pixels per game pixel
    // when that costs little (crisp pixels), otherwise as large as possible
    const bz = clamp(ih * 0.022, 6, 16);
    const maxW = iw - side * 2 - 2 * bz - 8, maxH = ih - topH - botH - 2 * bz - 6;
    let sw = Math.min(maxW, maxH * 1.5);
    const k = Math.floor((sw * dpr) / GAME_W);
    if (k >= 1 && (k * GAME_W) / dpr >= sw * 0.88) sw = (k * GAME_W) / dpr;
    sw = Math.max(120, sw);
    const sh = sw / 1.5;
    const cx = pad.l + iw / 2;
    const sy = pad.t + topH + Math.max(0, (ih - topH - botH - sh - 2 * bz) / 2) + bz;
    const screen = { x: cx - sw / 2, y: sy, w: sw, h: sh };
    const bezel = { x: screen.x - bz, y: screen.y - bz, w: sw + 2 * bz, h: sh + 2 * bz };
    // the body: a wide rounded shell around everything
    const body = { x: pad.l, y: pad.t + topH * 0.42, w: iw, h: ih - topH * 0.42 };
    const bodyR = Math.min(body.h * 0.32, 140);
    // left column: D-pad; right column: B (lower left) and A (upper right), like the real thing
    const colL = { x: pad.l + EDGE * 0.4, w: bezel.x - pad.l - EDGE * 0.4 - 6 }, colR = { x: bezel.x + bezel.w + 6, w: pad.l + iw - EDGE * 0.4 - (bezel.x + bezel.w + 6) };
    const midY = screen.y + sh * 0.56;
    const dS = clamp(Math.min(colL.w * 0.8, (ih - topH - 10) * 0.5), 104, 250);
    const dpad = { cx: colL.x + colL.w * 0.52, cy: midY, r: dS / 2 };
    const bs = clamp(Math.min(colR.w * 0.34, ih * 0.17), 50, 104);
    const abCx = colR.x + colR.w * 0.5, abCy = midY;
    const off = bs * 0.62;
    const A = { cx: abCx + off * 0.95, cy: abCy - off * 0.55, r: bs / 2 };
    const B = { cx: abCx - off * 0.95, cy: abCy + off * 0.55, r: bs / 2 };
    // shoulders sit on the top edge, wide and easy to find with a fingertip
    const shW = clamp(side * 0.86, 110, 240), shH = topH * 0.92;
    const Lb = { x: pad.l + 4, y: pad.t, w: shW, h: shH }, Rb = { x: pad.l + iw - 4 - shW, y: pad.t, w: shW, h: shH };
    // Start / Select under the screen
    const pw = clamp(sw * 0.2, 70, 120), ph = clamp(botH * 0.56, 26, 40);
    const py = Math.min(Hh - pad.b - ph - 4, bezel.y + bezel.h + (botH - ph) / 2);
    const Sel = { x: cx - pw - 10, y: py, w: pw, h: ph }, Sta = { x: cx + 10, y: py, w: pw, h: ph };
    const eye = { x: cx - 52, y: pad.t + (topH - 32) / 2, w: 104, h: 32 };
    // 6.9.2: the engraved name under the D-pad (decoration only, never touched)
    const brandH = 16, brandY = Math.min(dpad.cy + dS / 2 + 4, body.y + body.h - brandH - Math.max(10, bodyR * 0.25));
    const brand = { x: dpad.cx - dS * 0.6, y: brandY, w: dS * 1.2, h: brandH };
    return { W, H: Hh, dpr, pad, cx, screen, bezel, bz, body, bodyR, dpad, dS, A, B, Lb, Rb, Sel, Sta, eye, bs, brand };
  }

  root.EyesHandheldLayout = Object.freeze({ compute, GAME_W, GAME_H });
})(typeof self !== 'undefined' ? self : this);
