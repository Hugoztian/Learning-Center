/* Immune (Book #31) — 7 Interactive Dynamic Illustrations
   Zero dependencies, HiDPI Canvas + requestAnimationFrame, light & dark theme aware. */
(function(){
  'use strict';

  function isDark(){ return document.documentElement.dataset.theme === 'dark'; }
  function palette(){
    var d = isDark();
    return {
      bg: d ? '#0d1720' : '#f8fbfc',
      panel: d ? '#13222e' : '#ffffff',
      grid: d ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.09)',
      ink: d ? '#e6f1f8' : '#11222e',
      mut: d ? '#94a8b8' : '#526776',
      teal: d ? '#2dd4bf' : '#0d9488',
      blue: d ? '#60a5fa' : '#1d6fa5',
      red: d ? '#f87171' : '#dc2626',
      amber: d ? '#fbbf24' : '#d97706',
      green: d ? '#4ade80' : '#16a34a',
      purple: d ? '#c084fc' : '#7c3aed',
      pink: d ? '#f472b6' : '#db2777',
      skin: d ? '#3b2c26' : '#f1d3be',
      skinTop: d ? '#523b31' : '#e0b394',
      tissue: d ? '#18242e' : '#fdf2f0',
      vessel: d ? '#4c1d24' : '#f8c8ce',
      vesselWall: d ? '#9f3a47' : '#d97282'
    };
  }

  function setupCanvas(canvas, logicalW, logicalH){
    function resize(){
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
      var ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    return { w: logicalW, h: logicalH, resize: resize };
  }

  function canvasCoords(canvas, e, W, H){
    var r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H
    };
  }

  function roundRect(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }

  // Open parent <details class="chapter"> whenever a user jumps to #illus-*
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href^="#illus-"]');
    if(!a) return;
    var target = document.querySelector(a.getAttribute('href'));
    if(!target) return;
    var det = target.closest('details.chapter');
    if(det) det.open = true;
  });

  function openHashTarget(){
    if(!location.hash) return;
    var target = document.querySelector(location.hash);
    if(!target) return;
    var det = target.closest('details.chapter');
    if(det) det.open = true;
  }
  window.addEventListener('hashchange', openHashTarget);
  openHashTarget();

  // =========================================================================
  // 1. THE CUT — Bacteria, Macrophages, Neutrophils & Inflammation
  // =========================================================================
  function initCut(box){
    var canvas = box.querySelector('canvas');
    var W = 680, H = 300;
    setupCanvas(canvas, W, H);
    var ctx = canvas.getContext('2d');

    var btnAdd = box.querySelector('[data-action="add"]');
    var btnInflam = box.querySelector('[data-action="inflam"]');
    var btnReset = box.querySelector('[data-action="reset"]');
    var statBact = box.querySelector('[data-stat="bact"]');
    var statNeut = box.querySelector('[data-stat="neut"]');
    var statEaten = box.querySelector('[data-stat="eaten"]');
    var statMin = box.querySelector('[data-stat="min"]');

    var inflam = true;
    var bacteria = [];
    var macrophages = [];
    var neutrophils = [];
    var rbcs = [];
    var cytokines = [];
    var eaten = 0;
    var simMin = 0;
    var spawnTimer = 0;
    var divTimer = 0;

    function reset(){
      bacteria = [];
      neutrophils = [];
      cytokines = [];
      eaten = 0;
      simMin = 0;
      spawnTimer = 0;
      divTimer = 0;
      macrophages = [
        { x: 210, y: 130, vx: 12, vy: 5, r: 16, alert: 0 },
        { x: 455, y: 145, vx: -10, vy: 7, r: 16, alert: 0 },
        { x: 335, y: 170, vx: 8, vy: -8, r: 16, alert: 0 }
      ];
      rbcs = [];
      for(var i=0;i<14;i++){
        rbcs.push({ x: Math.random()*W, y: 242 + Math.random()*36, v: 48 + Math.random()*28 });
      }
      addBacteria(8, 340, 62);
      updateUI();
    }

    function addBacteria(n, cx, cy){
      for(var i=0;i<n;i++){
        if(bacteria.length >= 65) break;
        bacteria.push({
          x: cx + (Math.random()-0.5)*70,
          y: Math.max(58, Math.min(198, cy + (Math.random()-0.5)*36)),
          vx: (Math.random()-0.5)*26,
          vy: (Math.random()-0.5)*22
        });
      }
      updateUI();
    }

    function updateUI(){
      if(btnInflam){
        btnInflam.setAttribute('aria-pressed', String(inflam));
        btnInflam.textContent = 'Inflammation: ' + (inflam ? 'ON' : 'OFF');
      }
      if(statBact) statBact.textContent = String(bacteria.length);
      if(statNeut) statNeut.textContent = String(neutrophils.length);
      if(statEaten) statEaten.textContent = String(eaten);
      if(statMin) statMin.textContent = Math.floor(simMin) + ' min';
      box.dataset.state = 'bact:' + bacteria.length + ',inflam:' + inflam + ',neut:' + neutrophils.length;
    }

    canvas.addEventListener('click', function(e){
      var pt = canvasCoords(canvas, e, W, H);
      addBacteria(6, pt.x, Math.max(60, Math.min(180, pt.y)));
    });
    if(btnAdd) btnAdd.addEventListener('click', function(){ addBacteria(6, 340, 74); });
    if(btnInflam) btnInflam.addEventListener('click', function(){ inflam = !inflam; updateUI(); });
    if(btnReset) btnReset.addEventListener('click', reset);

    reset();
    var last = performance.now();
    function step(now){
      var dt = Math.min(0.05, (now - last)/1000);
      last = now;
      simMin += dt * 4;

      // Bacteria movement & division
      divTimer += dt;
      if(divTimer > 2.8 && bacteria.length > 0 && bacteria.length < 60){
        divTimer = 0;
        var parent = bacteria[Math.floor(Math.random()*bacteria.length)];
        bacteria.push({ x: parent.x + (Math.random()-0.5)*14, y: parent.y + (Math.random()-0.5)*14, vx: (Math.random()-0.5)*26, vy: (Math.random()-0.5)*22 });
      }
      for(var i=0;i<bacteria.length;i++){
        var b = bacteria[i];
        b.x += b.vx * dt; b.y += b.vy * dt;
        if(b.x < 24 || b.x > W-24) b.vx *= -1;
        if(b.y < 56 || b.y > 204) b.vy *= -1;
      }

      // Macrophages chase nearest bacterium
      for(var m=0;m<macrophages.length;m++){
        var mac = macrophages[m];
        var target = null, bestD = 9999;
        for(var j=0;j<bacteria.length;j++){
          var d = Math.hypot(bacteria[j].x - mac.x, bacteria[j].y - mac.y);
          if(d < bestD){ bestD = d; target = j; }
        }
        if(target !== null){
          var tb = bacteria[target];
          var ang = Math.atan2(tb.y - mac.y, tb.x - mac.x);
          mac.x += Math.cos(ang) * 34 * dt;
          mac.y += Math.sin(ang) * 34 * dt;
          mac.alert = Math.min(1, mac.alert + dt*2);
          if(inflam && Math.random() < dt * 2.5){
            cytokines.push({ x: mac.x, y: mac.y, r: 6, maxR: 52, a: 0.7 });
          }
          if(bestD < mac.r + 5){
            bacteria.splice(target, 1);
            eaten++;
          }
        } else {
          mac.alert = Math.max(0, mac.alert - dt);
        }
      }

      // Spawn neutrophils from vessel when inflammation is ON and bacteria exist
      spawnTimer += dt;
      if(inflam && bacteria.length > 0 && neutrophils.length < 14 && spawnTimer > 0.75){
        spawnTimer = 0;
        neutrophils.push({
          x: 240 + Math.random()*200,
          y: 238,
          r: 9,
          life: 14
        });
      }
      for(var n=neutrophils.length-1;n>=0;n--){
        var nu = neutrophils[n];
        nu.life -= dt;
        var tgt = null, bd = 9999;
        for(var j2=0;j2<bacteria.length;j2++){
          var d2 = Math.hypot(bacteria[j2].x - nu.x, bacteria[j2].y - nu.y);
          if(d2 < bd){ bd = d2; tgt = j2; }
        }
        if(tgt !== null){
          var tb2 = bacteria[tgt];
          var a2 = Math.atan2(tb2.y - nu.y, tb2.x - nu.x);
          var spd = inflam ? 76 : 24;
          nu.x += Math.cos(a2) * spd * dt;
          nu.y += Math.sin(a2) * spd * dt;
          if(bd < nu.r + 5){
            bacteria.splice(tgt, 1);
            eaten++;
            nu.life -= 3.5;
          }
        } else {
          nu.y += 12 * dt;
        }
        if(nu.life <= 0) neutrophils.splice(n, 1);
      }

      for(var c=cytokines.length-1;c>=0;c--){
        cytokines[c].r += 48 * dt;
        cytokines[c].a -= dt * 0.75;
        if(cytokines[c].a <= 0) cytokines.splice(c, 1);
      }

      for(var r=0;r<rbcs.length;r++){
        rbcs[r].x += rbcs[r].v * dt;
        if(rbcs[r].x > W + 16) rbcs[r].x = -16;
      }

      // Draw
      var P = palette();
      ctx.fillStyle = P.tissue;
      ctx.fillRect(0, 0, W, H);

      // Inflammation tissue glow
      if(inflam && bacteria.length > 0){
        var grd = ctx.createRadialGradient(340, 120, 15, 340, 120, 210);
        grd.addColorStop(0, 'rgba(239,68,68,0.18)');
        grd.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 44, W, 175);
      }

      // Skin layer with cut in centre
      ctx.fillStyle = P.skin;
      ctx.fillRect(0, 0, 290, 48);
      ctx.fillRect(390, 0, W-390, 48);
      ctx.fillStyle = P.skinTop;
      ctx.fillRect(0, 0, 290, 14);
      ctx.fillRect(390, 0, W-390, 14);

      // Wound opening cue
      ctx.fillStyle = P.red;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(290, 0); ctx.lineTo(390, 0); ctx.lineTo(372, 54); ctx.lineTo(308, 54); ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = P.ink;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CUT (tap to add bacteria)', 340, 26);

      // Blood vessel (dilates slightly when inflammation ON)
      var vTop = inflam && bacteria.length > 0 ? 216 : 228;
      ctx.fillStyle = P.vessel;
      ctx.fillRect(0, vTop, W, H - vTop);
      ctx.strokeStyle = P.vesselWall;
      ctx.lineWidth = 3;
      ctx.setLineDash(inflam && bacteria.length > 0 ? [12, 8] : []);
      ctx.beginPath(); ctx.moveTo(0, vTop); ctx.lineTo(W, vTop); ctx.stroke();
      ctx.setLineDash([]);

      // RBCs
      ctx.fillStyle = 'rgba(220,38,38,0.45)';
      for(var r2=0;r2<rbcs.length;r2++){
        ctx.beginPath();
        ctx.ellipse(rbcs[r2].x, rbcs[r2].y, 9, 5, 0, 0, Math.PI*2);
        ctx.fill();
      }

      // Cytokine alarm rings
      for(var c2=0;c2<cytokines.length;c2++){
        ctx.strokeStyle = 'rgba(245,158,11,' + Math.max(0, cytokines[c2].a) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cytokines[c2].x, cytokines[c2].y, cytokines[c2].r, 0, Math.PI*2);
        ctx.stroke();
      }

      // Bacteria (green rods)
      for(var b2=0;b2<bacteria.length;b2++){
        ctx.fillStyle = P.green;
        ctx.beginPath();
        ctx.ellipse(bacteria[b2].x, bacteria[b2].y, 6, 3.2, b2*0.7, 0, Math.PI*2);
        ctx.fill();
      }

      // Macrophages
      for(var m2=0;m2<macrophages.length;m2++){
        var mc = macrophages[m2];
        ctx.fillStyle = P.blue;
        ctx.beginPath();
        ctx.arc(mc.x, mc.y, mc.r, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 9px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MΦ', mc.x, mc.y + 3);
      }

      // Neutrophils
      for(var n2=0;n2<neutrophils.length;n2++){
        var nt = neutrophils[n2];
        ctx.fillStyle = P.amber;
        ctx.beginPath();
        ctx.arc(nt.x, nt.y, nt.r, 0, Math.PI*2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Labels
      ctx.fillStyle = P.mut;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Skin barrier', 12, 32);
      ctx.fillText('Tissue (resident macrophages)', 12, 70);
      ctx.fillText('Blood vessel' + (inflam && bacteria.length > 0 ? ' — dilated, neutrophils squeezing out' : ' — closed'), 12, H - 10);

      updateUI();
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // =========================================================================
  // 2. THE COMPLEMENT CASCADE
  // =========================================================================
  function initComplement(box){
    var canvas = box.querySelector('canvas');
    var W = 680, H = 280;
    setupCanvas(canvas, W, H);
    var ctx = canvas.getContext('2d');

    var btnStart = box.querySelector('[data-action="start"]');
    var btnLabels = box.querySelector('[data-action="labels"]');
    var btnReset = box.querySelector('[data-action="reset"]');
    var statStage = box.querySelector('[data-stat="stage"]');
    var statTags = box.querySelector('[data-stat="tags"]');

    var showLabels = true;
    var running = false;
    var t = 0;
    var tags = [];
    var c3a = [];
    var macX = 95, macY = 145;
    var bactX = 365, bactY = 145, bactR = 46;
    var engulfed = false;

    function reset(){
      running = false;
      t = 0;
      tags = [];
      c3a = [];
      macX = 95; macY = 145;
      engulfed = false;
      updateUI();
    }

    function updateUI(){
      var stage = !running ? 'Idle (proteins dormant)'
        : t < 2.2 ? '1. C3 splitting into C3a + C3b'
        : t < 4.5 ? '2. C3b tagging bacterium & C3a sounding alarm'
        : t < 6.8 ? '3. Membrane Attack Complex punching pores'
        : '4. Macrophage grabbing tagged bacterium';
      if(statStage) statStage.textContent = stage;
      if(statTags) statTags.textContent = String(tags.length);
      if(btnLabels){
        btnLabels.setAttribute('aria-pressed', String(showLabels));
        btnLabels.textContent = 'Labels (C3a/C3b): ' + (showLabels ? 'ON' : 'OFF');
      }
      box.dataset.state = 'running:' + running + ',tags:' + tags.length + ',labels:' + showLabels;
    }

    if(btnStart) btnStart.addEventListener('click', function(){
      if(!running || t > 9){ reset(); running = true; updateUI(); }
    });
    if(btnLabels) btnLabels.addEventListener('click', function(){ showLabels = !showLabels; updateUI(); });
    if(btnReset) btnReset.addEventListener('click', reset);

    reset();
    var last = performance.now();
    function step(now){
      var dt = Math.min(0.05, (now - last)/1000);
      last = now;
      if(running){
        t += dt;
        if(t > 0.6 && tags.length < 10 && Math.random() < dt * 4.5){
          var ang = (tags.length / 10) * Math.PI * 2;
          tags.push({ ang: ang });
          c3a.push({ x: bactX + Math.cos(ang)*55, y: bactY + Math.sin(ang)*55, vx: Math.cos(ang)*28, vy: Math.sin(ang)*28 });
        }
        for(var i=0;i<c3a.length;i++){
          c3a[i].x += c3a[i].vx * dt;
          c3a[i].y += c3a[i].vy * dt;
        }
        if(t > 5.8){
          macX += (bactX - 42 - macX) * dt * 2.2;
          if(Math.abs(macX - (bactX - 42)) < 6) engulfed = true;
        }
        updateUI();
      }

      var P = palette();
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, W, H);

      // Dormant complement proteins floating in background
      ctx.fillStyle = P.teal;
      ctx.globalAlpha = 0.35;
      for(var k=0;k<18;k++){
        var px = ((k*79 + now*0.015*(k%2?1:-1)) % W + W) % W;
        var py = 30 + ((k*53) % (H-60));
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Bacterium
      ctx.save();
      ctx.translate(bactX, bactY);
      ctx.fillStyle = engulfed ? 'rgba(22,163,74,0.45)' : P.green;
      ctx.beginPath();
      ctx.ellipse(0, 0, bactR + 12, bactR - 6, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = isDark() ? '#86efac' : '#14532d';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // C3b tags docked on bacterium
      for(var j=0;j<tags.length;j++){
        var a = tags[j].ang;
        var tx = Math.cos(a)*(bactR + 12);
        var ty = Math.sin(a)*(bactR - 6);
        ctx.fillStyle = P.teal;
        ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI*2); ctx.fill();
        if(showLabels && j === 0){
          ctx.fillStyle = P.ink;
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          ctx.fillText('C3b (tag)', tx + 10, ty - 6);
        }
      }

      // Membrane Attack Complex pore (stage 3+)
      if(running && t >= 4.2){
        var poreP = Math.min(1, (t - 4.2)/1.2);
        ctx.strokeStyle = P.red;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(16, -8, 12 * poreP, 0, Math.PI*2);
        ctx.stroke();
        ctx.fillStyle = P.bg;
        ctx.beginPath();
        ctx.arc(16, -8, 7 * poreP, 0, Math.PI*2);
        ctx.fill();
        if(showLabels){
          ctx.fillStyle = P.red;
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          ctx.fillText('MAC pore', 32, -16);
        }
      }
      ctx.restore();

      // C3a alarm fragments radiating outward
      for(var u=0;u<c3a.length;u++){
        ctx.fillStyle = P.amber;
        ctx.beginPath(); ctx.arc(c3a[u].x, c3a[u].y, 4.5, 0, Math.PI*2); ctx.fill();
        if(showLabels && u === 1){
          ctx.fillStyle = P.amber;
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          ctx.fillText('C3a (alarm)', c3a[u].x + 8, c3a[u].y);
        }
      }

      // Macrophage
      ctx.fillStyle = P.blue;
      ctx.beginPath();
      ctx.arc(macX, macY, 32, 0.35, Math.PI*2 - 0.35);
      ctx.lineTo(macX + 10, macY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Macrophage', macX - 4, macY + 4);
      ctx.textAlign = 'left';

      if(showLabels){
        ctx.fillStyle = P.mut;
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText('Bacterium', bactX - 28, bactY + bactR + 18);
      }

      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // =========================================================================
  // 3. THE RECEPTOR LIBRARY & THE THYMUS
  // =========================================================================
  function initLibrary(box){
    var canvas = box.querySelector('canvas');
    var W = 680, H = 290;
    setupCanvas(canvas, W, H);
    var ctx = canvas.getContext('2d');

    var btnMake = box.querySelector('[data-action="make"]');
    var btnDc = box.querySelector('[data-action="dc"]');
    var btnReset = box.querySelector('[data-action="reset"]');
    var statMade = box.querySelector('[data-stat="made"]');
    var statSurv = box.querySelector('[data-stat="surv"]');
    var statClones = box.querySelector('[data-stat="clones"]');

    var cells = [];
    var dc = null;
    var clones = [];
    var totalMade = 0;
    var totalSurv = 0;
    var colors = ['#0d9488','#2563eb','#d97706','#7c3aed','#db2777','#16a34a'];

    function reset(){
      cells = [];
      dc = null;
      clones = [];
      totalMade = 0;
      totalSurv = 0;
      updateUI();
    }

    function make50(){
      var batchSurv = 0;
      for(var i=0;i<50;i++){
        totalMade++;
        var passMhc = Math.random() < 0.16;
        var passSelf = passMhc && (Math.random() < 0.14 || (i === 49 && batchSurv === 0));
        if(passSelf){ batchSurv++; totalSurv++; }
        cells.push({
          x: 24 + Math.random()*30,
          y: 48 + Math.random()*(H - 86),
          vx: 72 + Math.random()*36,
          vy: (Math.random()-0.5)*16,
          passMhc: passMhc,
          passSelf: passSelf,
          color: passSelf ? '#0d9488' : colors[i % colors.length],
          dead: false,
          alpha: 1,
          inNode: false
        });
      }
      updateUI();
    }

    function dropDC(){
      if(totalSurv === 0) make50();
      dc = { x: 465, y: 145, color: '#0d9488', matched: false, pulse: 0 };
      updateUI();
    }

    function updateUI(){
      if(statMade) statMade.textContent = String(totalMade);
      if(statSurv) statSurv.textContent = String(totalSurv) + (totalMade ? ' (' + Math.round((totalSurv/totalMade)*100) + '%)' : '');
      if(statClones) statClones.textContent = String(clones.length);
      box.dataset.state = 'made:' + totalMade + ',surv:' + totalSurv + ',clones:' + clones.length;
    }

    if(btnMake) btnMake.addEventListener('click', make50);
    if(btnDc) btnDc.addEventListener('click', dropDC);
    if(btnReset) btnReset.addEventListener('click', reset);

    reset();
    var last = performance.now();
    function step(now){
      var dt = Math.min(0.05, (now - last)/1000);
      last = now;

      for(var i=cells.length-1;i>=0;i--){
        var c = cells[i];
        if(c.dead){
          c.alpha -= dt * 1.4;
          if(c.alpha <= 0) cells.splice(i, 1);
          continue;
        }
        if(!c.inNode){
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          if(c.y < 42 || c.y > H-26) c.vy *= -1;
          if(c.x > 165 && !c.passMhc){ c.dead = true; }
          else if(c.x > 315 && !c.passSelf){ c.dead = true; }
          else if(c.x > 410){
            c.inNode = true;
            c.vx = (Math.random()-0.5)*34;
            c.vy = (Math.random()-0.5)*34;
          }
        } else {
          if(dc && !dc.matched){
            var ang = Math.atan2(dc.y - c.y, dc.x - c.x);
            c.x += Math.cos(ang)*65*dt;
            c.y += Math.sin(ang)*65*dt;
            if(Math.hypot(dc.x - c.x, dc.y - c.y) < 20){
              dc.matched = true;
              for(var k=0;k<18;k++){
                clones.push({
                  x: c.x, y: c.y,
                  tx: 430 + Math.random()*220,
                  ty: 55 + Math.random()*(H - 95)
                });
              }
              updateUI();
            }
          } else {
            c.x += c.vx * dt; c.y += c.vy * dt;
            if(c.x < 405 || c.x > W-20) c.vx *= -1;
            if(c.y < 45 || c.y > H-24) c.vy *= -1;
          }
        }
      }

      for(var k2=0;k2<clones.length;k2++){
        clones[k2].x += (clones[k2].tx - clones[k2].x) * dt * 2.5;
        clones[k2].y += (clones[k2].ty - clones[k2].y) * dt * 2.5;
      }

      var P = palette();
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, W, H);

      // Chamber backgrounds
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1.5;
      roundRect(ctx, 10, 12, 370, H-24, 12); ctx.stroke();
      roundRect(ctx, 392, 12, W-402, H-24, 12); ctx.stroke();

      // Test gates inside Thymus
      ctx.strokeStyle = P.amber;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(165, 36); ctx.lineTo(165, H-20); ctx.stroke();
      ctx.strokeStyle = P.red;
      ctx.beginPath(); ctx.moveTo(315, 36); ctx.lineTo(315, H-20); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = P.mut;
      ctx.font = '700 11px Inter, system-ui, sans-serif';
      ctx.fillText('THYMUS ("Killer University")', 20, 29);
      ctx.fillText('LYMPH NODE (Survivors patrol)', 404, 29);
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.fillStyle = P.amber;
      ctx.fillText('Test 1: Read MHC?', 115, H-18);
      ctx.fillStyle = P.red;
      ctx.fillText('Test 2: Bind self?', 265, H-18);

      // Dendritic cell
      if(dc){
        dc.pulse += dt * 4;
        ctx.strokeStyle = P.purple;
        ctx.lineWidth = 2.5;
        for(var arm=0;arm<7;arm++){
          var a = arm * (Math.PI*2/7) + Math.sin(dc.pulse)*0.08;
          ctx.beginPath();
          ctx.moveTo(dc.x, dc.y);
          ctx.lineTo(dc.x + Math.cos(a)*26, dc.y + Math.sin(a)*26);
          ctx.stroke();
        }
        ctx.fillStyle = P.purple;
        ctx.beginPath(); ctx.arc(dc.x, dc.y, 13, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 9px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('DC', dc.x, dc.y + 3);
        ctx.textAlign = 'left';
      }

      // Clones
      for(var k3=0;k3<clones.length;k3++){
        ctx.fillStyle = P.teal;
        ctx.beginPath(); ctx.arc(clones[k3].x, clones[k3].y, 7, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
      }

      // T cells
      for(var i2=0;i2<cells.length;i2++){
        var tc = cells[i2];
        ctx.globalAlpha = Math.max(0, tc.alpha);
        ctx.fillStyle = tc.dead ? P.red : tc.color;
        ctx.beginPath(); ctx.arc(tc.x, tc.y, tc.inNode ? 8 : 5.5, 0, Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // =========================================================================
  // 4. WHAT ANTIBODIES DO — Neutralise, Tag, Clump, Complement
  // =========================================================================
  function initAntibody(box){
    var canvas = box.querySelector('canvas');
    var W = 680, H = 280;
    setupCanvas(canvas, W, H);
    var ctx = canvas.getContext('2d');

    var modeBtns = box.querySelectorAll('[data-mode]');
    var btnReplay = box.querySelector('[data-action="replay"]');
    var statDesc = box.querySelector('[data-stat="desc"]');

    var mode = 'neutralise';
    var t = 0;

    var DESCRIPTIONS = {
      neutralise: 'Neutralise: Y-shaped antibodies coat viral spikes so viruses bounce off your cells instead of docking.',
      tag: 'Tag (Opsonise): Antibodies stick to a bacterium with stems facing out so a macrophage grabs and eats it fast.',
      clump: 'Clump (Agglutinate): Two-armed antibodies tie multiple bacteria together into one slow target.',
      complement: 'Complement: Bound antibodies trigger the complement cascade right on the bacterium, punching MAC pores.'
    };

    function setMode(m){
      mode = m;
      t = 0;
      modeBtns.forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.mode === m)); });
      if(statDesc) statDesc.textContent = DESCRIPTIONS[m];
      box.dataset.state = 'mode:' + m;
    }

    modeBtns.forEach(function(b){ b.addEventListener('click', function(){ setMode(b.dataset.mode); }); });
    if(btnReplay) btnReplay.addEventListener('click', function(){ t = 0; });
    setMode('neutralise');

    function drawY(x, y, ang, color){
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 8); ctx.lineTo(0, 0);
      ctx.lineTo(-6, -7);
      ctx.moveTo(0, 0); ctx.lineTo(6, -7);
      ctx.stroke();
      ctx.restore();
    }

    var last = performance.now();
    function step(now){
      var dt = Math.min(0.05, (now - last)/1000);
      last = now;
      t += dt;
      var p = Math.min(1, t / 2.2);
      var P = palette();
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, W, H);

      if(mode === 'neutralise'){
        // Host cells at bottom
        for(var i=0;i<5;i++){
          ctx.fillStyle = P.blue;
          ctx.globalAlpha = 0.25;
          roundRect(ctx, 40 + i*124, 215, 110, 48, 12);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = P.blue;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        // Viruses coated with Y antibodies bouncing harmlessly
        for(var v=0;v<3;v++){
          var vx = 160 + v*180;
          var vy = 95 + Math.sin(t*2.4 + v)*26;
          ctx.fillStyle = P.red;
          ctx.beginPath(); ctx.arc(vx, vy, 20, 0, Math.PI*2); ctx.fill();
          for(var a=0;a<6;a++){
            var ang = a * Math.PI/3 + t*0.3;
            var dist = 48 - p*22;
            drawY(vx + Math.cos(ang)*dist, vy + Math.sin(ang)*dist, ang + Math.PI/2, P.teal);
          }
        }
        ctx.fillStyle = P.mut;
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText('Coated viruses cannot dock with airway cells below', 20, 24);
      } else if(mode === 'tag'){
        var bx = 430, by = 140;
        ctx.fillStyle = P.green;
        ctx.beginPath(); ctx.ellipse(bx, by, 44, 30, 0, 0, Math.PI*2); ctx.fill();
        for(var a2=0;a2<8;a2++){
          var ang2 = a2 * Math.PI/4;
          var d2 = 76 - p*34;
          drawY(bx + Math.cos(ang2)*d2, by + Math.sin(ang2)*d2, ang2 + Math.PI/2, P.teal);
        }
        var mx = 110 + Math.max(0, Math.min(1, (t - 0.8)/2.2)) * 225;
        ctx.fillStyle = P.blue;
        ctx.beginPath(); ctx.arc(mx, by, 34, 0.35, Math.PI*2-0.35); ctx.lineTo(mx+10, by); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '700 10px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Macrophage', mx-4, by+4); ctx.textAlign = 'left';
      } else if(mode === 'clump'){
        var cx = 340, cy = 142;
        var spread = 130 - p * 82;
        var pts = [
          { x: cx - spread, y: cy - spread*0.35 },
          { x: cx + spread, y: cy - spread*0.3 },
          { x: cx - spread*0.6, y: cy + spread*0.5 },
          { x: cx + spread*0.65, y: cy + spread*0.48 }
        ];
        // Bridges
        if(p > 0.35){
          drawY((pts[0].x+pts[1].x)/2, (pts[0].y+pts[1].y)/2, 0, P.teal);
          drawY((pts[0].x+pts[2].x)/2, (pts[0].y+pts[2].y)/2, Math.PI/2, P.teal);
          drawY((pts[1].x+pts[3].x)/2, (pts[1].y+pts[3].y)/2, Math.PI/2, P.teal);
          drawY((pts[2].x+pts[3].x)/2, (pts[2].y+pts[3].y)/2, Math.PI, P.teal);
        }
        pts.forEach(function(pt){
          ctx.fillStyle = P.green;
          ctx.beginPath(); ctx.ellipse(pt.x, pt.y, 26, 17, 0.2, 0, Math.PI*2); ctx.fill();
        });
        ctx.fillStyle = P.mut; ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText('Antibodies tie bacteria into one immobile clump', 20, 24);
      } else {
        var bx2 = 340, by2 = 145;
        ctx.fillStyle = P.green;
        ctx.beginPath(); ctx.ellipse(bx2, by2, 54, 36, 0, 0, Math.PI*2); ctx.fill();
        for(var a3=0;a3<6;a3++){
          var ang3 = a3 * Math.PI/3;
          drawY(bx2 + Math.cos(ang3)*52, by2 + Math.sin(ang3)*38, ang3 + Math.PI/2, P.teal);
        }
        if(t > 0.9){
          var pr = Math.min(1, (t - 0.9)/1.2);
          ctx.strokeStyle = P.red; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(bx2, by2, 14*pr, 0, Math.PI*2); ctx.stroke();
          ctx.fillStyle = P.bg; ctx.beginPath(); ctx.arc(bx2, by2, 8*pr, 0, Math.PI*2); ctx.fill();
        }
        ctx.fillStyle = P.mut; ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText('Antibodies anchor complement right on the target membrane', 20, 24);
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // =========================================================================
  // 5. FLU IN THE AIRWAY — Interferons, Killer T Cells & NK Cells
  // =========================================================================
  function initVirus(box){
    var canvas = box.querySelector('canvas');
    var W = 680, H = 290;
    setupCanvas(canvas, W, H);
    var ctx = canvas.getContext('2d');

    var btnInfect = box.querySelector('[data-action="infect"]');
    var btnIfn = box.querySelector('[data-action="ifn"]');
    var btnKt = box.querySelector('[data-action="kt"]');
    var btnNk = box.querySelector('[data-action="nk"]');
    var btnReset = box.querySelector('[data-action="reset"]');
    var statInf = box.querySelector('[data-stat="inf"]');
    var statPeak = box.querySelector('[data-stat="peak"]');
    var statCleared = box.querySelector('[data-stat="cleared"]');

    var COLS = 10, ROWS = 5;
    var cells = [];
    var ifnOn = false, ktOn = false, nkOn = false;
    var peak = 0, cleared = 0, tick = 0;

    function reset(){
      cells = [];
      for(var r=0;r<ROWS;r++){
        for(var c=0;c<COLS;c++){
          cells.push({ r: r, c: c, state: 'healthy', age: 0, hiddenMhc: false });
        }
      }
      peak = 0; cleared = 0; tick = 0;
      updateUI();
    }

    function infectOne(){
      var idx = Math.floor(ROWS/2)*COLS + Math.floor(COLS/2);
      if(cells[idx].state === 'healthy' || cells[idx].state === 'alert'){
        cells[idx].state = 'infected';
        cells[idx].age = 0;
        cells[idx].hiddenMhc = Math.random() < 0.3;
      } else {
        var h = cells.filter(function(x){ return x.state === 'healthy' || x.state === 'alert'; });
        if(h.length){
          var pick = h[Math.floor(Math.random()*h.length)];
          pick.state = 'infected'; pick.age = 0; pick.hiddenMhc = Math.random() < 0.3;
        }
      }
      updateUI();
    }

    function updateUI(){
      var inf = cells.filter(function(x){ return x.state === 'infected'; }).length;
      if(inf > peak) peak = inf;
      if(btnIfn){ btnIfn.setAttribute('aria-pressed', String(ifnOn)); btnIfn.textContent = 'Interferon: ' + (ifnOn ? 'ON' : 'OFF'); }
      if(btnKt){ btnKt.setAttribute('aria-pressed', String(ktOn)); btnKt.textContent = 'Killer T cells: ' + (ktOn ? 'ON' : 'OFF'); }
      if(btnNk){ btnNk.setAttribute('aria-pressed', String(nkOn)); btnNk.textContent = 'NK cells: ' + (nkOn ? 'ON' : 'OFF'); }
      if(statInf) statInf.textContent = String(inf);
      if(statPeak) statPeak.textContent = String(peak) + ' / ' + (COLS*ROWS);
      if(statCleared) statCleared.textContent = String(cleared);
      box.dataset.state = 'inf:' + inf + ',peak:' + peak + ',ifn:' + ifnOn + ',kt:' + ktOn + ',nk:' + nkOn;
    }

    if(btnInfect) btnInfect.addEventListener('click', infectOne);
    if(btnIfn) btnIfn.addEventListener('click', function(){ ifnOn = !ifnOn; updateUI(); });
    if(btnKt) btnKt.addEventListener('click', function(){ ktOn = !ktOn; updateUI(); });
    if(btnNk) btnNk.addEventListener('click', function(){ nkOn = !nkOn; updateUI(); });
    if(btnReset) btnReset.addEventListener('click', reset);

    reset();
    var last = performance.now();
    function step(now){
      var dt = Math.min(0.05, (now - last)/1000);
      last = now;
      tick += dt;
      if(tick >= 0.55){
        tick = 0;
        var toInfect = [];
        var toAlert = [];
        for(var i=0;i<cells.length;i++){
          var cl = cells[i];
          if(cl.state === 'infected'){
            cl.age++;
            var neigh = [
              {r:cl.r-1,c:cl.c},{r:cl.r+1,c:cl.c},{r:cl.r,c:cl.c-1},{r:cl.r,c:cl.c+1}
            ];
            neigh.forEach(function(nb){
              if(nb.r>=0 && nb.r<ROWS && nb.c>=0 && nb.c<COLS){
                var ni = nb.r*COLS + nb.c;
                var nc = cells[ni];
                if(ifnOn && nc.state === 'healthy' && Math.random() < 0.55) toAlert.push(ni);
                var spreadChance = nc.state === 'alert' ? 0.14 : 0.52;
                if((nc.state === 'healthy' || nc.state === 'alert') && Math.random() < spreadChance){
                  toInfect.push(ni);
                }
              }
            });
            // Killer T clears visible-MHC infected cells; NK clears hidden-MHC infected cells
            if(ktOn && !cl.hiddenMhc && cl.age >= 2 && Math.random() < 0.55){
              cl.state = 'cleared'; cleared++;
            } else if(nkOn && cl.hiddenMhc && cl.age >= 2 && Math.random() < 0.65){
              cl.state = 'cleared'; cleared++;
            }
          }
        }
        toAlert.forEach(function(idx){ if(cells[idx].state === 'healthy') cells[idx].state = 'alert'; });
        toInfect.forEach(function(idx){
          if(cells[idx].state === 'healthy' || cells[idx].state === 'alert'){
            cells[idx].state = 'infected'; cells[idx].age = 0; cells[idx].hiddenMhc = Math.random() < 0.3;
          }
        });
        updateUI();
      }

      var P = palette();
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, W, H);

      var padX = 24, padY = 36, gap = 8;
      var cw = (W - padX*2 - gap*(COLS-1)) / COLS;
      var ch = (H - padY - 24 - gap*(ROWS-1)) / ROWS;

      for(var i2=0;i2<cells.length;i2++){
        var ce = cells[i2];
        var x = padX + ce.c*(cw + gap);
        var y = padY + ce.r*(ch + gap);
        ctx.fillStyle = ce.state === 'healthy' ? (isDark() ? '#1e3a4c' : '#d8eef7')
          : ce.state === 'alert' ? P.blue
          : ce.state === 'infected' ? (ce.hiddenMhc ? P.purple : P.red)
          : (isDark() ? '#1a3329' : '#dcfce7');
        roundRect(ctx, x, y, cw, ch, 8);
        ctx.fill();
        if(ce.state === 'infected'){
          ctx.fillStyle = '#fff';
          ctx.font = '700 9px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ce.hiddenMhc ? 'NO MHC' : 'FLU', x + cw/2, y + ch/2 + 3);
        }
      }
      ctx.textAlign = 'left';

      // Legend
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      var leg = [
        {c: isDark() ? '#1e3a4c' : '#d8eef7', t:'Healthy'},
        {c: P.blue, t:'Interferon alert'},
        {c: P.red, t:'Infected (MHC I)'},
        {c: P.purple, t:'Infected (hidden MHC)'},
        {c: isDark() ? '#1a3329' : '#dcfce7', t:'Cleared'}
      ];
      var lx = 24;
      leg.forEach(function(item){
        ctx.fillStyle = item.c;
        ctx.fillRect(lx, 12, 11, 11);
        ctx.fillStyle = P.mut;
        ctx.fillText(item.t, lx + 16, 21);
        lx += ctx.measureText(item.t).width + 32;
      });

      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // =========================================================================
  // 6. FIRST VS. SECOND EXPOSURE — Animated Antibody Response Chart
  // =========================================================================
  function initMemory(box){
    var canvas = box.querySelector('canvas');
    var W = 680, H = 280;
    setupCanvas(canvas, W, H);
    var ctx = canvas.getContext('2d');

    var btnFirst = box.querySelector('[data-action="first"]');
    var btnSecond = box.querySelector('[data-action="second"]');
    var btnReset = box.querySelector('[data-action="reset"]');
    var statLag = box.querySelector('[data-stat="lag"]');
    var statPeak = box.querySelector('[data-stat="peak"]');

    var p1 = 0, run1 = false;
    var p2 = 0, run2 = false;

    function reset(){
      p1 = 0; run1 = false;
      p2 = 0; run2 = false;
      updateUI();
    }

    function updateUI(){
      var lagTxt = (!run1 && !run2) ? 'Press a button to run'
        : (run1 && run2) ? 'First: ~6 days  vs.  Second: ~1–2 days'
        : run1 ? 'First exposure: ~6 day lag'
        : 'Second exposure: ~1–2 day lag';
      var pkTxt = (run1 && run2) ? 'Second peak is ~5× higher'
        : run2 ? 'Memory peak (~5× higher)'
        : run1 ? 'Primary peak (baseline 1×)'
        : '—';
      if(statLag) statLag.textContent = lagTxt;
      if(statPeak) statPeak.textContent = pkTxt;
      box.dataset.state = 'first:' + run1 + ',second:' + run2;
    }

    if(btnFirst) btnFirst.addEventListener('click', function(){ run1 = true; p1 = 0; updateUI(); });
    if(btnSecond) btnSecond.addEventListener('click', function(){ run2 = true; p2 = 0; updateUI(); });
    if(btnReset) btnReset.addEventListener('click', reset);

    // Gaussian-like asymmetric curves over day d in [0, 28]
    function yFirst(d){
      if(d < 5) return 0;
      var x = d - 5;
      return 24 * Math.pow(x/8, 2.2) * Math.exp(2.2*(1 - x/8));
    }
    function ySecond(d){
      if(d < 1) return 4;
      var x = d - 1;
      return 4 + 92 * Math.pow(x/5.5, 1.6) * Math.exp(1.6*(1 - x/5.5));
    }

    reset();
    var last = performance.now();
    function step(now){
      var dt = Math.min(0.05, (now - last)/1000);
      last = now;
      if(run1 && p1 < 1) p1 = Math.min(1, p1 + dt * 0.45);
      if(run2 && p2 < 1) p2 = Math.min(1, p2 + dt * 0.45);

      var P = palette();
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, W, H);

      var mL = 56, mR = 24, mT = 28, mB = 40;
      var pw = W - mL - mR, ph = H - mT - mB;
      function X(day){ return mL + (day/28)*pw; }
      function Y(val){ return mT + ph - (val/105)*ph; }

      // Grid lines
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      for(var g=0;g<=4;g++){
        var gy = mT + (g/4)*ph;
        ctx.beginPath(); ctx.moveTo(mL, gy); ctx.lineTo(W-mR, gy); ctx.stroke();
      }

      // Protective threshold band
      ctx.strokeStyle = P.teal;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(mL, Y(20)); ctx.lineTo(W-mR, Y(20)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = P.teal;
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.fillText('Protective level', W - mR - 86, Y(20) - 5);

      // Axes
      ctx.strokeStyle = P.mut;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mL, mT); ctx.lineTo(mL, H-mB); ctx.lineTo(W-mR, H-mB); ctx.stroke();

      ctx.fillStyle = P.mut;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      [0, 7, 14, 21, 28].forEach(function(d){
        ctx.fillText('Day ' + d, X(d), H - 18);
      });
      ctx.save();
      ctx.translate(18, mT + ph/2);
      ctx.rotate(-Math.PI/2);
      ctx.fillText('Antibody level', 0, 0);
      ctx.restore();
      ctx.textAlign = 'left';

      function drawCurve(fn, prog, color, label){
        if(prog <= 0) return;
        var maxD = prog * 28;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for(var d=0; d<=maxD; d+=0.25){
          var px = X(d), py = Y(fn(d));
          if(d===0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        var ex = X(maxD), ey = Y(fn(maxD));
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(ex, ey, 4.5, 0, Math.PI*2); ctx.fill();
        if(prog > 0.35){
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          ctx.fillText(label, Math.min(W-165, X(maxD*0.52)), Y(fn(maxD*0.52)) - 10);
        }
      }

      if(run1) drawCurve(yFirst, p1, P.amber, 'First exposure');
      if(run2) drawCurve(ySecond, p2, P.teal, 'Second exposure (memory)');

      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // =========================================================================
  // 7. ALLERGY — Loading and Firing the Mast Cell
  // =========================================================================
  function initAllergy(box){
    var canvas = box.querySelector('canvas');
    var W = 680, H = 290;
    setupCanvas(canvas, W, H);
    var ctx = canvas.getContext('2d');

    var btnFirst = box.querySelector('[data-action="first"]');
    var btnSecond = box.querySelector('[data-action="second"]');
    var btnReset = box.querySelector('[data-action="reset"]');
    var statStage = box.querySelector('[data-stat="stage"]');
    var statHist = box.querySelector('[data-stat="hist"]');

    var stage = 0; // 0 idle, 1 sensitised, 2 firing
    var t = 0;
    var granules = [];
    var pollen = [];

    function reset(){
      stage = 0; t = 0; pollen = [];
      granules = [];
      for(var i=0;i<18;i++){
        var a = Math.random()*Math.PI*2;
        var rad = 10 + Math.random()*32;
        granules.push({
          ox: 340 + Math.cos(a)*rad,
          oy: 118 + Math.sin(a)*rad,
          x: 340 + Math.cos(a)*rad,
          y: 118 + Math.sin(a)*rad,
          vx: (Math.random()-0.5)*110,
          vy: 35 + Math.random()*85
        });
      }
      updateUI();
    }

    function firstContact(){
      reset();
      stage = 1;
      for(var i=0;i<5;i++) pollen.push({ x: 60 + i*35, y: 38 + (i%2)*24 });
      updateUI();
    }

    function secondContact(){
      if(stage === 0) firstContact();
      stage = 2; t = 0;
      pollen = [];
      for(var i=0;i<6;i++){
        var ang = -Math.PI*0.85 + i*(Math.PI*0.7/5);
        pollen.push({ x: 340 + Math.cos(ang)*140, y: 118 + Math.sin(ang)*95, tx: 340 + Math.cos(ang)*62, ty: 118 + Math.sin(ang)*62 });
      }
      updateUI();
    }

    function updateUI(){
      var sTxt = stage === 0 ? 'Unsensitised (mast cell quiet)'
        : stage === 1 ? 'First contact: IgE antibodies loaded (no symptoms yet)'
        : 'Second contact: Pollen cross-links IgE -> histamine spills & vessel leaks!';
      if(statStage) statStage.textContent = sTxt;
      if(statHist) statHist.textContent = stage === 2 ? 'Released (vessel leaking)' : 'Stored inside mast cell';
      box.dataset.state = 'stage:' + stage;
    }

    if(btnFirst) btnFirst.addEventListener('click', firstContact);
    if(btnSecond) btnSecond.addEventListener('click', secondContact);
    if(btnReset) btnReset.addEventListener('click', reset);

    reset();
    var last = performance.now();
    function step(now){
      var dt = Math.min(0.05, (now - last)/1000);
      last = now;
      t += dt;

      if(stage === 2){
        for(var p=0;p<pollen.length;p++){
          pollen[p].x += (pollen[p].tx - pollen[p].x)*dt*3.5;
          pollen[p].y += (pollen[p].ty - pollen[p].y)*dt*3.5;
        }
        if(t > 0.55){
          for(var g=0;g<granules.length;g++){
            granules[g].x += granules[g].vx * dt;
            granules[g].y += granules[g].vy * dt;
            if(granules[g].y > 246){ granules[g].vy *= -0.25; granules[g].y = 246; }
          }
        }
      }

      var P = palette();
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, W, H);

      // Blood vessel at bottom (dilates & leaks when stage===2 && t>0.9)
      var leaking = stage === 2 && t > 0.9;
      var vTop = leaking ? 210 : 228;
      if(leaking){
        var grd = ctx.createLinearGradient(0, 175, 0, 225);
        grd.addColorStop(0, 'rgba(239,68,68,0)');
        grd.addColorStop(1, 'rgba(239,68,68,0.22)');
        ctx.fillStyle = grd;
        ctx.fillRect(140, 175, 400, 50);
      }
      ctx.fillStyle = P.vessel;
      ctx.fillRect(0, vTop, W, H - vTop);
      ctx.strokeStyle = P.vesselWall;
      ctx.lineWidth = 3;
      ctx.setLineDash(leaking ? [10, 10] : []);
      ctx.beginPath(); ctx.moveTo(0, vTop); ctx.lineTo(W, vTop); ctx.stroke();
      ctx.setLineDash([]);

      // Mast cell
      ctx.fillStyle = isDark() ? '#291f3d' : '#f3e8ff';
      ctx.strokeStyle = P.purple;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(340, 118, 54, 0, Math.PI*2); ctx.fill(); ctx.stroke();

      // IgE antibodies docked around mast cell in stage 1 & 2
      if(stage >= 1){
        for(var k=0;k<8;k++){
          var a = -Math.PI*0.95 + k*(Math.PI*0.9/7);
          var ix = 340 + Math.cos(a)*54;
          var iy = 118 + Math.sin(a)*54;
          ctx.save();
          ctx.translate(ix, iy);
          ctx.rotate(a + Math.PI/2);
          ctx.strokeStyle = P.teal;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -10); ctx.lineTo(-5, -16); ctx.moveTo(0, -10); ctx.lineTo(5, -16); ctx.stroke();
          ctx.restore();
        }
      }

      // Histamine granules
      for(var g2=0;g2<granules.length;g2++){
        ctx.fillStyle = P.pink;
        ctx.beginPath(); ctx.arc(granules[g2].x, granules[g2].y, 5, 0, Math.PI*2); ctx.fill();
      }

      // Pollen grains
      for(var p2=0;p2<pollen.length;p2++){
        ctx.fillStyle = P.amber;
        ctx.beginPath(); ctx.arc(pollen[p2].x, pollen[p2].y, 6.5, 0, Math.PI*2); ctx.fill();
      }

      // Labels
      ctx.fillStyle = P.ink;
      ctx.font = '700 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Mast Cell', 340, 122);
      ctx.textAlign = 'left';
      ctx.fillStyle = P.mut;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.fillText('Blood vessel' + (leaking ? ' — dilated & leaking fluid (swelling, redness)' : ' — normal'), 16, H - 10);

      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var REGISTRY = {
    cut: initCut,
    complement: initComplement,
    library: initLibrary,
    antibody: initAntibody,
    virus: initVirus,
    memory: initMemory,
    allergy: initAllergy
  };

  function boot(){
    document.querySelectorAll('[data-illus]').forEach(function(box){
      var id = box.getAttribute('data-illus');
      if(REGISTRY[id]) REGISTRY[id](box);
    });
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
