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
