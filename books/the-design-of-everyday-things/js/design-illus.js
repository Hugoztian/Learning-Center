/* The Design of Everyday Things: eight interactive illustrations for the book page.
   Mounts every <div class="ivx" data-illus="ID"> with a moving canvas scene and its controls.
   Scenes run only while they are on screen; readers who prefer reduced motion start paused. */
(function () {
  'use strict';
  var W = 1000, H = 600, TAU = Math.PI * 2;
  var TS = window.innerWidth < 700 ? 1.5 : 1; // larger canvas labels on phones
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The color code. Every idea has one color AND one symbol, the same in all eight scenes. Trouble is a dark cross, never red.
  var BLUE = '#2f7fd6', ORANGE = '#ee7a16', VIOLET = '#7d55d8', GREEN = '#1b9a5e', RED = '#d3323b', GOLD = '#c9930a', INK = '#2b2418', MUTE = '#75695a', DARK = '#54483b', PAPER = '#fffdf7';

  /* ---------- helpers ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function font(c, size, weight) { c.font = (weight || 600) + ' ' + size * TS + 'px system-ui, "Segoe UI", Roboto, Arial, sans-serif'; }
  function text(c, s, x, y, size, col, align, weight) { font(c, size, weight); c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillStyle = col || INK; c.fillText(s, x, y); }
  function box(c, x, y, w, h, r, fill, stroke, lw) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); } }
  function disc(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }
  function ring(c, x, y, r, col, w) { c.strokeStyle = col; c.lineWidth = w || 3; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.stroke(); }
  function oval(c, x, y, rx, ry, a, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), a || 0, 0, TAU); c.fill(); }
  function glow(c, x, y, r, rgb, a) { var g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); c.fill(); }
  function line(c, x1, y1, x2, y2, col, w) { c.strokeStyle = col; c.lineWidth = w || 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function shade(hex, k) { var n = parseInt(hex.slice(1), 16), f = function (v) { return Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); }; return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f(n >> 8 & 255) << 8) + f(n & 255)).toString(16).slice(1); }

  // The seven symbols (and a dark cross for trouble, which is not one of the seven), drawn on a white badge. s = radius.
  function sym(c, kind, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s / 16, s / 16); disc(c, 0, 0, 16, '#fff'); var col = { circle: BLUE, arrow: ORANGE, link: VIOLET, tick: GREEN, bar: RED, bubble: GOLD, eye: INK, x: DARK }[kind]; ring(c, 0, 0, 16, col, 2.5); c.lineJoin = 'round';
    if (kind === 'circle') disc(c, 0, 0, 8.5, col);
    if (kind === 'arrow') { line(c, -8, 0, 4, 0, col, 4.5); poly(c, [[2, -8], [11, 0], [2, 8]], col); }
    if (kind === 'link') { line(c, -5, 0, 5, 0, col, 3); ring(c, -7, 0, 3.6, col, 3); ring(c, 7, 0, 3.6, col, 3); }
    if (kind === 'tick') { line(c, -7, 0, -2, 6, col, 4.5); line(c, -2, 6, 8, -6, col, 4.5); }
    if (kind === 'bar') { c.fillStyle = col; c.fillRect(-10, -3.5, 20, 7); }
    if (kind === 'bubble') { oval(c, 0, -2, 9.5, 6.5, 0, col); disc(c, -5, 7, 2.4, col); }
    if (kind === 'x') { line(c, -6, -6, 6, 6, col, 4.5); line(c, 6, -6, -6, 6, col, 4.5); }
    if (kind === 'eye') { oval(c, 0, 0, 10, 6, 0, col); disc(c, 0, 0, 3.6, '#fff'); disc(c, 0, 0, 1.8, col); }
    c.restore();
  }
  // A white label with an optional symbol. Stays inside the picture.
  function label(c, s, x, y, o) {
    o = o || {}; var size = o.size || 17; font(c, size, 700); var pad = 11 * TS, h = (size + 15) * TS, ic = o.sym ? 27 * TS : 0, w = c.measureText(s).width + pad * 2 + ic, l = clamp(o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2, 8, W - w - 8);
    c.save(); c.globalAlpha *= o.a == null ? 1 : o.a; if (o.tail) poly(c, [[clamp(o.tail[0], l + 16, l + w - 16) - 9, y], [clamp(o.tail[0], l + 16, l + w - 16) + 9, y], o.tail], o.bg || '#fff');
    box(c, l, y - h / 2, w, h, h / 2, o.bg || '#fff', o.line || 'rgba(43,36,24,.22)', 1.5); if (o.sym) sym(c, o.sym, l + 9 * TS + 9 * TS, y, 11 * TS); text(c, s, l + pad + ic, y + 1, size, o.ink || INK, 'left', 700); c.restore(); return w;
  }
  function cross(c, x, y, r, w) { line(c, x - r, y - r, x + r, y + r, DARK, w || 5); line(c, x + r, y - r, x - r, y + r, DARK, w || 5); }
  function room(c, wall, floor, y) { c.fillStyle = wall; c.fillRect(0, 0, W, y); c.fillStyle = floor; c.fillRect(0, y, W, H - y); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(0, y - 12, W, 12); c.fillStyle = 'rgba(43,36,24,.12)'; c.fillRect(0, y, W, 3); }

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
  /* ---------- 1. The door ---------- */
  function door() {
    var DX = 400, DW = 190, TOP = 96, FL = 480, LOOK = [['#d3692f', '#5a3a24', '#e9bd90'], ['#3f7f8c', '#26201f', '#8d5a3b'], ['#8f4f86', '#7a4a22', '#f0c9a4'], ['#55803f', '#1f1a24', '#c58c5e'], ['#b8862b', '#8b8b90', '#e9bd90']];
    var sc = { t: 0, kind: 1, q: -1, n: 0, open: 0, shake: 0, log: [[], [], [], []] };
    var NAME = ['Flat plate', 'Pull handle', 'No clue', 'Handle + sign'], T = [[1.5, 99], [1.5, 3.4], [1.5, 3.4], [1.5, 3.9]];
    sc.pick = function (i) { sc.kind = i; sc.q = -1; sc.open = 0; };
    sc.send = function () { sc.q = 0; sc.open = 0; sc.n++; sc.done = false; };
    sc.step = function (dt) {
      sc.t += dt; if (sc.q < 0) return; sc.q += dt; var ok = sc.kind === 0, go = ok ? 1.9 : T[sc.kind][1];
      if (!sc.done && sc.q > 1.9) { sc.done = true; sc.log[sc.kind].push(ok); if (sc.log[sc.kind].length > 5) sc.log[sc.kind].shift(); }
      sc.shake = !ok && sc.q > 1.6 && sc.q < 2.7 ? Math.sin(sc.q * 40) * 3 : 0; sc.open = ease((sc.q - go) / 0.7) * (1 - ease((sc.q - go - 2.6) / 0.6)); if (sc.q > go + 3.4) sc.q = -1;
    };
    sc.draw = function (c) {
      room(c, '#f3e6cd', '#cfae84', FL); var x = DX - DW / 2, h = FL - TOP, k = sc.open, w = DW * (1 - 0.72 * k), sk = sc.shake, go = sc.kind ? T[sc.kind][1] : 1.9;
      box(c, x - 18, TOP - 18, DW + 36, h + 18, 4, '#8a6a4a'); c.fillStyle = '#cfe6f2'; c.fillRect(x, TOP, DW, h); c.save(); c.beginPath(); c.rect(x, TOP, DW, h); c.clip(); glow(c, DX, TOP + 160, 150, '255,250,220', 0.9); c.restore(); c.fillStyle = '#a9c69a'; c.fillRect(x, FL - 70, DW, 70);
      function leaf() { // hinges on the left; the leaf swings away from us
        var in_ = 26 * k; poly(c, [[x + sk, TOP], [x + w + sk, TOP + in_], [x + w + sk, FL - in_], [x + sk, FL]], '#b5573c'); poly(c, [[x + w * 0.12 + sk, TOP + 24 + in_ * 0.12], [x + w * 0.88 + sk, TOP + 24 + in_ * 0.9], [x + w * 0.88 + sk, TOP + 160 + in_ * 0.3], [x + w * 0.12 + sk, TOP + 160]], '#c96a4c');
        var hx = x + w * 0.83 + sk, hy = TOP + 212;
        if (sc.kind === 0) box(c, hx - 22 * (1 - 0.6 * k), hy - 42, 40 * (1 - 0.6 * k), 92, 5, '#dfe3e8', '#9aa3ad', 2);
        if (sc.kind === 1 || sc.kind === 3) { box(c, hx - 9, hy - 46, 15, 100, 7, '#e8ebef', '#8d96a1', 2); disc(c, hx - 2, hy - 38, 4, '#8d96a1'); disc(c, hx - 2, hy + 46, 4, '#8d96a1'); }
        if (sc.kind === 3 && k < 0.5) { box(c, x + 36 + sk, TOP + 66, 104, 42, 5, '#fff', '#2b2418', 2); text(c, 'PUSH', x + 88 + sk, TOP + 88, 21 / TS, INK, 'center', 800); }
      }
      leaf();
      var hx0 = x + DW * 0.83, hy0 = TOP + 212;
      // the symbols: what is possible, and what the clue says
      if (sc.q < 0) { ring(c, DX, TOP + h / 2, 128 + Math.sin(sc.t * 2) * 3, 'rgba(47,127,214,.55)', 5); label(c, 'It opens if you push', 150, 60, { sym: 'circle', size: 16 });
        var clue = ['The plate says: push here', 'The handle says: pull', 'Nothing says anything', 'Handle: pull. Sign: push.'][sc.kind]; label(c, clue, DX + 210, 548, { sym: sc.kind === 2 ? null : 'arrow' }); if (sc.kind !== 2) { line(c, hx0 + 95, hy0 + 90, hx0 + 32, hy0 + 26, ORANGE, 7); poly(c, [[hx0 + 18, hy0 + 12], [hx0 + 46, hy0 + 22], [hx0 + 28, hy0 + 40]], ORANGE); } }
      if (sc.q >= 0) {
        var lk = LOOK[sc.n % 5], q = sc.q, reach = sc.kind === 2 ? DX - 150 : hx0 - 92, px, pose = 'stand', d = 1, sad = false;
        if (q < 1.5) { px = lerp(-90, reach, q / 1.5); pose = 'walk'; } else if (q < go) { px = reach + (sc.kind ? -7 * Math.abs(Math.sin(q * 20)) * (q < 2.7 ? 1 : 0) : 0); pose = q < 2.7 ? 'push' : 'stand'; sad = q > 1.8; if (sc.kind === 2 && q > 2.7) { px = lerp(reach, hx0 - 92, (q - 2.7) / 0.7); pose = 'walk'; } }
        else { px = reach; if (sc.kind === 2) px = hx0 - 92; pose = q < go + 0.7 ? 'push' : 'walk'; }
        var into = ease((q - go - 0.8) / 1.5), s = lerp(3.4, 2.7, into); if (into > 0) px = lerp(px, DX + 24, into);
        c.save(); c.globalAlpha = 1 - ease((q - go - 2.1) / 0.5); guy(c, px, lerp(FL + 66, FL + 4, into), s, sc.t, { pose: pose, col: lk[0], hair: lk[1], skin: lk[2], style: sc.n % 2 ? 'long' : 'short', d: d, hy: -70, sad: sad && sc.kind > 0 }); c.restore();
        if (q > 1.6 && q < go) label(c, sc.kind === 2 ? 'Pushes the hinge side…' : 'Pulls…', DX - 10, 52, { sym: 'x' });
        if (sc.kind === 3 && q > 2.8 && q < go) label(c, 'Oh. It says push.', DX - 10, 52);
        if (q > go + 0.2) label(c, sc.kind ? 'Second try' : 'First try', DX - 10, 52, { sym: 'tick' });
      }
      // the record
      box(c, 690, 40, 290, 440, 16, PAPER, 'rgba(43,36,24,.18)', 2); text(c, 'First try right?', 712, 74, 18, INK, 'left', 800);
      NAME.forEach(function (nm, i) { var y = 130 + i * 92, on = i === sc.kind; if (on) box(c, 700, y - 24, 270, 80, 10, 'rgba(43,36,24,.07)'); text(c, nm, 712, y, 16, on ? INK : MUTE, 'left', 700); for (var j = 0; j < 5; j++) { var v = sc.log[i][j], X = 728 + j * 48, Y = y + 34; ring(c, X, Y, 14, 'rgba(43,36,24,.2)', 2); if (v === true) sym(c, 'tick', X, Y, 14); if (v === false) cross(c, X, Y, 7, 4); } });
    };
    sc.caption = function () {
      if (sc.q >= 0) return sc.kind === 0 ? 'The plate gives you nothing to pull. So people push.' : sc.kind === 1 ? 'The handle asks to be pulled. The visitor does what the door told them.' : sc.kind === 2 ? 'No clue, so it is a guess: which side has the hinges?' : 'The hand is faster than the eye. First the pull, then the sign.';
      return ['A flat plate: the right clue. Nobody needs a word.', 'A pull handle on a push door: a strong clue, and a wrong one.', 'Smooth and elegant. Where do you push?', 'The handle and the sign disagree. If a door needs a sign, look at the handle.'][sc.kind] + ' The door itself never changes.';
    };
    return sc;
  }

  /* ---------- 2. The stove ---------- */
  function stove() {
    var ROWS = [[0, 2, 3, 1], [2, 0, 1, 3], [0, 2, 1, 3], [2, 0, 3, 1]], sc = { t: 0, lay: 0, lit: -1, tl: 0, links: false, pans: [0, 0, 0], miss: [0, 0, 0], map: ROWS[Math.floor(Math.random() * 4)], pan: 1, k: [0, 0], good: false };
    // burners: 0 back left, 1 back right, 2 front left, 3 front right
    function burners() { var z = sc.k[0]; return [[190 - 40 * z, 150], [470 - 60 * z, 150], [190 + 60 * z, 330], [470 + 50 * z, 330]]; }
    function knobs() { var q = sc.k[1], b = burners(), z = sc.k[0]; return [0, 1, 2, 3].map(function (i) { var row = [165 + i * 110, 500], zig = [[b[0][0], 500], [b[2][0], 500], [b[1][0], 500], [b[3][0], 500]][i], sq = [[290, 474], [370, 474], [290, 540], [370, 540]][i]; var x = lerp(row[0], zig[0], z), y = row[1]; return [lerp(x, sq[0], q), lerp(y, sq[1], q)]; }); }
    function to(i) { return sc.lay === 0 ? sc.map[i] : sc.lay === 1 ? [0, 2, 1, 3][i] : i; }
    function next() { var p; do p = Math.floor(Math.random() * 4); while (p === sc.pan); sc.pan = p; sc.lit = -1; }
    sc.pick = function (i) { sc.lay = i; next(); };
    sc.knob = function (i) { if (sc.lit >= 0) return; sc.lit = to(i); sc.used = i; sc.good = sc.lit === sc.pan; sc.tl = sc.good ? 1.5 : 1.3; if (sc.good) sc.pans[sc.lay]++; else sc.miss[sc.lay]++; };
    sc.click = function (x, y) { var best = -1, d = 48; knobs().forEach(function (p, i) { var e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; best = i; } }); if (best >= 0) sc.knob(best); };
    sc.step = function (dt) { sc.t += dt; [sc.lay === 1 ? 1 : 0, sc.lay === 2 ? 1 : 0].forEach(function (g, i) { sc.k[i] += (g - sc.k[i]) * Math.min(1, dt * 6); }); if (sc.lit >= 0) { sc.tl -= dt; if (sc.tl <= 0) { if (sc.good) next(); else sc.lit = -1; } } };
    sc.draw = function (c) {
      c.fillStyle = '#e9dcc3'; c.fillRect(0, 0, W, H); for (var i = 0; i < 8; i++) line(c, 0, i * 80 + 20, W, i * 80 + 20, 'rgba(120,90,50,.08)', 3);
      box(c, 50, 28, 580, 550, 22, '#3a3f47'); box(c, 50, 28, 580, 400, 22, '#474d57'); c.fillStyle = '#dfe3e8'; box(c, 50, 436, 580, 142, 22, '#dfe3e8', '#b4bac3', 2);
      var b = burners(), kn = knobs();
      if (sc.links) kn.forEach(function (p, i) { var q = b[to(i)]; c.strokeStyle = VIOLET; c.globalAlpha = 0.85; c.lineWidth = 6; c.beginPath(); c.moveTo(p[0], p[1]); c.bezierCurveTo(p[0], p[1] - 90, q[0], q[1] + 150, q[0], q[1] + 40); c.stroke(); c.globalAlpha = 1; });
      b.forEach(function (p, i) { var on = sc.lit === i; disc(c, p[0], p[1], 72, '#2c3037'); ring(c, p[0], p[1], 50, '#59606b', 6); ring(c, p[0], p[1], 28, '#59606b', 6); if (on) { glow(c, p[0], p[1], 120, '70,150,255', 0.55); for (var j = 0; j < 18; j++) { var a = j / 18 * TAU, r = 52 + 12 * Math.abs(Math.sin(sc.t * 9 + j * 2)); line(c, p[0] + Math.cos(a) * 46, p[1] + Math.sin(a) * 46, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, '#6fc0ff', 7); } } });
      var P = b[sc.pan], hot = sc.lit === sc.pan; c.save(); c.translate(P[0], P[1]); c.rotate(0.5); box(c, 40, -11, 92, 22, 10, '#8a5a34'); disc(c, 0, 0, 52, '#b9c0c9'); disc(c, 0, 0, 44, '#5b626d'); oval(c, -4, 2, 27, 22, 0.3, '#fff'); disc(c, -2, 0, 10.5, hot ? '#ffb72e' : '#f6cf6a'); c.restore();
      if (hot) for (i = 0; i < 3; i++) { c.globalAlpha = 0.3; disc(c, P[0] - 18 + i * 18 + Math.sin(sc.t * 3 + i) * 4, P[1] - 40 - ((sc.t * 40 + i * 20) % 50), 9, '#fff'); c.globalAlpha = 1; }
      kn.forEach(function (p, i) { var on = sc.lit >= 0 && sc.used === i; disc(c, p[0], p[1] + 3, 31, 'rgba(0,0,0,.2)'); disc(c, p[0], p[1], 30, on ? '#fff' : '#f7f8fa'); ring(c, p[0], p[1], 30, on ? (sc.good ? GREEN : DARK) : '#7d8590', on ? 5 : 2.5); c.save(); c.translate(p[0], p[1]); c.rotate(on ? 1.5 : 0); line(c, 0, -8, 0, -25, INK, 5); c.restore(); text(c, String(i + 1), p[0], p[1] + 9, 17 / Math.sqrt(TS), INK, 'center', 800); });
      if (sc.lit >= 0) label(c, sc.good ? 'Right' : 'Wrong burner', b[sc.lit][0], b[sc.lit][1] + (sc.good ? 92 : -88), { sym: sc.good ? 'tick' : 'x' });
      box(c, 660, 40, 320, 530, 16, PAPER, 'rgba(43,36,24,.18)', 2); text(c, 'Your cooking', 682, 76, 19, INK, 'left', 800);
      ['Knobs in a row', 'Zigzag burners', 'Knobs in a square'].forEach(function (nm, i) { var y = 146 + i * 144, on = i === sc.lay; if (on) box(c, 670, y - 30, 300, 124, 10, 'rgba(43,36,24,.07)'); text(c, nm, 682, y, 17, on ? INK : MUTE, 'left', 700); sym(c, 'tick', 700, y + 48, 15); text(c, String(sc.pans[i]), 726, y + 49, 20, INK, 'left', 800); cross(c, 826, y + 48, 9, 5); text(c, String(sc.miss[i]), 850, y + 49, 20, INK, 'left', 800); });
    };
    sc.caption = function () { if (sc.lit >= 0) return sc.good ? 'That’s the one.' : 'The wrong burner is burning. Try another knob.'; return ['Which knob lights the burner under the pan? There’s nothing to tell you.', 'The burners are pushed sideways, so the knobs line up with them, left to right.', 'The knobs stand in the same pattern as the burners. That’s natural mapping.'][sc.lay]; };
    return sc;
  }

  /* ---------- 3. The fridge ---------- */
  function fridge() {
    var sc = { t: 0, a: 0, b: 0, tf: -18, tr: 9, look: false, day: 0, moves: 0, k: 0 };
    function goal() { var C = 5 + sc.a * 0.1283, s = 0.8 - sc.b * 0.019; return [22 - 10 * C * s, 22 - 13 * C * (1 - s)]; }
    sc.turn = function (w, d) { sc[w] = clamp(sc[w] + d, -6, 8); sc.moves++; };
    sc.inside = function (on) { sc.look = on; };
    sc.ok = function () { return Math.abs(sc.tf + 18) < 0.8 && Math.abs(sc.tr - 4) < 0.6; };
    sc.step = function (dt) { sc.t += dt; sc.day += dt / 3; var g = goal(), k = 1 - Math.exp(-dt * 0.9); sc.tf += (g[0] - sc.tf) * k; sc.tr += (g[1] - sc.tr) * k; sc.k += ((sc.look ? 1 : 0) - sc.k) * Math.min(1, dt * 5); };
    function dial(c, x, y, v, nm) { disc(c, x, y + 3, 33, 'rgba(0,0,0,.16)'); disc(c, x, y, 32, '#fff'); ring(c, x, y, 32, '#7d8590', 3); for (var i = 0; i < 9; i++) { var A = -2.2 + i * 0.55; line(c, x + Math.sin(A) * 38, y - Math.cos(A) * 38, x + Math.sin(A) * 44, y - Math.cos(A) * 44, '#7d8590', 2.5); } var a = v * 0.28; line(c, x, y, x + Math.sin(a) * 25, y - Math.cos(a) * 25, INK, 6); text(c, nm, x, y + 62, 16, INK, 'center', 700); }
    function thermo(c, x, y, T, goalT, tol, cold) { var ok = Math.abs(T - goalT) < tol; box(c, x, y, 176, 72, 12, '#fff', ok ? GREEN : '#b4bac3', ok ? 4 : 2); text(c, T.toFixed(0).replace('-', '−') + '°', x + (ok ? 66 : 88), y + 38, 32 / Math.sqrt(TS), INK, 'center', 800); if (ok) sym(c, 'tick', x + 144, y + 36, 17); }
    sc.draw = function (c) {
      room(c, '#dcebe8', '#c8b08c', 540); var X = 70, k = sc.k;
      box(c, X - 6, 26, 412, 530, 20, 'rgba(0,0,0,.12)'); box(c, X, 20, 400, 530, 20, '#f4f6f8', '#aab2bc', 3); box(c, X + 18, 38, 364, 186, 12, '#cfe3f3', '#aab2bc', 2); box(c, X + 18, 242, 364, 290, 12, '#fbf7ea', '#aab2bc', 2);
      line(c, X + 18, 340, X + 382, 340, '#c5ccd4', 5); line(c, X + 18, 440, X + 382, 440, '#c5ccd4', 5);
      if (k < 0.95) { c.globalAlpha = 1 - k; // food
        box(c, X + 40, 176, 80, 46, 6, '#8fb7da'); box(c, X + 130, 160, 60, 62, 6, '#e6a8b8'); poly(c, [[X + 300, 222], [X + 285, 170], [X + 325, 170]], '#d9a566'); disc(c, X + 305, 160, 22, '#f6dfe6');
        box(c, X + 40, 280, 44, 58, 5, '#fff', '#b4bac3', 2); poly(c, [[X + 40, 280], [X + 62, 262], [X + 84, 280]], '#5f9ad6'); disc(c, X + 130, 318, 20, '#d3523b'); disc(c, X + 168, 318, 20, '#d3523b'); box(c, X + 40, 404, 100, 34, 6, '#f2c95c'); box(c, X + 170, 384, 60, 54, 26, '#7aa35a'); box(c, X + 40, 480, 190, 50, 8, '#dfe8d4'); for (var i = 0; i < 5; i++) disc(c, X + 66 + i * 34, 480, 15, ['#7aa35a', '#e08b3a'][i % 2]); c.globalAlpha = 1; }
      if (k > 0.05) { c.globalAlpha = k; // one cooling unit, one valve
        var s = 0.8 - sc.b * 0.019, wF = 10 + (s - 0.6) * 90, wR = 10 + (1 - s) * 60; box(c, X + 40, 268, 110, 88, 10, '#5b6b7d'); text(c, '1 cooler', X + 95, 312, 16 / Math.sqrt(TS), '#fff', 'center', 700);
        line(c, X + 150, 312, X + 215, 312, '#8cc4ec', 18); line(c, X + 235, 300, X + 235, 130, '#8cc4ec', Math.max(4, wF)); line(c, X + 235, 324, X + 235, 480, '#8cc4ec', Math.max(4, wR)); for (i = 0; i < 4; i++) { disc(c, X + 235, 300 - ((sc.t * 60 + i * 42) % 170), 4, '#fff'); disc(c, X + 235, 324 + ((sc.t * 60 + i * 40) % 156), 4, '#fff'); }
        disc(c, X + 235, 312, 25, '#fff'); ring(c, X + 235, 312, 25, INK, 3); c.save(); c.translate(X + 235, 312); c.rotate(-0.9 + (s - 0.6) * 4); line(c, -14, 0, 14, 0, INK, 7); c.restore(); text(c, 'valve', X + 272, 312, 15, INK, 'left', 700); c.globalAlpha = 1; }
      thermo(c, X + 196, 52, sc.tf, -18, 0.8); thermo(c, X + 196, 254 + 100 * k * 0.9, sc.tr, 4, 0.6);
      box(c, 510, 20, 470, 254, 16, PAPER, 'rgba(43,36,24,.18)', 2); text(c, 'Goal', 532, 54, 17, MUTE, 'left', 700); text(c, 'Freezer −18°, fresh food 4°', 532, 88, 19 / (TS > 1 ? 1.12 : 1), INK, 'left', 800); dial(c, 630, 166, sc.a, 'Freezer'); dial(c, 860, 166, sc.b, 'Fresh food'); text(c, 'Day ' + (1 + Math.floor(sc.day)), 960, 54, 17, MUTE, 'right', 700);
      // the model in your head
      box(c, 600, 306, 380, 150, 60, '#fff', GOLD, 5); disc(c, 634, 470, 13, '#fff'); ring(c, 634, 470, 13, GOLD, 4); disc(c, 608, 488, 8, '#fff'); ring(c, 608, 488, 8, GOLD, 3); sym(c, 'bubble', 618, 322, 19);
      if (sc.look) { text(c, 'One cooler, shared', 790, 344, 18, INK, 'center', 800); disc(c, 720, 402, 20, '#fff'); ring(c, 720, 402, 20, '#7d8590', 3); disc(c, 860, 402, 20, '#fff'); ring(c, 860, 402, 20, '#7d8590', 3); line(c, 744, 398, 836, 398, VIOLET, 5); line(c, 744, 408, 836, 408, VIOLET, 5); }
      else { text(c, 'Two coolers, two knobs?', 796, 344, TS > 1 ? 15 : 18, INK, 'center', 800); [[690, 402], [835, 402]].forEach(function (q) { disc(c, q[0], q[1], 18, '#fff'); ring(c, q[0], q[1], 18, '#7d8590', 3); line(c, q[0] + 24, q[1], q[0] + 48, q[1], VIOLET, 5); box(c, q[0] + 54, q[1] - 18, 40, 36, 6, '#5b6b7d'); }); }
      guy(c, 556, 590, 1.5, sc.t, { col: '#d3692f', sad: !sc.ok(), jeans: '#5f6f86' }); if (sc.ok()) label(c, 'Both right!', 770, 520, { sym: 'tick', size: 20 }); else label(c, sc.tr > 4.6 ? 'Fresh food is too warm' : sc.tr < 3.4 ? 'Fresh food is too cold' : sc.tf > -17.2 ? 'Freezer is too warm' : 'Freezer is too cold', 790, 520, { sym: 'x' });
    };
    sc.caption = function () {
      if (sc.ok()) return 'You did it in ' + sc.moves + ' turns' + (sc.look ? ', with the back open.' : '. Now look inside to see why it was so hard.'); if (sc.look) return 'The “Freezer” control sets the whole cooler. The “Fresh food” control moves the valve, so it takes cold air from one side and gives it to the other.';
      if (!sc.moves) return 'Make the fresh food colder. Turn a control, and wait for the temperature to settle.'; return 'Did the other compartment change too? The labels never told you that.';
    };
    return sc;
  }

  /* ---------- 4. The two gulfs ---------- */
  function gulfs() {
    var N = ['Goal', 'Plan', 'Specify', 'Perform', 'Perceive', 'Interpret', 'Compare'], POS = [[130, 296], [330, 170], [500, 150], [670, 170], [670, 420], [500, 440], [330, 420]];
    var sc = { t: 0, i: 0, x: 130, y: 296, noS: false, noL: false, stuck: 0, lamp: false, done: false };
    sc.next = function () {
      if (sc.done) { sc.done = false; sc.i = 0; sc.stuck = 0; sc.lamp = false; return; }
      if (sc.i === 2 && sc.noS && sc.stuck < 3) { sc.stuck++; if (sc.stuck < 3) return; }
      if (sc.i === 4 && sc.noL && sc.stuck < 3) { sc.stuck++; if (sc.stuck < 3) return; }
      sc.stuck = 0; if (sc.i === 6) { sc.done = true; return; } sc.i++; if (sc.i === 3) sc.lamp = true;
    };
    sc.hideS = function (on) { sc.noS = on; }; sc.hideL = function (on) { sc.noL = on; };
    sc.step = function (dt) { sc.t += dt; var p = sc.done ? POS[0] : POS[sc.i], k = Math.min(1, dt * 5); sc.x += (p[0] - sc.x) * k; sc.y += (p[1] - sc.y) * k; };
    sc.draw = function (c) {
      var lit = sc.lamp && !sc.noL; var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#c9d7ea'); g.addColorStop(1, '#eadfd0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      poly(c, [[210, 350], [262, H], [738, H], [790, 350]], 'rgba(83,110,140,.2)');
      poly(c, [[0, 340], [215, 340], [235, 440], [262, H], [0, H]], '#a5835c'); poly(c, [[0, 340], [215, 340], [218, 358], [0, 358]], '#7fa262'); poly(c, [[W, 340], [785, 340], [765, 440], [738, H], [W, H]], '#a5835c'); poly(c, [[W, 340], [785, 340], [782, 358], [W, 358]], '#7fa262');
      // the machine: a lamp and its switch
      box(c, 800, 120, 186, 222, 10, lit ? '#fff3c8' : '#6d7488', '#5b4a35', 5); if (lit) glow(c, 893, 190, 120, '255,220,110', 0.95); line(c, 893, 124, 893, 160, '#3b3b45', 4); poly(c, [[862, 196], [878, 158], [908, 158], [924, 196]], lit ? '#ffcf4a' : '#a9a294'); if (!sc.noS) { box(c, 826, 262, 34, 48, 5, '#fff', '#7d8590', 2); c.fillStyle = sc.lamp ? '#7d8590' : '#cfd4da'; c.fillRect(836, sc.lamp ? 270 : 286, 14, 16); }
      // bridges
      function bridge(pts, col, gap) { for (var j = 0; j < pts.length - 1; j++) { if (gap === j) { c.setLineDash([4, 16]); line(c, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1], DARK, 6); c.setLineDash([]); } else { line(c, pts[j][0], pts[j][1] + 5, pts[j + 1][0], pts[j + 1][1] + 5, 'rgba(0,0,0,.15)', 15); line(c, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1], col, 13); } } }
      bridge([[180, 262], POS[1], POS[2], POS[3], [800, 250]], '#f2b27c', sc.noS ? 2 : -1); bridge([[800, 318], POS[4], POS[5], POS[6], [180, 330]], '#8fd0b0', sc.noL ? 0 : -1);
      label(c, 'How do I do it?', 500, 66, { sym: 'arrow', size: 18 }); label(c, 'What happened?', 500, 538, { sym: 'tick', size: 18 });
      POS.forEach(function (p, i) { if (!i) return; var on = i === sc.i && !sc.done, past = i < sc.i || sc.done; disc(c, p[0], p[1], 31, on ? '#fff' : past ? (i < 4 ? ORANGE : GREEN) : '#fbf6ec'); ring(c, p[0], p[1], 31, i < 4 ? ORANGE : GREEN, on ? 7 : 4); text(c, String(i + 1), p[0], p[1] + 1, 20 / Math.sqrt(TS), past ? '#fff' : INK, 'center', 800); text(c, N[i], p[0], p[1] + (i < 4 ? 54 : -52), 17, INK, 'center', 700); });
      guy(c, 118, 344, 1.75, sc.t, { col: '#d3692f', pose: sc.i === 3 && !sc.done ? 'push' : 'stand', sad: sc.stuck > 0 }); if (sc.i && !sc.done) { ring(c, sc.x, sc.y, 42 + Math.sin(sc.t * 4) * 2, INK, 4); }
      var th = sc.done ? (sc.noL ? 'I suppose so…' : 'I can read!') : sc.i === 0 ? '1 Goal: light' : sc.stuck ? 'Hmm…' : ['', 'The lamp', 'Reach, find it', 'Click!', 'It’s brighter', 'Lamp’s on', 'Is it enough?'][sc.i]; if (sc.noL && sc.i === 4 && !sc.done) th = 'Did it work?'; if (sc.noS && sc.i === 2) th = 'Where is it?'; label(c, th, 118, 126, { tail: [122, 164], sym: sc.done && !sc.noL ? 'tick' : 'bubble' });
    };
    sc.caption = function () {
      if (sc.done) return sc.noL ? 'You got there by walking over to look. One small light would have told you.' : 'Seven stages, and you hardly noticed. Press Next step to begin again.';
      if (sc.i === 2 && sc.noS) return ['There is a switch somewhere. Nothing shows where. The first gulf has a hole in it.', 'You feel along the wall. Nothing.', 'You try behind the curtain. Nothing. (One more try.)', ''][sc.stuck]; if (sc.i === 4 && sc.noL) return ['You pressed it, and nothing seems to change. The second gulf has a hole in it.', 'You press again. Now have you turned it off?', 'And again. On, or off? You’ve lost count.', ''][sc.stuck];
      return ['1. Goal: it’s getting dark, and you want to read.', '2. Plan: open the curtain, or use the lamp? The lamp.', '3. Specify: reach out, find the switch, press it.', '4. Perform: click.', '5. Perceive: something changed.', '6. Interpret: the lamp is on.', '7. Compare: is this what I wanted?'][sc.i];
    };
    return sc;
  }

  /* ---------- 5. Only one way ---------- */
  function fit() {
    var sc = { t: 0, kind: 0, rot: 2, ang: Math.PI, p: 0, trying: 0, res: '', bat: 1, batA: Math.PI, run: false, open: 0, wantOpen: false, food: 0 };
    sc.pick = function (i) { sc.kind = i; sc.p = 0; sc.trying = 0; sc.res = ''; sc.run = false; sc.wantOpen = false; sc.food = 0; };
    sc.turn = function () { sc.trying = 0; sc.p = 0; sc.res = ''; if (sc.kind === 0) sc.rot++; if (sc.kind === 1) sc.bat++; };
    sc.go = function () { if (sc.kind === 2) { if (sc.wantOpen) { sc.res = 'locked'; return; } sc.run = true; sc.res = ''; return; } if (sc.trying) return; sc.p = 0; sc.trying = 0.001; sc.res = ''; };
    sc.door = function () { sc.wantOpen = !sc.wantOpen; if (sc.wantOpen && sc.run) { sc.run = false; sc.res = 'cut'; } else sc.res = ''; };
    sc.step = function (dt) {
      sc.t += dt; sc.ang += (sc.rot * Math.PI / 2 - sc.ang) * Math.min(1, dt * 9); sc.batA += (sc.bat * Math.PI - sc.batA) * Math.min(1, dt * 9); sc.open += ((sc.wantOpen ? 1 : 0) - sc.open) * Math.min(1, dt * 7); if (sc.run) sc.food += dt;
      if (sc.trying) { sc.trying += dt; var good = sc.kind === 1 || sc.rot % 4 === 0; if (good) { sc.p = ease(sc.trying / 0.8); if (sc.trying > 0.8) sc.res = sc.kind === 1 && sc.bat % 2 ? 'dead' : 'in'; } else { sc.p = 0.35 * Math.sin(Math.min(1, sc.trying / 0.6) * Math.PI); if (sc.trying > 0.6) { sc.trying = 0; sc.res = 'no'; } } }
    };
    sc.draw = function (c) {
      room(c, '#ece3f4', '#cdb493', 500);
      if (sc.kind === 0) { // looking straight at the wall: a three-hole outlet, and the plug's face
        box(c, 590, 130, 290, 290, 26, '#fff', '#b8bec7', 4); c.fillStyle = '#4b515b'; box(c, 721, 186, 28, 66, 4, '#4b515b'); box(c, 640, 306, 58, 26, 4, '#4b515b'); box(c, 772, 306, 58, 26, 4, '#4b515b');
        var x = lerp(270, 735, sc.p), s = lerp(1.04, 0.98, sc.p); c.save(); c.translate(x, 275 - Math.sin(sc.p * Math.PI) * 26); c.rotate(sc.ang); c.scale(s, s); if (sc.p < 0.98) { c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 18; } poly(c, [[-100, -72], [-64, -118], [64, -118], [100, -72], [100, 96], [-100, 96]], 'rgba(60,66,76,' + (0.94 - 0.15 * sc.p) + ')'); c.shadowBlur = 0; if (sc.p < 0.9) { box(c, -14, -89, 28, 66, 4, '#e2b651'); box(c, -95, 31, 58, 26, 4, '#e2b651'); box(c, 37, 31, 58, 26, 4, '#e2b651'); } c.restore();
        text(c, 'Plug (seen from the pins)', 270, 462, 17, INK, 'center', 700); text(c, 'Outlet', 735, 462, 17, INK, 'center', 700);
      }
      if (sc.kind === 1) {
        box(c, 380, 200, 480, 190, 26, '#4b515b'); box(c, 404, 226, 432, 138, 16, '#2f343c'); c.strokeStyle = '#b9c0c9'; c.lineWidth = 6; c.beginPath(); for (var i = 0; i <= 7; i++) c[i ? 'lineTo' : 'moveTo'](416 + i * 9, 295 + (i % 2 ? 26 : -26)); c.stroke(); box(c, 818, 268, 14, 54, 3, '#b9c0c9');
        text(c, '−', 494, 246, 13, '#545b66', 'center', 700); text(c, '+', 806, 246, 13, '#545b66', 'center', 700);
        var bx = lerp(200, 648, sc.p), by = 295 - Math.sin(sc.p * Math.PI) * 90; c.save(); c.translate(bx, by); c.rotate(sc.batA); box(c, -150, -44, 285, 88, 14, '#c98524'); box(c, -150, -44, 190, 88, 14, '#2b2f36'); box(c, 133, -17, 17, 34, 4, '#d9dde2'); c.restore(); var fl = sc.bat % 2 ? -1 : 1; text(c, '−', bx - 112 * fl, by, 30 / TS, '#fff', 'center', 800); text(c, '+', bx + 100 * fl, by, 30 / TS, '#fff', 'center', 800);
        var on = sc.res === 'in'; if (on) glow(c, 916, 295, 120, '255,220,110', 0.9); poly(c, [[860, 262], [936, 236], [936, 354], [860, 328]], on ? '#ffd75e' : '#8d94a0'); text(c, 'A flashlight, with its lid off', 620, 440, 17, INK, 'center', 700);
        line(c, 700, 150, 786, 226, ORANGE, 5); label(c, 'The clue: a tiny grey + in the dark', 560, 132, { sym: 'arrow', size: 16 });
      }
      if (sc.kind === 2) {
        var X = 230, run = sc.run; box(c, X, 120, 540, 330, 20, '#dfe3e8', '#a4adb8', 3); box(c, X + 24, 146, 370, 278, 12, run ? '#ffe9ad' : sc.open > 0.4 ? '#eef1f4' : '#59616d'); if (run) glow(c, X + 210, 270, 190, '255,205,90', 0.7);
        var a = sc.food * 1.6; oval(c, X + 210, 384, 130, 20, 0, '#b9c6d2'); c.save(); c.translate(X + 210 + Math.sin(a) * 26, 372); poly(c, [[-46, -52], [46, -52], [34, 0], [-34, 0]], '#d3692f'); oval(c, 0, -52, 46, 9, 0, '#f3d9b2'); c.restore(); if (sc.food > 2) for (i = 0; i < 3; i++) { c.globalAlpha = 0.45; disc(c, X + 186 + i * 24, 300 - ((sc.t * 30 + i * 22) % 60), 9, '#fff'); c.globalAlpha = 1; }
        box(c, X + 414, 156, 104, 50, 6, '#1f2a25'); text(c, run ? '0:' + String(30 - Math.floor(sc.food) % 30).padStart(2, '0') : sc.wantOpen ? 'OPEN' : 'READY', X + 466, 182, 17 / (TS > 1 ? 1.15 : 1), '#8ff0b4', 'center', 700); for (i = 0; i < 9; i++) disc(c, X + 436 + (i % 3) * 30, 240 + Math.floor(i / 3) * 34, 11, '#f7f8fa'); box(c, X + 416, 356, 100, 56, 8, run ? '#8ad0a9' : '#c8ced6');
        var o = sc.open, w = 394 * (1 - o * 0.8); c.save(); c.globalAlpha = o > 0.05 ? 1 : 0.0; poly(c, [[X, 120], [X - 190 * o, 90 + 30 * (1 - o)], [X - 190 * o, 480 - 30 * (1 - o)], [X, 450]], '#c3cad3'); poly(c, [[X - 24 * o, 156], [X - 160 * o, 138], [X - 160 * o, 434], [X - 24 * o, 420]], '#8f99a6'); c.restore(); if (o < 0.3) { c.globalAlpha = 1 - o * 3; for (i = 0; i < 11; i++) line(c, X + 46, 172 + i * 22, X + 372, 172 + i * 22, 'rgba(40,46,55,.16)', 4); box(c, X + 380, 196, 14, 170, 6, '#8d96a1'); c.globalAlpha = 1; }
        box(c, X + 396, 270, 13, 34, 3, sc.open > 0.1 ? RED : GREEN); line(c, X + 404, 270, X + 440, 84, sc.open > 0.1 ? RED : GREEN, 3); label(c, 'Door switch', X + 440, 70, { sym: 'bar', size: 16 });
      }
      var m = { no: ['It won’t go in', 'bar'], in: [sc.kind ? 'Light!' : 'In. Only this way', 'tick'], dead: ['It fits. No light.', 'x'], cut: ['Door open: power off', 'bar'], locked: ['It won’t start', 'bar'] }[sc.res]; if (m) label(c, m[0], 500, 552, { sym: m[1], size: 20 });
    };
    sc.caption = function () {
      if (sc.kind === 0) return sc.res === 'no' ? 'The shape says no. Nobody has to explain.' : sc.res === 'in' ? 'There are four ways to hold it, and one that goes in.' : 'Turn it, then try it. A physical constraint does the teaching.';
      if (sc.kind === 1) return sc.res === 'dead' ? 'It went in perfectly, the wrong way round. The shape said yes, and the flashlight says nothing.' : sc.res === 'in' ? 'Now it works. The shape didn’t help you. A tiny mark did, if you saw it.' : 'Slide the battery in. It fits both ways. Is that good?';
      return sc.res === 'locked' ? 'With the door open it won’t start. That’s an interlock: first the door, then the power.' : sc.res === 'cut' ? 'You opened the door, and the switch cut the power at once. You didn’t have to remember anything.' : sc.run ? 'It’s running. Now open the door.' : 'Press Try it to start the microwave.';
    };
    return sc;
  }

  /* ---------- 6. Swiss cheese ---------- */
  function cheese() {
    var sc = { t: 0, n: 4, tired: false, small: false, dots: [], sent: 0, stop: 0, thru: 0, w: 0, flash: 0, r: 26 }, NM = ['Design', 'Rules', 'Alarm', 'A colleague', 'Training', 'Backup'], R = rng(7), sl = [];
    for (var i = 0; i < 6; i++) { var h = []; for (var j = 0; j < 4; j++) h.push([90 + j * 92 + R() * 40, R() * TAU, 0.25 + R() * 0.35, 0.8 + R() * 0.45]); sl.push(h); }
    var TOP = 92, HT = 420; function sx(i) { return 500 + (i - (sc.n - 1) / 2) * 112; }
    function hy(h, i) { return TOP - 40 + (h[0] + Math.sin(sc.t * h[2] + h[1]) * 46); }
    sc.add = function (d) { sc.n = clamp(sc.n + d, 1, 6); sc.dots = sc.dots.filter(function (q) { return q.x < 150 || q.x > 860; }); sc.reset(); }; sc.reset = function () { sc.sent = sc.stop = sc.thru = 0; };
    sc.tire = function (on) { sc.tired = on; sc.reset(); }; sc.shrink = function (on) { sc.small = on; sc.reset(); };
    sc.step = function (dt) {
      sc.t += dt; sc.flash = Math.max(0, sc.flash - dt * 1.4); sc.r += ((sc.small ? 16 : 27) + (sc.tired ? 15 : 0) - sc.r) * Math.min(1, dt * 4); sc.w -= dt; if (sc.w < 0) { sc.w = 0.22; sc.dots.push({ x: -10, y: TOP + 24 + Math.random() * (HT - 48), p: -1, a: 1 }); sc.sent++; }
      sc.dots.forEach(function (q) { if (q.hit) { q.a -= dt * 0.9; q.y += dt * 30; return; } var ox = q.x; q.x += dt * 330; for (var i = 0; i < sc.n; i++) { var X = sx(i) - 22; if (ox < X && q.x >= X) { var free = sl[i].some(function (h) { return Math.abs(hy(h, i) - q.y) < sc.r * h[3] - 3; }); if (!free) { q.hit = true; q.x = X - 6; sc.stop++; return; } } } if (ox < 885 && q.x >= 885) { sc.thru++; sc.flash = 1; } });
      sc.dots = sc.dots.filter(function (q) { return q.x < 905 && q.a > 0; });
    };
    sc.draw = function (c) {
      c.fillStyle = '#e4edf0'; c.fillRect(0, 0, W, H); c.fillStyle = '#cbb591'; c.fillRect(0, 530, W, 70);
      sc.dots.forEach(function (q) { if (!q.hit) line(c, q.x - 24, q.y, q.x, q.y, 'rgba(84,72,59,.3)', 6); });
      for (var i = 0; i < sc.n; i++) { var X = sx(i); c.save(); c.beginPath(); c.moveTo(X - 24, TOP + 14); c.lineTo(X + 24, TOP - 10); c.lineTo(X + 24, TOP + HT - 14); c.lineTo(X - 24, TOP + HT + 10); c.closePath(); c.fillStyle = sc.tired ? '#e2bd62' : '#f3cb58'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#c3942b'; c.stroke(); c.clip(); sl[i].forEach(function (h) { var y = hy(h, i), r = sc.r * h[3]; oval(c, X, y, Math.min(20, r * 0.75), r, 0, '#c3942b'); oval(c, X + 2, y, Math.min(17, r * 0.65), r - 3, 0, '#dfe9ec'); }); c.restore(); var up = i % 2; text(c, NM[i], X, up ? 566 : 46, 16, INK, 'center', 700); }
      sc.dots.forEach(function (q) { c.globalAlpha = clamp(q.a, 0, 1); disc(c, q.x, q.y, 9, DARK); disc(c, q.x - 3, q.y - 3, 3, 'rgba(255,255,255,.7)'); c.globalAlpha = 1; });
      if (sc.flash) glow(c, 930, 400, 150, '84,72,59', 0.55 * sc.flash); guy(c, 930, 532, 1.8, sc.t, { col: '#3f7f8c', d: -1, sad: sc.flash > 0.1, asleep: sc.tired });
      box(c, 850, 60, 140, 150, 14, PAPER, 'rgba(43,36,24,.2)', 2); text(c, 'Got through', 920, 86, 14 / (TS > 1 ? 1.15 : 1), INK, 'center', 700); text(c, String(sc.thru), 920, 132, 38 / Math.sqrt(TS), INK, 'center', 800); text(c, 'of ' + sc.sent, 920, 180, 17, INK, 'center', 700); label(c, 'Small errors', 12, 566, { align: 'left', size: 15 });
    };
    sc.caption = function () { return (sc.n === 1 ? 'One slice only. Any hole is enough.' : sc.n + ' slices. A dot gets through only when it finds a hole in every one.') + (sc.tired ? ' Everyone is tired, so all the holes are bigger at the same time. More slices help less than you’d hope.' : sc.small ? ' Smaller holes: better tools, better rest, better design.' : ''); };
    return sc;
  }

  /* ---------- 7. The double diamond ---------- */
  function diamond() {
    var PR = ['Sign too small?', 'Handle says pull', 'Door too heavy?', 'People in a hurry?'], SO = ['Flat plate', 'Sliding door', 'No door at all', 'Two-way hinges'], BAD = ['Bigger sign', 'Red sign', 'Flashing sign', 'Sign with an arrow'];
    var sc = { t: 0, i: 0, k: 0, skip: false, round: 1 };
    sc.next = function () { if (sc.i >= 5) return; sc.i = sc.skip && sc.i === 0 ? 3 : sc.i + 1; sc.k = 0; }; sc.jump = function (on) { sc.skip = on; sc.i = 0; sc.k = 0; }; sc.again = function () { sc.round++; sc.i = sc.skip ? 0 : 1; sc.k = 0; };
    sc.step = function (dt) { sc.t += dt; sc.k = Math.min(1, sc.k + dt / 0.9); };
    function dia(c, x0, x1, on, col, name, off) { var m = (x0 + x1) / 2; c.globalAlpha = off ? 0.3 : 1; poly(c, [[x0, 290], [m, 90], [x1, 290], [m, 490]], on ? shade(col, 0.82) : '#fbf6ec'); c.strokeStyle = col; c.lineWidth = on ? 6 : 3; c.beginPath(); c.moveTo(x0, 290); c.lineTo(m, 90); c.lineTo(x1, 290); c.lineTo(m, 490); c.closePath(); c.stroke(); text(c, name, m, 58, 20, INK, 'center', 800); c.globalAlpha = 1; }
    function ideas(c, x0, x1, L, st, win) { var m = (x0 + x1) / 2, k = ease(sc.k); L.forEach(function (s, i) { var ty = 176 + i * 76, y = st === 1 ? lerp(290, ty, k) : ty, sel = i === win, a = st === 1 ? k : sel ? 1 : 1 - 0.78 * k; font(c, 15, 700); var hw = c.measureText(s).width / 2 + 13 * TS; c.globalAlpha = 0.5 * a; line(c, x0 + 8, 290, m - hw, y, '#8a7c68', 3); if (st > 1 && sel) { c.globalAlpha = 1; line(c, m + hw, y, lerp(m + hw, x1 - 8, k), lerp(y, 290, k), GREEN, 6); } c.globalAlpha = 1; label(c, s, m, y, { a: a, size: 15, line: st > 1 && sel ? GREEN : null }); }); }
    sc.draw = function (c) {
      c.fillStyle = '#efe9dc'; c.fillRect(0, 0, W, H); for (var i = 0; i < 20; i++) line(c, i * 52, 0, i * 52, H, 'rgba(47,127,214,.05)', 2);
      dia(c, 70, 470, sc.i === 1 || sc.i === 2, '#8a6a4a', 'The right problem', sc.skip); dia(c, 470, 870, sc.i === 3 || sc.i === 4, '#4d6a86', 'The right solution');
      if (!sc.skip && sc.i > 0) ideas(c, 70, 470, PR, sc.i === 1 ? 1 : 2, 1); if (sc.i > 2) ideas(c, 470, 870, sc.skip ? BAD : SO, sc.i === 3 ? 1 : 2, 0);
      disc(c, 70, 290, 15, INK); disc(c, 470, 290, 15, sc.i >= 2 ? (sc.skip ? '#8a7c68' : GREEN) : '#c9bda8'); disc(c, 870, 290, 15, sc.i >= 4 ? (sc.skip ? DARK : GREEN) : '#c9bda8');
      if (sc.i === 0) { guy(c, 64, 530, 1.7, sc.t, { col: '#8f4f86', style: 'long', pose: 'wave' }); label(c, '“Make me a bigger PUSH sign!”', 330, 545, { size: 18 }); }
      if (sc.i > 0) label(c, 'Round ' + sc.round, 18, 566, { align: 'left', size: 15 });
      if (sc.i > 0 && sc.i < 5) text(c, ['', 'Open up: what could it be?', 'Narrow down: choose one', 'Open up: how could we fix it?', 'Narrow down: choose one'][sc.i], 470, 552, 19, INK, 'center', 800);
      if (sc.i === 5) { box(c, 180, 498, 700, 94, 14, PAPER, 'rgba(43,36,24,.2)', 2); text(c, 'Test:', 200, 546, 19, INK, 'left', 800); for (i = 0; i < 5; i++) { if (sc.k < (i + 1) / 5 - 0.01) continue; var ok = !sc.skip || i === 1 || i === 3, x = 330 + i * 116; guy(c, x - 20, 588, 1.02, sc.t, { col: ['#d3692f', '#3f7f8c', '#8f4f86', '#55803f', '#b8862b'][i], sad: !ok, noshadow: true, style: i % 2 ? 'long' : 'short' }); if (ok) sym(c, 'tick', x + 28, 546, 17); else cross(c, x + 28, 546, 10, 5); } }
    };
    sc.caption = function () {
      if (sc.i === 0) return sc.skip ? 'The first diamond is closed. Straight to the answers!' : 'The café owner has asked for a sign. Press Next.'; if (sc.i === 5) return sc.skip ? 'A lovely sign, and three of five still pull, because the handle still says pull. You solved the wrong problem.' : 'Five visitors, five pushes, and no sign. You found the right problem first.' + (sc.round > 1 ? ' Round ' + sc.round + ': new people, new things to notice.' : '');
      return ['', 'You sit in the café for an hour and watch the door. Four guesses.', 'Everybody grabs the handle and pulls. That’s the real problem.', sc.skip ? 'Four ideas, and all of them are signs. Nobody has looked at the door.' : 'Now the solutions. Even the silly ones are allowed.', sc.skip ? 'You choose the biggest one.' : 'Take off the handle, put on a flat plate. Cheap, and quick to try.'][sc.i];
    };
    return sc;
  }

  /* ---------- 8. One more button ---------- */
  function creep() {
    var F = ['MENU', 'INFO', 'AUX', 'PIP', 'ZOOM', 'TEXT', 'SWAP', 'SLEEP', 'LIST', 'HDMI', 'WIDE', 'EPG', 'SUB', 'REC', 'SKIP', 'LINK', 'MODE', 'SCAN', 'LANG', 'EXIT', 'FAV', 'TOOLS', 'SYNC', 'DISP', 'AUTO', 'SETUP'], MAIN = ['POWER', 'VOLUME', 'CHAN', 'MUTE'];
    var sc = { t: 0, lvl: 0, st: 0, w: 0, clock: 0, last: [null, null, null], b: [], wrong: 0 };
    function lay() {
      var b = [], i, L; if (sc.lvl === 0) MAIN.forEach(function (s, i) { b.push([90 + (i % 2) * 290, 120 + Math.floor(i / 2) * 210, 250, 170, s, s === 'VOLUME' ? ORANGE : '#59616d']); });
      if (sc.lvl === 1) { L = MAIN.concat(F); for (i = L.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), q = L[i]; L[i] = L[j]; L[j] = q; } L.forEach(function (s, i) { b.push([76 + (i % 5) * 114, 82 + Math.floor(i / 5) * 78, 106, 64, s, '#59616d']); }); }
      if (sc.lvl === 2) { MAIN.forEach(function (s, i) { b.push([80 + i * 142, 84, 132, 130, s, s === 'VOLUME' ? ORANGE : '#59616d']); }); F.forEach(function (s, i) { b.push([80 + (i % 7) * 81, 262 + Math.floor(i / 7) * 74, 74, 48, s, '#8a929e', 1]); }); } return b;
    }
    sc.pick = function (i) { sc.lvl = i; sc.st = 0; sc.b = lay(); }; sc.start = function () { sc.st = 1; sc.w = 0.9; sc.wrong = 0; };
    sc.show = function () { sc.st = 4; };
    sc.click = function (x, y) { if (sc.st !== 2) return; sc.b.forEach(function (b) { if (x > b[0] - 3 && x < b[0] + b[2] + 3 && y > b[1] - 3 && y < b[1] + b[3] + 3) { if (b[4] === 'VOLUME') { sc.st = 3; sc.last[sc.lvl] = sc.clock; } else { sc.wrong++; sc.bad = b[4]; } } }); };
    sc.step = function (dt) { sc.t += dt; if (sc.st === 1) { sc.w -= dt; if (sc.w <= 0) { sc.st = 2; sc.b = lay(); sc.now = performance.now(); sc.clock = 0; sc.bad = null; } } if (sc.st === 2) sc.clock = (performance.now() - sc.now) / 1000; };
    sc.pause = function () { if (sc.st === 2 || sc.st === 1) sc.st = 0; };
    sc.draw = function (c) {
      c.fillStyle = '#e8e2f0'; c.fillRect(0, 0, W, H); box(c, 40, 34, 620, 550, 44, 'rgba(0,0,0,.14)'); box(c, 40, 26, 620, 550, 44, '#2d323a'); disc(c, 350, 50, 7, sc.st === 2 ? '#ff6a6a' : '#6b3b3b');
      if (sc.st === 1) text(c, 'Find VOLUME…', 350, 300, 32 / (TS > 1 ? 1.2 : 1), '#fff', 'center', 800);
      else { if (sc.lvl === 2) { box(c, 66, 72, 580, 156, 16, '#3c434d'); box(c, 66, 246, 580, 306, 16, '#373d46'); } sc.b.forEach(function (b) { var v = b[4] === 'VOLUME'; box(c, b[0], b[1], b[2], b[3], 12, b[5], sc.bad === b[4] && sc.st === 2 ? '#fff' : v && sc.st >= 3 ? GREEN : null, 7); var sz = sc.lvl === 0 ? 24 : sc.lvl === 1 ? (v ? 15.5 : 17) : b[6] ? 13.5 : 18; text(c, b[4], b[0] + b[2] / 2, b[1] + b[3] / 2 + 1, sz / (TS > 1 ? (sc.lvl ? 1.18 : 1) : 1), v && b[5] === ORANGE ? '#231405' : '#fff', 'center', 700); if (v && sc.st >= 3) sym(c, 'tick', b[0] + b[2] - 6, b[1] + 6, 17); }); }
      box(c, 690, 40, 290, 520, 16, PAPER, 'rgba(43,36,24,.18)', 2); text(c, 'Your time', 712, 76, 19, INK, 'left', 800); ['Simple', '30 buttons', 'Tidy: still 30'].forEach(function (nm, i) { var y = 142 + i * 140, on = i === sc.lvl; if (on) box(c, 700, y - 30, 270, 122, 10, 'rgba(43,36,24,.07)'); text(c, nm, 712, y, 17, on ? INK : MUTE, 'left', 700); var v = on && sc.st === 2 ? sc.clock : sc.last[i]; text(c, v == null ? '–' : v.toFixed(1) + ' s', 712, y + 50, 30 / Math.sqrt(TS), INK, 'left', 800); });
    };
    sc.b = lay();
    sc.caption = function () { if (sc.st === 1) return 'Get ready.'; if (sc.st === 2) return sc.wrong ? 'Not that one. Where’s VOLUME?' : 'Tap VOLUME!'; if (sc.st === 3) return ['Easy. Four buttons, and the one you need is orange.', 'Every one of those buttons had a good reason. Together they hid the only one you wanted.', 'As many buttons as before, but in groups, with the important ones large and in one place.'][sc.lvl] + (sc.wrong ? ' (' + sc.wrong + ' wrong)' : ''); if (sc.st === 4) return 'There it is, with the green tick.'; return ['Four buttons. Press Start, then tap VOLUME as fast as you can.', 'Twenty-six new features, all of them useful to somebody. Press Start.', 'The same thirty buttons, tidied up. Press Start.'][sc.lvl]; };
    return sc;
  }

  /* ---------- controls and color keys ---------- */
  function A(m) { return [BLUE, 'Affordance', m, 'circle']; } function S(m) { return [ORANGE, 'Signifier', m, 'arrow']; } function M(m) { return [VIOLET, 'Mapping', m, 'link']; } function F(m) { return [GREEN, 'Feedback', m, 'tick']; } function C(m) { return [RED, 'Constraint', m, 'bar']; } function B(m) { return [GOLD, 'Conceptual model', m, 'bubble']; }
  var DEF = {
    door: { make: door, radio: 4, start: 1, key: [A('what the door can do'), S('what the door tells you'), F('it opened')], controls: [
      { label: 'A flat plate', act: function (s) { s.pick(0); } }, { label: 'A pull handle', act: function (s) { s.pick(1); } }, { label: 'No clue at all', act: function (s) { s.pick(2); } }, { label: 'A sign on the handle', act: function (s) { s.pick(3); } }, { label: 'Send a visitor', primary: true, act: function (s) { s.send(); }, off: function (s) { return s.q >= 0; } }] },
    stove: { make: stove, radio: 3, key: [M('which knob works which burner'), F('the flame answers you')], hint: 'Tap a knob in the picture, or use the Knob buttons.', controls: [
      { label: 'Knobs in a row', act: function (s) { s.pick(0); } }, { label: 'Burners in a zigzag', act: function (s) { s.pick(1); } }, { label: 'Knobs in a square', act: function (s) { s.pick(2); } }].concat([0, 1, 2, 3].map(function (i) { return { label: 'Knob ' + (i + 1), primary: true, act: function (s) { s.knob(i); }, off: function (s) { return s.lit >= 0; } }; })).concat([{ label: 'Show the links', toggle: true, act: function (s, on) { s.links = on; } }]) },
    fridge: { make: fridge, key: [B('how you think it works'), M('what each control really changes'), F('the thermometers')], controls: [
      { label: 'Freezer: colder', act: function (s) { s.turn('a', 1); } }, { label: 'Freezer: warmer', act: function (s) { s.turn('a', -1); } }, { label: 'Fresh food: colder', primary: true, act: function (s) { s.turn('b', 1); } }, { label: 'Fresh food: warmer', act: function (s) { s.turn('b', -1); } }, { label: 'Look inside', toggle: true, act: function (s, on) { s.inside(on); } }] },
    gulfs: { make: gulfs, key: [S('helps before you act'), F('helps after you act'), B('what you’re thinking')], controls: [
      { label: 'Next step', primary: true, act: function (s) { s.next(); } }, { label: 'Hide the switch', toggle: true, act: function (s, on) { s.hideS(on); } }, { label: 'Hide the lamp’s light', toggle: true, act: function (s, on) { s.hideL(on); } }] },
    fit: { make: fit, radio: 3, key: [C('what stops you'), S('a mark that you have to read'), F('it works')], controls: [
      { label: 'Plug', act: function (s) { s.pick(0); } }, { label: 'Battery', act: function (s) { s.pick(1); } }, { label: 'Microwave', act: function (s) { s.pick(2); } }, { label: 'Turn it', act: function (s) { s.turn(); }, off: function (s) { return s.kind === 2; } }, { label: 'Try it', primary: true, act: function (s) { s.go(); }, off: function (s) { return s.kind !== 2 && s.trying > 0; } }, { label: 'Open or close the door', act: function (s) { s.door(); }, off: function (s) { return s.kind !== 2; } }] },
    cheese: { make: cheese, key: [['#54483b', 'Dark dots', 'small errors on their way to somebody', null], ['#f3cb58', 'Cheese', 'safeguards, with holes', null]], controls: [
      { label: 'Remove a slice', act: function (s) { s.add(-1); }, off: function (s) { return s.n <= 1; } }, { label: 'Add a slice', primary: true, act: function (s) { s.add(1); }, off: function (s) { return s.n >= 6; } }, { label: 'Everyone is tired', toggle: true, act: function (s, on) { s.tire(on); } }, { label: 'Smaller holes', toggle: true, act: function (s, on) { s.shrink(on); } }] },
    diamond: { make: diamond, key: [['#8a6a4a', 'First diamond', 'the problem', null], ['#4d6a86', 'Second diamond', 'the solution', null], F('what the test tells you')], controls: [
      { label: 'Next', primary: true, act: function (s) { s.next(); }, off: function (s) { return s.i >= 5; } }, { label: 'Skip the first diamond', toggle: true, act: function (s, on) { s.jump(on); } }, { label: 'Go round again', act: function (s) { s.again(); }, off: function (s) { return s.i < 5; } }] },
    creep: { make: creep, radio: 3, key: [S('a button that stands out'), F('you found it')], hint: 'Tap the button in the picture.', controls: [
      { label: 'Simple', act: function (s) { s.pick(0); } }, { label: 'Add features', act: function (s) { s.pick(1); } }, { label: 'Group and tidy', act: function (s) { s.pick(2); } }, { label: 'Start', primary: true, act: function (s) { s.start(); }, off: function (s) { return s.st === 1 || s.st === 2; } }, { label: 'Show me', act: function (s) { s.show(); }, off: function (s) { return s.st !== 2; } }] }
  };
  function icon(kind) { var v = document.createElement('canvas'), r = 3; v.width = v.height = 22 * r; v.className = 'ivx-sym'; var c = v.getContext('2d'); c.scale(r, r); sym(c, kind, 11, 11, 9.5); return v; }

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
    function build() { if (sc && sc.stop) sc.stop(); sc = def.make(); sc.onAll = function () { radio(0); }; radio(def.start || 0); def.controls.forEach(function (k, i) { if (k.toggle) btns[i].setAttribute('aria-pressed', 'false'); }); show(); }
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
    var key = el('ul', 'ivx-key'); key.setAttribute('aria-label', 'What the colors mean'); def.key.forEach(function (k) { var li = el('li'), dot = el('i'); dot.style.background = k[3] ? 'none' : k[0]; if (k[3]) dot.appendChild(icon(k[3])); li.appendChild(dot); li.appendChild(el('b', null, k[1] + ':')); li.appendChild(document.createTextNode(' ' + k[2])); key.appendChild(li); });
    host.appendChild(stage); host.appendChild(key); host.appendChild(cap); host.appendChild(bar); if (def.hint) host.appendChild(el('p', 'ivx-hint', def.hint));
    play.addEventListener('click', function () { setPlay(!playing); }); again.addEventListener('click', function () { build(); setPlay(true); }); sp.addEventListener('change', function () { speed = +sp.value; });
    cv.addEventListener('click', function (e) { if (!sc.click) return; var b = cv.getBoundingClientRect(); sc.click((e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height); if (!playing) setPlay(true); show(); }); build(); setPlay(playing); if (sc.click) cv.style.cursor = 'pointer';
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (!visible && sc.pause) sc.pause(); wake(); }, { rootMargin: '60px' }).observe(stage); else { visible = true; wake(); }
    window.addEventListener('resize', show);
    host.ivxScene = { step: function (s) { for (var i = 0; i < s * 30; i++) sc.step(1 / 30); show(); }, press: function (i) { btns[i].click(); }, get: function () { return sc; } }; // for testing
  }
  document.querySelectorAll('.ivx[data-illus]').forEach(mount);
})();
