/* Hugo's Learning Center — hub: stats, category filters, search, video filter, Memory Hooks Review.
   Everything is driven by data/books.json; video readiness also follows each book's video/status.json. */
(function(){
  if(document.body.dataset.page!=='hub') return;
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function norm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,"'"); }
  var $=function(id){return document.getElementById(id);};

  fetch('data/books.json',{cache:'no-cache'}).then(function(r){ if(!r.ok) throw new Error('books.json '+r.status); return r.json(); }).then(function(data){
    var cats = data.categories||[];
    var catById={}; cats.forEach(function(c){ catById[c.id]=c; });
    var books = (data.books||[]).filter(function(b){ return b.status!=='planned'; });

    function catLabel(id){ var c=catById[id]; return '<span class="catlabel cat-'+esc(c?id:'other')+'">'+esc(c?c.label:id)+'</span>'; }
    function videoReady(b){ return !!(b.video && b.video.status==='ready'); }
    function fullTitle(b){ return b.title+(b.subtitle?': '+b.subtitle:''); }
    var MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    function formatDateRead(d){
      if(!d) return '';
      var s=String(d).trim();
      var m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if(m) return 'Read '+MONTHS[parseInt(m[2],10)-1]+' '+parseInt(m[3],10)+', '+m[1];
      m=s.match(/^(\d{4})-(\d{2})$/);
      if(m) return 'Read '+MONTHS[parseInt(m[2],10)-1]+' '+m[1];
      if(/^\d{4}$/.test(s)) return 'Read '+s;
      if(/^(unknown|n\/?a|none|\?+|tbd)$/i.test(s)) return 'Read: Unknown';
      return /^read\b/i.test(s) ? s : 'Read '+s;
    }
    // Publication dates display as the 4-digit year of first publication only (no month/day).
    function formatDatePublished(d){
      if(!d) return '';
      var s=String(d).trim();
      var m=s.match(/(\d{4})/);
      return 'Published '+(m?m[1]:s);
    }
    function dateSortKey(b){
      var s=String(b.dateRead||'').trim();
      var m=s.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
      return m ? (m[1]+'-'+(m[2]||'00')+'-'+(m[3]||'00')) : '0000-00-00';
    }
    // Sort: 'number' (Book #1 -> #N, default) or 'recent' (dateRead newest first, book number as tie-break). Choice is remembered in localStorage.
    var SORT_KEY='lc-hub-sort';
    function byNumber(a,b){ return ((a.number||0)-(b.number||0)); }
    function byRecent(a,b){ var k=dateSortKey(b).localeCompare(dateSortKey(a)); return k!==0 ? k : (b.number||0)-(a.number||0); }
    var sortMode='number';
    try { var savedSort=localStorage.getItem(SORT_KEY); if(savedSort==='recent'||savedSort==='number') sortMode=savedSort; } catch(e){}
    function applySort(){ books.sort(sortMode==='recent' ? byRecent : byNumber); }
    applySort();

    // Live video status: a book's video/status.json overrides the JSON flag once the MP4 is dropped in.
    var statusChecks = books.map(function(b){
      if(!b.href || !b.video) return Promise.resolve(); /* guide-only books have no video/status.json */
      return fetch(b.href+'video/status.json',{cache:'no-cache'}).then(function(r){ return r.ok?r.json():null; }).then(function(s){
        if(s && typeof s.ready==='boolean'){ b.video=b.video||{}; b.video.status = s.ready ? 'ready' : (b.video.status||'production'); }
      }).catch(function(){});
    });

    return Promise.all(statusChecks).then(function(){
      // ---- stats
      var usedCats={}; books.forEach(function(b){ (b.categories||[]).forEach(function(c){ usedCats[c]=1; }); });
      var hookTotal = books.reduce(function(n,b){ return n+(b.hooks||[]).length; },0);
      var stats={ books:books.length, categories:Object.keys(usedCats).length, videos:books.filter(videoReady).length, hooks:hookTotal };
      Object.keys(stats).forEach(function(k){ var el=document.getElementById('stat-'+k) || (k==='categories' ? document.getElementById('stat-cats') : null) || document.querySelector('[data-stat="'+k+'"]'); if(el) el.textContent=stats[k]; });

      var oldHookCount=$('hookNavCount'); if(oldHookCount) oldHookCount.remove();

      // ---- category pills
      function countIn(id){ return books.filter(function(b){ return (b.categories||[]).indexOf(id)>=0; }).length; }
      function pillHtml(active, withCounts){
        var all='<button type="button" class="catpill" data-cat="all" aria-pressed="'+(active==='all')+'">All'+(withCounts?' <span class="k">'+books.length+'</span>':'')+'</button>';
        return all + cats.filter(function(c){ return countIn(c.id)>0; }).map(function(c){
          return '<button type="button" class="catpill cat-'+esc(c.id)+'" data-cat="'+esc(c.id)+'" aria-pressed="'+(active===c.id)+'"><span class="dot"></span>'+esc(c.label)+(withCounts?' <span class="k">'+countIn(c.id)+'</span>':'')+'</button>';
        }).join('');
      }

      var state={ cat:'all', q:'', video:'all', hcat:'all', hq:'' };
      var renderBooksPopList=function(){};

      function bookText(b){
        return norm([fullTitle(b), b.author, b.dateRead||'', formatDateRead(b.dateRead), b.description, (b.categories||[]).map(function(c){return catById[c]?catById[c].label:c;}).join(' '), (b.hooks||[]).map(function(h){return h.hook+' '+h.label;}).join(' ')].join(' '));
      }
      function matches(b){
        if(state.cat!=='all' && (b.categories||[]).indexOf(state.cat)<0) return false;
        if(state.video==='ready' && !videoReady(b)) return false;
        var terms=norm(state.q).split(/\s+/).filter(Boolean), t=bookText(b);
        return terms.every(function(w){ return t.indexOf(w)>=0; });
      }
      function badge(b){
        if(videoReady(b)) return '<span class="badge ready">Guide Ready · Video Ready</span>';
        if(b.video && b.video.status==='production') return '<span class="badge">Guide Ready · Video in Production</span>';
        return '<span class="badge ready">Guide Ready</span>';
      }
      function verifiedEditionCover(b,fallback){
        var url=String(b.goodreadsCover||'');
        if(!/^https:\/\/(m\.media-amazon\.com|i\.gr-assets\.com)\/images\/S\/compressed\.photo\.goodreads\.com\/books\//i.test(url)) {
          url=String(b.goodreadsCoverLocal||'');
          if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url)) return fallback;
        }
        return '<img class="cover-img" src="'+esc(url)+'" alt="Cover of '+esc(fullTitle(b))+'" width="332" height="500" loading="lazy" referrerpolicy="no-referrer" data-fallback="'+esc(fallback)+'">';
      }
      function shelfCard(b){
        var soon=function(label,kind,icon){
          return '<span class="btn '+kind+' pending" style="opacity:.78;cursor:default;text-align:center;justify-content:center" aria-disabled="true">'
            +(icon?icon+' ':'')+label+' <small>(Coming soon)</small></span>';
        };
        var title=esc(fullTitle(b)), author=esc(b.author||'');
        var cover='<div class="cover c-'+esc(b.coverStyle||'teal')+'" aria-hidden="true"><span class="ca">'+author+'</span>'
          +'<span class="ct" style="display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-size:.83rem">'+esc(b.title)+'</span><span class="cn">#'+esc(b.number)+'</span></div>';
        cover=verifiedEditionCover(b,cover);
        var mind='<svg data-icon="mind-map" aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-.16em;flex:none"><path d="M8.8 10.6 15.8 5.7M9.2 12h8M8.8 13.4l7 4.9"/><circle cx="6" cy="12" r="3.2"/><circle cx="18" cy="4.5" r="2.3"/><circle cx="19.5" cy="12" r="2.3"/><circle cx="18" cy="19.5" r="2.3"/></svg>';
        return '<article class="rcard shelf-card" data-slug="'+esc(b.slug)+'">'
          +'<div class="rcard-top">'+cover+'<div class="rcard-main"><div class="cats">'+(b.categories||[]).map(catLabel).join('')+'</div>'
          +'<h3>'+title+'</h3><div class="by">'+author+'</div></div></div>'
          +(b.description?'<p class="desc">'+esc(b.description)+'</p>':'')
          +'<div class="meta">'+(b.dateRead?'<span class="m date-read">'+esc(formatDateRead(b.dateRead))+'</span>':'')
          +(b.datePublished?'<span class="m date-pub">'+esc(formatDatePublished(b.datePublished))+'</span>':'')+'</div>'
          +'<div class="rcard-actions" aria-label="Learning resources">'+soon('Learning Guide','primary','')+soon('Watch Video','secondary','&#9654;')+soon('Knowledge Map','tertiary',mind)+'</div>'
          +'</article>';
      }

      function card(b){
        if(b.shelfOnly || !b.href) return shelfCard(b);
        var href=esc(b.href||'#');
        var isImg=/\.(jpe?g|png|webp|avif)$/i.test(b.cover||'');
        var cssCover='<div class="cover c-'+esc(b.coverStyle||b.cover||'teal')+'"><span class="ca">'+esc(b.author||'')+'</span><span class="ct">'+esc(b.title)+'</span><span class="cn">#'+esc(b.number)+'</span></div>';
        var cover = isImg ? '<img class="cover-img" src="'+esc(b.cover)+'" alt="Cover of '+esc(fullTitle(b))+'" width="332" height="500" loading="lazy" data-fallback="'+esc(cssCover)+'">' : cssCover;
        cover=verifiedEditionCover(b,cover);
        // Multi-episode series keep ONE button: "▶ Watch Video · N eps" once ready, "▶ Watch Video (soon)" until then.
        var eps = Array.isArray(b.episodes) ? b.episodes.filter(function(e){ return e && e.num!=null; }) : [];
        var multi = eps.length>1;
        var ready = multi ? (videoReady(b) && eps.every(function(e){ return e.ready===true; })) : videoReady(b);
        var vid = !b.video ? '' : ready
          ? '<a class="btn secondary" href="'+href+'#video">▶ Watch Video'+(multi?' · '+eps.length+' eps':'')+'</a>'
          : '<a class="btn secondary pending" href="'+href+'#video" title="The video is still being produced">▶ Watch Video <small>(soon)</small></a>';
        return '<article class="rcard" data-slug="'+esc(b.slug)+'">'
          + '<div class="rcard-top">'+cover+'<div class="rcard-main"><div class="cats">'+(b.categories||[]).map(catLabel).join('')+'</div>'
          + '<h3><a href="'+href+'">'+esc(fullTitle(b))+'</a></h3><div class="by">'+esc(b.author||'')+'</div></div></div>'
          + '<p class="desc">'+esc(b.description||'')+'</p>'
          + '<div class="meta">'+(b.dateRead?'<span class="m date-read">'+esc(formatDateRead(b.dateRead))+'</span>':'')+(b.datePublished?'<span class="m date-pub">'+esc(formatDatePublished(b.datePublished))+'</span>':'')+'<span class="m">'+esc(b.chaptersLabel||((b.chapters||'')+' chapters'))+'</span>'
          + (b.video&&b.video.length?'<span class="m">Video '+esc(b.video.length)+'</span>':'')
          + '<span class="m">'+(b.hooks||[]).length+' memory hooks</span>'+badge(b)+'</div>'
          + '<div class="rcard-actions"><a class="btn primary" href="'+href+'">Open Learning Guide</a>'+vid+(b.map?'<a class="btn tertiary" href="'+esc(b.map)+'"><svg data-icon="mind-map" aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-.16em;flex:none"><path d="M8.8 10.6 15.8 5.7M9.2 12h8M8.8 13.4l7 4.9"/><circle cx="6" cy="12" r="3.2"/><circle cx="18" cy="4.5" r="2.3"/><circle cx="19.5" cy="12" r="2.3"/><circle cx="18" cy="19.5" r="2.3"/></svg> '+esc(b.mapLabel||'Knowledge Map')+'</a>':'')+(b.psycheMap?'<a class="btn tertiary" href="'+esc(b.psycheMap)+'">🧭 Map of the Psyche</a>':'')+'</div>'
          + '</article>';
      }
      function renderLibrary(){
        $('catpills').innerHTML = pillHtml(state.cat, true);
        var list=books.filter(matches);
        $('grid').innerHTML = list.length ? list.map(card).join('')
          : '<div class="empty">'+(state.video==='ready' && !books.some(videoReady) && !state.q && state.cat==='all' ? 'No videos are ready yet — the first learning video is in production.' : 'No books match these filters.')+'</div>';
        var filtered = state.cat!=='all' || state.q || state.video!=='all';
        $('resultsCount').textContent = 'Showing '+list.length+' of '+books.length+' book'+(books.length===1?'':'s');
        $('clearFilters').hidden = !filtered;
        // subtle hint only while the library is small and unfiltered
        $('addHint').hidden = !(books.length<4 && !filtered);
        [].forEach.call(document.querySelectorAll('img.cover-img[data-fallback]'),function(im){ im.addEventListener('error',function(){ var t=document.createElement('div'); t.innerHTML=im.getAttribute('data-fallback'); im.replaceWith(t.firstChild); },{once:true}); });
      }

      function renderHooks(){
        $('hookCatpills').innerHTML = pillHtml(state.hcat, false);
        var terms=norm(state.hq).split(/\s+/).filter(Boolean), shown=0;
        var html = books.map(function(b){
          if(state.hcat!=='all' && (b.categories||[]).indexOf(state.hcat)<0) return '';
          var hs=(b.hooks||[]).filter(function(h){ var t=norm(h.hook+' '+h.label+' '+fullTitle(b)+' '+b.author); return terms.every(function(w){return t.indexOf(w)>=0;}); });
          if(!hs.length) return '';
          shown+=hs.length;
          var primary=(b.categories||[])[0]||'other';
          return '<div class="review-group"><h3><a href="'+esc(b.href)+'#hooks">'+esc(fullTitle(b))+'</a><span class="by">'+esc(b.author||'')+'</span>'+(b.categories||[]).map(catLabel).join('')+'</h3>'
            + '<div class="review-grid">'+hs.map(function(h){
                return '<a class="rcard-hook cat-'+esc(primary)+'" href="'+esc(b.href)+(h.anchor||'#hooks')+'"><span class="lbl"><span class="n">'+esc(h.n)+'</span>'+esc(h.label||'')+'</span>'
                  + '<span class="hk">“'+esc(h.hook)+'”</span><span class="ft"><span>'+esc(b.title)+'</span><span class="go">Open chapter →</span></span></a>';
              }).join('')+'</div></div>';
        }).join('');
        $('hookReview').innerHTML = html || '<div class="empty">No memory hooks match.</div>';
      }

      // ---- sort toggle in the results line (in normal flow, so it never covers cards or pop-outs)
      (function(){
        var line=document.querySelector('#view-library .results-line');
        if(!line) return;
        if(!document.getElementById('hubSortStyle')){
          var st=document.createElement('style'); st.id='hubSortStyle';
          st.textContent='.results-tools{display:inline-flex;align-items:center;gap:12px;margin-left:auto;flex-wrap:wrap}'
            +'.sort-ctl{display:inline-flex;align-items:center;gap:7px}'
            +'.sort-ctl .sort-lbl{font-size:.82rem;color:var(--mut)}'
            +'.sort-seg{border-radius:9px}.sort-seg button{font-size:.8rem;padding:4px 10px;white-space:nowrap}'
            +'.sort-seg button:focus-visible{outline:2px solid var(--teal);outline-offset:-2px}'
            +'@media (max-width:620px){.results-tools{margin-left:0;width:100%;justify-content:space-between}}';
          document.head.appendChild(st);
        }
        var tools=document.createElement('div'); tools.className='results-tools';
        var ctl=document.createElement('div'); ctl.className='sort-ctl';
        ctl.innerHTML='<span class="sort-lbl" id="sortLbl">Sort</span><div class="seg sort-seg" id="sortSeg" role="group" aria-labelledby="sortLbl">'
          +'<button type="button" data-sort="number">Book #</button>'
          +'<button type="button" data-sort="recent">Recently read</button></div>';
        var clear=$('clearFilters');
        line.insertBefore(tools, clear);
        tools.appendChild(ctl); tools.appendChild(clear);
        function syncSortButtons(){ ctl.querySelectorAll('[data-sort]').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.sort===sortMode)); }); }
        syncSortButtons();
        ctl.addEventListener('click', function(e){
          var b=e.target.closest('[data-sort]'); if(!b || b.dataset.sort===sortMode) return;
          sortMode=b.dataset.sort;
          try { localStorage.setItem(SORT_KEY, sortMode); } catch(err){}
          applySort(); syncSortButtons(); renderLibrary(); renderBooksPopList();
        });
      })();

      // ---- events
      $('catpills').addEventListener('click', function(e){ var b=e.target.closest('[data-cat]'); if(b){ state.cat=b.dataset.cat; renderLibrary(); } });
      $('hookCatpills').addEventListener('click', function(e){ var b=e.target.closest('[data-cat]'); if(b){ state.hcat=b.dataset.cat; renderHooks(); } });
      $('search').addEventListener('input', function(){ state.q=this.value; renderLibrary(); });
      $('hookSearch').addEventListener('input', function(){ state.hq=this.value; renderHooks(); });
      document.querySelectorAll('.seg [data-video]').forEach(function(btn){
        btn.addEventListener('click', function(){ state.video=btn.dataset.video; document.querySelectorAll('.seg [data-video]').forEach(function(x){ x.setAttribute('aria-pressed', String(x===btn)); }); renderLibrary(); });
      });
      $('clearFilters').addEventListener('click', function(){
        state.cat='all'; state.q=''; state.video='all'; $('search').value='';
        document.querySelectorAll('.seg [data-video]').forEach(function(x){ x.setAttribute('aria-pressed', String(x.dataset.video==='all')); });
        renderLibrary();
      });

      // ---- views (Library | Memory Hooks), reflected in the URL hash
      function setView(v, push){
        v = (v==='hooks' || (v==='stats' && $('view-stats'))) ? v : 'library';
        $('view-library').hidden = v!=='library';
        $('view-hooks').hidden = v!=='hooks';
        if($('view-stats')) $('view-stats').hidden = v!=='stats';
        document.querySelectorAll('[data-view-link]').forEach(function(a){ a.classList.toggle('active', a.dataset.viewLink===v); });
        if(push) history.replaceState(null,'', '#'+v);
      }
      document.querySelectorAll('[data-view-link]').forEach(function(a){ a.addEventListener('click', function(e){ e.preventDefault(); setView(a.dataset.viewLink, true); window.scrollTo({top:0,behavior:'smooth'}); }); });
      window.addEventListener('hashchange', function(){ setView(location.hash.slice(1), false); });


      // Only one stat pop-out open at a time: opening one closes the other.
      var pickers={};
      function closeOtherPickers(which){ Object.keys(pickers).forEach(function(k){ if(k!==which) pickers[k](); }); }

      // ---- Books stat card: hover/click/focus popover listing every book (same order as the grid)
      (function(){
        var stat=$('booksStat'), btn=$('booksStatBtn'), pop=$('booksPop'), list=$('booksPopList');
        if(!stat || !btn || !pop || !list) return;
        pop.hidden=false;
        renderBooksPopList = function(){
          list.innerHTML = books.map(function(b){
            var d=formatDateRead(b.dateRead);
            return '<li role="none"><button type="button" class="books-pop-item" data-jump="'+esc(b.slug)+'">'
              + '<span class="bp-n">#'+esc(b.number)+'</span><span><span class="bp-t">'+esc(fullTitle(b))+'</span>'
              + '<span class="bp-m">'+esc(b.author||'')+(d?' · <span class="bp-d">'+esc(d)+'</span>':'')+'</span></span></button></li>';
          }).join('');
        };
        renderBooksPopList();
        var closeTimer=null, pinned=false, hoverOpened=false, suppressFocusOpen=false;
        function isOpen(){ return stat.classList.contains('open'); }
        function open(){ clearTimeout(closeTimer); closeOtherPickers('books'); stat.classList.add('open'); btn.setAttribute('aria-expanded','true'); }
        function close(){ clearTimeout(closeTimer); pinned=false; hoverOpened=false; stat.classList.remove('open'); btn.setAttribute('aria-expanded','false'); }
        function scheduleClose(){ clearTimeout(closeTimer); closeTimer=setTimeout(function(){ if(!pinned && !stat.contains(document.activeElement)) close(); }, 220); }
        var canHover = window.matchMedia && matchMedia('(hover: hover)').matches;
        stat.addEventListener('mouseenter', function(){ if(canHover){ if(!isOpen()) hoverOpened=true; open(); } });
        stat.addEventListener('mouseleave', function(){ if(canHover) scheduleClose(); });
        stat.addEventListener('click', function(e){
          if(e.target.closest('[data-jump]')) return;
          // a click right after hover opened it keeps it open (pinned); a further click toggles closed
          if(isOpen() && !hoverOpened){ close(); return; }
          pinned=true; hoverOpened=false; open();
        });
        btn.addEventListener('keydown', function(e){
          if(e.key==='ArrowDown' || e.key==='Down'){ e.preventDefault(); pinned=true; open(); var f=list.querySelector('.books-pop-item'); if(f) f.focus(); }
        });
        list.addEventListener('keydown', function(e){
          var items=[].slice.call(list.querySelectorAll('.books-pop-item')), i=items.indexOf(document.activeElement);
          if(e.key==='ArrowDown' || e.key==='Down'){ e.preventDefault(); items[Math.min(items.length-1,i+1)].focus(); }
          else if(e.key==='ArrowUp' || e.key==='Up'){ e.preventDefault(); if(i<=0) btn.focus(); else items[i-1].focus(); }
        });
        document.addEventListener('keydown', function(e){ if(e.key==='Escape' && isOpen()){ close(); suppressFocusOpen=true; btn.focus(); suppressFocusOpen=false; } });
        document.addEventListener('pointerdown', function(e){ if(isOpen() && !stat.contains(e.target)) close(); });
        stat.addEventListener('focusin', function(e){ if(!suppressFocusOpen && e.target.matches && e.target.matches(':focus-visible')) { pinned=true; open(); } });
        stat.addEventListener('focusout', function(e){ if(!stat.contains(e.relatedTarget)) close(); });

        function jumpTo(slug){
          close();
          if($('view-library').hidden) setView('library', true);
          var sel='.rcard[data-slug="'+(window.CSS&&CSS.escape?CSS.escape(slug):slug.replace(/"/g,''))+'"]';
          var card=document.querySelector(sel);
          if(!card){
            // a category/search/video filter is hiding it: reset to All so the card is in the DOM
            state.cat='all'; state.q=''; state.video='all'; $('search').value='';
            document.querySelectorAll('.seg [data-video]').forEach(function(x){ x.setAttribute('aria-pressed', String(x.dataset.video==='all')); });
            renderLibrary();
            card=document.querySelector(sel);
          }
          if(!card) return;
          var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
          card.scrollIntoView({behavior: reduce?'auto':'smooth', block:'center'});
          document.querySelectorAll('.rcard.book-highlight').forEach(function(c){ c.classList.remove('book-highlight'); });
          void card.offsetWidth;
          card.classList.add('book-highlight');
          clearTimeout(card._hlTimer);
          card._hlTimer=setTimeout(function(){ card.classList.remove('book-highlight'); }, 2300);
        }
        list.addEventListener('click', function(e){ var b=e.target.closest('[data-jump]'); if(b){ e.preventDefault(); jumpTo(b.dataset.jump); } });
      })();

      // ---- Categories stat pill: hover/click/focus pop-out with a 2-column category matrix
      (function(){
        var stat=$('catsStat'), btn=$('catsStatBtn'), pop=$('catsPop'), grid=$('catsMatrix');
        if(!stat || !btn || !pop || !grid) return;
        pop.hidden=false;
        function renderMatrix(){
          // horizontal histogram, sorted by book count (descending), ties keep books.json order
          var rows=cats.map(function(c,i){ return {c:c, i:i, n:countIn(c.id)}; })
            .sort(function(a,b){ return (b.n-a.n) || (a.i-b.i); });
          var maxN=Math.max.apply(null, rows.map(function(r){ return r.n; }).concat([1]));
          grid.innerHTML = rows.map(function(r,k){
            var pct=Math.round((r.n/maxN)*1000)/10;
            return '<button type="button" class="cat-row cat-'+esc(r.c.id)+'" data-pick-cat="'+esc(r.c.id)+'" style="--i:'+k+'" aria-pressed="'+(state.cat===r.c.id)+'" aria-label="'+esc(r.c.label)+', '+r.n+' book'+(r.n===1?'':'s')+'">'
              + '<span class="cr-name"><span class="dot" aria-hidden="true"></span>'+esc(r.c.label)+'</span>'
              + '<span class="cr-track" aria-hidden="true"><span class="cr-bar" style="width:'+pct+'%"></span></span>'
              + '<span class="cr-k">'+r.n+'</span></button>';
          }).join('');
        }
        var closeTimer=null, pinned=false, hoverOpened=false, suppressFocusOpen=false;
        function isOpen(){ return stat.classList.contains('open'); }
        function place(){
          // keep the histogram inside the viewport (mobile: the pill sits in the right half of the row)
          pop.style.left='0px'; pop.style.right='auto';
          var r=pop.getBoundingClientRect(), pad=12, vw=document.documentElement.clientWidth || window.innerWidth;
          if(r.right > vw-pad){ pop.style.left = Math.round(Math.max(pad - stat.getBoundingClientRect().left, vw-pad-r.right)) + 'px'; }
        }
        function open(){ clearTimeout(closeTimer); if(!isOpen()){ renderMatrix(); closeOtherPickers('cats'); stat.classList.add('open'); btn.setAttribute('aria-expanded','true'); place(); } }
        function close(){ clearTimeout(closeTimer); pinned=false; hoverOpened=false; stat.classList.remove('open'); btn.setAttribute('aria-expanded','false'); }
        pickers.cats=close;
        pickers.books=function(){ var bs=$('booksStat'); if(bs && bs.classList.contains('open')){ bs.classList.remove('open'); var bb=$('booksStatBtn'); if(bb) bb.setAttribute('aria-expanded','false'); } };
        function scheduleClose(){ clearTimeout(closeTimer); closeTimer=setTimeout(function(){ if(!pinned && !stat.contains(document.activeElement)) close(); }, 220); }
        var canHover = window.matchMedia && matchMedia('(hover: hover)').matches;
        stat.addEventListener('mouseenter', function(){ if(canHover){ if(!isOpen()) hoverOpened=true; open(); } });
        stat.addEventListener('mouseleave', function(){ if(canHover) scheduleClose(); });
        stat.addEventListener('click', function(e){
          if(e.target.closest('[data-pick-cat]')) return;
          if(isOpen() && !hoverOpened){ close(); return; }
          pinned=true; hoverOpened=false; open();
        });
        function tiles(){ return [].slice.call(grid.querySelectorAll('.cat-row')); }
        btn.addEventListener('keydown', function(e){
          if(e.key==='ArrowDown' || e.key==='Down'){ e.preventDefault(); pinned=true; open(); var t=tiles(); if(t.length) t[0].focus(); }
        });
        grid.addEventListener('keydown', function(e){
          var t=tiles(), i=t.indexOf(document.activeElement); if(i<0) return;
          var j=null;
          if(e.key==='ArrowDown' || e.key==='Down') j=Math.min(t.length-1,i+1);
          else if(e.key==='ArrowUp' || e.key==='Up'){ if(i===0){ e.preventDefault(); btn.focus(); return; } j=i-1; }
          else if(e.key==='Home') j=0;
          else if(e.key==='End') j=t.length-1;
          if(j!==null){ e.preventDefault(); t[j].focus(); }
        });
        document.addEventListener('keydown', function(e){ if(e.key==='Escape' && isOpen()){ close(); suppressFocusOpen=true; btn.focus(); suppressFocusOpen=false; } });
        document.addEventListener('pointerdown', function(e){ if(isOpen() && !stat.contains(e.target)) close(); });
        stat.addEventListener('focusin', function(e){ if(!suppressFocusOpen && e.target.matches && e.target.matches(':focus-visible')) { pinned=true; open(); } });
        stat.addEventListener('focusout', function(e){ if(!stat.contains(e.relatedTarget)) close(); });
        window.addEventListener('resize', function(){ if(isOpen()) place(); });
        place(); // pre-position while closed so the hidden panel never widens the page on phones

        function pickCategory(id){
          close();
          if($('view-library').hidden) setView('library', true);
          // activate this category filter (clear search/video filters so the category shows fully), syncing the pills below
          state.cat=id; state.q=''; state.video='all'; $('search').value='';
          document.querySelectorAll('.seg [data-video]').forEach(function(x){ x.setAttribute('aria-pressed', String(x.dataset.video==='all')); });
          renderLibrary();
          var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
          var target=$('grid') || document.querySelector('.filters');
          if(target) target.scrollIntoView({behavior: reduce?'auto':'smooth', block:'start'});
        }
        grid.addEventListener('click', function(e){ var b=e.target.closest('[data-pick-cat]'); if(b){ e.preventDefault(); pickCategory(b.dataset.pickCat); } });
      })();

      function renderStats(){
        var view=$('view-stats');
        if(!view || !$('statsYears')) return;
        var palette=['#0891b2','#ea580c','#7c3aed','#059669','#db2777','#a16207','#2563eb','#dc2626','#0f766e','#9333ea','#4d7c0f','#57534e'];
        var monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
        var years={}, byCat={};
        books.forEach(function(b){
          var m=String(b.dateRead||'').match(/^(\d{4})-(0[1-9]|1[0-2])/);
          if(m){ (years[m[1]]||(years[m[1]]=monthNames.map(function(){return [];})))[Number(m[2])-1].push(b); }
          (b.categories||[]).forEach(function(c){byCat[c]=(byCat[c]||0)+1;});
        });
        var names=Object.keys(years).sort();
        if(!names.length) return;
        var monthPanel=document.createElement('div');
        monthPanel.className='stats-grid month-stats';
        monthPanel.style.cssText='margin-bottom:1rem;align-items:stretch';
        monthPanel.innerHTML='<section class="rcard monthly-trend" style="padding:1rem;min-width:0"><h3>Reading by month</h3>'
          +'<div style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;margin:.7rem 0"><label>Reading year <select id="readYear"></select></label><label>Month <select id="readMonth"></select></label><label>Show <select id="readMetric"><option value="books">Books finished</option><option value="pages">Pages in finished books</option></select></label></div>'
          +'<p id="readSummary" role="status"></p><div id="readLine"></div><p class="stats-note" id="readPeak"></p></section>'
          +'<section class="rcard monthly-books" style="padding:1rem;min-width:0"><h3 id="readMonthTitle">Books finished</h3><p id="readPages" class="stats-note"></p><ul id="readBooks" style="padding-inline-start:1.25rem;overflow-wrap:anywhere"></ul></section>';
        var oldGrid=view.querySelector('.stats-grid');
        oldGrid.before(monthPanel);
        var yearSel=$('readYear'),monthSel=$('readMonth'),metricSel=$('readMetric');
        yearSel.innerHTML=names.slice().reverse().map(function(y){return '<option>'+y+'</option>';}).join('');
        monthSel.innerHTML=monthNames.map(function(n,i){return '<option value="'+i+'">'+n+'</option>';}).join('');
        function total(bucket){return bucket.reduce(function(a,b){return a+b.length;},0);}
        function lastMonth(bucket){ for(var i=11;i>=0;i--) if(bucket[i].length) return i; return 0; }
        function fullYear(b){ var y=String(b.datePublished||'').match(/\b\d{4}\b/); return y?y[0]:''; }
        function bookPages(b){ var n=Number(b.pageCount||b.pages); return Number.isInteger(n)&&n>0?n:0; }
        function current(){
          var yr=yearSel.value, mon=Number(monthSel.value), buckets=years[yr], count=total(buckets);
          var pagesMode=metricSel.value==='pages';
          var pageTotal=function(list){return list.reduce(function(sum,b){return sum+bookPages(b);},0);};
          var bookValues=buckets.map(function(b){return b.length;});
          var values=pagesMode?buckets.map(pageTotal):bookValues;
          var missing=buckets.reduce(function(sum,list){return sum+list.filter(function(b){return !bookPages(b);}).length;},0);
          var max=Math.max(1,Math.max.apply(null,values));
          var curve=palette[names.indexOf(yr)%palette.length];
          $('readSummary').textContent=pagesMode?pageTotal(buckets.flat()).toLocaleString()+' recorded pages in '+yr+' | '+(pageTotal(buckets.flat())/12).toFixed(0)+' per calendar month':count+' books in '+yr+' | '+(count/12).toFixed(1)+' per calendar month';
          var peak=Math.max.apply(null,bookValues);
          $('readPeak').textContent='Busiest: '+monthNames.filter(function(_,i){return bookValues[i]===peak;}).join(', ')+' ('+peak+' books)'+(pagesMode?' | Edition page totals are counted in the month each book was finished.'+(missing?' '+missing+' books without page counts are excluded.':''):'');
          var W=540,H=186,L=pagesMode?48:29,R=24,T=14,B=36, base=H-B;
          var roundStep=pagesMode?Math.max(4,4*Math.pow(10,Math.max(0,Math.floor(Math.log10(max/4))))):4;
          var rounded=Math.ceil(max/roundStep)*roundStep;
          var unit=pagesMode?' pages':' books';
          var px=function(i){return L+i*(W-L-R)/11;};
          var py=function(n){return base-n*(base-T)/rounded;};
          var dataText=values.map(function(n,i){return monthNames[i]+': '+n.toLocaleString()+unit;}).join('; ');
          var ticks=[0,1,2,3,4].map(function(i){
            var n=rounded*i/4,y=py(n);
            return '<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" opacity=".18"/><text x="'+(L-7)+'" y="'+(y+4)+'" text-anchor="end">'+n.toLocaleString()+'</text>';
          }).join('');
          var months=monthNames.map(function(n,i){return '<text x="'+px(i)+'" y="'+(base+22)+'" text-anchor="middle">'+n.slice(0,3)+'</text>';}).join('');
          var pts=values.map(function(n,i){return px(i)+','+py(n);}).join(' ');
          var dots=values.map(function(n,i){return '<circle cx="'+px(i)+'" cy="'+py(n)+'" r="'+(i===mon?5.8:3.6)+'" fill="'+curve+'"><title>'+monthNames[i]+': '+n.toLocaleString()+unit+'</title></circle>';}).join('');
          $('readLine').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="'+esc((pagesMode?'Pages in books finished by month in ':'Books finished by month in ')+yr+'. '+dataText)+'" style="display:block;overflow:visible"><g fill="currentColor" font-size="13" font-family="inherit">'+ticks+months+'</g><line x1="'+px(mon)+'" y1="'+T+'" x2="'+px(mon)+'" y2="'+base+'" stroke="'+curve+'" opacity=".4" stroke-dasharray="4 4"/><polyline points="'+pts+'" fill="none" stroke="'+curve+'" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+dots+'</svg>';
          var list=buckets[mon].slice().sort(function(a,b){return fullYear(a).localeCompare(fullYear(b))||a.title.localeCompare(b.title);});
          $('readMonthTitle').textContent=monthNames[mon]+' '+yr+' | '+list.length+' '+(list.length===1?'book':'books');
          var known=list.filter(function(b){return bookPages(b)>0;});
          $('readPages').textContent=!list.length?'No books finished this month.':known.length===0?'Page counts are not recorded for these books.':known.reduce(function(a,b){return a+bookPages(b);},0).toLocaleString()+' pages across '+known.length+' of '+list.length+' books with recorded page counts.';
          $('readBooks').innerHTML=list.map(function(b){
            var t=esc(fullTitle(b)), y=fullYear(b);
            var name=b.href?'<a href="'+esc(b.href)+'">'+t+'</a>':t;
            return '<li style="margin:.45rem 0"><strong>'+name+'</strong><br><small>'+esc(b.author||'')+(b.author?' | ':'')+(y?'Published '+y:'Publication year not recorded')+(bookPages(b)?' | '+bookPages(b)+' pages':'')+'</small></li>';
          }).join('');
        }
        function chooseYear(){monthSel.value=String(lastMonth(years[yearSel.value]));current();}
        yearSel.addEventListener('change',chooseYear);monthSel.addEventListener('change',current);metricSel.addEventListener('change',current);
        var yearRows=names.map(function(y,i){return [y,total(years[y]),palette[i%palette.length]];});
        var categoryRows=cats.map(function(c,i){return [c.label,byCat[c.id]||0,palette[i%palette.length]];})
          .filter(function(r){return r[1]>0;}).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0]);});
        function bars(rows){
          var max=Math.max.apply(null,rows.map(function(r){return r[1];}).concat([1]));
          return rows.map(function(r){return '<li class="stat-bar"><span>'+esc(r[0])+'</span><span class="stat-track" aria-hidden="true"><i style="background:'+r[2]+';width:'+Math.round(100*r[1]/max)+'%"></i></span><strong>'+r[1]+'</strong></li>';}).join('');
        }
        $('statsYears').innerHTML=bars(yearRows);
        $('statsCategories').innerHTML=bars(categoryRows);
        chooseYear();
      }

      renderLibrary(); renderHooks(); renderStats();
      setView(location.hash.slice(1), false);
    });
  }).catch(function(err){
    var g=$('grid'); if(g) g.innerHTML='<div class="empty">Could not load the library list.</div>';
  });
})();
