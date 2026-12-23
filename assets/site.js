/* Hugo's Books — theme toggle, library shelf, chapter controls, video check, TOC highlight */
(function(){
  var root=document.documentElement, KEY='books-theme';
  function apply(t){ root.dataset.theme=t; var b=document.getElementById('themeBtn'); if(b){ b.textContent = t==='dark' ? '☀️ Light' : '🌙 Dark'; b.setAttribute('aria-label','Switch to '+(t==='dark'?'light':'dark')+' mode'); } }
  var saved=null; try{ saved=localStorage.getItem(KEY); }catch(e){}
  apply(saved || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  document.addEventListener('click', function(e){
    var b=e.target.closest && e.target.closest('#themeBtn');
    if(b){ var nx = root.dataset.theme==='dark' ? 'light' : 'dark'; apply(nx); try{ localStorage.setItem(KEY,nx); }catch(e){} }
  });

  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }

  // Library shelf (home page), driven by data/books.json
  var shelf=document.getElementById('shelf');
  if(shelf){
    fetch('data/books.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(data){
      var books=data.books||[];
      shelf.innerHTML = books.map(function(b){
        var soon = b.status!=='available';
        var cover = '<div class="cover '+(soon?'c-soon':'c-'+(b.cover||'teal'))+'"><span class="ca">'+esc(b.author||'')+'</span><span class="ct">'+esc(b.title)+'</span><span class="cn">#'+esc(b.number)+'</span></div>';
        var tags = (b.tags||[]).map(function(t){return '<span class="tag">'+esc(t)+'</span>';}).join('')
          + (b.video ? '<span class="tag gold">'+esc(b.video)+'</span>' : '')
          + (soon ? '<span class="tag plain">Coming soon</span>' : '');
        var meta = '<div class="book-meta"><h3>'+esc(b.title)+(b.subtitle?': '+esc(b.subtitle):'')+'</h3><div class="by">'+esc(b.author||'')+'</div><p>'+esc(b.blurb||'')+'</p><div class="tags">'+tags+'</div></div>';
        return soon ? '<div class="book-card">'+cover+meta+'</div>' : '<a class="book-card" href="'+esc(b.href)+'">'+cover+meta+'</a>';
      }).join('');
      var c=document.getElementById('bookCount'); if(c) c.textContent = books.filter(function(b){return b.status==='available';}).length;
    }).catch(function(){ shelf.innerHTML='<p>Could not load the library list.</p>'; });
  }

  // Expand / collapse all chapters
  document.querySelectorAll('[data-chapters]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var open = btn.dataset.chapters==='open';
      document.querySelectorAll('details.chapter').forEach(function(d){ d.open=open; });
    });
  });
  // Open a chapter when linked directly
  function openHash(){ var h=location.hash && document.querySelector(location.hash); if(h && h.tagName==='DETAILS'){ h.open=true; h.scrollIntoView(); } }
  window.addEventListener('hashchange', openHash); openHash();

  // Keep a #hash target in view when content above it grows after load.
  // The video player and knowledge/mind maps are rendered by script after the browser has
  // already jumped to the hash, which pushed the target (e.g. Map of the Psyche) down out of view.
  // Re-align the target whenever the layout shifts, until the reader scrolls or interacts.
  (function(){
    var userMoved=false, until=Date.now()+12000, timer=null, ro=null;
    function stop(){ userMoved=true; if(ro){ ro.disconnect(); ro=null; } }
    ['wheel','touchstart','pointerdown','keydown'].forEach(function(ev){ window.addEventListener(ev, stop, {passive:true}); });
    function target(){
      var h=location.hash; if(!h || h.length<2) return null;
      var el=document.getElementById(h.slice(1));
      if(!el){ try{ el=document.querySelector(h); }catch(e){ el=null; } }
      return el;
    }
    function align(){
      if(userMoved || Date.now()>until){ if(ro){ ro.disconnect(); ro=null; } return; }
      var t=target(); if(!t) return;
      var m=parseFloat(getComputedStyle(t).scrollMarginTop)||0;
      var pad=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
      var want=m+pad;
      if(Math.abs(t.getBoundingClientRect().top-want)<4) return;
      // scroll by the measured difference (scrollIntoView proved unreliable about which offset it honours)
      var root=document.documentElement, prev=root.style.scrollBehavior;
      root.style.scrollBehavior='auto';
      window.scrollTo(0, Math.max(0, window.scrollY + t.getBoundingClientRect().top - want));
      root.style.scrollBehavior=prev;
    }
    function schedule(){ clearTimeout(timer); timer=setTimeout(align, 60); }
    if(location.hash && 'ResizeObserver' in window){
      ro=new ResizeObserver(schedule); ro.observe(document.body);
      window.addEventListener('load', schedule);
      // the browser can re-apply its own fragment scroll shortly after load; re-check a few times
      [250,600,1200,2500,4500].forEach(function(ms){ setTimeout(schedule, ms); });
      if(document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
      setTimeout(function(){ if(ro){ ro.disconnect(); ro=null; } }, 12000);
    }
    window.addEventListener('hashchange', function(){
      // in-page jumps (contents links) are handled by the browser; just stop correcting the old target
      if(ro){ ro.disconnect(); ro=null; }
    });
  })();

  // Video: show the player once video/status.json says ready (avoids a 404 while in production)
  var slot=document.getElementById('videoSlot');
  if(slot && slot.dataset.src){
    var dir=slot.dataset.src.replace(/[^/]*$/,'');
    fetch(dir+'status.json',{cache:'no-cache'}).then(function(r){return r.ok?r.json():null;}).then(function(s){
      if(s && s.ready){
        var src=dir+(s.file||'thinking-in-systems.mp4');
        slot.innerHTML='<video controls preload="metadata" playsinline poster="'+esc(slot.dataset.poster||'')+'"><source src="'+esc(src)+'" type="video/mp4"></video>';
        var st=document.getElementById('videoStatus'); if(st){ st.textContent='Ready to watch'; st.classList.add('ready'); }
        var note=document.getElementById('videoNote'); if(note) note.textContent='';
      }
    }).catch(function(){});
  }

  /* Multi-episode card lists (e.g. Chip War: one .video-card per episode, episode 1 carries #videoSlot). Only runs on
     pages with more than one such card, so single-video books keep the #videoSlot behaviour above unchanged.
     Each card's .video-frame[data-src] becomes a player when video/status.json marks that episode ready
     (episodes[i].ready:true), or when the top-level ready:true is set and no episode is individually ready.
     While nothing is ready the static "In production" cards stay as they are, and no video file is requested. */
  (function(){
    var frames=[].slice.call(document.querySelectorAll('.video-card .video-frame[data-src]'));
    if(frames.length<2) return;
    frames=frames.filter(function(f){
      return /^video\/[^/]+\.mp4$/.test(f.dataset.src||'');
    });
    if(!frames.length) return;
    var dir=frames[0].dataset.src.replace(/[^/]*$/,'');
    fetch(dir+'status.json',{cache:'no-cache'}).then(function(r){return r.ok?r.json():null;}).then(function(s){
      if(!s) return;
      var eps=Array.isArray(s.episodes)?s.episodes:[];
      frames.forEach(function(f){
        var file=f.dataset.src.slice(dir.length), ep=null;
        for(var i=0;i<eps.length;i++){ if(eps[i] && eps[i].file===file){ ep=eps[i]; break; } }
        var anyEpReady=eps.some(function(e){ return e && e.ready===true; });
        /* episode ready -> play; top-level ready -> play every episode unless some episodes are individually ready (partial release) */
        var ready=ep ? (ep.ready===true || (s.ready===true && !anyEpReady)) : (s.ready===true);
        if(!ready || f.querySelector('video')) return;
        var poster=(ep && ep.poster) || s.poster || f.dataset.poster || '';
        f.innerHTML='<video controls preload="metadata" playsinline poster="'+esc(poster)+'"><source src="'+esc(dir+file)+'" type="video/mp4"></video>';
        var card=f.closest('.video-card'), stt=card && card.querySelector('.status');
        if(stt){ stt.textContent='Ready to watch'; stt.classList.add('ready'); }
        /* drop the "It will appear here once it is added." placeholder sentence once the player is shown */
        if(card) [].forEach.call(card.querySelectorAll('.video-info p'),function(pn){
          var t=pn.textContent, t2=t.replace(/\s*It will appear here once it is added\.?/,'');
          if(t2!==t) pn.textContent=t2;
        });
      });
    }).catch(function(){});
  })();

  // TOC highlight
  var links=[].slice.call(document.querySelectorAll('.toc a'));
  if(links.length && 'IntersectionObserver' in window){
    var map={}; links.forEach(function(a){ map[a.getAttribute('href').slice(1)]=a; });
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if(en.isIntersecting){ links.forEach(function(a){a.classList.remove('active');}); var a=map[en.target.id]; if(a) a.classList.add('active'); } });
    },{rootMargin:'-20% 0px -70% 0px'});
    Object.keys(map).forEach(function(id){ var el=document.getElementById(id); if(el) io.observe(el); });
  }
})();

