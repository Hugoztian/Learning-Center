/* The Almanack of Naval Ravikant: six interactive illustrations for the book page.
   Mounts every <div class="ivx" data-illus="ID"> with a moving canvas scene and its controls.
   Scenes run only while they are on screen; readers who prefer reduced motion start paused. */
(function () {
  'use strict';
  var W = 1000, H = 600, TAU = Math.PI * 2;
  var TS = window.innerWidth < 700 ? 1.55 : 1; // larger canvas labels on phones
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The color code, the same in all six scenes: red = you, blue = time and effort, violet = leverage, gold = wealth and things you want, green = peace and growth.
  var RED = '#e5484d', BLUE = '#6fbcf5', VIOLET = '#b08cf7', GREEN = '#5fd08c', GOLD = '#f2c14e', INK = '#f4ecd8', MUTE = '#a7b0cf';

  /* ---------- helpers ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function text(c, s, x, y, size, col, align, weight) {
    c.font = (weight || 600) + ' ' + size * TS + 'px Georgia, "Palatino Linotype", serif';
    c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(8,10,30,.7)'; c.shadowBlur = weight === 700 ? 0 : 7; c.fillStyle = col || INK; c.fillText(s, x, y); c.shadowBlur = 0;
  }
  function wrap(c, s, x, y, size, maxW, col) {
    c.font = '600 ' + size * TS + 'px Georgia, "Palatino Linotype", serif';
    var lines = [], line = '';
    s.split(' ').forEach(function (w) { var t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    lines.push(line);
    lines.forEach(function (l, i) { text(c, l, x, y + (i - (lines.length - 1) / 2) * size * TS * 1.2, size, col); });
  }
  function disc(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }
  function oval(c, x, y, rx, ry, a, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), a || 0, 0, TAU); c.fill(); }
  function glow(c, x, y, r, rgb, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function sky(c, top, bottom) { var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); c.fill(); }
  function line(c, x1, y1, x2, y2, col, w) { c.strokeStyle = col; c.lineWidth = w || 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  var STARS = (function () { var r = rng(11), a = []; for (var i = 0; i < 90; i++) a.push([r() * W, r() * H, 0.5 + r() * 1.4, r() * TAU]); return a; })();
  function stars(c, t, a) { STARS.forEach(function (s) { disc(c, s[0], s[1], s[2], 'rgba(244,236,216,' + a * (0.55 + 0.45 * Math.sin(t * 1.3 + s[3])) + ')'); }); }
  function tag(c, s, x, y, align, bg, ink) { // a name label in a small ribbon
    c.font = '700 ' + 17 * TS + 'px Georgia, "Palatino Linotype", serif'; var w = c.measureText(s).width + 18, h = 25 * TS, l = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    c.fillStyle = bg || GOLD; c.beginPath(); if (c.roundRect) c.roundRect(l, y - h / 2, w, h, 7); else c.rect(l, y - h / 2, w, h); c.fill(); text(c, s, l + w / 2, y + 1, 17, ink || '#2a1a10', 'center', 700);
  }
  function redTag(c, s, x, y, align) { tag(c, s, x, y, align, '#c0343a', '#fff'); }
  function violetTag(c, s, x, y, align) { tag(c, s, x, y, align, '#5f43b8', '#fff'); }

  /* A person of today, standing on (x, y). o: pose, col (jacket), hair, skin, style, d (-1 = faces left), asleep, helmet */
  function guy(c, x, y, s, t, o) {
    o = o || {}; var col = o.col || RED, dark = shade(col, -0.24), skin = o.skin || '#e9bd90', hair = o.hair || '#4a2e1f', jeans = o.jeans || '#46669f', jeansD = shade(jeans, -0.22), p = o.pose || 'stand';
    var w = Math.sin(t * 9), hip = -36, lean = 0, br = Math.sin(t * 2) * 0.7, L, A, mv = p === 'walk' || p === 'run', k = p === 'run' ? 1.45 : 1;
    // legs: knee x, y, foot x, y (back leg first); arms: elbow x, y, hand x, y (back arm first)
    L = [[-4, -19, -6, -3], [5, -19, 6, -3]]; A = [[-15, -50, -14, -36], [14, -50, 16, -36]];
    if (mv) { lean = p === 'run' ? 0.16 : 0.05; L = [[-w * 9 * k + 2, -19, -w * 15 * k, -3 - Math.max(0, Math.cos(t * 9)) * 7 * k], [w * 9 * k + 3, -19, w * 15 * k, -3 - Math.max(0, -Math.cos(t * 9)) * 7 * k]]; A = [[w * 9 - 3, -53, w * 14 + 5, -42], [-w * 9 + 3, -53, -w * 14 + 9, -42]]; br = Math.abs(w) * 2; }
    if (p === 'push') { lean = 0.14; L = [[-10, -20, -20, -3], [9, -21, 8, -3]]; A = [[10, -58, 25, o.hy || -52], [13, -56, 29, o.hy || -52]]; }
    if (p === 'lift') { L = [[-10, -20, -13, -3], [10, -20, 13, -3]]; A = [[10, -76, 21, o.hy || -92], [16, -74, 27, o.hy || -92]]; }
    if (p === 'wave') A[1] = [18, -70, 21 + Math.sin(t * 6) * 5, -88];
    if (p === 'water') A = [[12, -52, 26, -48], [15, -50, 30, -46]];
    if (p === 'look') { lean = 0.42; L = [[-9, -20, -12, -3], [10, -21, 4, -3]]; A = [[12, -48, 14, -32], [17, -50, 33, -50]]; }
    if (p === 'sit') { hip = -10; A = [[-17, -26, -17, -12], [17, -26, 17, -12]]; }
    if (p === 'dig') { lean = 0.5; A = [[14, -44 + w * 4, 26, -28 + w * 7], [16, -42 - w * 4, 30, -26 - w * 7]]; }
    c.save(); c.translate(x, y); c.scale(s * (o.d || 1), s); c.lineCap = 'round'; c.lineJoin = 'round';
    if (!o.noshadow) oval(c, 0, 0, p === 'sit' ? 32 : 23, 5, 0, 'rgba(0,0,0,.3)');
    if (o.rot) c.rotate(o.rot);
    function leg(q, cc) { line(c, 0, hip, q[0], q[1], cc, 10); line(c, q[0], q[1], q[2], q[3] - 1, cc, 9); line(c, q[2] - 1, q[3], q[2] + 7, q[3] + 0.5, '#f4f4f6', 6.5); line(c, q[2] - 2, q[3] + 3, q[2] + 9, q[3] + 3, col, 1.8); }
    if (p === 'sit') { line(c, 6, -9, 24, -9, jeansD, 11); line(c, 24, -9, 2, -4, jeansD, 9); line(c, -6, -9, -24, -9, jeans, 11); line(c, -24, -9, -1, -3, jeans, 9); line(c, -2, -3, 7, -3, '#f4f4f6', 6); line(c, 4, -4, -5, -4, '#f4f4f6', 5); }
    else { leg(L[0], jeansD); leg(L[1], jeans); }
    c.translate(0, hip); c.rotate(lean); c.translate(0, 0 - br * 0.5); var top = -31;
    function un(q) { var X = q[0], Y = q[1] - hip, ca = Math.cos(-lean), sa = Math.sin(-lean); return [X * ca - Y * sa, X * sa + Y * ca]; }
    function arm(q, cc, sx) { var e = un([q[0], q[1]]), h = un([q[2], q[3]]); line(c, sx, top + 4, e[0], e[1], cc, 8.5); line(c, e[0], e[1], h[0], h[1], cc, 7.5); disc(c, h[0] + (h[0] - e[0]) * 0.16, h[1] + (h[1] - e[1]) * 0.16, 4.4, skin); return h; }
    arm(A[0], dark, -7);
    c.fillStyle = col; c.beginPath(); c.moveTo(-10, top + 1); c.quadraticCurveTo(0, top - 4, 10, top + 1); c.quadraticCurveTo(14, -14, 12.5, 3); c.quadraticCurveTo(0, 6, -12.5, 3); c.quadraticCurveTo(-14, -14, -10, top + 1); c.fill();
    line(c, -11.5, 2, 11.5, 2, dark, 4); line(c, 2, top + 4, 2, 0, 'rgba(255,255,255,.75)', 1.6); oval(c, -1, top + 1, 12, 5.5, 0, dark); line(c, 0, top + 4, -1, top + 12, '#fff', 1.5); line(c, 5, top + 4, 6, top + 11, '#fff', 1.5);
    line(c, 1, top + 1, 1, top - 4, skin, 7);
    // head
    var hx = 2, hy = top - 15; if (o.style === 'long') { c.fillStyle = hair; c.beginPath(); c.moveTo(-13, hy - 3); c.quadraticCurveTo(-18, hy + 18, -9, hy + 22); c.lineTo(9, hy + 20); c.lineTo(12, hy); c.fill(); }
    disc(c, hx, hy, 13.2, skin); disc(c, hx - 11.5, hy + 1.5, 3, shade(skin, -0.1));
    c.fillStyle = hair; c.beginPath(); c.moveTo(hx + 12.5, hy - 5); c.quadraticCurveTo(hx + 11, hy - 17, hx - 1, hy - 16.5); c.quadraticCurveTo(hx - 15, hy - 16, hx - 13.5, hy + 1); c.quadraticCurveTo(hx - 9, hy + 1, hx - 8, hy - 5); c.quadraticCurveTo(hx + 3, hy - 5, hx + 12.5, hy - 5); c.fill(); [[-6, -15], [0, -17], [6, -15]].forEach(function (q) { disc(c, hx + q[0], hy + q[1] + 2, 5, hair); });
    var blink = o.asleep || Math.sin(t * 0.9 + x) > 0.985;
    if (blink) { c.strokeStyle = '#3a2a2a'; c.lineWidth = 1.6; [0.5, 8.5].forEach(function (e) { c.beginPath(); c.arc(hx + e, hy, 2.4, 0.2, 2.9); c.stroke(); }); } else { disc(c, hx + 1, hy, 1.9, '#2a1d1d'); disc(c, hx + 8.5, hy, 1.9, '#2a1d1d'); }
    c.strokeStyle = '#94513f'; c.lineWidth = 1.7; c.beginPath(); if (o.sad) c.arc(hx + 5, hy + 9, 3.6, Math.PI + 0.5, TAU - 0.5); else c.arc(hx + 5, hy + 4, 3.8, 0.35, 2.8); c.stroke(); disc(c, hx - 3, hy + 5, 2.6, 'rgba(230,110,90,.32)');
    if (o.hat) { oval(c, hx, hy - 9, 21, 5, 0, '#e2c37c'); c.fillStyle = '#d4b062'; c.beginPath(); c.ellipse(hx, hy - 11, 12, 11, 0, Math.PI, TAU); c.fill(); line(c, hx - 11, hy - 12, hx + 11, hy - 12, col, 3); }
    if (o.helmet) { c.strokeStyle = '#d9a441'; c.lineWidth = 5; c.beginPath(); c.arc(hx, hy, 19, 0, TAU); c.stroke(); c.fillStyle = 'rgba(190,230,255,.25)'; c.beginPath(); c.arc(hx, hy, 17, 0, TAU); c.fill(); line(c, hx - 13, hy + 18, hx + 13, hy + 18, '#d9a441', 6); disc(c, hx, hy - 20, 4, '#d9a441'); line(c, hx - 6, hy - 11, hx - 11, hy - 4, 'rgba(255,255,255,.8)', 2.5); }
    var h = arm(A[1], shade(col, -0.08), 7);
    if (p === 'look') { c.strokeStyle = '#dfe6f5'; c.lineWidth = 3; c.beginPath(); c.arc(h[0] + 10, h[1] + 4, 9, 0, TAU); c.stroke(); c.fillStyle = 'rgba(190,225,255,.35)'; c.fill(); }
    if (p === 'water') { poly(c, [[h[0], h[1] - 2], [h[0] + 20, h[1] - 2], [h[0] + 18, h[1] + 16], [h[0] + 2, h[1] + 16]], '#8fa3b8'); line(c, h[0] + 19, h[1] + 10, h[0] + 34, h[1] - 1, '#8fa3b8', 4); }
    if (p === 'dig') { line(c, h[0] - 12, h[1] - 12, h[0] + 10, h[1] + 12, '#8a5a34', 3.5); poly(c, [[h[0] + 6, h[1] + 8], [h[0] + 15, h[1] + 8], [h[0] + 18, h[1] + 22], [h[0] + 8, h[1] + 20]], '#aab3c2'); }
    c.restore();
  }
  function shade(hex, k) { var n = parseInt(hex.slice(1), 16), f = function (v) { return Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); }; return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f(n >> 8 & 255) << 8) + f(n & 255)).toString(16).slice(1); }
  function coin(c, x, y, r, t) { var q = Math.abs(Math.cos(t || 0)) * 0.75 + 0.25; oval(c, x, y, r * q, r, 0, '#b98320'); oval(c, x - 1, y - 1, r * q * 0.86, r * 0.88, 0, GOLD); if (q > 0.5) text(c, '$', x - 1, y, r * 1.15 / TS, '#8a5f12', 'center', 700); }
  function chest(c, x, y, s, open) {
    c.save(); c.translate(x, y); c.scale(s, s); oval(c, 0, 1, 38, 6, 0, 'rgba(0,0,0,.28)');
    if (open) { glow(c, 0, -34, 70, '255,215,110', 0.75); c.fillStyle = '#6b4022'; c.beginPath(); c.ellipse(0, -36, 33, 22, 0, Math.PI, TAU); c.fill(); [[-18, -30], [-6, -35], [8, -33], [20, -29], [0, -27]].forEach(function (q) { disc(c, q[0], q[1], 8, '#c98f22'); disc(c, q[0] - 1, q[1] - 1, 6.4, GOLD); }); }
    else { c.fillStyle = '#9a6233'; c.beginPath(); c.ellipse(0, -26, 33, 17, 0, Math.PI, TAU); c.fill(); c.strokeStyle = GOLD; c.lineWidth = 3; c.stroke(); }
    c.fillStyle = '#8a5429'; c.fillRect(-33, -27, 66, 27); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-33, -13, 66, 2.5); c.fillStyle = GOLD; c.fillRect(-33, -28, 66, 4); c.fillRect(-25, -27, 5, 27); c.fillRect(20, -27, 5, 27); c.fillRect(-6, -28, 12, 13); disc(c, 0, -21, 2.4, '#5b3a12'); c.restore();
  }
  function bubble(c, s, x, y, size, a, tx, ty) { // a thought or speech bubble; (tx, ty) = where the tail points
    c.save(); c.globalAlpha = a == null ? 1 : a; c.font = '600 ' + size * TS + 'px Georgia, "Palatino Linotype", serif'; var w = c.measureText(s).width + 26, h = size * TS + 20, l = clamp(x - w / 2, 8, W - w - 8);
    if (tx != null) poly(c, [[clamp(x - 9, l + 12, l + w - 30), y + h / 2 - 2], [clamp(x + 9, l + 30, l + w - 12), y + h / 2 - 2], [tx, ty]], '#fffaf0');
    c.fillStyle = '#fffaf0'; c.beginPath(); if (c.roundRect) c.roundRect(l, y - h / 2, w, h, 14); else c.rect(l, y - h / 2, w, h); c.fill(); text(c, s, l + w / 2, y + 1, size, '#2b2418', 'center', 700); c.restore();
  }
  function cloud(c, x, y, s, a) { c.globalAlpha = a; [[0, 0, 30], [28, 4, 22], [-28, 5, 21], [10, -14, 22]].forEach(function (q) { disc(c, x + q[0] * s, y + q[1] * s, q[2] * s, '#fff'); }); c.globalAlpha = 1; }
  function meter(c, x, y, w, k, col, label) { text(c, label, x, y - 17 * TS, 17, INK, 'left'); c.fillStyle = 'rgba(8,10,30,.45)'; c.fillRect(x, y - 4, w, 15); c.fillStyle = col; c.fillRect(x, y - 4, w * clamp(k, 0, 1), 15); }

  /* ---------- 1. The lever ---------- */
  function lever() {
    var G = 420, PX = 560, PY = G - 78, LA = 330, RA = 230, KIND = [0.03, 0.34, 0.6, 1], sc = { t: 0, kind: 0, wrong: false, wNow: false, phase: 0, p: 0, h: 0, tried: 0 };
    var NAME = ['no leverage', 'people', 'capital', 'code and media'];
    sc.pick = function (i) { sc.kind = i; sc.phase = 0; sc.p = 0; };
    sc.turn = function (on) { sc.wrong = on; sc.phase = 0; sc.p = 0; };
    sc.push = function () { sc.phase = 1; sc.p = 0; sc.h = 0; sc.tried++; };
    sc.step = function (dt) { sc.t += dt; if (sc.phase === 1) { sc.p = Math.min(1, sc.p + dt / 1.5); if (sc.p >= 1) sc.phase = 2; } var goal = sc.phase ? ease((sc.p - 0.2) / 0.8) * KIND[sc.kind] : 0; sc.h += (goal - sc.h) * Math.min(1, dt * (sc.phase ? 9 : 5)); };
    function tilt() { return (sc.wrong ? 1 : -1) * (sc.h * 0.19 + (sc.phase === 1 ? 0.012 * Math.sin(sc.t * 34) * (1 - sc.p) : 0)); }
    sc.draw = function (c) {
      var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2d4d8f'); g.addColorStop(0.7, '#6f8fc4'); g.addColorStop(1, '#8fa9d0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      cloud(c, 130 + (sc.t * 4) % 60, 200, 0.8, 0.2); cloud(c, 620 - (sc.t * 3) % 50, 90, 1, 0.22);
      poly(c, [[0, G], [150, 330], [330, G], [470, 350], [640, G]], '#4b6f8d');
      c.fillStyle = '#5f8a4e'; c.fillRect(0, G, W, 16); c.fillStyle = '#6b4a33'; c.fillRect(0, G + 16, W, H - G); for (var i = 0; i < 26; i++) oval(c, (i * 173) % W, G + 45 + (i * 67) % 130, 9 + i % 5, 5, 0, 'rgba(0,0,0,.13)');
      c.fillStyle = '#2b1c18'; c.fillRect(708, G, 172, H - G); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(708, G, 14, H - G);
      var gx = PX + RA, up = 244, dn = 128, gy = PY - 34 + (sc.wrong ? sc.h * dn : -sc.h * up), a = tilt();
      // height ladder beside the gold
      for (i = -3; i <= 6; i++) { var yy = PY + 12 - i * 46; line(c, 900, yy, 918, yy, 'rgba(255,255,255,.55)', 2.5); } line(c, 909, PY + 12 + 150, 909, PY + 12 - 290, 'rgba(255,255,255,.55)', 2.5);
      if (!sc.wrong && sc.h > 0.02) { c.globalAlpha = 0.35; c.fillStyle = GOLD; c.fillRect(gx - 20, gy + 26, 40, Math.max(0, PY - gy - 26)); c.globalAlpha = 1; }
      // the stone the lever turns on, the beam
      poly(c, [[PX - 52, G + 2], [PX - 14, PY + 6], [PX + 14, PY + 6], [PX + 52, G + 2]], '#8b93a5'); poly(c, [[PX + 4, PY + 6], [PX + 14, PY + 6], [PX + 52, G + 2], [PX + 14, G + 2]], '#6d7588');
      c.save(); c.translate(PX, PY); c.rotate(a); c.fillStyle = shade(VIOLET, -0.42); c.fillRect(-LA - 14, -7, LA + RA + 50, 15); c.fillStyle = VIOLET; c.fillRect(-LA - 14, -8, LA + RA + 50, 9); c.fillStyle = '#7a56cf'; c.fillRect(RA - 38, -13, 76, 7); c.restore(); disc(c, PX, PY + 4, 8, '#4e5568');
      function beamY(dx) { return PY + dx * Math.sin(a); }
      var ps = sc.phase ? (sc.wrong ? 'lift' : 'push') : 'stand', S = 1.28, base = sc.wrong ? 0 : 0, reach = function (dx) { return (beamY(dx) - 6 - G) / S; };
      // the leverage itself
      if (sc.kind === 1) [-60, -115, -170].forEach(function (dx, i) { guy(c, PX + dx - 26, G + 3, S * 0.94, sc.t + i, { pose: ps, col: ['#8d63ea', '#a884f5', '#7a56cf'][i], hair: ['#2a1d1d', '#7a4a22', '#1f1a24'][i], skin: ['#8d5a3b', '#f0c9a4', '#c58c5e'][i], style: i === 1 ? 'long' : 'short', hy: (beamY(dx) - 6 - G) / (S * 0.94) }); });
      if (sc.kind === 2) { var bd = sc.wrong ? 118 : -150, bx = PX + bd, by = beamY(bd) - 6; c.save(); c.translate(bx, by); c.rotate(a); c.fillStyle = '#7a56cf'; c.beginPath(); c.moveTo(-50, 0); c.quadraticCurveTo(-66, -56, -18, -78); c.lineTo(18, -78); c.quadraticCurveTo(66, -56, 50, 0); c.closePath(); c.fill(); c.fillStyle = '#9d79f0'; c.beginPath(); c.moveTo(-38, -4); c.quadraticCurveTo(-50, -50, -14, -72); c.lineTo(-2, -72); c.quadraticCurveTo(-26, -44, -16, -4); c.fill(); poly(c, [[-22, -78], [-30, -98], [-9, -90], [0, -100], [9, -90], [30, -98], [22, -78]], '#8d63ea'); line(c, -20, -78, 20, -78, '#e9ddff', 5); c.restore(); text(c, '$', bx, by - 36, 40 / TS, '#fff', 'center', 700); }
      if (sc.kind === 3) { for (i = 0; i < 9; i++) { var gdx = -30 - (i % 5) * 48 - (i > 4 ? 22 : 0), row = i > 4 ? 1 : 0; c.globalAlpha = 0.45 + 0.2 * Math.sin(sc.t * 3 + i); guy(c, PX + gdx - 26, G + 3 - row * 6, S * 0.9, sc.t + i * 0.7, { pose: ps, col: VIOLET, hair: '#8d6fd8', skin: '#d9c8ff', jeans: '#9b86d8', noshadow: true, hy: (beamY(gdx) - 6 - G) / (S * 0.9) }); } c.globalAlpha = 1;
        c.save(); c.translate(62, G + 4); poly(c, [[-34, 0], [34, 0], [44, 10], [-44, 10]], '#c9cfdd'); c.fillStyle = '#c9cfdd'; c.fillRect(-32, -46, 64, 46); c.fillStyle = '#4a2fa0'; c.fillRect(-28, -42, 56, 38); text(c, '</>', 0, -22, 21 / TS, '#fff', 'center', 700); c.restore(); }
      guy(c, PX - LA - 34, G + 4, S * 1.06, sc.t, { pose: ps, hy: (beamY(-LA) - 6 - G) / (S * 1.06) }); redTag(c, 'You', PX - LA - 40, G + 34 * (TS > 1 ? 1.15 : 1), 'center');
      // the gold
      glow(c, gx, gy, 92, '255,214,110', 0.4); var B = [[-38, 14], [-30, -20], [-6, -34], [24, -27], [39, -2], [31, 26], [-20, 33]]; poly(c, B.map(function (q) { return [gx + q[0], gy + q[1]]; }), '#c98f22'); poly(c, [[-30, -20], [-6, -34], [8, -6], [-16, 8]].map(function (q) { return [gx + q[0], gy + q[1]]; }), '#ffe08a'); poly(c, [[-6, -34], [24, -27], [39, -2], [8, -6]].map(function (q) { return [gx + q[0], gy + q[1]]; }), GOLD); poly(c, [[-38, 14], [-30, -20], [-16, 8], [-20, 33]].map(function (q) { return [gx + q[0], gy + q[1]]; }), '#e0a938');
      // meters
      meter(c, 28, 40 * TS, 210, sc.phase ? Math.min(1, sc.p * 1.6) * 0.3 : 0, BLUE, 'Your push'); meter(c, 28, 92 * TS, 210, [0, 0.34, 0.6, 1][sc.kind], VIOLET, 'Leverage'); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeRect(28 + 63, 40 * TS - 8, 0.1, 23); c.setLineDash([]);
      violetTag(c, NAME[sc.kind], 330, 40 * TS - 5, 'left'); if (sc.wrong) tag(c, 'wrong direction ↓', W - 24, H - 28 * TS, 'right', '#2b2418', '#ffe08a');
    };
    sc.caption = function () {
      if (!sc.phase) return sc.tried ? 'Ready. Press Push again: the blue bar, your own effort, will be the same.' : 'A person, a beam and a heavy lump of gold. Press Push.';
      if (sc.phase === 1) return 'The same push as before…';
      if (sc.wrong) return ['Wrong direction, but nothing helps you, so little harm is done.', 'Three helpers push the wrong way with you. The gold sinks.', 'Now the money weighs on the wrong side, and drags the gold down.', 'A thousand echoes of a wrong decision. The gold drops deepest of all.'][sc.kind];
      return ['You work hard, and the gold hardly moves.', 'People add their own pushes. But you have to win them over, and lead them.', 'Capital adds weight. Somebody has to trust you with it.', 'Code and media repeat your push again and again, while you do something else.'][sc.kind];
    };
    return sc;
  }

  /* ---------- 2. The compounding tree ---------- */
  function tree() {
    var sc = { t: 0, rate: 0.1, y: 0, go: false, look: -1 }, X0 = 470, XW = 490, Y0 = 500, YH = 360;
    function val(y) { return Math.pow(1 + sc.rate, y); } function flat(y) { return 1 + sc.rate * y; }
    function money(v) { return '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)); }
    sc.set = function (r) { sc.rate = r; sc.y = 0; sc.go = false; sc.look = -1; };
    sc.grow = function () { if (sc.y >= 30) sc.y = 0; sc.go = true; sc.look = -1; };
    sc.click = function (x, y) { if (x < X0 - 10) return; sc.go = false; sc.y = 30; sc.look = clamp(Math.floor((x - X0) / (XW / 31)), 0, 30); };
    sc.step = function (dt) { sc.t += dt; if (sc.go) { sc.y = Math.min(30, sc.y + dt * 3); if (sc.y >= 30) sc.go = false; } };
    function branch(c, x, y, len, a, d, w, sway) {
      var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; line(c, x, y, x2, y2, d > 3 ? '#7a5233' : '#8a6040', w); if (d <= 2) { oval(c, x2, y2, len * 0.62, len * 0.5, a, d % 2 ? '#3fae6e' : GREEN); }
      if (!d) return; [-0.52, 0.06, 0.55].forEach(function (k, i) { if (i === 1 && d < 3) return; branch(c, x2, y2, len * (i === 1 ? 0.7 : 0.76), a + k + Math.sin(sc.t * 1.2 + d) * sway, d - 1, w * 0.64, sway); });
    }
    sc.draw = function (c) {
      var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d3b62'); g.addColorStop(1, '#3a6d7c'); c.fillStyle = g; c.fillRect(0, 0, W, H); glow(c, 70, 90, 150, '255,226,150', 0.45); disc(c, 70, 90, 30, '#ffe9a8');
      c.fillStyle = '#4c7a45'; c.beginPath(); c.moveTo(0, 505); c.quadraticCurveTo(220, 470, 450, 510); c.lineTo(450, H); c.lineTo(0, H); c.fill(); oval(c, 262, 500, 66, 13, 0, '#5d4030');
      var yr = Math.floor(sc.y + 1e-6), v = val(yr), k = yr ? 0.16 + 0.68 * Math.pow(Math.log(Math.max(1, val(sc.y))) / Math.log(2620), 0.55) : 0, n = Math.min(26, Math.floor(Math.log(Math.max(1, v)) / Math.log(1.36)));
      if (k > 0) { var dep = k < 0.3 ? 2 : k < 0.5 ? 3 : 4; branch(c, 262, 498, 112 * k + 6, -Math.PI / 2, dep, 26 * k + 3, 0.02); var r = rng(5); for (var i = 0; i < n; i++) { var an = r() * TAU, q = Math.sqrt(r()); coin(c, 262 + Math.cos(an) * q * 175 * k, 498 - 268 * k + Math.sin(an) * q * 105 * k, 9 + 5 * k, i); } } else { coin(c, 262, 488, 12, sc.t); }
      guy(c, 92, 520, 1.25, sc.t, { pose: 'water' }); redTag(c, 'You', 92, 556, 'center'); if (sc.go) for (i = 0; i < 9; i++) { var f = (sc.t * 1.6 + i / 9) % 1; disc(c, 172 + f * 34 + i % 3 * 3, 452 + f * f * 44, 3, BLUE); }
      // chart
      c.fillStyle = 'rgba(8,14,36,.55)'; c.fillRect(X0 - 14, 30, XW + 34, 548); var top = val(30), bw = XW / 31, sel = sc.look >= 0 ? sc.look : yr;
      for (i = 0; i <= 30; i++) { if (i > sc.y + 1e-6) break; var x = X0 + i * bw, hh = val(i) / top * YH, hf = flat(i) / top * YH; if (i === sel) { c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x - 1, Y0 - hh - 14, bw, hh + 14); } c.fillStyle = i === sel ? '#ffe08a' : GOLD; c.fillRect(x + 1, Y0 - hh, bw - 4, hh); c.fillStyle = BLUE; c.fillRect(x + 1, Y0 - hf, bw * 0.45, hf); }
      line(c, X0 - 4, Y0 + 1, X0 + XW + 6, Y0 + 1, MUTE, 2); [0, 10, 20, 30].forEach(function (q) { text(c, String(q), X0 + q * bw + bw / 2, Y0 + 20 * (TS > 1 ? 1.2 : 1), 16, MUTE, 'center', 500); }); text(c, 'years', X0 + XW / 2 + 8, Y0 + 20 + 26 * TS, 16, MUTE, 'center', 500);
      text(c, 'Year ' + sel, X0, 56, 23, INK, 'left', 700); text(c, 'grows on itself: ' + money(val(sel)), X0, 56 + 31 * TS, 19, GOLD, 'left', 700); text(c, 'only adds: ' + money(flat(sel)), X0, 56 + 57 * TS, 19, BLUE, 'left', 700);
    };
    sc.caption = function () {
      var p = Math.round(sc.rate * 100); if (sc.look >= 0) return 'Year ' + sc.look + ' at ' + p + '%: ' + money(flat(sc.look)) + ' if it only adds, ' + money(val(sc.look)) + ' if it grows on itself.';
      if (!sc.y) return 'One dollar in the ground, at ' + p + '% a year. Press Grow.'; if (sc.go) return sc.y < 10 ? 'The first years: not much to see. This is where most people stop watching.' : sc.y < 20 ? 'The gold bars begin to lift away from the blue ones.' : 'Now the growth itself is growing.';
      return p === 30 ? 'Thirty years at 30%: about $2,620 from one dollar. A correct sum, and a very unlikely life. Hardly anyone earns that for decades.' : 'After thirty years at ' + p + '%, one dollar is ' + money(val(30)) + '. Without growth on growth it would be ' + money(flat(30)) + '. Tap the chart to read any year.';
    };
    return sc;
  }

  /* ---------- 3. Four kinds of luck ---------- */
  function luck() {
    var sc = { t: 0, k: 0, u: 0, win: true, n: 0 }, DUR = [8, 11, 10, 13], ST = (function () { var r = rng(42), a = []; for (var i = 0; i < 46; i++) a.push([330 + r() * 640, 440 + r() * 130, 9 + r() * 11, r()]); return a.sort(function (p, q) { return p[1] - q[1]; }); })(), HOLES = [300, 640, 440, 820];
    sc.pick = function (i) { sc.k = i; sc.u = 0; sc.n = 0; sc.win = true; };
    sc.again = function () { sc.u = 0; sc.n++; sc.win = sc.k ? true : Math.random() < 0.35; };
    sc.step = function (dt) { sc.t += dt; sc.u = Math.min(DUR[sc.k], sc.u + dt); };
    function palm(c, x, y) { c.strokeStyle = '#8a6040'; c.lineWidth = 17; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 24, y - 130, x + 22, y - 245); c.stroke(); for (var i = 0; i < 6; i++) line(c, x - 13 + i * 4 - (i < 3 ? 0 : 0), y - 40 - i * 34, x + 5 + i * 3.4, y - 42 - i * 34, 'rgba(60,38,20,.5)', 2.5); [-2.95, -2.45, -1.95, -1.15, -0.6, -0.1, 0.35].forEach(function (a, i) { var q = a + Math.sin(sc.t * 1.1 + i) * 0.03, ex = x + 22 + Math.cos(q) * 132, ey = y - 245 + Math.sin(q) * 62 + 34; c.fillStyle = i % 2 ? '#2f8f58' : '#3dab6b'; c.beginPath(); c.moveTo(x + 22, y - 247); c.quadraticCurveTo((x + 22 + ex) / 2, Math.min(ey, y - 245) - 58, ex, ey); c.quadraticCurveTo((x + 22 + ex) / 2, Math.min(ey, y - 245) - 22, x + 22, y - 241); c.fill(); }); [[12, -236], [30, -234], [22, -228]].forEach(function (q) { disc(c, x + q[0], y + q[1], 10, '#6b4527'); }); }
    function ship(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-0.16); poly(c, [[-95, -22], [92, -30], [70, 26], [-72, 26]], '#5a3d2b'); poly(c, [[-95, -22], [92, -30], [88, -19], [-90, -11]], '#7a5539'); line(c, -20, -24, -10, -128, '#6b4a33', 7); line(c, 42, -28, 60, -92, '#6b4a33', 6); poly(c, [[-14, -120], [36, -78], [-18, -56]], 'rgba(226,218,196,.55)'); [-46, -8, 30].forEach(function (q) { disc(c, q, 4, 7, '#1c2a3d'); }); c.restore(); }
    sc.draw = function (c) {
      var u = sc.u, i, p; if (sc.k === 3) return dive(c);
      var g = c.createLinearGradient(0, 0, 0, 340); g.addColorStop(0, '#3f7fc0'); g.addColorStop(1, '#f7d9a8'); c.fillStyle = g; c.fillRect(0, 0, W, 340); disc(c, 860, 90, 38, '#fff1c2'); glow(c, 860, 90, 130, '255,240,190', 0.5); cloud(c, 420 + (sc.t * 5) % 80, 80, 0.9, 0.7); cloud(c, 640 - (sc.t * 3) % 60, 150, 0.6, 0.6);
      c.fillStyle = '#2f86b5'; c.fillRect(0, 270, W, 110); for (i = 0; i < 26; i++) { var wx = (i * 97 + sc.t * 14) % (W + 60) - 30; line(c, wx, 284 + i * 47 % 74, wx + 34, 284 + i * 47 % 74, 'rgba(255,255,255,.3)', 2.5); }
      c.fillStyle = '#f3f7f7'; c.beginPath(); c.moveTo(0, 372); for (i = 0; i <= 20; i++) c.lineTo(i * 50, 372 + Math.sin(i * 1.3 + sc.t) * 6); c.lineTo(W, 420); c.lineTo(0, 420); c.fill(); c.fillStyle = '#ecd19a'; c.beginPath(); c.moveTo(0, 386); for (i = 0; i <= 20; i++) c.lineTo(i * 50, 384 + Math.sin(i * 1.3 + sc.t - 0.5) * 5); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      palm(c, 150, 500);
      if (sc.k === 0) { // blind luck
        chestless(c); guy(c, 300, 520, 1.5, sc.t * 0.4, { pose: 'sit', asleep: !(sc.win && u > 4.6), hat: true }); redTag(c, 'You', 300, 556, 'center');
        if (u < 4.6 || !sc.win) for (i = 0; i < 3; i++) { p = (sc.t * 0.5 + i / 3) % 1; c.globalAlpha = 1 - p; text(c, 'z', 345 + p * 46, 420 - p * 66, 18 + p * 12, '#23405c', 'center', 700); c.globalAlpha = 1; }
        if (sc.win) { p = clamp((u - 2.6) / 2, 0, 1); if (u > 2.6) { var cy = lerp(-30, 497, p * p); glow(c, 372, Math.min(cy, 497), 70, '255,220,120', 0.7); if (p < 1) coin(c, 372, cy, 24, sc.t * 9); else chest(c, 384, 526, 0.9, true); } }
        else if (u > 2.6) { p = clamp((u - 2.6) / 1.5, 0, 1); cy = lerp(262, 540, p * p); if (p < 1) disc(c, 172 + p * 30, cy, 11, '#6b4527'); else { disc(c, 204, 541, 12, '#6b4527'); disc(c, 200, 537, 3, '#3f2716'); disc(c, 208, 537, 3, '#3f2716'); } }
      } else if (sc.k === 1) { // luck from motion
        var seg = [[150, 300, 0, 1.4], [300, 640, 2.6, 4.4], [640, 440, 5.6, 6.7], [440, 820, 7.7, 9.4]], x = 300, mv = false, d = 1, at = -1;
        seg.forEach(function (s, j) { if (u >= s[2]) { var q = clamp((u - s[2]) / (s[3] - s[2]), 0, 1); x = lerp(s[0], s[1], q); mv = q < 1; d = s[1] > s[0] ? 1 : -1; at = q >= 1 ? j : -1; } });
        HOLES.forEach(function (h, j) { if (u > seg[j][3] + 0.35) { oval(c, h + 44, 534, 34, 9, 0, '#a98650'); oval(c, h + 76, 526, 19, 9, 0, '#dfc083'); if (j === 3) chest(c, h + 56, 540, 1.05, u > 10); else if (u > seg[j][3] + 0.9) line(c, h + 40, 531, h + 50, 531, '#7a6034', 3); } });
        guy(c, x, 536, 1.4, sc.t * (mv ? 1.35 : 1), { pose: mv ? 'run' : at >= 0 && u < DUR[1] - 1 ? 'dig' : 'wave', d: d }); redTag(c, 'You', x, 572, 'center');
        if (mv) for (i = 0; i < 4; i++) disc(c, x - d * (30 + i * 15), 530 - Math.abs(Math.sin(sc.t * 9 + i)) * 12, 5 - i, 'rgba(214,180,120,.8)');
      } else { // luck from a trained eye
        var f = clamp((u - 0.4) / 3.4, 0, 1), yx = lerp(250, 610, f), hit = u > 5.4;
        ST.forEach(function (s) { oval(c, s[0], s[1] + 3, s[2] * 1.25, s[2] * 0.5, 0, 'rgba(120,90,40,.3)'); oval(c, s[0], s[1], s[2] * 1.2, s[2] * 0.8, s[3], shade('#9aa3b2', s[3] * 0.4 - 0.2)); });
        [[0, '#7f8798', '#3a2a22'], [1, '#98a0ae', '#6b4527']].forEach(function (q) { var ox = lerp(-60 - q[0] * 110, 1080, clamp(u / 8, 0, 1) * 1.05); if (ox < 1050) guy(c, ox, 446 + q[0] * 6, 1.05, sc.t + q[0], { pose: 'walk', col: q[1], hair: q[2], jeans: '#5d6473', style: q[0] ? 'long' : 'short' }); });
        var sx = 676, sy = 536; if (u > 4) glow(c, sx, sy - 6, 40 + 40 * clamp(u - 4, 0, 1.4), '255,214,110', 0.75); oval(c, sx, sy, 17, 12, 0.3, hit ? '#c98f22' : '#a5a08d'); if (hit) { oval(c, sx - 3, sy - 3, 10, 6, 0.3, '#ffe08a'); for (i = 0; i < 6; i++) { var a = i * TAU / 6 + sc.t; line(c, sx + Math.cos(a) * 26, sy + Math.sin(a) * 26, sx + Math.cos(a) * 37, sy + Math.sin(a) * 37, GOLD, 3); } }
        guy(c, yx, 552, 1.45, sc.t, { pose: f < 1 ? 'walk' : u > 7.4 ? 'wave' : 'look' }); redTag(c, 'You', yx - 20, 580, 'center');
      }
    };
    function chestless() {}
    function dive(c) { // luck that comes looking for you
      var u = sc.u, sea = 250, i, g = c.createLinearGradient(0, 0, 0, sea); g.addColorStop(0, '#3f7fc0'); g.addColorStop(1, '#f7d9a8'); c.fillStyle = g; c.fillRect(0, 0, W, sea); g = c.createLinearGradient(0, sea, 0, H); g.addColorStop(0, '#2f8fbd'); g.addColorStop(1, '#0b2747'); c.fillStyle = g; c.fillRect(0, sea, W, H - sea);
      c.fillStyle = '#17324f'; c.beginPath(); c.moveTo(0, 580); c.quadraticCurveTo(500, 545, W, 575); c.lineTo(W, H); c.lineTo(0, H); c.fill(); ship(c, 690, 530, 1.05); for (i = 0; i < 5; i++) { var fx = (i * 230 + sc.t * (18 + i * 5)) % (W + 80) - 40, fy = 330 + i * 37; oval(c, fx, fy, 14, 6, 0, i % 2 ? '#7fb7cf' : '#9ccbd8'); poly(c, [[fx - 11, fy], [fx - 22, fy - 7], [fx - 22, fy + 7]], i % 2 ? '#7fb7cf' : '#9ccbd8'); }
      for (i = 0; i <= 24; i++) disc(c, i * 42 + Math.sin(sc.t + i) * 4, sea + 3, 5, 'rgba(255,255,255,.35)');
      c.fillStyle = '#8a6040'; c.fillRect(0, 214, 250, 15); [20, 110, 215].forEach(function (x) { c.fillRect(x, 228, 14, 120); });
      var arrive = ease(u / 3.6), bx = lerp(1080, 400, arrive), down = clamp((u - 6.2) / 2.4, 0, 1), up = clamp((u - 9.4) / 2.2, 0, 1), by = 247 + Math.sin(sc.t * 1.7) * 4;
      if (down > 0) bx = lerp(400, 560, ease((u - 6) / 2));
      guy(c, bx - 10, by - 6, 1.05, sc.t, { pose: 'wave', col: '#8792a5', hair: '#c9ccd4', d: -1, noshadow: true }); poly(c, [[bx - 78, by - 20], [bx + 78, by - 20], [bx + 52, by + 22], [bx - 58, by + 22]], '#c9764a'); poly(c, [[bx - 78, by - 20], [bx + 78, by - 20], [bx + 72, by - 10], [bx - 73, by - 10]], '#e6e0cf');
      var yx = 150, yy = 214, rot = 0; if (down > 0) { yx = lerp(150, 620, ease(down)); yy = down < 0.16 ? 214 - down * 260 : lerp(214, 560, ease((down - 0.1) / 0.9)); rot = down < 1 ? 0.9 : 0; } if (up > 0) { yx = lerp(620, 395, ease(up)); yy = lerp(560, 330, ease(up)); }
      if (u > 4.6 || true) guy(c, yx, yy, 1.25, sc.t * (down > 0 && down < 1 ? 1.2 : 0.8), { pose: down > 0 && down < 1 ? 'run' : up > 0 ? 'lift' : u > 3.4 && u < 6 ? 'wave' : 'stand', helmet: true, rot: rot, noshadow: down > 0, jeans: '#a63338' });
      if (down > 0) for (i = 0; i < 6; i++) { var b = (sc.t * 0.7 + i / 6) % 1; c.strokeStyle = 'rgba(220,245,255,' + (1 - b) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(yx + 8 + Math.sin(i * 3 + sc.t * 2) * 8, Math.max(sea + 8, yy - 120 - b * 120), 4 + i % 3 * 2, 0, TAU); c.stroke(); }
      if (up > 0) chest(c, yx + 30, yy - 134, 0.85, up >= 1); else chest(c, 648, 566, 0.85, down >= 1);
      redTag(c, 'You', down > 0 ? yx - 60 : 60, down > 0 ? yy - 40 : 186, 'center');
      if (u > 2.9 && u < 6.1) bubble(c, 'I found a ship. Half is yours!', 560, 76 * (TS > 1 ? 0.8 : 1), 19, clamp((u - 2.9) * 3, 0, 1), bx - 4, 142);
    }
    sc.caption = function () {
      var e = sc.u >= DUR[sc.k] - 0.6;
      return [e ? (sc.win ? 'Blind luck: it simply fell on you. You did nothing, and you can’t order it again.' : 'Nothing this time. Only a coconut. Blind luck doesn’t come when it’s called.') : '1. Blind luck. You sleep under a palm tree, and wait…',
        e ? 'Luck from motion: three empty holes, then a chest. More tries, more chances.' : '2. Luck from motion. You run about, you try things, you dig…',
        e ? 'Luck from a trained eye: the others walked past the same stone.' : '3. Luck from a trained eye. A beach full of stones, and you know about stones…',
        e ? 'Luck that finds you: his luck became your luck, because of who you had become.' : '4. Luck that comes looking for you. You are the best diver on this coast, and everybody knows it…'][sc.k];
    };
    return sc;
  }

  /* ---------- 4. The pond of desires ---------- */
  function pond() {
    var KIND = ['car', 'house', 'phone', 'cup', 'bag', 'ring'], sc = { t: 0, d: [], next: 0, a: 0, calm: 0, back: -1, got: [], rip: [], msg: 0, ripT: 0 }, CX = 560, CY = 460, RX = 380, RY = 118;
    function add() { if (sc.d.length >= 6) return false; var k = KIND[sc.next++ % 6]; sc.d.push({ k: k, a: 0, out: 0, x: 0 }); sc.rip.push({ x: CX - 230 + (sc.next * 137) % 460, y: CY - 30 + (sc.next * 53) % 80, t: 0, big: 1 }); return true; }
    sc.want = function () { sc.calm = 0; sc.back = -1; sc.msg = add() ? 1 : 5; };
    sc.get = function () { var q = live()[0]; if (!q) return; q.out = 2; sc.got.push(q.k); if (sc.got.length > 4) sc.got.shift(); sc.calm = 3.2; sc.back = 3.4; sc.msg = 2; };
    sc.drop = function () { var q = live().pop(); if (!q) return; q.out = 1; sc.calm = 0; sc.back = -1; sc.msg = 4; };
    function live() { return sc.d.filter(function (q) { return !q.out; }); } sc.live = function () { return live().length; };
    sc.step = function (dt) {
      sc.t += dt; sc.calm = Math.max(0, sc.calm - dt); if (sc.back > 0) { sc.back -= dt; if (sc.back <= 0) { sc.back = -1; add(); sc.msg = 3; } }
      var goal = sc.calm > 0 ? 0.05 : Math.min(1, live().length * 0.24); sc.a += (goal - sc.a) * Math.min(1, dt * 1.6);
      sc.d.forEach(function (q) { q.a = Math.min(1, q.a + dt * 1.6); if (q.out) q.x += dt; }); sc.d = sc.d.filter(function (q) { return !q.out || q.x < 2.2; });
      sc.ripT += dt; var n = live().length; if (n && sc.calm <= 0 && sc.ripT > 1.5 / n) { sc.ripT = 0; sc.rip.push({ x: CX - 250 + Math.random() * 500, y: CY - 50 + Math.random() * 100, t: 0, big: 0.7 }); } sc.rip.forEach(function (r) { r.t += dt; }); sc.rip = sc.rip.filter(function (r) { return r.t < 3; });
    };
    function icon(c, k, x, y, s, a) {
      c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(s, s); var g = GOLD, d = '#b98320', l = '#fff3c4';
      if (k === 'car') { c.fillStyle = g; c.beginPath(); c.moveTo(-26, 8); c.lineTo(-26, -2); c.quadraticCurveTo(-24, -6, -15, -7); c.lineTo(-8, -18); c.lineTo(10, -18); c.lineTo(18, -7); c.quadraticCurveTo(27, -5, 27, 2); c.lineTo(27, 8); c.fill(); poly(c, [[-10, -8], [-5, -15], [1, -15], [1, -8]], l); poly(c, [[4, -8], [4, -15], [9, -15], [13, -8]], l); disc(c, -14, 9, 7, '#2b2418'); disc(c, 15, 9, 7, '#2b2418'); disc(c, -14, 9, 3, '#c9cfdd'); disc(c, 15, 9, 3, '#c9cfdd'); }
      if (k === 'house') { c.fillStyle = g; c.fillRect(-18, -6, 36, 24); poly(c, [[-25, -4], [0, -26], [25, -4]], d); c.fillStyle = '#6b4527'; c.fillRect(-5, 4, 10, 14); c.fillStyle = l; c.fillRect(-14, -1, 7, 7); c.fillRect(8, -1, 7, 7); }
      if (k === 'phone') { c.fillStyle = d; c.fillRect(-12, -22, 24, 44); c.fillStyle = '#1c2a4d'; c.fillRect(-9, -18, 18, 33); disc(c, 0, 18.5, 2, l); disc(c, 0, -4, 6, g); }
      if (k === 'cup') { c.strokeStyle = g; c.lineWidth = 4; c.beginPath(); c.arc(-14, -9, 7, 0, TAU); c.stroke(); c.beginPath(); c.arc(14, -9, 7, 0, TAU); c.stroke(); c.fillStyle = g; c.beginPath(); c.moveTo(-15, -20); c.lineTo(15, -20); c.quadraticCurveTo(13, 4, 0, 6); c.quadraticCurveTo(-13, 4, -15, -20); c.fill(); c.fillRect(-3, 4, 6, 9); c.fillStyle = d; c.fillRect(-13, 12, 26, 7); }
      if (k === 'bag') { c.fillStyle = g; c.beginPath(); c.moveTo(-8, -12); c.quadraticCurveTo(-26, 4, -18, 18); c.lineTo(18, 18); c.quadraticCurveTo(26, 4, 8, -12); c.fill(); poly(c, [[-8, -12], [-12, -22], [12, -22], [8, -12]], g); line(c, -9, -12, 9, -12, d, 4); text(c, '$', 0, 5, 20 / TS, '#8a5f12', 'center', 700); }
      if (k === 'ring') { c.strokeStyle = g; c.lineWidth = 5; c.beginPath(); c.arc(0, 6, 14, 0, TAU); c.stroke(); poly(c, [[-9, -16], [9, -16], [14, -10], [0, 1], [-14, -10]], '#dff3ff'); }
      c.restore();
    }
    sc.draw = function (c) {
      sky(c, '#16224f', '#33508a'); stars(c, sc.t, 0.7); var a = sc.a, mx = 640, i; glow(c, mx, 100, 170, '255,250,220', 0.4); disc(c, mx, 100, 44, '#fff8dc'); disc(c, mx - 13, 90, 8, '#efe4bd'); disc(c, mx + 14, 112, 11, '#efe4bd'); disc(c, mx + 10, 84, 5, '#efe4bd');
      poly(c, [[0, 350], [150, 235], [310, 340], [460, 255], [640, 345], [820, 230], [W, 330], [W, 400], [0, 400]], '#22356b'); c.fillStyle = '#23513f'; c.fillRect(0, 340, W, H - 340);
      for (i = 0; i < 60; i++) { var gx = (i * 71) % W, gy = 352 + (i * 37) % 240; line(c, gx, gy, gx + 3, gy - 9, '#2f6a4f', 2); }
      c.save(); c.beginPath(); c.ellipse(CX, CY, RX, RY, 0, 0, TAU); c.fillStyle = '#7d8a96'; c.fill(); c.beginPath(); c.ellipse(CX, CY, RX - 9, RY - 7, 0, 0, TAU); c.clip(); var g = c.createLinearGradient(0, CY - RY, 0, CY + RY); g.addColorStop(0, '#2c5f8f'); g.addColorStop(1, '#132f59'); c.fillStyle = g; c.fillRect(0, CY - RY, W, RY * 2);
      glow(c, mx, CY + 4, 250 - 130 * a, '95,208,140', 0.55 * (1 - a)); // peace is green
      for (i = -46; i < 46; i += 4) { var hw = Math.sqrt(Math.max(0, 46 * 46 - i * i)), off = Math.sin(i * 0.33 + sc.t * 5) * 62 * a + Math.sin(i * 0.9 - sc.t * 8) * 34 * a * a, sq = 1 - 0.45 * a * Math.abs(Math.sin(i * 1.7 + sc.t * 3)); c.fillStyle = 'rgba(255,248,220,' + (0.95 - 0.45 * a) + ')'; c.fillRect(mx + off - hw * sq, CY + 6 + i * 0.92, hw * 2 * sq, 4 - 1.6 * a); }
      sc.rip.forEach(function (r) { for (var j = 0; j < 3; j++) { var q = r.t * 62 - j * 17; if (q > 0) { c.strokeStyle = 'rgba(225,240,255,' + 0.6 * r.big * clamp(1 - r.t / 3, 0, 1) + ')'; c.lineWidth = 3; c.beginPath(); c.ellipse(r.x, r.y, q, q * 0.32, 0, 0, TAU); c.stroke(); } } }); c.restore();
      sc.got.forEach(function (k, j) { icon(c, k, 60 + j * 62, 558, 0.72, 0.5); }); if (sc.got.length) text(c, 'got it', 60 + sc.got.length * 62 - 18, 558, 17, MUTE, 'left', 500);
      guy(c, 112, 470, 1.45, sc.t, { pose: 'sit', sad: a > 0.55 }); redTag(c, 'You', 112, 500, 'center');
      var L = sc.d, li = 0; L.forEach(function (q, j) { var ang = -2.75 + j * 0.5, x = 172 + Math.cos(ang) * 0 + j * 78, y = 250 - Math.sin(j / 5 * Math.PI) * 60 + Math.sin(sc.t * 2 + j) * 5, al = q.a; if (q.out === 1) { y -= q.x * 130; x += q.x * 26; al = clamp(1 - q.x / 2, 0, 1); } if (q.out === 2) { y += q.x * 160; al = clamp(1 - q.x, 0, 1); } c.globalAlpha = al; glow(c, x, y, 52, '255,214,110', 0.45); disc(c, x, y, 35, 'rgba(255,250,240,.16)'); c.strokeStyle = 'rgba(255,240,200,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 35, 0, TAU); c.stroke(); c.globalAlpha = 1; icon(c, q.k, x, y, 0.92, al); if (!q.out && j === 0) { disc(c, 140, 318, 6, 'rgba(255,250,240,.5)'); disc(c, 128, 344, 4, 'rgba(255,250,240,.5)'); } });
      meter(c, 28, 40 * TS, 210, 1 - a, GREEN, 'Peace');
    };
    sc.caption = function () {
      var n = live().length; if (sc.msg === 5) return 'Six desires at once. There’s no moon left to see. Let some go.'; if (sc.msg === 2 && sc.calm > 0) return 'You got it! The water is calm. Enjoy it, and keep watching…'; if (sc.msg === 3) return 'And here comes the next one. Getting it stopped the wanting only for a moment.';
      if (sc.msg === 4) return n ? 'You let one go, and the water is a little quieter.' : 'Nothing is missing. The moon is round again.'; if (!n) return 'A quiet pond, with the moon in it. Press Want something.'; return n === 1 ? 'One desire: one stone in the water. You can still see the moon.' : n + ' desires. Each one is a stone, and the moon breaks into pieces.';
    };
    return sc;
  }

  /* ---------- 5. The monkey mind ---------- */
  function monkey(c, x, y, s, t, o) { // hangs or sits with its body centre near (x, y)
    var B = '#8a5a36', D = '#6b4327', F = '#efc79c', p = o.pose; c.save(); c.translate(x, y); c.scale(s * (o.d || 1), s); c.lineCap = 'round'; c.lineJoin = 'round'; if (o.rot) c.rotate(o.rot);
    c.strokeStyle = D; c.lineWidth = 6; c.beginPath(); c.moveTo(-13, 16); c.bezierCurveTo(-46, 28, -58, -6 + Math.sin(t * 4) * 6, -38, -14); c.bezierCurveTo(-26, -18, -25, -2, -36, -1); c.stroke();
    function limb(a, b, d, e, f, g, col) { line(c, a, b, d, e, col, 8); line(c, d, e, f, g, col, 7); disc(c, f, g, 5, F); }
    if (p === 'jump') { limb(-9, -4, -24, -20, -14, -36, D); limb(-7, 18, -22, 26, -34, 20, D); limb(9, -4, 28, -14, 40, -26, B); limb(7, 18, 22, 22, 34, 14, B); }
    else if (p === 'throw') { var q = Math.sin(t * 13); limb(-9, -4, -26, -18 + q * 8, -30, -38 + q * 14, D); limb(9, -4, 26, -18 - q * 8, 30, -38 - q * 14, B); limb(-7, 18, -20, 24, -15, 34, D); limb(7, 18, 20, 24, 15, 34, B); }
    else { limb(-9, -2, -20, 8, -12, 20, D); limb(9, -2, 20, 8, 12, 20, B); limb(-7, 18, -21, 22, -14, 33, D); limb(7, 18, 21, 22, 14, 33, B); }
    oval(c, 0, 8, 15, 19, 0, B); oval(c, 1, 10, 9.5, 13, 0, F);
    var hy = -22 + (p === 'sleep' ? 5 : 0); [-1, 1].forEach(function (d) { disc(c, d * 19, hy, 8, B); disc(c, d * 19, hy, 4.8, F); }); disc(c, 0, hy, 18.5, B); disc(c, -6, hy - 2, 8.4, F); disc(c, 6, hy - 2, 8.4, F); oval(c, 0, hy + 7, 12.5, 9, 0, F); poly(c, [[-5, hy - 17], [0, hy - 26], [5, hy - 17]], D);
    if (p === 'sleep') { c.strokeStyle = '#3a2418'; c.lineWidth = 2; [-6, 6].forEach(function (e) { c.beginPath(); c.arc(e, hy - 2, 3.2, 0.2, 2.9); c.stroke(); }); } else { disc(c, -5.5, hy - 2, 2.8, '#2a1812'); disc(c, 6, hy - 2, 2.8, '#2a1812'); disc(c, -4.6, hy - 3, 0.9, '#fff'); disc(c, 6.9, hy - 3, 0.9, '#fff'); }
    disc(c, -2, hy + 4, 1.1, '#6b4327'); disc(c, 2, hy + 4, 1.1, '#6b4327'); if (o.loud) { c.fillStyle = '#8a2b2b'; c.beginPath(); c.ellipse(0, hy + 10, 6, 4.5, 0, 0, TAU); c.fill(); } else { c.strokeStyle = '#6b3a24'; c.lineWidth = 1.8; c.beginPath(); c.arc(0, hy + 6, 6, 0.4, 2.7); c.stroke(); } c.restore();
  }
  function mind() {
    var PER = [[95, 250], [230, 205], [365, 262], [640, 255], [775, 200], [905, 250]], PAST = ['Why did I say that?', 'I should have won.', 'They laughed at me.', 'If only I had…'], NEXT = ['What if I’m late?', 'What if they say no?', 'Did I lock the door?', 'I must buy a new one!'];
    var sc = { t: 0, a: 0.55, breath: false, fight: 0, at: 1, to: 1, j: 1, wait: 1.5, th: 0, fought: false, calmT: 0 };
    sc.push = function () { sc.fight = 6; sc.a = 1; sc.fought = true; }; sc.watch = function (on) { sc.breath = on; if (on) sc.fight = 0; };
    sc.step = function (dt) {
      sc.t += dt; sc.fight = Math.max(0, sc.fight - dt); if (sc.breath) sc.a = Math.max(0, sc.a - dt / 24); else if (!sc.fight) sc.a += (0.55 - sc.a) * Math.min(1, dt * 0.25); sc.calmT = sc.a < 0.08 ? sc.calmT + dt : 0;
      if (sc.j < 1) sc.j = Math.min(1, sc.j + dt / lerp(1, 0.38, sc.a)); else { sc.wait -= dt; if (sc.wait <= 0) { sc.at = sc.to; var side = sc.at < 3 ? 3 : 0; sc.to = sc.a < 0.3 ? (sc.at + 1) % 6 : side + Math.floor(Math.random() * 3); if (sc.to === sc.at) sc.to = (sc.at + 1) % 6; sc.j = 0; sc.th = (sc.th + 1) % 4; sc.wait = lerp(sc.a < 0.08 ? 11 : 4.5, 0.35, sc.a); } }
    };
    sc.draw = function (c) {
      var a = sc.a, i, e = ease(sc.j); sky(c, a > 0.7 ? '#4a2f52' : '#274a6b', '#5d8f7f'); glow(c, 500, 330, 420, '95,208,140', 0.38 * (1 - a)); c.fillStyle = '#3f7050'; c.beginPath(); c.moveTo(0, 520); c.quadraticCurveTo(500, 470, W, 520); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      function side(x, d) { c.strokeStyle = '#6b4a33'; c.lineCap = 'round'; c.lineWidth = 40; c.beginPath(); c.moveTo(x, 560); c.quadraticCurveTo(x + d * 14, 380, x + d * 6, 60); c.stroke(); }
      side(-6, 1); side(W + 6, -1); c.strokeStyle = '#7a5539'; c.lineWidth = 17; c.beginPath(); c.moveTo(0, 262); c.quadraticCurveTo(190, 236, 412, 300); c.stroke(); c.beginPath(); c.moveTo(W, 258); c.quadraticCurveTo(810, 230, 588, 296); c.stroke();
      for (i = 0; i < 26; i++) { var l = i < 13, lx = l ? 10 + (i * 61) % 400 : 600 + (i * 67) % 390, ly = l ? 262 + (i * 29) % 34 : 258 + (i * 31) % 34; oval(c, lx, ly + 18, 17, 8, 0.6 + i, i % 2 ? '#3fae6e' : '#57b97c'); } for (i = 0; i < 22; i++) oval(c, (i % 2 ? 0 : W) + (i % 2 ? 1 : -1) * (i * 23 % 260), 24 + i * 13 % 54, 46, 24, i, i % 3 ? '#2f7d55' : '#3b9466');
      tag(c, 'yesterday', 205, 330 + 10 * TS, 'center', '#2b2418', '#ffe9b5'); tag(c, 'tomorrow', 795, 330 + 10 * TS, 'center', '#2b2418', '#ffe9b5');
      var br = 0.5 + 0.5 * Math.sin(sc.t * 1.05); if (sc.breath) { c.strokeStyle = 'rgba(95,208,140,.85)'; c.lineWidth = 5; c.beginPath(); c.arc(500, 432, 92 + 38 * br, 0, TAU); c.stroke(); c.fillStyle = 'rgba(95,208,140,.13)'; c.fill(); text(c, Math.cos(sc.t * 1.05) > 0 ? 'in' : 'out', 500, 432 - (108 + 38 * br) - 4 * TS, 21, '#bff5d6', 'center', 700); }
      oval(c, 500, 536, 82, 15, 0, '#a9484c'); oval(c, 500, 532, 76, 12, 0, '#d9777a'); guy(c, 500, 536, 1.75, sc.t, { pose: 'sit', noshadow: true, sad: a > 0.8, asleep: sc.breath && a < 0.45 }); redTag(c, 'You', 500, 575, 'center');
      var A = PER[sc.at], B = PER[sc.to], x = lerp(A[0], B[0], e), y = lerp(A[1], B[1], e) - 14 - Math.sin(e * Math.PI) * (sc.at < 3 === sc.to < 3 ? 60 : 120), jump = sc.j < 1, doze = sc.calmT > 1.5 && !jump;
      if (sc.fight > 0) [0.14, 0.28].forEach(function (k, n) { c.globalAlpha = 0.35 - n * 0.14; monkey(c, x + Math.sin(sc.t * 7 + n * 2) * 90, y + Math.cos(sc.t * 9 + n) * 40, 1.15, sc.t, { pose: 'throw', loud: true }); }); c.globalAlpha = 1;
      if (sc.fight > 0) for (i = 0; i < 5; i++) { var q = (sc.t * 1.1 + i / 5) % 1; c.save(); c.translate(lerp(x, 500 + (i - 2) * 70, q), lerp(y, 520, q) - Math.sin(q * Math.PI) * 90); c.rotate(q * 9 + i); if (i % 2) { oval(c, 0, 0, 14, 5, 0, '#f2d34e'); } else { c.fillStyle = '#e8e3d5'; c.fillRect(-9, -11, 18, 22); } c.restore(); }
      monkey(c, x, y, 1.45, sc.t, { pose: doze ? 'sleep' : jump ? 'jump' : a > 0.62 ? 'throw' : 'sit', loud: a > 0.62, d: B[0] >= A[0] ? 1 : -1 });
      if (!jump && !doze && a > 0.12) { var L = sc.to < 3 ? PAST : NEXT; bubble(c, L[sc.th], x, 96 - (TS > 1 ? 14 : 0), 19, 0.45 + 0.55 * a, x + 8, y - 60); } if (doze) for (i = 0; i < 2; i++) { q = (sc.t * 0.4 + i / 2) % 1; c.globalAlpha = 1 - q; text(c, 'z', x + 40 + q * 26, y - 50 - q * 44, 17 + q * 9, '#fff', 'center', 700); c.globalAlpha = 1; }
      meter(c, 330, 30 * TS, 340 / (TS > 1 ? 1.2 : 1), 1 - a, GREEN, 'Quiet');
    };
    sc.caption = function () {
      if (sc.fight > 0) return 'You shout at the monkey. Now it has an audience, and it throws things.';
      if (sc.breath) return sc.a > 0.4 ? 'You watch the breath. The monkey is still jumping. That’s fine: just notice it.' : sc.a > 0.08 ? 'It jumps less often. You didn’t win. You only stopped feeding it.' : 'Quiet, for now. It will wake up again, and you can watch it again.';
      return sc.fought && sc.a > 0.6 ? 'Fighting made it louder. Now try Watch the breath.' : 'The monkey jumps to yesterday, then to tomorrow. It hardly ever visits today.';
    };
    return sc;
  }

  /* ---------- 6. Who is missing? ---------- */
  function doors() {
    var N = [100, 80, 51, 35], YR = [0, 1, 5, 10], sc = { t: 0, i: 0, only: false, w: 0, s: [] }, r = rng(23), ord = [], COLS = 20;
    for (var i = 0; i < 100; i++) ord.push(i); for (i = 99; i > 0; i--) { var z = Math.floor(r() * (i + 1)), h = ord[i]; ord[i] = ord[z]; ord[z] = h; } for (i = 0; i < 100; i++) sc.s.push({ rank: ord[i], k: 1, c: Math.floor(r() * 5) });
    var SAY = ['Just work hard!', 'Follow your dream!', 'Never give up!', 'Take the risk!'];
    sc.next = function () { sc.i = (sc.i + 1) % 4; }; sc.win = function (on) { sc.only = on; };
    sc.step = function (dt) { sc.t += dt; sc.w += ((sc.only ? 1 : 0) - sc.w) * Math.min(1, dt * 4); sc.s.forEach(function (q) { q.k += ((q.rank < N[sc.i] ? 1 : 0) - q.k) * Math.min(1, dt * (2 + q.rank % 5)); }); };
    sc.draw = function (c) {
      sky(c, '#1d2a55', '#4c5d8c'); stars(c, sc.t, 0.35); for (var row = 0; row < 5; row++) { c.fillStyle = 'rgba(12,16,38,.35)'; c.fillRect(20, 178 + row * 72, 960, 8); }
      sc.s.forEach(function (q, i) {
        var x = 26 + (i % COLS) * 47.6, y = 114 + Math.floor(i / COLS) * 72, a = lerp(1, q.k, sc.w); if (a < 0.02) return; c.globalAlpha = a; var on = q.k, wall = ['#c98f22', '#d9a441', '#e0b04c', '#b98320', '#cf9a34'][q.c]; if (on > 0.5) glow(c, x + 21, y + 44, 34, '255,220,120', 0.35);
        c.fillStyle = on > 0.5 ? wall : '#565d72'; c.fillRect(x, y, 42, 64); c.fillStyle = on > 0.5 ? '#fff0b8' : '#3a4056'; c.fillRect(x + 5, y + 26, 18, 22); c.fillStyle = on > 0.5 ? '#7a4a2a' : '#474d62'; c.fillRect(x + 27, y + 28, 11, 36);
        for (var j = 0; j < 4; j++) { c.fillStyle = on > 0.5 ? (j % 2 ? '#fff8e6' : '#a9741a') : (j % 2 ? '#6d7488' : '#4a5066'); c.fillRect(x - 1 + j * 11, y + 12, 11, 10); }
        if (on <= 0.5) { for (j = 0; j < 5; j++) line(c, x + 5, y + 28 + j * 4.6, x + 23, y + 28 + j * 4.6, '#6d7488', 1.6); line(c, x + 4, y + 25, x + 38, y + 58, '#8b4a4a', 3); line(c, x + 38, y + 25, x + 4, y + 58, '#8b4a4a', 3); } c.globalAlpha = 1;
      });
      if (sc.w > 0.5) { var win = sc.s.map(function (q, i) { return [q, i]; }).filter(function (e) { return e[0].rank < N[sc.i]; }); [3, 11, 22, 30].forEach(function (n, j) { var e = win[n % win.length]; if (!e) return; var p = (sc.t * 0.35 + j / 4) % 1, al = Math.sin(p * Math.PI); if (al > 0.05) bubble(c, SAY[j], 48 + (e[1] % COLS) * 47.6, 100 + Math.floor(e[1] / COLS) * 72, 16, al, 48 + (e[1] % COLS) * 47.6, 128 + Math.floor(e[1] / COLS) * 72); }); }
      c.fillStyle = '#2b3352'; c.fillRect(0, 488, W, H - 488); for (i = 0; i < 12; i++) { c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(20 + i * 86, 566, 44, 5); }
      guy(c, 70, 588, 0.98, sc.t, { pose: 'stand' }); redTag(c, 'You', 112, 556, 'left');
      text(c, 'Year ' + YR[sc.i], 28, 48, 27, INK, 'left', 700); text(c, N[sc.i] + ' open', W - 28, 48, 27, GOLD, 'right', 700); text(c, sc.w > 0.5 ? '' : 100 - N[sc.i] + ' closed', W - 28, 48 + 25 * TS, 19, MUTE, 'right', 600);
    };
    sc.caption = function () {
      if (sc.only) return sc.i ? 'Now you hear only the ' + N[sc.i] + ' who are still open. Good people, honest advice. And ' + (100 - N[sc.i]) + ' others, who may have done the same things, have vanished from the picture.' : 'At the start, nobody is missing yet. Press Next.';
      return ['A hundred new businesses, all on the same day. Press Next.', 'After one year, about 80 of the 100 are still open.', 'After five years, about half: 51.', 'After ten years, about one in three: 35. Switch on Hear only the winners.'][sc.i];
    };
    return sc;
  }

  /* ---------- controls ---------- */
  var YOU = [RED, 'Red', 'you'];
  var DEF = {
    lever: { make: lever, radio: 4, key: [YOU, [BLUE, 'Blue', 'your own effort, always the same'], [VIOLET, 'Violet', 'leverage: the beam and everything that pushes with you'], [GOLD, 'Gold', 'wealth']], controls: [
      { label: 'No leverage', act: function (s) { s.pick(0); } }, { label: 'People', act: function (s) { s.pick(1); } }, { label: 'Capital', act: function (s) { s.pick(2); } }, { label: 'Code and media', act: function (s) { s.pick(3); } }, { label: 'Push', primary: true, act: function (s) { s.push(); }, off: function (s) { return s.phase === 1; } }, { label: 'Wrong direction', toggle: true, act: function (s, on) { s.turn(on); } }] },
    tree: { make: tree, radio: 3, key: [YOU, [BLUE, 'Blue', 'money that only adds the same amount each year'], [GOLD, 'Gold', 'money that grows on its own growth'], [GREEN, 'Green', 'growth over time']], hint: 'Tap the chart to read any year.', controls: [
      { label: '5%', act: function (s) { s.set(0.05); } }, { label: '10%', act: function (s) { s.set(0.1); } }, { label: '30%', act: function (s) { s.set(0.3); } }, { label: 'Grow', primary: true, act: function (s) { s.grow(); }, off: function (s) { return s.go; } }] },
    luck: { make: luck, radio: 4, key: [YOU, [GOLD, 'Gold', 'the treasure']], controls: [
      { label: '1 Blind luck', act: function (s) { s.pick(0); } }, { label: '2 Motion', act: function (s) { s.pick(1); } }, { label: '3 A trained eye', act: function (s) { s.pick(2); } }, { label: '4 It finds you', act: function (s) { s.pick(3); } }, { label: 'Again', primary: true, act: function (s) { s.again(); } }] },
    pond: { make: pond, key: [YOU, [GOLD, 'Gold', 'things you want'], [GREEN, 'Green', 'peace']], controls: [
      { label: 'Want something', primary: true, act: function (s) { s.want(); } }, { label: 'Get it', act: function (s) { s.get(); }, off: function (s) { return !s.live(); } }, { label: 'Let one go', act: function (s) { s.drop(); }, off: function (s) { return !s.live(); } }] },
    monkey: { make: mind, key: [YOU, [GREEN, 'Green', 'calm, and the rhythm of your breath']], hint: 'The monkey keeps its natural brown. It isn’t an enemy.', controls: [
      { label: 'Fight it', act: function (s) { s.push(); }, off: function (s) { return s.breath; } }, { label: 'Watch the breath', primary: true, toggle: true, act: function (s, on) { s.watch(on); } }] },
    doors: { make: doors, key: [YOU, [GOLD, 'Gold', 'businesses that are still open'], ['#6d7488', 'Grey', 'businesses that have closed']], controls: [
      { label: 'Next →', primary: true, act: function (s) { s.next(); } }, { label: 'Hear only the winners', toggle: true, act: function (s, on) { s.win(on); } }] }
  };

  /* ---------- mounting ---------- */
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function mount(host) {
    var def = DEF[host.getAttribute('data-illus')]; if (!def) return; host.innerHTML = '';
    var stage = el('div', 'ivx-stage'), cv = el('canvas', 'ivx-canvas'), bar = el('div', 'ivx-controls'), cap = el('div', 'ivx-stats hero-cap'), c = cv.getContext('2d');
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', host.getAttribute('data-label') || 'Animated illustration'); cap.setAttribute('aria-live', 'polite'); cv.style.aspectRatio = W + '/' + H;
    var sc, playing = !reduce, speed = 1, visible = false, last = 0, raf = 0, lastCap = '', left = el('div', 'ivx-group'), right = el('div', 'ivx-group ivx-transport'), btns = [];
    var play = el('button', 'ivx-btn'), again = el('button', 'ivx-btn', '↺ Restart'), sp = el('select', 'ivx-speed'); play.type = again.type = 'button'; sp.setAttribute('aria-label', 'Animation speed');
    [['0.5', '½× speed'], ['1', '1× speed'], ['2', '2× speed']].forEach(function (o) { var p = el('option', null, o[1]); p.value = o[0]; p.selected = o[0] === '1'; sp.appendChild(p); });
    function setPlay(p) { playing = p; play.textContent = p ? '❚❚ Pause' : '▶ Play'; if (!p && sc && sc.pause) sc.pause(); wake(); }
    function radio(i) { btns.forEach(function (b, j) { if (def.radio && j < def.radio) b.setAttribute('aria-pressed', String(i === j)); }); }
    function build() { if (sc && sc.stop) sc.stop(); sc = def.make(); sc.onAll = function () { radio(0); }; radio(0); def.controls.forEach(function (k, i) { if (k.toggle) btns[i].setAttribute('aria-pressed', 'false'); }); show(); }
    function show() {
      var r = Math.min(2, window.devicePixelRatio || 1), w = Math.round((stage.clientWidth || 800) * r), h = Math.round(w * H / W); if (cv.width !== w) { cv.width = w; cv.height = h; }
      c.setTransform(w / W, 0, 0, w / W, 0, 0); c.globalAlpha = 1; sc.draw(c);
      var s = sc.caption(); if (s !== lastCap) cap.textContent = lastCap = s;
      def.controls.forEach(function (k, i) { if (k.off) { var d = !!k.off(sc); if (btns[i].disabled !== d) btns[i].disabled = d; } });
    }
    function frame(now) { raf = 0; if (!visible || !playing) return; var dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); /* clamp: a rAF timestamp can precede the performance.now() taken in wake() */ last = now; sc.step(dt * speed); show(); raf = requestAnimationFrame(frame); }
    function wake() { if (visible && playing && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    def.controls.forEach(function (k, i) {
      var b = el('button', 'ivx-btn' + (k.primary ? ' primary' : '') + (k.toggle || (def.radio && i < def.radio) ? ' toggle' : ''), k.label); b.type = 'button'; btns.push(b); left.appendChild(b);
      b.addEventListener('click', function () { if (k.toggle) { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); k.act(sc, on); } else { if (def.radio && i < def.radio) radio(i); k.act(sc); } if (!playing) setPlay(true); show(); });
    });
    [play, again, sp].forEach(function (x) { right.appendChild(x); }); bar.appendChild(left); bar.appendChild(right); stage.appendChild(cv);
    var key = el('ul', 'ivx-key'); key.setAttribute('aria-label', 'What the colors mean'); def.key.forEach(function (k) { var li = el('li'), dot = el('i'); dot.style.background = k[0]; li.appendChild(dot); li.appendChild(el('b', null, k[1] + ':')); li.appendChild(document.createTextNode(' ' + k[2])); key.appendChild(li); });
    host.appendChild(stage); host.appendChild(key); host.appendChild(cap); host.appendChild(bar); if (def.hint) host.appendChild(el('p', 'ivx-hint', def.hint));
    play.addEventListener('click', function () { setPlay(!playing); }); again.addEventListener('click', function () { build(); setPlay(true); }); sp.addEventListener('change', function () { speed = +sp.value; });
    cv.addEventListener('click', function (e) { if (!sc.click) return; var b = cv.getBoundingClientRect(); sc.click((e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height); if (!playing) setPlay(true); show(); }); build(); setPlay(playing); if (sc.click) cv.style.cursor = 'pointer';
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (!visible && sc.pause) sc.pause(); wake(); }, { rootMargin: '60px' }).observe(stage); else { visible = true; wake(); }
    window.addEventListener('resize', show);
    host.ivxScene = { step: function (s) { for (var i = 0; i < s * 30; i++) sc.step(1 / 30); show(); }, press: function (i) { btns[i].click(); }, get: function () { return sc; } }; // for testing
  }
  document.querySelectorAll('.ivx[data-illus]').forEach(mount);
})();
