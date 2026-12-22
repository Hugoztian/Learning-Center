/* The Hero with a Thousand Faces: six interactive illustrations for the book page.
   Mounts every <div class="ivx" data-illus="ID"> with a moving canvas scene and its controls.
   Scenes run only while they are on screen; readers who prefer reduced motion start paused. */
(function () {
  'use strict';
  var W = 1000, H = 600, TAU = Math.PI * 2;
  var TS = window.innerWidth < 700 ? 1.55 : 1; // larger canvas labels on phones
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The color code, the same in all six scenes: red = the hero, blue = Departure, violet = Initiation, green = Return, gold = the gift.
  var RED = '#d9474a', BLUE = '#6fbcf5', VIOLET = '#b08cf7', GREEN = '#5fd08c', GOLD = '#f2c14e', INK = '#f4ecd8', MUTE = '#a7b0cf';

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
  /* A small person standing on (x, y). o: skin, hair, style (short, long, bun, beard, veil), trim, laugh 0-1, arms (down, up, none), lift */
  function person(c, x, y, s, robe, o) {
    o = o || {}; var skin = o.skin || '#e8c39a', hair = o.hair || '#3a2a22', trim = o.trim || GOLD, st = o.style || 'short', L = o.lift || 0;
    c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round';
    if (st === 'long' || st === 'veil') { c.fillStyle = st === 'veil' ? trim : hair; c.beginPath(); c.moveTo(-14, -64); c.quadraticCurveTo(0, -86, 14, -64); c.quadraticCurveTo(20, -44, 15, st === 'veil' ? -14 : -32); c.lineTo(-15, st === 'veil' ? -14 : -32); c.quadraticCurveTo(-20, -44, -14, -64); c.fill(); }
    oval(c, -6, -1, 6, 3, 0, '#4a3226'); oval(c, 7, -1, 6, 3, 0, '#4a3226');
    c.fillStyle = robe; c.beginPath(); c.moveTo(-9, -50); c.quadraticCurveTo(0, -54, 9, -50); c.quadraticCurveTo(13, -28, 19, -4); c.quadraticCurveTo(0, 2, -19, -4); c.quadraticCurveTo(-13, -28, -9, -50); c.fill();
    c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.moveTo(3, -51); c.quadraticCurveTo(13, -28, 19, -4); c.lineTo(6, -1.5); c.quadraticCurveTo(8, -28, 3, -51); c.fill();
    c.strokeStyle = trim; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-18, -6); c.quadraticCurveTo(0, 0, 18, -6); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(-11.5, -30); c.quadraticCurveTo(0, -27, 11.5, -30); c.stroke();
    if (o.arms !== 'none') [-1, 1].forEach(function (d) { var up = o.arms === 'up', k = up ? (d < 0 ? L : 1 - L) : 0, hx = d * (up ? 25 : 17), hy = up ? -66 - k * 14 : -24; line(c, d * 9, -46, (d * 9 + hx) / 2 + d * 3, (hy - 46) / 2 + (up ? 5 : 0), robe, 7.5); line(c, (d * 9 + hx) / 2 + d * 3, (hy - 46) / 2 + (up ? 5 : 0), hx, hy, robe, 6.5); disc(c, hx, hy, 3.6, skin); });
    line(c, 0, -52, 0, -49, skin, 6); disc(c, 0, -63, 12.5, skin);
    c.fillStyle = hair; c.beginPath(); c.arc(0, -65, 13, Math.PI * 0.98, Math.PI * 2.02); c.quadraticCurveTo(7, -71, 0, -70); c.quadraticCurveTo(-8, -70, -13, -64); c.fill(); if (st === 'bun') { disc(c, 0, -81, 6.5, hair); line(c, -9, -83, 9, -79, trim, 2); }
    if (st === 'beard') { c.beginPath(); c.moveTo(-11.5, -62); c.quadraticCurveTo(-9, -44, 0, -42); c.quadraticCurveTo(9, -44, 11.5, -62); c.quadraticCurveTo(0, -55, -11.5, -62); c.fillStyle = hair; c.fill(); }
    if (o.asleep) { c.strokeStyle = '#3a2a2a'; c.lineWidth = 1.5; [-5, 5].forEach(function (e) { c.beginPath(); c.arc(e, -63, 2.2, 0.2, 2.9); c.stroke(); }); }
    else { disc(c, -4.6, -63, 1.6, '#2a1d1d'); disc(c, 4.6, -63, 1.6, '#2a1d1d'); }
    if (o.laugh > 0.12) { c.fillStyle = '#8a2b2b'; c.beginPath(); c.arc(0, -58.5, 4.6, 0, Math.PI); c.fill(); } else if (!o.asleep) { c.strokeStyle = '#9a5a48'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, -60, 3.6, 0.45, 2.7); c.stroke(); }
    disc(c, -8, -59, 2.2, 'rgba(230,110,90,.3)'); disc(c, 8, -59, 2.2, 'rgba(230,110,90,.3)'); c.restore();
  }
  /* The hero: a traveller with a red cloak, a staff with a light, a bag and boots. Faces right; d = -1 turns the figure round. */
  function hero(c, x, y, s, t, d, moving) {
    var w = moving ? Math.sin(t * 10) : 0, bob = moving ? Math.abs(Math.cos(t * 10)) * 3 : Math.sin(t * 2) * 0.8, f = Math.sin(t * (moving ? 7 : 2.2)) * (moving ? 6 : 3);
    c.save(); c.translate(x, y); c.scale(s * d, s); c.lineCap = 'round'; c.lineJoin = 'round'; oval(c, 0, 0, 25, 5, 0, 'rgba(0,0,0,.35)');
    var back = moving ? 1 : 0.35; c.translate(0, -bob);
    c.fillStyle = '#a92f33'; c.beginPath(); c.moveTo(5, -73); c.quadraticCurveTo(-20 - 10 * back, -60, -24 - 24 * back, -18 + f); c.quadraticCurveTo(-16 - 12 * back, -9 - f * 0.6, -9 - 8 * back, -13 + f * 0.4); c.quadraticCurveTo(-2, -6, 6, -14); c.lineTo(9, -70); c.fill();
    c.fillStyle = '#d9474a'; c.beginPath(); c.moveTo(3, -74); c.quadraticCurveTo(-16 - 9 * back, -60, -19 - 22 * back, -23 + f); c.quadraticCurveTo(-11 - 9 * back, -17 - f * 0.5, -5, -18); c.lineTo(2, -70); c.fill();
    [[-1, '#33405f'], [1, '#43527a']].forEach(function (l) { var sw = l[0] * (moving ? w * 13 : 5), kx = l[0] * 3 + sw * 0.6 + 2, fx = l[0] * 4 + sw, fy = -4 - Math.max(0, moving ? -l[0] * Math.cos(t * 10) : 0) * 5; line(c, l[0] * 3, -34, kx, -20, l[1], 8); line(c, kx, -20, fx, fy, l[1], 7); line(c, (kx + fx) / 2, (fy - 20) / 2, fx, fy, '#7a4a2a', 8.5); line(c, fx, fy + 1, fx + 6, fy + 1.5, '#7a4a2a', 7); });
    c.fillStyle = '#f3e3bf'; c.beginPath(); c.moveTo(-10, -72); c.quadraticCurveTo(0, -76, 10, -72); c.lineTo(13, -30); c.quadraticCurveTo(0, -25, -13, -30); c.fill(); c.fillStyle = 'rgba(120,80,30,.16)'; c.beginPath(); c.moveTo(-10, -72); c.lineTo(-3, -73); c.lineTo(-5, -28); c.lineTo(-13, -30); c.fill();
    line(c, -12, -44, 12, -44, '#7a4a2a', 5); disc(c, 2, -44, 3.6, GOLD); line(c, -8, -70, 10, -48, '#8f6240', 3); c.fillStyle = '#8f6240'; c.beginPath(); c.ellipse(-9, -38, 7, 8, 0.2, 0, TAU); c.fill(); line(c, -14, -41, -4, -39, '#6b4527', 2);
    line(c, -4, -73, 7, -73, '#d9474a', 8); disc(c, 5, -71, 3.4, GOLD);
    line(c, 29, 2 + bob, 25, -100, '#6b4527', 5); glow(c, 25, -106, 34 + 4 * Math.sin(t * 3), '255,226,140', 0.95); disc(c, 25, -106, 6.5, '#fff3c4'); c.strokeStyle = GOLD; c.lineWidth = 2.6; c.beginPath(); c.arc(25, -106, 9.5, 0.9, 5.4); c.stroke();
    line(c, 6, -66, 16, -53, '#e3cf9f', 8); line(c, 16, -53, 26, -60, '#e3cf9f', 7); disc(c, 27, -61, 4.6, '#e2b184');
    line(c, 2, -75, 2, -79, '#e2b184', 7); disc(c, 3, -89, 13.5, '#e9bd90'); oval(c, 16.5, -87, 2.6, 2.2, 0, '#e9bd90');
    c.fillStyle = '#4a2e1f'; c.beginPath(); c.moveTo(15, -96); c.quadraticCurveTo(12, -107, 0, -106); c.quadraticCurveTo(-14, -105, -13, -88); c.quadraticCurveTo(-14, -79, -8, -78); c.quadraticCurveTo(-5, -84, -4, -92); c.quadraticCurveTo(6, -93, 15, -96); c.fill(); poly(c, [[-11, -94], [-20 - 4 * back, -91 + f * 0.5], [-18 - 4 * back, -86 + f * 0.5], [-10, -90]], GOLD); line(c, -11, -93, 14.5, -96, GOLD, 3.6);
    disc(c, 10, -89, 1.9, '#2a1d1d'); c.strokeStyle = '#9a5a48'; c.lineWidth = 1.7; c.beginPath(); c.arc(9.5, -84.5, 3.8, 0.3, 2.1); c.stroke(); disc(c, 5, -84, 2.6, 'rgba(230,110,90,.35)');
    c.restore();
  }
  function tag(c, s, x, y, align, bg, ink) { // a name label in a small ribbon
    c.font = '700 ' + 17 * TS + 'px Georgia, "Palatino Linotype", serif'; var w = c.measureText(s).width + 18, h = 25 * TS, l = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    c.fillStyle = bg || GOLD; c.beginPath(); if (c.roundRect) c.roundRect(l, y - h / 2, w, h, 7); else c.rect(l, y - h / 2, w, h); c.fill(); text(c, s, l + w / 2, y + 1, 17, ink || '#2a1a10', 'center', 700);
  }
  function redTag(c, s, x, y, align) { tag(c, s, x, y, align, '#c0343a', '#fff'); }
  function violetTag(c, s, x, y, align) { tag(c, s, x, y, align, '#5f43b8', '#fff'); }

  /* ---------- 1. The hero's circle ---------- */
  var STAGE = [
    ['The Call to Adventure', 'Something slips, and an unknown world looks up at you.'],
    ['Refusal of the Call', 'Fear, duty or comfort says no.'],
    ['Supernatural Aid', 'A helper gives advice or a charm.'],
    ['The Crossing of the First Threshold', 'A guard stands at the edge of the known world.'],
    ['The Belly of the Whale', 'The hero is swallowed by the unknown and seems to be lost.'],
    ['The Road of Trials', 'One test after another, with help from small friends.'],
    ['The Meeting with the Goddess', 'The hero meets the whole of life, kind and terrible.'],
    ['Woman as the Temptress', 'Disgust at ordinary life is pinned on women. Critics object to this one.'],
    ['Atonement with the Father', 'The hero faces the power he fears most.'],
    ['Apotheosis', 'Beyond fear and opposites, compassion is left.'],
    ['The Ultimate Boon', 'The gift at the bottom of the world.'],
    ['Refusal of the Return', 'Bliss is a comfortable bed. Why go back?'],
    ['The Magic Flight', 'The way home becomes a chase.'],
    ['Rescue from Without', 'The world reaches in and fetches the hero.'],
    ['The Crossing of the Return Threshold', 'Deep knowledge meets a world of ordinary days.'],
    ['Master of the Two Worlds', 'Free to pass between the vision and the everyday.'],
    ['Freedom to Live', 'Do the work, and let go of the prize.']];
  var TALES = {
    all: STAGE.map(function (s, i) { return [i, s[1]]; }),
    theseus: [[0, 'Athens must send its young people to the Minotaur. Theseus goes with them.'], [2, 'Ariadne gives him a thread; the idea comes from Daedalus.'], [3, 'He ties the thread to the door and walks into the labyrinth.'], [5, 'He finds the Minotaur and kills it.'], [10, 'The captives are free.'], [12, 'They slip away from Crete by ship.']],
    psyche: [[0, 'She lights a lamp to see her husband, and loses him.'], [5, 'Venus sets four tasks: grain, golden wool, water, and a box from the underworld.'], [2, 'Help comes during the trials: ants, a reed, an eagle, a tower.'], [13, 'She falls into a deathly sleep, and Cupid wakes her.'], [9, 'She is made immortal. Notice the order: this story goes backwards on the map.']],
    twins: [[0, 'The Diné Twins set out to find their father, the Sun.'], [2, 'Spider Woman warns them and gives them protection.'], [3, 'Dangers guard the road, and the charm holds.'], [8, 'The Sun tests them, then accepts them as his children.'], [10, 'They ask for weapons to protect their people.'], [14, 'They go home, where the monsters are waiting.']],
    gilgamesh: [[0, 'His friend dies, and Gilgamesh understands that he will die too.'], [3, 'Scorpion beings guard the gate in the mountain.'], [5, 'He goes on through darkness and across the waters of death.'], [10, 'He finds the plant of youth, and a snake takes it while he bathes.'], [14, 'He comes home to the walls of Uruk with nothing but the story.']],
    raven: [[4, 'Raven flies into the whale on purpose.'], [13, 'People on the beach open the whale, and out he comes. Two stages, and it is a complete story.']]
  };
  function circle() {
    var CX = 500, CY = 300, R = 172, sc = { t: 0, tale: 'all', k: 0, hold: 0, move: 1, from: 0 };
    function ang(i) { var d = i < 3 ? -84 + i * 29 : i === 3 ? 0 : i < 14 ? 16 + (i - 4) * 16.4 : i === 14 ? 180 : 180 + (i - 14) * 31; return d * Math.PI / 180; }
    function pos(a, r) { return [CX + Math.cos(a) * (r || R), CY + Math.sin(a) * (r || R)]; }
    function part(i) { return i < 5 ? BLUE : i < 11 ? VIOLET : GREEN; }
    function here() { return TALES[sc.tale][sc.k]; }
    sc.set = function (name) { sc.tale = name; sc.k = 0; sc.from = ang(here()[0]); sc.move = 1; sc.hold = 0; };
    sc.go = function (k) { var L = TALES[sc.tale]; sc.from = ang(here()[0]); sc.k = (k + L.length) % L.length; sc.move = 0; sc.hold = 0; };
    sc.click = function (x, y) {
      var best = -1, bd = 44; for (var i = 0; i < 17; i++) { var p = pos(ang(i)), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } }
      if (best < 0) return; var k = TALES[sc.tale].map(function (e) { return e[0]; }).indexOf(best);
      if (k < 0) { sc.set('all'); k = best; if (sc.onAll) sc.onAll(); } sc.go(k); sc.hold = -5;
    };
    sc.step = function (dt) { sc.t += dt; if (sc.move < 1) sc.move = Math.min(1, sc.move + dt / 1.1); else { sc.hold += dt; if (sc.hold > (sc.tale === 'all' ? 3.2 : 4.6)) sc.go(sc.k + 1); } };
    sc.draw = function (c) {
      sky(c, '#25306a', '#0d1230'); c.fillStyle = 'rgba(5,8,26,.55)'; c.fillRect(0, CY, W, H - CY); stars(c, sc.t, 0.5);
      for (var x = 0; x < W; x += 26) if (Math.abs(x + 6 - CX) > R - 8) line(c, x, CY, x + 12, CY, 'rgba(244,236,216,.28)', 2);
      text(c, 'the known world', 22, CY - 24 * TS, 19, MUTE, 'left', 500); text(c, 'the unknown', 22, CY + 24 * TS, 19, MUTE, 'left', 500);
      c.lineWidth = 9;
      [[-1.62, 0.2, BLUE], [0.2, 2.18, VIOLET], [2.18, 4.5, GREEN]].forEach(function (s) { c.globalAlpha = 0.42; c.strokeStyle = s[2]; c.beginPath(); c.arc(CX, CY, R, s[0], s[1]); c.stroke(); }); c.globalAlpha = 1;
      var used = TALES[sc.tale].map(function (e) { return e[0]; }), cur = here()[0];
      for (var i = 0; i < 17; i++) {
        var p = pos(ang(i)), on = used.indexOf(i) >= 0;
        if (i === cur) glow(c, p[0], p[1], 62, i < 5 ? '111,188,245' : i < 11 ? '176,140,247' : '95,208,140', 0.6);
        disc(c, p[0], p[1], on ? 18 : 11, on ? part(i) : '#39426f'); if (on) text(c, String(i + 1), p[0], p[1] + 1, TS > 1 ? 13 : 17, '#161b3d', 'center', 700);
      }
      var a1 = ang(cur), a = lerp(sc.from, a1, ease(sc.move)), q = pos(a, R + 70), fwd = sc.from <= a1 ? 1 : -1, dir = -Math.sin(a) * fwd >= -0.05 ? 1 : -1, side = Math.cos(a) > -0.3 ? 1 : -1;
      glow(c, q[0], q[1], 88, '255,240,200', 0.35); hero(c, q[0], q[1] + 46, 0.86, sc.t, dir, sc.move < 1); redTag(c, 'Hero', q[0] + side * 46, q[1] + 6, side > 0 ? 'left' : 'right');
      wrap(c, STAGE[cur][0], CX, CY - 8, TS > 1 ? 21 : 28, 250, INK);
      text(c, cur < 5 ? 'Departure' : cur < 11 ? 'Initiation' : 'Return', CX, CY + 86, 20, part(cur), 'center', 500);
    };
    sc.caption = function () { return here()[0] + 1 + '. ' + STAGE[here()[0]][0] + ': ' + here()[1]; };
    sc.set('all'); return sc;
  }

  /* ---------- 2. Seven gates (Inanna) ---------- */
  var ITEMS = ['her crown', 'her lapis beads', 'the twin beads on her breast', 'her breastplate', 'her golden ring', 'her measuring rod and line', 'her royal robe'];
  function gates() {
    var sc = { t: 0, gate: 0, pos: 0, end: 0, drops: [], dead: 0, up: 0 };
    function gp(i) { return [118 + i * 106, 128 + i * 57]; }
    function at(p) { var i = Math.floor(p), f = p - i, a = gp(i), b = gp(i + 1); return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }
    sc.next = function () { if (sc.gate < 7 && sc.pos > sc.gate - 0.3) { sc.gate++; } };
    sc.ending = function (n) { if (sc.gate >= 7 && sc.pos > 6.9) { sc.end = n; sc.up = 0; } };
    sc.step = function (dt) {
      sc.t += dt;
      if (sc.end) { sc.up = Math.min(1, sc.up + dt / 5); return; }
      if (sc.pos < sc.gate) { var before = Math.floor(sc.pos + 0.5); sc.pos = Math.min(sc.gate, sc.pos + dt * 0.75); var after = Math.floor(sc.pos + 0.5);
        if (after > before && after <= 7) { var p = gp(after - 0.5); sc.drops.push({ i: after - 1, x: p[0], y: p[1], a: 0 }); } }
      if (sc.pos >= 7) sc.dead = Math.min(1, sc.dead + dt / 2);
      sc.drops.forEach(function (d) { d.a = Math.min(1, d.a + dt); });
    };
    function treasure(c, i, x, y, s) {
      var g = '#f2c14e', l = '#5b8def';
      if (i === 0) { poly(c, [[x - 14 * s, y + 8 * s], [x - 14 * s, y - 8 * s], [x - 6 * s, y], [x, y - 12 * s], [x + 6 * s, y], [x + 14 * s, y - 8 * s], [x + 14 * s, y + 8 * s]], g); }
      else if (i === 1) for (var k = -3; k <= 3; k++) disc(c, x + k * 6 * s, y + (9 - k * k) * 0.9 * s, 3.4 * s, l);
      else if (i === 2) { oval(c, x - 7 * s, y, 5 * s, 8 * s, 0, l); oval(c, x + 7 * s, y, 5 * s, 8 * s, 0, l); }
      else if (i === 3) { poly(c, [[x - 13 * s, y - 9 * s], [x + 13 * s, y - 9 * s], [x + 8 * s, y + 10 * s], [x - 8 * s, y + 10 * s]], g); disc(c, x, y - 1 * s, 4 * s, l); }
      else if (i === 4) { c.strokeStyle = g; c.lineWidth = 4 * s; c.beginPath(); c.arc(x, y, 8 * s, 0, TAU); c.stroke(); }
      else if (i === 5) { line(c, x - 12 * s, y + 9 * s, x + 12 * s, y - 9 * s, l, 4 * s); c.strokeStyle = g; c.lineWidth = 2.5 * s; c.beginPath(); c.arc(x - 3 * s, y - 5 * s, 6 * s, 0, TAU); c.stroke(); }
      else poly(c, [[x - 5 * s, y - 12 * s], [x + 5 * s, y - 12 * s], [x + 13 * s, y + 12 * s], [x - 13 * s, y + 12 * s]], RED);
    }
    function imp(c, x, y, d) { // a demon guard
      var h = Math.abs(Math.sin(sc.t * 6 + d)) * 4; y -= h; poly(c, [[x - 9, y - 34], [x - 12, y - 46], [x - 3, y - 38]], '#5a3c9e'); poly(c, [[x + 9, y - 34], [x + 12, y - 46], [x + 3, y - 38]], '#5a3c9e'); oval(c, x, y - 12, 9, 13, 0, '#7a55cf'); disc(c, x, y - 30, 10, '#9673e6'); disc(c, x - 3.5, y - 31, 2, '#ffe9a0'); disc(c, x + 3.5, y - 31, 2, '#ffe9a0'); line(c, x + d * 8, y - 16, x + d * 20, y - 22, '#7a55cf', 4);
    }
    function goddess(c, x, y, taken, a) {
      c.globalAlpha = a; if (sc.end) glow(c, x, y - 40, 95, '95,208,140', 0.6); else glow(c, x, y - 30, 80 * (1 - taken * 0.09), '255,226,150', 0.55 - taken * 0.05);
      person(c, x, y, 1.15, taken >= 7 ? '#8d8a99' : RED, { skin: '#c98f62', hair: '#1f1720', style: 'long', trim: taken >= 7 ? '#a9a6b5' : GOLD, asleep: sc.dead > 0.5 && !sc.end });
      if (taken < 1) treasure(c, 0, x, y - 93, 1); if (taken < 2) treasure(c, 1, x, y - 58, 0.6); if (taken < 3) treasure(c, 2, x, y - 45, 0.5);
      if (taken < 4) treasure(c, 3, x, y - 32, 0.6); if (taken < 5) treasure(c, 4, x + 20, y - 27, 0.55); if (taken < 6) treasure(c, 5, x - 23, y - 27, 0.85);
      c.globalAlpha = 1;
    }
    sc.draw = function (c) {
      sky(c, '#3b2a55', '#08060f'); stars(c, sc.t, 0.25);
      var pts = [[0, 128]]; for (var i = 0; i < 8; i++) { var g = gp(i); pts.push([g[0] - 53, g[1]], [g[0] + 53, g[1]]); } pts.push([W, gp(7)[1]], [W, H], [0, H]); poly(c, pts, '#241b3f'); for (i = 0; i < 8; i++) line(c, i ? gp(i)[0] - 53 : 0, gp(i)[1], i < 7 ? gp(i)[0] + 53 : W, gp(i)[1], '#5b4a80', 3);
      for (i = 0; i < 7; i++) { // gates stand on the edge of each step
        var x = gp(i)[0] + 53, y = gp(i)[1], open = sc.pos > i + 0.35; c.strokeStyle = open ? VIOLET : '#6b5a8e'; c.lineWidth = 7;
        c.beginPath(); c.moveTo(x - 25, y + 2); c.lineTo(x - 25, y - 72); c.arc(x, y - 72, 25, Math.PI, 0); c.lineTo(x + 25, y + 2); c.stroke();
        if (!open) { c.fillStyle = 'rgba(80,62,120,.55)'; c.fillRect(x - 21, y - 78, 42, 78); }
        text(c, String(i + 1), x, y - 116, 18, open ? '#d5c2ff' : MUTE);
      }
      var back = sc.end ? 7 - Math.ceil(7 * (1 - ease(sc.up))) : 0; sc.drops.forEach(function (d) { if (d.i >= 7 - back) return; treasure(c, d.i, d.x - 53, lerp(d.y - 30, d.y + 46, ease(d.a)), 0.95); });
      var taken = clamp(Math.floor(sc.pos + 0.5), 0, 7), e = gp(7);
      glow(c, 948, e[1] - 50, 95, '150,110,220', 0.45); person(c, 948, e[1], 1.45, '#4a3780', { skin: '#a5806c', hair: '#15101d', style: 'long', trim: '#b79cf0' }); poly(c, [[930, e[1] - 106], [924, e[1] - 128], [938, e[1] - 114], [948, e[1] - 130], [958, e[1] - 114], [972, e[1] - 128], [966, e[1] - 106]], '#b79cf0'); violetTag(c, 'Ereshkigal', 990, e[1] + 26, 'right');
      if (!sc.end) { var p = at(sc.pos); goddess(c, p[0], p[1] - Math.abs(Math.sin(sc.t * 7)) * (sc.pos < sc.gate ? 5 : 0), taken, 1 - sc.dead * 0.45); if (sc.pos < 6.6) redTag(c, 'Inanna', p[0], p[1] + 25); }
      else {
        var k = ease(sc.up), q = at(7 * (1 - k)); goddess(c, q[0], q[1], Math.ceil(7 * (1 - k)), 1); redTag(c, 'Inanna', q[0], q[1] + 25);
        if (sc.end === 2) { // the fuller text: a substitute goes down
          var d = at(7 * k); person(c, d[0], d[1], 1.15, '#3f86cf', { skin: '#c98f62', hair: '#1f1720', style: 'beard' }); tag(c, 'Dumuzi', d[0], d[1] - 108, 'center', '#9fd2fa', '#10253f'); imp(c, d[0] - 34, d[1] - 4, 1); imp(c, d[0] + 34, d[1] - 4, -1);
        }
      }
    };
    sc.caption = function () {
      if (sc.end === 1) return 'Campbell’s version: helpers sent by Enki revive her, and she rises. The end of the poem was still lost when he wrote.';
      if (sc.end === 2) return 'Update, the fuller text: no one leaves for free. Her husband Dumuzi goes down in her place, and later shares the year with his sister.';
      if (sc.pos >= 7) return 'All seven are gone. Before her sister Ereshkigal and the judges, she dies. Now choose an ending.';
      var n = Math.floor(sc.pos + 0.5); return n ? 'Gate ' + n + ': she gives up ' + ITEMS[n - 1] + '.' : 'Inanna stands above the first gate, dressed as queen of heaven.';
    };
    return sc;
  }

  /* ---------- 3. The magic flight (Gwion and Caridwen) ---------- */
  var FORM = [['hare', 'greyhound'], ['fish', 'otter'], ['bird', 'hawk'], ['grain of wheat', 'hen']];
  function legs(c, x, y, xs, len, t, col, w) { xs.forEach(function (lx, i) { var s = Math.sin(t * 15 + i * 1.7) * len * 0.75; line(c, x + lx, y, x + lx + s, y + len - Math.abs(s) * 0.25, col, w); }); }
  var BEAST = {
    hare: function (c, x, y, t) { var j = Math.abs(Math.sin(t * 8)) * 16; y -= j; legs(c, x, y + 8, [-18, -10, 14, 20], 20, t, '#d9b98a', 5); oval(c, x, y, 28, 15, -0.12, '#e6c799'); oval(c, x + 28, y - 12, 12, 10, 0, '#e6c799'); oval(c, x + 17, y - 32, 4.5, 17, -0.6, '#e6c799'); oval(c, x + 26, y - 33, 4.5, 17, -0.3, '#d9b98a'); disc(c, x + 32, y - 14, 2, '#222'); disc(c, x - 28, y - 4, 6, '#fff'); },
    greyhound: function (c, x, y, t) { var j = Math.abs(Math.sin(t * 7)) * 10; y -= j + 6; legs(c, x, y + 8, [-34, -26, 24, 32], 30, t, '#8790a8', 6); oval(c, x - 24, y - 2, 24, 13, 0, '#9aa3bb'); oval(c, x + 14, y, 32, 17, 0, '#9aa3bb'); line(c, x + 36, y - 6, x + 54, y - 24, '#9aa3bb', 13); oval(c, x + 64, y - 27, 19, 7, 0.12, '#9aa3bb'); poly(c, [[x + 52, y - 30], [x + 40, y - 38], [x + 56, y - 36]], '#7b849c'); disc(c, x + 62, y - 30, 2.4, '#d33'); c.strokeStyle = '#9aa3bb'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 46, y - 4); c.quadraticCurveTo(x - 66, y - 4, x - 78, y - 22); c.stroke(); },
    fish: function (c, x, y, t) { var s = Math.sin(t * 10) * 8; poly(c, [[x - 24, y], [x - 46, y - 14 + s], [x - 46, y + 14 + s]], '#f08a4b'); oval(c, x, y, 30, 13, 0, '#f6a35c'); poly(c, [[x - 6, y - 11], [x + 8, y - 22], [x + 12, y - 9]], '#f08a4b'); disc(c, x + 18, y - 3, 2.6, '#222'); },
    otter: function (c, x, y, t) { var s = Math.sin(t * 7) * 8; c.strokeStyle = '#7a5638'; c.lineCap = 'round'; c.lineWidth = 11; c.beginPath(); c.moveTo(x - 36, y); c.quadraticCurveTo(x - 62, y + s, x - 86, y - s); c.stroke(); c.lineWidth = 30; c.strokeStyle = '#8f6845'; c.beginPath(); c.moveTo(x - 34, y); c.quadraticCurveTo(x, y - s, x + 34, y - 3); c.stroke(); line(c, x - 22, y + 10, x - 34, y + 22 + s, '#7a5638', 8); line(c, x + 20, y + 8, x + 12, y + 22 - s, '#7a5638', 8); oval(c, x + 48, y - 6, 17, 13, 0, '#8f6845'); oval(c, x + 60, y - 2, 8, 6, 0, '#d8bf9f'); disc(c, x + 66, y - 4, 2.6, '#222'); disc(c, x + 50, y - 11, 2.4, '#222'); disc(c, x + 40, y - 17, 4, '#7a5638'); },
    bird: function (c, x, y, t) { var f = Math.sin(t * 16); poly(c, [[x - 18, y], [x - 38, y - 7], [x - 36, y + 7]], '#4f8fd8'); oval(c, x, y, 21, 11, 0, '#6aa9ee'); disc(c, x + 19, y - 6, 8.5, '#6aa9ee'); poly(c, [[x + 26, y - 8], [x + 37, y - 4], [x + 26, y - 2]], GOLD); poly(c, [[x + 9, y - 3], [x - 13, y - 3], [x - 14, y - 38 * f]], '#4f8fd8'); disc(c, x + 21, y - 8, 1.9, '#222'); },
    hawk: function (c, x, y, t) { var f = Math.sin(t * 6) * 0.7 + 0.2; poly(c, [[x - 34, y], [x - 68, y - 12], [x - 72, y + 3], [x - 66, y + 14]], '#6e4a2c'); oval(c, x, y, 38, 16, 0.05, '#8a5f3b'); oval(c, x + 6, y + 6, 24, 8, 0.05, '#e3cda4'); disc(c, x + 36, y - 7, 13, '#8a5f3b'); poly(c, [[x + 45, y - 12], [x + 60, y - 3], [x + 53, y + 4], [x + 46, y - 2]], GOLD); poly(c, [[x + 20, y - 5], [x - 20, y - 5], [x - 50, y - 84 * f], [x - 22, y - 80 * f]], '#6e4a2c'); disc(c, x + 39, y - 10, 2.6, '#e33'); },
    grain: function (c, x, y) { glow(c, x, y, 34, '255,225,130', 0.65); oval(c, x, y, 11, 6, -0.4, '#f5d77a'); line(c, x - 7, y + 3, x + 7, y - 3, '#b98d2f', 1.6); },
    hen: function (c, x, y, t) { var p = Math.max(0, Math.sin(t * 6)) * 24; poly(c, [[x - 30, y - 10], [x - 66, y - 42], [x - 52, y + 6]], '#1c1c24'); oval(c, x, y, 40, 28, 0, '#2c2c38'); line(c, x - 6, y + 26, x - 8, y + 46, GOLD, 4); line(c, x + 10, y + 26, x + 12, y + 46, GOLD, 4); line(c, x + 26, y - 10, x + 42, y - 34 + p, '#2c2c38', 18); disc(c, x + 45, y - 40 + p, 12, '#2c2c38'); oval(c, x + 43, y - 54 + p, 8, 6, 0, '#e04848'); poly(c, [[x + 55, y - 43 + p], [x + 69, y - 37 + p], [x + 55, y - 33 + p]], GOLD); disc(c, x + 49, y - 43 + p, 2.2, '#fff'); oval(c, x - 6, y, 22, 14, 0.2, '#3b3b4a'); }
  };
  function flight() {
    var sc = { t: 0, k: 0, gap: 380, puff: 0, end: 0, et: 0 }, PREY = ['hare', 'fish', 'bird', 'grain'], HUNT = ['greyhound', 'otter', 'hawk', 'hen'], Y = [448, 380, 250, 492];
    sc.change = function () { if (sc.end) return; if (sc.k < 3) { sc.k++; sc.gap = 380; sc.puff = 1; } else { sc.end = 1; sc.et = 0; } };
    sc.step = function (dt) { sc.t += dt; sc.puff = Math.max(0, sc.puff - dt * 1.4); if (!sc.end) sc.gap = Math.max(sc.k === 3 ? 120 : 132, sc.gap - dt * 48); else sc.et += dt; };
    function land(c, k) {
      var s = sc.end ? 0 : sc.t * 190, i, x;
      if (k === 0) { sky(c, '#5f86c9', '#d8e6c4'); poly(c, [[0, 400], [200, 330], [420, 390], [640, 320], [860, 385], [1000, 350], [1000, 600], [0, 600]], '#6fa06a'); c.fillStyle = '#4f8a50'; c.fillRect(0, 470, W, 130); for (i = 0; i < 26; i++) { x = ((i * 61 - s) % 1586 + 1586) % 1586 - 100; line(c, x, 540 - (i % 3) * 22, x + 6, 522 - (i % 3) * 22, '#86bf7c', 3); } }
      else if (k === 1) { sky(c, '#2f7f9e', '#0c3350'); for (i = 0; i < 22; i++) { x = ((i * 83 - s) % 1826 + 1826) % 1826 - 100; c.strokeStyle = 'rgba(200,235,245,.25)'; c.lineWidth = 3; c.beginPath(); c.arc(x, 90 + (i * 97) % 430, 26, 0.4, 2.6); c.stroke(); disc(c, x + 40, 140 + (i * 71) % 400, 4 + i % 4, 'rgba(210,240,250,.28)'); } c.fillStyle = '#0a2436'; c.fillRect(0, 555, W, 45); }
      else if (k === 2) { sky(c, '#3f6fc0', '#f3cfa0'); for (i = 0; i < 9; i++) { x = ((i * 190 - s * 0.6) % 1710 + 1710) % 1710 - 250; var y = 90 + (i * 131) % 380; ['0,0,46,20', '34,-10,34,22', '-34,-4,32,16'].forEach(function (o) { o = o.split(',').map(Number); oval(c, x + o[0], y + o[1], o[2], o[3], 0, 'rgba(255,255,255,.6)'); }); } }
      else { sky(c, '#5a3d24', '#23150b'); for (i = 0; i < 11; i++) line(c, i * 100, 0, i * 100, 470, 'rgba(0,0,0,.25)', 5); c.fillStyle = '#3a2614'; c.fillRect(0, 470, W, 130); var r = rng(5); for (i = 0; i < 330; i++) { x = 540 + r() * 400; oval(c, x, 512 - r() * 92 * (1 - Math.pow((x - 740) / 205, 2)), 9, 5, r() * 3, i % 2 ? '#d9b45a' : '#c79f45'); } }
    }
    sc.draw = function (c) {
      if (sc.end && sc.et > 2.2) { // reborn: a bag on the sea
        sky(c, '#1c2658', '#4c6fa8'); stars(c, sc.t, 0.7); var k = ease((sc.et - 2.2) / 3), by = 420 + Math.sin(sc.t * 1.6) * 12, bx = lerp(140, 560, k);
        glow(c, bx, by - 30, 190 * k + 40, '255,226,150', 0.75); c.save(); c.translate(bx, by); c.rotate(Math.sin(sc.t * 1.6) * 0.1); oval(c, 0, 0, 58, 36, 0, '#7b5130'); poly(c, [[-16, -30], [16, -30], [24, -56], [-24, -56]], '#8f6240'); line(c, -19, -34, 19, -34, '#e3cda4', 5); glow(c, 0, -62, 60, '255,240,190', 0.8); oval(c, 0, -58, 24, 25, 0, RED); disc(c, 0, -60, 17, '#ecc9a2'); c.strokeStyle = '#7a4a2a'; c.lineWidth = 2.5; c.beginPath(); c.arc(1, -76, 5, 0.6, 4.6); c.stroke(); disc(c, -6, -60, 2, '#2a1d1d'); disc(c, 6, -60, 2, '#2a1d1d'); c.strokeStyle = '#9a5a48'; c.lineWidth = 2; c.beginPath(); c.arc(0, -56, 5, 0.4, 2.7); c.stroke(); disc(c, -11, -54, 3, 'rgba(230,110,90,.4)'); disc(c, 11, -54, 3, 'rgba(230,110,90,.4)'); c.restore();
        for (var j = 0; j < 5; j++) { c.fillStyle = 'rgba(16,34,78,' + (0.35 + j * 0.1) + ')'; c.beginPath(); c.moveTo(0, H); for (var x = 0; x <= W; x += 25) c.lineTo(x, 446 + j * 28 + Math.sin(x / 70 + sc.t * 1.5 + j) * 9); c.lineTo(W, H); c.fill(); }
        if (k > 0.8) text(c, 'Taliesin', bx, by - 170, 40, GOLD); return;
      }
      land(c, sc.k);
      var px = sc.k === 3 ? 700 : 640, y = Y[sc.k] + (sc.k === 1 || sc.k === 2 ? Math.sin(sc.t * 2) * 22 : 0), hx = px - sc.gap, hy = sc.k === 3 ? 446 : Y[sc.k] + (sc.k === 1 || sc.k === 2 ? Math.sin(sc.t * 2 - 0.7) * 22 : 0);
      var gone = sc.end && sc.et > 0.8; if (sc.end) hx = lerp(px - 120, px - 66, ease(sc.et / 0.8));
      if (!gone) glow(c, px, y - 6, 78, '240,70,74', 0.6); glow(c, hx, hy - 6, 120, '140,95,240', 0.6);
      if (!gone) BEAST[PREY[sc.k]](c, px, y, sc.t); BEAST[HUNT[sc.k]](c, hx, hy, sc.t);
      if (sc.puff > 0) for (var i = 0; i < 14; i++) { var a = i / 14 * TAU, d = (1 - sc.puff) * 130; disc(c, px + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 16 * sc.puff, 'rgba(255,150,140,.75)'); disc(c, hx + Math.cos(a) * d, hy + Math.sin(a) * d * 0.7, 16 * sc.puff, 'rgba(200,170,255,.6)'); }
      if (!sc.end && sc.gap < 175 && Math.sin(sc.t * 9) > 0) { text(c, '!', px + 6, y - 66, 46, GOLD); }
      if (!gone) redTag(c, 'Gwion', px, y + (sc.k === 3 ? 62 : 72)); violetTag(c, 'Caridwen', hx, hy + (sc.k === 3 ? 74 : 76));
    };
    sc.caption = function () {
      if (sc.end) return sc.et > 2.2 ? 'Nine months later he is born again, set adrift on the sea in a leather bag, and found. He becomes the poet Taliesin.' : 'The hen swallows the grain.';
      return 'Gwion is a ' + FORM[sc.k][0] + '; Caridwen is ' + (FORM[sc.k][1] === 'otter' ? 'an ' : 'a ') + FORM[sc.k][1] + '.' + (sc.gap < 175 ? (sc.k < 3 ? ' She is close! Change shape.' : ' There is nowhere left to run…') : '');
    };
    return sc;
  }

  /* ---------- 4. Laughter outside the cave (Amaterasu). The goddess is shown only as light. ---------- */
  function cave() {
    var sc = { t: 0, laugh: 0, dance: false, open: 0, mirror: 0, mOn: false, rope: 0, rOn: false, gods: [] }, r = rng(23), COL = ['#2f8f5b', '#57b77f', '#1f6f58', '#7fcf9f', '#3f9f88', '#86b85a'];
    for (var i = 0; i < 17; i++) sc.gods.push({ x: 70 + i * 34 + (i % 2) * 8, y: 515 + (i % 3) * 28, c: COL[i % 6], k: i, h: 0, p: r() * TAU });
    sc.gods.sort(function (a, b) { return a.y - b.y; });
    sc.click = function (x, y) { sc.gods.forEach(function (g) { if (Math.abs(g.x - x) < 46 && y > g.y - 85 && y < g.y + 20) { g.h = 1; sc.laugh = Math.min(1, sc.laugh + 0.07); } }); };
    sc.showMirror = function () { if (sc.open > 0.5) sc.mOn = true; }; sc.stretch = function () { if (sc.mirror > 0.95) sc.rOn = true; };
    sc.step = function (dt) {
      sc.t += dt; if (sc.dance) { sc.laugh = Math.min(1, sc.laugh + dt / 7); if (Math.random() < dt * 9) sc.gods[Math.floor(Math.random() * 17)].h = 1; } else if (!sc.mOn) sc.laugh = Math.max(0, sc.laugh - dt / 26);
      sc.gods.forEach(function (g) { g.h = Math.max(0, g.h - dt * 0.9); });
      var goal = sc.mOn ? 1 : clamp((sc.laugh - 0.55) / 0.45, 0, 1) * 0.62; sc.open += (goal - sc.open) * Math.min(1, dt * 1.5);
      if (sc.mOn) sc.mirror = Math.min(1, sc.mirror + dt / 3); if (sc.rOn) sc.rope = Math.min(1, sc.rope + dt / 2);
    };
    sc.draw = function (c) {
      var L = clamp(sc.open * 0.3 + sc.mirror * 0.35 + sc.rope * 0.35, 0, 1), i;
      function mix(a, b) { return 'rgb(' + a.map(function (v, k) { return Math.round(lerp(v, b[k], L)); }).join(',') + ')'; }
      sky(c, mix([9, 11, 30], [112, 172, 226]), mix([20, 18, 40], [250, 226, 172])); stars(c, sc.t, 0.6 * (1 - L));
      poly(c, [[0, 430], [180, 360], [400, 425], [560, 380], [700, 430], [1000, 400], [1000, 600], [0, 600]], mix([18, 24, 38], [196, 172, 124])); c.fillStyle = mix([14, 18, 30], [168, 142, 98]); c.fillRect(0, 470, W, 130);
      poly(c, [[600, 480], [640, 260], [720, 140], [820, 90], [930, 130], [1000, 210], [1000, 520], [600, 520]], mix([34, 34, 52], [122, 112, 104]));
      disc(c, 800, 380, 92, '#07070f'); c.fillStyle = '#07070f'; c.fillRect(708, 380, 184, 112);
      var sx = lerp(800, 720, ease(sc.mirror)) - sc.rope * 20, sy = lerp(400, 330, ease(sc.mirror)) - sc.rope * 170, rad = 60 + 300 * sc.open + 260 * sc.rope;
      if (sc.mirror <= 0) { c.save(); c.beginPath(); c.arc(800, 380, 92, Math.PI, 0); c.lineTo(892, 492); c.lineTo(708, 492); c.closePath(); c.clip(); glow(c, 800, 400, 150, '255,214,120', 1); disc(c, 800, 400, 44, '#fff1c4'); c.restore(); }
      var dx = 800 + sc.open * 168; // the rock door
      c.save(); c.translate(dx, 400); c.rotate(sc.open * 0.5); oval(c, 0, 0, 104, 112, 0, mix([58, 58, 82], [150, 140, 130])); oval(c, -26, -34, 46, 40, 0.3, 'rgba(255,255,255,.07)'); c.restore();
      if (sc.open > 0.05) { glow(c, sx, sy, rad, '255,214,120', 0.35 + 0.45 * sc.open); }
      if (sc.mirror > 0) { disc(c, sx, sy, 42 + 10 * sc.rope, '#fff4cf'); for (i = 0; i < 16; i++) { var a = i / 16 * TAU + sc.t * 0.2; line(c, sx + Math.cos(a) * (58 + 10 * sc.rope), sy + Math.sin(a) * (58 + 10 * sc.rope), sx + Math.cos(a) * (82 + 26 * sc.rope), sy + Math.sin(a) * (82 + 26 * sc.rope), 'rgba(255,224,140,.9)', 5); } }
      line(c, 560, 492, 560, 250, '#5b4630', 12); for (i = 0; i < 6; i++) oval(c, 560 + (i % 2 ? 28 : -28), 262 + i * 24, 34, 16, i % 2 ? 0.4 : -0.4, mix([24, 52, 44], [58, 122, 76])); // the tree with jewels
      for (i = 0; i < 5; i++) disc(c, 538 + i * 11, 300 + (i % 2) * 40, 5, i % 2 ? '#fff1c4' : GOLD);
      if (sc.mOn) { glow(c, 560, 350, 90, '255,240,200', 0.7 * sc.mirror); disc(c, 560, 350, 27, '#b98d2f'); disc(c, 560, 350, 21, '#fff8e0'); }
      var ux = 330, hop = sc.dance ? Math.abs(Math.sin(sc.t * 6)) * 20 : 0, sway = sc.dance ? Math.sin(sc.t * 6) * 0.16 : 0; // Uzume on her tub
      poly(c, [[ux - 52, 452], [ux + 52, 452], [ux + 42, 492], [ux - 42, 492]], '#8a5f3b'); line(c, ux - 46, 470, ux + 46, 470, '#5b3d22', 4);
      c.save(); c.translate(ux, 452 - hop); c.rotate(sway); person(c, 0, 0, 1.55, '#3fb873', { skin: '#f3d3ae', hair: '#1c1420', style: 'bun', arms: sc.dance ? 'up' : 'down', lift: hop / 20, laugh: sc.dance ? 1 : 0 }); c.restore(); tag(c, 'Uzume', ux, 452 - 162 - hop * 0.3, 'center', '#a9ebc4', '#0e3322');
      if (sc.dance) for (i = 0; i < 3; i++) { c.strokeStyle = 'rgba(255,220,160,' + (0.5 - ((sc.t * 1.2 + i / 3) % 1) * 0.5) + ')'; c.lineWidth = 3; c.beginPath(); c.ellipse(ux, 478, 60 + ((sc.t * 1.2 + i / 3) % 1) * 90, 12 + ((sc.t * 1.2 + i / 3) % 1) * 18, 0, 0, TAU); c.stroke(); }
      sc.gods.forEach(function (g) { var b = g.h * Math.abs(Math.sin(sc.t * 13 + g.p)) * 13; person(c, g.x, g.y - b, 0.98, g.c, { skin: '#ecc9a2', hair: g.k % 5 === 2 ? '#d9d4cc' : '#2a1d22', style: ['bun', 'short', 'beard', 'long'][g.k % 4], laugh: g.h, trim: g.k % 2 ? '#f4ecd8' : GOLD }); if (g.h > 0.12) { if (g.h > 0.45) text(c, 'ha!', g.x + 8, g.y - 86 - (1 - g.h) * 34, 18, 'rgba(255,236,180,' + g.h + ')'); } });
      if (sc.rOn) { var ex = lerp(690, 905, sc.rope); c.strokeStyle = '#e8d5a0'; c.lineWidth = 9; c.beginPath(); c.moveTo(690, 430); c.quadraticCurveTo((690 + ex) / 2, 462, ex, 430); c.stroke(); for (i = 0; i < 4; i++) if (690 + 45 * (i + 0.7) < ex) poly(c, [[715 + i * 48, 446], [727 + i * 48, 446], [722 + i * 48, 462], [732 + i * 48, 480], [716 + i * 48, 466]], '#fff'); }
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(24, 26, 240, 16); c.fillStyle = GOLD; c.fillRect(24, 26, 240 * sc.laugh, 16); text(c, 'laughter', 24, 60 + (TS - 1) * 12, 18, INK, 'left', 500);
    };
    sc.caption = function () {
      if (sc.rope >= 1) return 'A rope is stretched across the cave behind her, and the sun shines on the world again.';
      if (sc.mirror >= 0.95) return 'The light meets its own reflection and steps out. Now stretch the rope, so that she can’t go back.';
      if (sc.mOn) return 'The mirror shows her a brightness she has never seen: her own.';
      if (sc.open > 0.5) return 'The door has opened a little. She wonders why everyone is laughing. Hold up the mirror.';
      if (sc.dance) return 'Uzume dances on an overturned tub, and the gods begin to laugh.';
      return 'The sun has shut herself in a cave, and the world is dark. Start the dance, or tap the gods to make them laugh.';
    };
    return sc;
  }

  /* ---------- 5. One sound, four states (Mandukya Upanishad) ---------- */
  var STATE = [['A', 'waking', 'Waking: solid things with clear edges. You and the world seem quite separate.', 111, 188, 245], ['U', 'dream', 'Dream: things shine by their own light, and one shape turns into another.', 190, 160, 250], ['M', 'deep sleep', 'Deep sleep: everything is folded up in the dark, without a picture.', 122, 92, 214], ['·', 'silence', 'The fourth is not a letter. It is the silence before, after and around the sound.', 242, 193, 78]];
  function sound() {
    var sc = { t: 0, ph: 0, lock: -1, au: null }, D = 5;
    sc.pick = function (i) { sc.lock = i; if (i >= 0) sc.ph = i + 0.5; };
    sc.sound = function (on) {
      if (on && !sc.au) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; var a = new A(), g = a.createGain(), f = a.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 900;
        [1, 2, 3, 4].forEach(function (h) { var o = a.createOscillator(), q = a.createGain(); o.frequency.value = 110 * h; o.type = h === 1 ? 'triangle' : 'sine'; q.gain.value = 0.5 / h; o.connect(q); q.connect(f); o.start(); }); f.connect(g); g.connect(a.destination); sc.au = { a: a, g: g, f: f }; }
      if (!on && sc.au) { sc.au.a.close(); sc.au = null; }
    };
    sc.stop = function () { sc.sound(false); }; sc.pause = function () { if (sc.au) sc.au.g.gain.setTargetAtTime(0, sc.au.a.currentTime, 0.08); };
    sc.step = function (dt) {
      sc.t += dt; if (sc.lock < 0) sc.ph = (sc.ph + dt / D) % 4;
      if (sc.au) { var n = sc.au.a.currentTime, s = Math.floor(sc.ph); sc.au.g.gain.setTargetAtTime(s === 3 ? 0 : s === 2 ? 0.07 : 0.13, n, 0.5); sc.au.f.frequency.setTargetAtTime([1300, 560, 210, 120][s], n, 0.6); }
    };
    function thing(c, k, x, y, s, m, t) { // m: 0 solid outline .. 1 dream blob
      c.beginPath(); for (var i = 0; i <= 60; i++) { var a = i / 60 * TAU, n = [3, 4, 5, 6][k], sq = Math.cos(Math.PI / n) / Math.cos((a % (TAU / n)) - Math.PI / n), r = s * lerp(sq, 0.8 + 0.25 * Math.sin(a * 3 + t * 1.6 + k) + 0.14 * Math.sin(a * 5 - t * 2 + k), m); var px = x + Math.cos(a - 1.57) * r, py = y + Math.sin(a - 1.57) * r; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath();
    }
    function house(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#f0dcb4'; c.fillRect(-52, -70, 104, 70); poly(c, [[-66, -66], [0, -122], [66, -66]], '#3f78b9'); c.fillStyle = '#3f78b9'; c.fillRect(28, -122, 14, 34); c.fillStyle = '#7a4a2a'; c.fillRect(-12, -42, 26, 42); disc(c, 8, -20, 2.5, GOLD); c.fillStyle = '#8fc3e8'; c.fillRect(-42, -52, 20, 20); c.fillRect(24, -52, 20, 20); line(c, -32, -52, -32, -32, '#7a4a2a', 2); line(c, 34, -52, 34, -32, '#7a4a2a', 2); c.restore(); }
    function tree(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); poly(c, [[-10, 0], [-6, -62], [6, -62], [12, 0]], '#7a4a2a'); line(c, 0, -48, 22, -70, '#7a4a2a', 6); [[0, -122, 40], [-32, -94, 32], [32, -94, 34], [0, -84, 34]].forEach(function (o) { disc(c, o[0], o[1], o[2], '#4f8a50'); }); [[-10, -130, 20], [-38, -100, 15], [26, -104, 17]].forEach(function (o) { disc(c, o[0], o[1], o[2], '#68a565'); }); [[-22, -108], [16, -88], [30, -112], [-4, -140]].forEach(function (o) { disc(c, o[0], o[1], 5, '#e9dcb0'); }); c.restore(); }
    function jar(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); line(c, -34, -44, -34, 0, '#6b4527', 6); line(c, 34, -44, 34, 0, '#6b4527', 6); line(c, -46, -47, 46, -47, '#8f6240', 9); oval(c, 0, -76, 25, 25, 0, '#4f9ad6'); c.fillStyle = '#4f9ad6'; c.fillRect(-10, -112, 20, 20); line(c, -14, -112, 14, -112, '#2f6ea6', 6); line(c, -21, -76, 21, -76, '#d8ecfb', 4); oval(c, -9, -86, 5, 8, 0.4, 'rgba(255,255,255,.35)'); c.restore(); }
    function world(c) { house(c, 135, 492, 1.05); tree(c, 292, 490, 1); person(c, 705, 494, 1.45, '#3f86cf', { style: 'long', trim: '#d8ecfb' }); jar(c, 862, 494, 1.05); }
    sc.draw = function (c) {
      var i = Math.floor(sc.ph) % 4, f = sc.ph - i, nx = (i + 1) % 4, k = sc.lock < 0 ? ease((f - 0.7) / 0.3) : 0, w = [0, 0, 0, 0]; w[i] = 1 - k; w[nx] = k;
      var col = [3, 4, 5].map(function (j) { return Math.round(STATE[i][j] * (1 - k) + STATE[nx][j] * k); }).join(',');
      sky(c, '#0a0d22', '#141a3a'); if (w[0]) { c.globalAlpha = w[0]; sky(c, '#6f9fd8', '#f2dfb4'); c.fillStyle = '#7fae74'; c.fillRect(0, 455, W, 145); c.globalAlpha = 1; } if (w[1]) { c.globalAlpha = w[1]; sky(c, '#3a2468', '#7a3f86'); c.globalAlpha = 1; stars(c, sc.t, w[1]); } if (w[2]) { c.globalAlpha = w[2]; sky(c, '#04050d', '#070a1c'); c.globalAlpha = 1; } if (w[3]) { c.globalAlpha = w[3]; sky(c, '#1b2146', '#2b3363'); c.globalAlpha = 1; }
      var m = w[1] + w[2] + w[3], fold = w[2] * 0.72 + w[3], C = ['#8f6be0', '#b79cf0', '#a06fd0', '#7c84e6'];
      if (w[0] > 0.02) { c.globalAlpha = w[0]; world(c); c.globalAlpha = 1; }
      for (var j = 0; j < 4; j++) { var x = lerp([140, 300, 700, 860][j], 500, fold) + Math.sin(sc.t * 0.7 + j * 2) * 60 * w[1], y = lerp([410, 400, 400, 410][j], 270, fold) + Math.cos(sc.t * 0.6 + j) * 70 * w[1] - 100 * w[1], dream = clamp(w[1] + w[2] * 0.12, 0, 1); if (dream < 0.02) continue; c.globalAlpha = dream; if (w[1] > 0.1) glow(c, x, y, 150, '230,190,255', 0.4 * w[1]); thing(c, j, x, y, 62, clamp(m, 0, 1), sc.t); c.fillStyle = C[j]; c.fill(); c.globalAlpha = dream * 0.55; if (j === 0) house(c, x, y + 26, 0.5); else if (j === 1) tree(c, x, y + 32, 0.42); else if (j === 2) person(c, x, y + 32, 0.75, '#fff3d0', {}); else jar(c, x, y + 26, 0.6); c.globalAlpha = 1; }
      for (var n = 0; n < 4; n++) { var q = (sc.t * 0.28 + n / 4) % 1, amp = 1 - w[3]; c.strokeStyle = 'rgba(' + col + ',' + 0.6 * (1 - q) * amp + ')'; c.lineWidth = lerp(8, 3, q); c.beginPath(); c.arc(500, 270, 74 + q * (w[2] * 90 + (1 - w[2]) * 230), 0, TAU); c.stroke(); }
      glow(c, 500, 270, 180, col, 0.3); disc(c, 500, 270, 72, 'rgba(12,16,44,.72)'); if (w[3] > 0.5) { glow(c, 500, 270, 60, '255,250,235', 0.9); disc(c, 500, 270, 6, '#fff'); } else text(c, STATE[w[nx] > 0.5 ? nx : i][0], 500, 274, 78 / TS, 'rgb(' + col + ')');
      for (j = 0; j < 4; j++) { var bx = 128 + j * 248, act = w[j]; c.fillStyle = 'rgba(8,10,28,.6)'; c.fillRect(bx - 112, 520, 224, 56); c.fillStyle = 'rgba(' + STATE[j].slice(3).join(',') + ',' + (0.25 + 0.75 * act) + ')'; c.fillRect(bx - 112, 520, 224, 6); text(c, STATE[j][1], bx, 552, 21, act > 0.5 ? INK : MUTE); }
    };
    sc.caption = function () { return STATE[Math.floor(sc.ph) % 4][2]; };
    return sc;
  }

  /* ---------- 6. The magnet: how choosing examples can fool us ---------- */
  function magnet() {
    var N = 90, PICK = 24, sc = { t: 0, mode: 0, d: [], order: [], got: 0, wait: 0 }, r = rng(77);
    for (var i = 0; i < N; i++) sc.d.push({ hx: 60 + (i % 15) * 47 + r() * 16, hy: 92 + Math.floor(i / 15) * 74 + r() * 22, fit: i % 3 === 0 && i < 90, s: Math.floor(r() * 4), k: 0, slot: -1 });
    sc.collect = function (random) {
      sc.mode = random ? 2 : 1; sc.got = 0; sc.wait = 0; sc.d.forEach(function (q) { q.slot = -1; });
      var pool = sc.d.filter(function (q) { return random || q.fit; }).slice(); for (var j = pool.length - 1; j > 0; j--) { var z = Math.floor(Math.random() * (j + 1)), h = pool[j]; pool[j] = pool[z]; pool[z] = h; }
      sc.order = pool.slice(0, PICK); sc.mx = 380; sc.my = 40;
    };
    sc.mx = 380; sc.my = 40;
    sc.step = function (dt) {
      sc.t += dt; sc.wait += dt; if (sc.mode && sc.got < PICK && sc.wait > 0.2) { var q = sc.order[sc.got]; q.slot = sc.got++; sc.wait = 0; sc.tx = q.hx; sc.ty = q.hy; }
      sc.mx += ((sc.got < PICK && sc.mode ? sc.tx || 380 : 380) - sc.mx) * Math.min(1, dt * 7); sc.my += ((sc.got < PICK && sc.mode ? (sc.ty || 40) - 44 : 40) - sc.my) * Math.min(1, dt * 7);
      sc.d.forEach(function (e) { e.k += ((e.slot >= 0 ? 1 : 0) - e.k) * Math.min(1, dt * 5); });
    };
    sc.fits = function () { return sc.d.filter(function (e) { return e.slot >= 0 && e.fit; }).length; };
    sc.draw = function (c) {
      sky(c, '#2a3160', '#151a38'); c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(30, 60, 710, 500); c.fillStyle = 'rgba(242,193,78,.12)'; c.fillRect(765, 60, 205, 500);
      text(c, 'all the stories', 385, 582, 19, MUTE, 'center', 500); text(c, 'the collection', 867, 582, 19, GOLD, 'center', 500);
      sc.d.forEach(function (e) {
        var x = lerp(e.hx, 797 + (e.slot % 4) * 47, ease(e.k)), y = lerp(e.hy, 100 + Math.floor(Math.max(0, e.slot) / 4) * 78, ease(e.k)) + Math.sin(sc.t + e.hx) * 2;
        c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x - 17, y - 20, 38, 45); c.fillStyle = e.fit ? '#fff3cf' : '#efe6d6'; c.fillRect(x - 19, y - 22, 38, 45); c.fillStyle = e.fit ? '#b98d2f' : '#8a7f95'; c.fillRect(x - 19, y - 22, 5, 45);
        c.save(); c.translate(x + 2, y); c.scale(0.82, 0.82); x = y = 0;
        if (e.fit) { c.strokeStyle = '#c4922a'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 13, 0.5, TAU + 0.05); c.stroke(); poly(c, [[x + 19, y + 1], [x + 7, y + 1], [x + 13, y + 11]], '#c4922a'); }
        else { var col = ['#6d7488', '#858ba0', '#5d6377', '#777e94'][e.s]; if (e.s === 0) line(c, x - 13, y + 7, x + 13, y - 7, col, 6); else if (e.s === 1) poly(c, [[x, y - 14], [x + 14, y + 10], [x - 14, y + 10]], col); else if (e.s === 2) { c.fillStyle = col; c.fillRect(x - 11, y - 11, 22, 22); } else { c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 14, y); c.quadraticCurveTo(x - 7, y - 18, x, y); c.quadraticCurveTo(x + 7, y + 18, x + 14, y); c.stroke(); } }
        c.restore();
      });
      if (sc.mode !== 2) { c.save(); c.translate(sc.mx, sc.my); c.strokeStyle = '#aeb6cc'; c.lineWidth = 15; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-20, 22); c.lineTo(-20, 0); c.arc(0, 0, 20, Math.PI, 0); c.lineTo(20, 22); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-27.5, 22, 15, 10); c.fillRect(12.5, 22, 15, 10); c.restore(); if (!sc.mode) text(c, 'magnet', sc.mx + 40, 34, 18, INK, 'left'); }
    };
    sc.caption = function () {
      if (!sc.mode) return 'Ninety imaginary story cards. The gold circles fit the pattern: out, through and home. The grey shapes do something else.';
      if (sc.got < PICK) return sc.mode === 1 ? 'The magnet picks only what fits… ' + sc.got : 'Picking without looking… ' + sc.got;
      return sc.mode === 1 ? '24 of 24 fit the pattern. It looks as if every story does! But look back at the table.' : sc.fits() + ' of 24 fit the pattern. The pattern is real, and so are all the grey shapes.';
    };
    return sc;
  }

  /* ---------- controls ---------- */
  var DEF = {
    circle: { make: circle, key: [[RED, 'Red', 'the hero'], [BLUE, 'Blue', 'Departure, stages 1 to 5'], [VIOLET, 'Violet', 'Initiation, stages 6 to 11'], [GREEN, 'Green', 'Return, stages 12 to 17']], hint: 'The hero is the traveller with the red cloak and the shining staff. Tap any stage to send the hero there.', radio: 6, controls: [
      { label: 'All 17', act: function (s) { s.set('all'); } }, { label: 'Theseus', act: function (s) { s.set('theseus'); } }, { label: 'Psyche', act: function (s) { s.set('psyche'); } }, { label: 'Twin Warriors', act: function (s) { s.set('twins'); } }, { label: 'Gilgamesh', act: function (s) { s.set('gilgamesh'); } }, { label: 'Raven', act: function (s) { s.set('raven'); } }, { label: 'Next stage →', primary: true, act: function (s) { s.go(s.k + 1); } }] },
    gates: { make: gates, key: [[RED, 'Red', 'Inanna, who makes the journey'], [VIOLET, 'Violet', 'the land of the dead: gates, Ereshkigal, demons'], [GOLD, 'Gold', 'the treasures she gives up, with blue lapis stones'], [GREEN, 'Green', 'her way back up'], [BLUE, 'Blue', 'Dumuzi, setting out']], controls: [
      { label: 'Next gate ↓', primary: true, act: function (s) { s.next(); }, off: function (s) { return s.gate >= 7; } }, { label: 'Ending: Campbell’s version', act: function (s) { s.ending(1); }, off: function (s) { return s.pos < 7; } }, { label: 'Ending: the fuller text', act: function (s) { s.ending(2); }, off: function (s) { return s.pos < 7; } }] },
    flight: { make: flight, key: [[RED, 'Red', 'Gwion, in every shape'], [VIOLET, 'Violet', 'Caridwen, the power behind him'], [GOLD, 'Gold', 'the light of the new life']], controls: [{ label: 'Change shape!', primary: true, act: function (s) { s.change(); }, off: function (s) { return !!s.end; } }] },
    cave: { make: cave, key: [[GOLD, 'Gold', 'the sun, the gift the world needs'], [GREEN, 'Green', 'Uzume and the gods, who bring her back']], hint: 'Tap the gods in the crowd to make them laugh.', controls: [
      { label: 'Uzume dances', toggle: true, act: function (s, on) { s.dance = on; } }, { label: 'Hold up the mirror', act: function (s) { s.showMirror(); }, off: function (s) { return s.open < 0.5 || s.mOn; } }, { label: 'Stretch the rope', act: function (s) { s.stretch(); }, off: function (s) { return s.mirror < 0.95 || s.rOn; } }] },
    sound: { make: sound, key: [[BLUE, 'Blue', 'waking, the everyday world'], [VIOLET, 'Light violet', 'dream'], ['#7a5cd6', 'Deep violet', 'deep sleep'], [GOLD, 'Gold', 'the silence']], radio: 5, controls: [
      { label: 'Whole cycle', act: function (s) { s.pick(-1); } }, { label: 'A', act: function (s) { s.pick(0); } }, { label: 'U', act: function (s) { s.pick(1); } }, { label: 'M', act: function (s) { s.pick(2); } }, { label: 'Silence', act: function (s) { s.pick(3); } }, { label: 'Hum', toggle: true, act: function (s, on) { s.sound(on); } }] },
    magnet: { make: magnet, key: [[GOLD, 'Gold', 'stories that fit the pattern'], ['#777e94', 'Grey', 'stories that do something else']], controls: [{ label: 'Use the magnet', primary: true, act: function (s) { s.collect(false); } }, { label: 'Pick without looking', act: function (s) { s.collect(true); } }] }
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
    function frame(now) { raf = 0; if (!visible || !playing) return; var dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); /* clamp: a rAF timestamp can precede the performance.now() taken in wake(), and a negative dt made the sound cycle index negative */ last = now; sc.step(dt * speed); show(); raf = requestAnimationFrame(frame); }
    function wake() { if (visible && playing && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    def.controls.forEach(function (k, i) {
      var b = el('button', 'ivx-btn' + (k.primary ? ' primary' : '') + (k.toggle || (def.radio && i < def.radio) ? ' toggle' : ''), k.label); b.type = 'button'; btns.push(b); left.appendChild(b);
      b.addEventListener('click', function () { if (k.toggle) { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); k.act(sc, on); } else { if (def.radio && i < def.radio) radio(i); k.act(sc); } if (!playing) setPlay(true); show(); });
    });
    [play, again, sp].forEach(function (x) { right.appendChild(x); }); bar.appendChild(left); bar.appendChild(right); stage.appendChild(cv);
    var key = el('ul', 'ivx-key'); key.setAttribute('aria-label', 'What the colors mean'); def.key.forEach(function (k) { var li = el('li'), dot = el('i'); dot.style.background = k[0]; li.appendChild(dot); li.appendChild(el('b', null, k[1] + ':')); li.appendChild(document.createTextNode(' ' + k[2])); key.appendChild(li); });
    host.appendChild(stage); host.appendChild(key); host.appendChild(cap); host.appendChild(bar); if (def.hint) host.appendChild(el('p', 'ivx-hint', def.hint));
    play.addEventListener('click', function () { setPlay(!playing); }); again.addEventListener('click', function () { build(); setPlay(true); }); sp.addEventListener('change', function () { speed = +sp.value; });
    cv.addEventListener('click', function (e) { if (!sc.click) return; var b = cv.getBoundingClientRect(); sc.click((e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height); if (!playing) setPlay(true); show(); }); if (def.hint) cv.style.cursor = 'pointer';
    build(); setPlay(playing);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (!visible && sc.pause) sc.pause(); wake(); }, { rootMargin: '60px' }).observe(stage); else { visible = true; wake(); }
    window.addEventListener('resize', show);
    host.heroScene = { step: function (s) { for (var i = 0; i < s * 30; i++) sc.step(1 / 30); show(); }, press: function (i) { btns[i].click(); }, get: function () { return sc; } }; // for testing
  }
  document.querySelectorAll('.ivx[data-illus]').forEach(mount);
})();