/* ---------- Safari-safe captions (WebVTT overlay, never a native <track>) ----------
   Native <track kind="captions"> elements stall embedded playback on iPhone Safari (player stays at 00:00 / 00:00).
   This helper fetches the episode's .vtt, parses it, and draws the active cue in a <div class="vtt-overlay">
   inside the video frame, toggled by a "CC Off" / "CC On" button. No <track> element is ever created. */
(function(){
  var path=location.pathname;
  var RULES=[
    {slug:'great-mental-models', re:/^video\/great-mental-models\.mp4$/, vtt:function(){ return 'video/great-mental-models.vtt'; }},
    {slug:'parkinsons-law', re:/^video\/parkinsons-law\.mp4$/, vtt:function(){ return 'video/parkinsons-law.vtt'; }},
    {slug:'world-order', re:/^video\/episode-[1-4]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'a-true-history-of-the-united-states', re:/^video\/a-true-history-episode-[1-8]\.mp4$/, vtt:function(s){ return s.replace(/a-true-history-episode-([1-8])\.mp4$/,'episode-$1.vtt'); }},
    {slug:'steve-jobs', re:/^video\/episode-[1-5]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'the-jakarta-method', re:/^video\/episode-[1-3]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'chip-war', re:/^video\/chip-war-ep0[1-4]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'immune', re:/^video\/(?:immune-ep0|episode-)[1-4]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'intelligent-investor', re:/^videos\/ep0[1-4]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'how-to-win-friends', re:/^videos\/ep0[1-4]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'the-hero-with-a-thousand-faces', re:/^videos\/ep0[1-4]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'the-almanack-of-naval-ravikant', re:/^videos\/ep0[1-5]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
    {slug:'the-design-of-everyday-things', re:/^videos\/ep0[1-4]\.mp4$/, vtt:function(s){ return s.replace(/\.mp4$/,'.vtt'); }},
  ];
  var rule=null;
  for(var i=0;i<RULES.length;i++){ if(path.indexOf('/books/'+RULES[i].slug+'/')>=0){ rule=RULES[i]; break; } }
  if(!rule) return;

  function parseTime(t){
    var m=String(t).trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/);
    if(!m) return NaN;
    return (m[1]?+m[1]:0)*3600 + (+m[2])*60 + (+m[3]) + (m[4]?+(m[4]+'00').slice(0,3)/1000:0);
  }
  function cleanText(s){
    return s.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'')
      .replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&');
  }
  function parseVTT(text){
    var lines=String(text).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n'), cues=[], i=0;
    while(i<lines.length){
      var line=lines[i];
      if(/^(NOTE|STYLE|REGION)\b/.test(line)){ while(i<lines.length && lines[i].trim()!=='') i++; continue; }
      if(line.indexOf('-->')<0 && i+1<lines.length && lines[i+1].indexOf('-->')>=0){ i++; line=lines[i]; } // optional cue id
      if(line.indexOf('-->')>=0){
        var parts=line.split('-->'), start=parseTime(parts[0]), end=parseTime(parts[1].trim().split(/\s+/)[0]), body=[];
        i++;
        while(i<lines.length && lines[i].trim()!==''){ body.push(lines[i]); i++; }
        if(!isNaN(start) && !isNaN(end)) cues.push({start:start,end:end,text:cleanText(body.join('\n')).trim()});
        continue;
      }
      i++;
    }
    cues.sort(function(a,b){ return a.start-b.start; });
    return cues;
  }

  var cache={}, enabled=false, pending=false, bound=typeof WeakMap==='function'?new WeakMap():null;
  function loadCues(url){
    if(!cache[url]) cache[url]=fetch(url).then(function(r){ if(!r.ok) throw new Error(r.status); return r.text(); }).then(parseVTT)
      .catch(function(e){ delete cache[url]; throw e; });
    return cache[url];
  }
  function srcOf(v){
    var s=v.querySelector('source[src]');
    return (s && s.getAttribute('src')) || v.getAttribute('src') || '';
  }
  function frameOf(v){ return v.closest('.video-frame') || v.parentElement; }
  function overlayFor(v){
    if(!v.isConnected) return null;
    var f=frameOf(v); if(!f) return null;
    var o=f.querySelector(':scope > .vtt-overlay');
    if(!o){ o=document.createElement('div'); o.className='vtt-overlay'; o.setAttribute('aria-live','off'); o.hidden=true; var sp=document.createElement('span'); sp.className='vtt-pill'; o.appendChild(sp); f.appendChild(o); }
    return o;
  }
  function paint(v){
    var st=bound && bound.get(v); if(!st) return;
    var o=overlayFor(v); if(!o) return;
    var t=v.currentTime, txt='';
    if(enabled && st.cues){
      for(var k=0;k<st.cues.length;k++){ var c=st.cues[k]; if(c.start>t) break; if(t>=c.start && t<c.end) txt=txt?txt+'\n'+c.text:c.text; }
    }
    var pill=o.firstChild;
    if(pill.textContent!==txt) pill.textContent=txt;
    pill.hidden=!txt;
    var show=!!txt; if(o.hidden===show) o.hidden=!show;
    o.classList.toggle('is-paused', v.paused);
  }
  function attach(v){
    if(bound.get(v)) return;
    var src=srcOf(v).replace(/[?#].*$/,'');
    if(!rule.re.test(src)) return;
    var url=rule.vtt(src), st={url:url,cues:null};
    bound.set(v,st);
    ['timeupdate','seeked','seeking','play','pause','loadedmetadata','ended','durationchange'].forEach(function(ev){ v.addEventListener(ev,function(){ paint(v); }); });
    loadCues(url).then(function(cues){ st.cues=cues; paint(v); paintButtons(); }).catch(function(){ paintButtons(); });
  }
  function buttons(){ return [].slice.call(document.querySelectorAll('button.lc-cc')); }
  function paintButtons(){
    var anyVideo=!!document.querySelector('video');
    buttons().forEach(function(b){
      var label=enabled?'CC On':'CC Off';
      if(b.textContent!==label) b.textContent=label;
      b.setAttribute('aria-pressed',String(enabled));
      b.setAttribute('aria-label','Closed captions');
      b.disabled=!anyVideo;
    });
  }
  function makeButton(){
    var b=document.createElement('button'); b.type='button'; b.className='lc-cc'; return b;
  }
  function ensureButtons(){
    // Series players: button in the episode bar (reuses an existing .wo-cc button if present)
    [].forEach.call(document.querySelectorAll('.epl-host .epl-bar, .epl .epl-bar'),function(bar){
      if(bar.querySelector('button.lc-cc')) return;
      var b=bar.querySelector('button.wo-cc') || makeButton();
      b.classList.add('lc-cc');
      if(!b.parentNode) bar.insertBefore(b,bar.querySelector('.ep-auto'));
    });
    // Single-video players: reuse #gmmCC, otherwise add one after the status pill
    var slot=document.getElementById('videoSlot'), gmm=document.getElementById('gmmVideo');
    if(gmm){ var g=document.getElementById('gmmCC'); if(g) g.classList.add('lc-cc'); }
    // Card players: one CC button per .video-card that holds a player (#videoSlot, plus extra episode cards on multi-episode pages)
    var cards=[];
    if(slot && slot.querySelector('video')) cards.push(slot.closest('.video-card') || slot.parentElement);
    [].forEach.call(document.querySelectorAll('.video-card .video-frame video'),function(v){
      var c=v.closest('.video-card'); if(c && cards.indexOf(c)<0) cards.push(c);
    });
    cards.forEach(function(card){
      var info=card.querySelector('.video-info');
      if(info && !card.querySelector('button.lc-cc')){
        var b2=makeButton(), stt=info.querySelector('.status');
        if(stt) stt.insertAdjacentElement('afterend',b2); else info.insertBefore(b2,info.firstChild);
      }
    });
    paintButtons();
  }
  function scan(){
    pending=false;
    // Safety net: strip any native track that other code might add
    [].forEach.call(document.querySelectorAll('video track'),function(t){ t.parentNode.removeChild(t); });
    [].forEach.call(document.querySelectorAll('video'),attach);
    ensureButtons();
  }
  function queue(){ if(!pending){ pending=true; (window.requestAnimationFrame||setTimeout)(scan); } }
  document.addEventListener('click',function(e){
    var b=e.target.closest && e.target.closest('button.lc-cc'); if(!b) return;
    enabled=!enabled; paintButtons();
    [].forEach.call(document.querySelectorAll('video'),paint);
  });
  function start(){
    new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});
    scan();
  }
  window.LCCaptions={parseVTT:parseVTT,isOn:function(){ return enabled; }};
  if(document.body) start(); else document.addEventListener('DOMContentLoaded',start);
})();
