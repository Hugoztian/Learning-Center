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
    var titleOrder = new Intl.Collator('en', { sensitivity:'base', numeric:true });
    function publicationSortKey(b){
      var m=String(b.datePublished || '').match(/\b\d{4}\b/);
      return m && m[0]!=='0000' ? m[0] : '';
    }
    function sortedBooks(list, field, direction){
      return list.slice().sort(function(a,b){
        var titleA=String(a.title||''), titleB=String(b.title||'');
        var result=0;
        if(field==='title'){
          result=titleOrder.compare(titleA,titleB)*direction;
        }else{
          var x=field==='published'?publicationSortKey(a):dateSortKey(a);
          var y=field==='published'?publicationSortKey(b):dateSortKey(b);
          var unknown=field==='published'?'':'0000-00-00';
          if(x===unknown || y===unknown){
            if(x!==y) return x===unknown?1:-1;
          }else{
            result=x.localeCompare(y)*direction;
          }
        }
        return result || titleOrder.compare(titleA,titleB) || String(a.slug||'').localeCompare(String(b.slug||''));
      });
    }
    books=sortedBooks(books,'read',-1);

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

      var state={ cat:'all', q:'', resource:'all', guideOnly:false, sortField:'read', sortDirection:-1, hcat:'all', hq:'' };
      var renderBooksPopList=function(){};

      function bookText(b){
        return norm([fullTitle(b), b.author, b.dateRead||'', formatDateRead(b.dateRead), b.description, (b.categories||[]).map(function(c){return catById[c]?catById[c].label:c;}).join(' '), (b.hooks||[]).map(function(h){return h.hook+' '+h.label;}).join(' ')].join(' '));
      }
      function matches(b){
        if(state.cat!=='all' && (b.categories||[]).indexOf(state.cat)<0) return false;
        if(state.resource==='video' && !videoReady(b)) return false;
        if(state.guideOnly && (b.guideStatus!=='ready' || !b.href || b.shelfOnly)) return false;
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
          +'<span class="ct" style="display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-size:.83rem">'+esc(b.title)+'</span></div>';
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
        var cssCover='<div class="cover c-'+esc(b.coverStyle||b.cover||'teal')+'"><span class="ca">'+esc(b.author||'')+'</span><span class="ct">'+esc(b.title)+'</span></div>';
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
          + '<div class="rcard-actions"><a class="btn primary" href="'+href+'">Open Learning Guide</a>'+vid+(b.map?'<a class="btn tertiary" href="'+esc((b.slug==='world-order'||b.slug==='a-true-history-of-the-united-states')?b.map.replace(/#.*$/,'#concept-map'):b.map)+'">'+((b.slug==='world-order'||b.slug==='a-true-history-of-the-united-states')?'<svg data-icon="globe" aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-.16em;flex:none"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>':'<svg data-icon="mind-map" aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-.16em;flex:none"><path d="M8.8 10.6 15.8 5.7M9.2 12h8M8.8 13.4l7 4.9"/><circle cx="6" cy="12" r="3.2"/><circle cx="18" cy="4.5" r="2.3"/><circle cx="19.5" cy="12" r="2.3"/><circle cx="18" cy="19.5" r="2.3"/></svg>')+' '+esc((b.slug==='world-order'||b.slug==='a-true-history-of-the-united-states')?'Concept Map':(b.mapLabel||'Knowledge Map'))+'</a>':'')+(b.psycheMap?'<a class="btn tertiary" href="'+esc(b.psycheMap)+'">🧭 Map of the Psyche</a>':'')+'</div>'
          + '</article>';
      }
      function renderLibrary(){
        $('catpills').innerHTML = pillHtml(state.cat, true);
        var list=sortedBooks(books.filter(matches),state.sortField,state.sortDirection);
        $('grid').innerHTML = list.length ? list.map(card).join('')
          : '<div class="empty">'+(state.resource==='video' && !books.some(videoReady) && !state.q && state.cat==='all' ? 'No videos are ready yet — the first learning video is in production.' : 'No books match these filters.')+'</div>';
        var filtered = state.cat!=='all' || state.q || state.resource!=='all' || state.guideOnly;
        $('resultsCount').textContent = 'Showing '+list.length+' of '+books.length+' book'+(books.length===1?'':'s');
        $('clearFilters').hidden = !filtered;
        var guide=$('guideReadyFilter'); if(guide) guide.setAttribute('aria-pressed', String(state.guideOnly));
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

      // ---- events
      $('catpills').addEventListener('click', function(e){ var b=e.target.closest('[data-cat]'); if(b){ state.cat=b.dataset.cat; renderLibrary(); } });
      $('hookCatpills').addEventListener('click', function(e){ var b=e.target.closest('[data-cat]'); if(b){ state.hcat=b.dataset.cat; renderHooks(); } });
      $('search').addEventListener('input', function(){ state.q=this.value; renderLibrary(); });
      $('hookSearch').addEventListener('input', function(){ state.hq=this.value; renderHooks(); });
      document.querySelectorAll('.seg [data-resource]').forEach(function(btn){
        btn.addEventListener('click', function(){ state.resource=btn.dataset.resource; document.querySelectorAll('.seg [data-resource]').forEach(function(x){ x.setAttribute('aria-pressed', String(x===btn)); }); renderLibrary(); });
      });
      var sortField=$('bookSortField'), sortDirection=$('bookSortDirection');
      function paintSortDirection(){
        var ascending=state.sortDirection===1;
        var label=state.sortField==='title'?(ascending?'A to Z':'Z to A'):(ascending?'Oldest first':'Newest first');
        sortDirection.textContent=label;
        sortDirection.setAttribute('aria-label','Reverse sort order. Current order: '+label);
      }
      if(sortField && sortDirection){
        sortField.addEventListener('change',function(){
          state.sortField=this.value;
          state.sortDirection=this.value==='title'?1:-1;
          paintSortDirection(); renderLibrary(); renderBooksPopList();
        });
        sortDirection.addEventListener('click',function(){
          state.sortDirection*=-1;
          paintSortDirection(); renderLibrary(); renderBooksPopList();
        });
        paintSortDirection();
      }
      var guideBtn=$('guideReadyFilter');
      if(guideBtn) guideBtn.addEventListener('click',function(){ state.guideOnly=!state.guideOnly; renderLibrary(); });
      $('clearFilters').addEventListener('click', function(){
        state.cat='all'; state.q=''; state.resource='all'; state.guideOnly=false; $('search').value='';
        document.querySelectorAll('.seg [data-resource]').forEach(function(x){ x.setAttribute('aria-pressed', String(x.dataset.resource==='all')); });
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
          list.innerHTML = sortedBooks(books,state.sortField,state.sortDirection).map(function(b){
            var d=formatDateRead(b.dateRead);
            return '<li role="none"><button type="button" class="books-pop-item" data-jump="'+esc(b.slug)+'">'
              + '<span><span class="bp-t">'+esc(fullTitle(b))+'</span>'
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
            state.cat='all'; state.q=''; state.resource='all'; state.guideOnly=false; $('search').value='';
            document.querySelectorAll('.seg [data-resource]').forEach(function(x){ x.setAttribute('aria-pressed', String(x.dataset.resource==='all')); });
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
          state.cat=id; state.q=''; state.resource='all'; state.guideOnly=false; $('search').value='';
          document.querySelectorAll('.seg [data-resource]').forEach(function(x){ x.setAttribute('aria-pressed', String(x.dataset.resource==='all')); });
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
        monthPanel.className='month-stats';
        monthPanel.style.cssText='display:grid;grid-template-columns:minmax(0,1fr);gap:1rem;margin-bottom:1rem';
        monthPanel.innerHTML='<section class="rcard monthly-trend" style="display:block;box-sizing:border-box;min-width:0;width:calc(100vw - 2 * clamp(12px,2vw,32px));max-width:none;margin-inline:calc(50% - 50vw + clamp(12px,2vw,32px));padding:clamp(.8rem,2vw,1.4rem)"><h3>Reading history</h3>'
          +'<style>.month-stats .trend-controls{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;margin:.65rem 0}.month-stats .trend-controls[hidden]{display:none}.month-stats .trend-controls strong{font-size:.78rem;margin-right:.25rem}.month-stats .trend-controls button{border:1px solid var(--line,currentColor);background:transparent;color:inherit;border-radius:.55rem;padding:.32rem .6rem;font:inherit;font-size:.8rem;cursor:pointer}.month-stats .trend-controls button[aria-pressed=true]{background:#0e7490;color:#fff;border-color:#0e7490}.month-stats .trend-controls button:focus-visible{outline:2px solid currentColor;outline-offset:2px}.month-stats #readLine svg{display:block;width:100%}.month-stats #readLine [data-point]{cursor:pointer}</style>'
          +'<div id="trendScale" class="trend-controls" role="group" aria-label="Chart interval"><strong>View</strong><button type="button" data-scale="month">Month</button><button type="button" data-scale="year">Year</button></div>'
          +'<div id="trendMetric" class="trend-controls" role="group" aria-label="Chart measure"><strong>Show</strong><button type="button" data-metric="books">Books</button><button type="button" data-metric="pages">Pages</button></div>'
          +'<div id="trendYears" class="trend-controls" role="group" aria-label="Filter history by reading year"><strong>Range</strong><button type="button" data-range="all">All years</button>'+names.map(function(y){return '<button type="button" data-range="'+y+'">'+y+'</button>';}).join('')+'</div>'
          +'<p id="readSummary" role="status"></p><div id="readLine"></div><p class="stats-note" id="readPeak"></p></section>'
          +'<section class="rcard monthly-books" style="display:block;padding:1rem;min-width:0"><h3>Books in the selected period</h3>'
          +'<div id="trendDetailYears" class="trend-controls" role="group" aria-label="Choose the year to inspect"><strong>Year</strong>'+names.map(function(y){return '<button type="button" data-detail-year="'+y+'">'+y+'</button>';}).join('')+'</div>'
          +'<div id="trendMonths" class="trend-controls" role="group" aria-label="Choose the month to inspect"><strong>Month</strong>'+monthNames.map(function(n,i){return '<button type="button" data-month="'+i+'" aria-label="'+n+'">'+n.slice(0,3)+'</button>';}).join('')+'</div>'
          +'<h4 id="readMonthTitle" aria-live="polite"></h4><p id="readPages" class="stats-note"></p><ul id="readBooks" style="padding-inline-start:1.25rem;overflow-wrap:anywhere"></ul></section>';
        var oldGrid=view.querySelector('.stats-grid');
        oldGrid.before(monthPanel);
        function total(bucket){return bucket.reduce(function(a,b){return a+b.length;},0);}
        function lastMonth(bucket){for(var i=11;i>=0;i--) if(bucket[i].length) return i; return 0;}
        function fullYear(b){var y=String(b.datePublished||'').match(/\b\d{4}\b/);return y?y[0]:'';}
        function bookPages(b){var n=Number(b.pageCount||b.pages);return Number.isInteger(n)&&n>0?n:0;}
        function pageTotal(list){return list.reduce(function(sum,b){return sum+bookPages(b);},0);}
        function color(y){return palette[names.indexOf(y)%palette.length];}
        var scale='month', metric='books', range='all', yr=names[names.length-1], mon=lastMonth(years[yr]), plotted=[];
        function toggle(group,attr,value){
          $(group).querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute(attr)===String(value)));});
        }
        function current(){
          var yearly=scale==='year', pagesMode=metric==='pages';
          $('trendYears').hidden=yearly;
          $('trendMonths').hidden=yearly;
          $('trendDetailYears').hidden=!yearly&&range!=='all';
          toggle('trendScale','data-scale',scale);
          toggle('trendMetric','data-metric',metric);
          toggle('trendYears','data-range',range);
          toggle('trendDetailYears','data-detail-year',yr);
          toggle('trendMonths','data-month',mon);
          plotted=[];
          (yearly||range==='all'?names:[range]).forEach(function(y){
            if(yearly) plotted.push({y:y,m:null,label:y,books:years[y].flat()});
            else years[y].forEach(function(list,i){plotted.push({y:y,m:i,label:monthNames[i]+' '+y,books:list});});
          });
          plotted.forEach(function(entry){entry.n=pagesMode?pageTotal(entry.books):entry.books.length;});
          var sum=plotted.reduce(function(a,p){return a+p.n;},0);
          var max=Math.max.apply(null,plotted.map(function(p){return p.n;}).concat([0]));
          var unit=pagesMode?' pages':' books', span=yearly||range==='all'?names[0]+'–'+names[names.length-1]:range;
          $('readSummary').textContent=sum.toLocaleString()+(pagesMode?' recorded pages':' books finished')+' · '+span;
          var peaks=plotted.filter(function(p){return p.n===max;});
          $('readPeak').textContent=(max?'Peak: '+peaks.slice(0,4).map(function(p){return p.label;}).join(', ')+(peaks.length>4?' and '+(peaks.length-4)+' more':'')+' ('+max.toLocaleString()+unit+').':'')+(pagesMode?' Edition pages are counted when each book was finished. Books without page counts are excluded.':'');
          var W=Math.max(240,$('readLine').clientWidth||900),H=W<480?220:300,L=pagesMode?57:33,R=22,T=17,base=H-35;
          var raw=Math.max(max,4)/4, mag=Math.pow(10,Math.floor(Math.log10(raw))), f=raw/mag;
          var rounded=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*mag*4;
          var px=function(i){return L+i*(W-L-R)/Math.max(1,plotted.length-1);};
          var py=function(n){return base-n*(base-T)/rounded;};
          var active=plotted.findIndex(function(p){return p.y===yr&&(yearly||p.m===mon);});
          var ticks=[0,1,2,3,4].map(function(i){
            var n=rounded*i/4,y=py(n);
            return '<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" opacity=".18"/><text x="'+(L-7)+'" y="'+(y+4)+'" text-anchor="end">'+n.toLocaleString()+'</text>';
          }).join('');
          var isAll=!yearly&&range==='all';
          var labelStep=Math.max(1,Math.ceil(12/Math.max(2,Math.floor((W-L-R)/42))));
          var labels=plotted.map(function(p,i){
            var k=isAll?i/12:i,last=isAll?names.length-1:plotted.length-1;
            if(k%1!==0||(k!==last&&(k%labelStep!==0||last-k<labelStep)))return '';
            var label=isAll||yearly?p.y:monthNames[p.m].slice(0,3);
            return '<text x="'+px(i)+'" y="'+(base+21)+'" text-anchor="middle">'+label+'</text>';
          }).join('');
          // Cubic segments use horizontal tangents; interpolation cannot overshoot either recorded value.
          var path=plotted.map(function(p,i){
            var x=px(i), y=py(p.n);
            if(!i)return 'M '+x+' '+y;
            var prev=px(i-1), dx=(x-prev)/3;
            return ' C '+(prev+dx)+' '+py(plotted[i-1].n)+' '+(x-dx)+' '+y+' '+x+' '+y;
          }).join('');
          var stops=plotted.map(function(p,i){
            if(i&&p.y===plotted[i-1].y)return '';
            var end=i+1;while(end<plotted.length&&plotted[end].y===p.y)end++;
            return '<stop offset="'+(i/(plotted.length-1))+'" stop-color="'+color(p.y)+'"/><stop offset="'+Math.min(1,(end-.5)/(plotted.length-1))+'" stop-color="'+color(p.y)+'"/>';
          }).join('');
          var selected=active<0?'': '<line x1="'+px(active)+'" y1="'+T+'" x2="'+px(active)+'" y2="'+base+'" stroke="'+color(yr)+'" opacity=".55" stroke-dasharray="3 4"/>';
          var dots=plotted.map(function(p,i){
            var step=(W-L-R)/Math.max(1,plotted.length-1);
            return ((!isAll||p.m===0||i===active)?'<circle cx="'+px(i)+'" cy="'+py(p.n)+'" r="'+(i===active?5:3)+'" fill="'+color(p.y)+'"/>':'')+'<rect data-point="'+i+'" x="'+(px(i)-step/2)+'" y="'+T+'" width="'+step+'" height="'+(base-T)+'" fill="transparent"><title>'+p.label+': '+p.n.toLocaleString()+unit+'</title></rect>';
          }).join('');
          $('readLine').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc((pagesMode?'Pages in books finished':'Books finished')+' by '+scale+', '+span+'. Choose a date using the controls below the chart.')+'"><defs><linearGradient id="readingHistoryColors">'+stops+'</linearGradient></defs><g fill="currentColor" font-size="12" font-family="inherit">'+ticks+labels+'</g>'+selected+'<path d="'+path+'" fill="none" stroke="url(#readingHistoryColors)" stroke-width="2.5" stroke-linecap="round"/>'+dots+'</svg>';
          var list=(yearly?years[yr].flat():years[yr][mon]).slice().sort(function(a,b){return fullYear(a).localeCompare(fullYear(b))||a.title.localeCompare(b.title);});
          $('readMonthTitle').textContent=(yearly?yr:monthNames[mon]+' '+yr)+' | '+list.length+' '+(list.length===1?'book':'books');
          var known=list.filter(function(b){return bookPages(b)>0;});
          $('readPages').textContent=!list.length?'No books finished in this period.':!known.length?'Page counts are not recorded for these books.':pageTotal(known).toLocaleString()+' pages across '+known.length+' of '+list.length+' books with recorded page counts.';
          $('readBooks').innerHTML=list.map(function(b){
            var t=esc(fullTitle(b)), y=fullYear(b);
            var name=b.href?'<a href="'+esc(b.href)+'">'+t+'</a>':t;
            return '<li style="margin:.45rem 0"><strong>'+name+'</strong><br><small>'+esc(b.author||'')+(b.author?' | ':'')+(y?'Published '+y:'Publication year not recorded')+(bookPages(b)?' | '+bookPages(b)+' pages':'')+'</small></li>';
          }).join('');
        }
        monthPanel.addEventListener('click',function(e){
          var p=e.target.closest('[data-point]'), b=e.target.closest('button');
          if(p){var next=plotted[Number(p.dataset.point)];yr=next.y;if(next.m!==null)mon=next.m;}
          else if(b){
            if(b.dataset.scale){scale=b.dataset.scale;if(scale==='month'&&range!=='all')yr=range;}
            else if(b.dataset.metric)metric=b.dataset.metric;
            else if(b.dataset.range){range=b.dataset.range;if(range!=='all'){yr=range;mon=lastMonth(years[yr]);}}
            else if(b.dataset.detailYear){yr=b.dataset.detailYear;mon=lastMonth(years[yr]);}
            else if(b.dataset.month!==undefined)mon=Number(b.dataset.month);
            else return;
          } else return;
          current();
        });
        if(window.ResizeObserver){
          var lastWidth=0;
          new ResizeObserver(function(entries){var w=Math.round(entries[0].contentRect.width);if(w>0&&w!==lastWidth){lastWidth=w;current();}}).observe($('readLine'));
        }

        var yearRows=names.map(function(y,i){return [y,total(years[y]),palette[i%palette.length]];});
        var categoryRows=cats.map(function(c,i){return [c.label,byCat[c.id]||0,palette[i%palette.length]];})
          .filter(function(r){return r[1]>0;}).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0]);});
        function bars(rows){
          var max=Math.max.apply(null,rows.map(function(r){return r[1];}).concat([1]));
          return rows.map(function(r){return '<li class="stat-bar"><span>'+esc(r[0])+'</span><span class="stat-track" aria-hidden="true"><i style="background:'+r[2]+';width:'+Math.round(100*r[1]/max)+'%"></i></span><strong>'+r[1]+'</strong></li>';}).join('');
        }
        $('statsYears').innerHTML=bars(yearRows);
        $('statsCategories').innerHTML=bars(categoryRows);
        current();
      }

      renderLibrary(); renderHooks(); renderStats();
      setView(location.hash.slice(1), false);
    });
  }).catch(function(err){
    var g=$('grid'); if(g) g.innerHTML='<div class="empty">Could not load the library list.</div>';
  });
})();
