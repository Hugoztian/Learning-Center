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
