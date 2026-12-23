/* Learning Center interactive visuals (no external dependencies):
   shared hover popover, knowledge map, flow + behavior charts, leverage chart.
   Hosts: <div data-viz="map|flows|leverage|stages|cheese|message|ladder|kahneman|episodes" data-src="...json">. Data lives in each book folder, so any book can ship its own. */
(function(){
'use strict';
var NS='http://www.w3.org/2000/svg';
function S(name,attrs,parent,text){ var n=document.createElementNS(NS,name); if(attrs){ for(var k in attrs){ n.setAttribute(k,attrs[k]); } } if(text!=null) n.textContent=text; if(parent) parent.appendChild(n); return n; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function isTouch(){ return !!(window.matchMedia && matchMedia('(hover: none)').matches); }
function reduced(){ return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

/* ---------- shared popover ---------- */
var Pop=(function(){
  var n=document.createElement('div'); n.className='vizpop'; n.id='vizPop'; n.setAttribute('role','tooltip'); document.body.appendChild(n);
  var cur={pinned:false,go:null,onHide:null,sy:0};
  var dockClose=false;
  function render(c,pinned){
    var s='<div class="vp-head"><b>'+esc(c.title)+'</b>'+(c.chip?'<span class="vp-chip" style="--c:'+esc(c.color||'var(--teal)')+'">'+esc(c.chip)+'</span>':'')+'</div>';
    if(c.readout) s+='<div class="vp-read">'+esc(c.readout)+'</div>';
    if(c.explain) s+='<p class="vp-exp">'+esc(c.explain)+'</p>';
    if(c.example) s+='<div class="vp-ex"><span>'+esc(c.exLabel||'Example')+'</span>'+esc(c.example)+'</div>';
    if(pinned||dockClose){ s+='<div class="vp-actions">'+(c.go?'<button type="button" class="vp-go">'+esc(c.goLabel||'Jump to chapter →')+'</button>':'')+'<button type="button" class="vp-x">Close</button></div>'; }
    else if(c.hint){ s+='<div class="vp-hint">'+esc(c.hint)+'</div>'; }
    return s;
  }
  /* Non-occluding placement: a hit-map of every interactive target (.vz-t) around the chart is sampled once per chart/scroll position,
     then a grid of candidate positions is scored by the interactive area each would cover (central hubs and the hovered target weigh most;
     distance is only a tie-breaker). The tooltip therefore opens outward into free space instead of sitting on nodes, bars or points. */
  var hm=null;
  function hostOf(el,pt){
    var e=el; if(!e && pt){ try{ e=document.elementFromPoint(pt.x,pt.y); }catch(x){} }
    return (e && e.closest && e.closest('.mm-host,.viz-card,[data-viz]')) || null;
  }
  function buildMap(host){
    var vw=document.documentElement.clientWidth, vh=window.innerHeight, C=20;
    var hr=host?host.getBoundingClientRect():{left:0,top:0,right:vw,bottom:vh,width:vw,height:vh};
    var x0=Math.max(0,Math.floor(hr.left-380)), x1=Math.min(vw,Math.ceil(hr.right+380)), y0=Math.max(0,Math.floor(hr.top-260)), y1=Math.min(vh,Math.ceil(hr.bottom+260));
    var cols=Math.max(1,Math.ceil((x1-x0)/C)), rows=Math.max(1,Math.ceil((y1-y0)/C));
    var w=new Float32Array(cols*rows), own=new Array(cols*rows);
    var ccx=(hr.left+hr.right)/2, ccy=(hr.top+hr.bottom)/2, rad=0.35*Math.max(hr.right-hr.left,hr.bottom-hr.top)||1;
    var pe=n.style.pointerEvents; n.style.pointerEvents='none';
    for(var j=0;j<rows;j++) for(var i=0;i<cols;i++){
      var px=x0+i*C+C/2, py=y0+j*C+C/2, e=document.elementFromPoint(px,py), t=e&&e.closest?e.closest('.vz-t'):null;
      if(!t) continue;
      var wt=t.classList.contains('edge-hit')?0.4:10, c=Math.max(0,1-Math.hypot(px-ccx,py-ccy)/rad);
      w[j*cols+i]=wt*(1+2*c); own[j*cols+i]=t;
    }
    n.style.pointerEvents=pe;
    /* thin or small targets (dots, bars, labels) can slip between the sampling points, so also mark every cell their rectangle touches */
    [].forEach.call((host||document).querySelectorAll('.vz-t'),function(t){
      if(t.classList.contains('edge-hit')) return;
      var r=t.getBoundingClientRect(); if(r.width<=0||r.height<=0||r.right<x0||r.left>x1||r.bottom<y0||r.top>y1) return;
      var i0=Math.max(0,Math.floor((r.left-x0)/C)), i1=Math.min(cols-1,Math.floor((r.right-x0)/C)), j0=Math.max(0,Math.floor((r.top-y0)/C)), j1=Math.min(rows-1,Math.floor((r.bottom-y0)/C));
      for(var j=j0;j<=j1;j++) for(var i=i0;i<=i1;i++){
        var c=Math.max(0,1-Math.hypot(x0+i*C+C/2-ccx,y0+j*C+C/2-ccy)/rad), v=10*(1+2*c), k=j*cols+i;
        if(w[k]<v){ w[k]=v; own[k]=t; }
      }
    });
    return {host:host,x0:x0,y0:y0,C:C,cols:cols,rows:rows,w:w,own:own,key:[vw,vh,Math.round(window.scrollX),Math.round(window.scrollY)].join('|'),last:null,lastEl:null};
  }
  /* ---- opt-in behaviour for spider-web maps (host.mm-web) only ---- */
  function isWeb(host){ return !!(host && host.classList && host.classList.contains('mm-web')); }
  function rectsOf(host,sel){ return [].map.call(host.querySelectorAll(sel),function(t){ return t.getBoundingClientRect(); }).filter(function(r){ return r.width>0 && r.height>0; }); }
  function nodeRects(host){ return [].map.call(host.querySelectorAll('g.node'),function(g){ return (g.querySelector('rect,circle')||g).getBoundingClientRect(); }); }
  function hits(x,y,w,h,list,pad){ pad=pad||0; for(var i=0;i<list.length;i++){ var r=list[i]; if(x<r.right+pad && x+w>r.left-pad && y<r.bottom+pad && y+h>r.top-pad) return true; } return false; }
  var dockHost=null, spacer=null;
  function undock(){
    if(!dockHost) return;
    n.classList.remove('web-dock'); n.style.position=''; n.style.width=''; n.style.maxWidth=''; n.style.left=''; n.style.top='';
    if(n.parentNode!==document.body) document.body.appendChild(n);
    if(spacer && spacer.parentNode) spacer.parentNode.removeChild(spacer);
    spacer=null; dockHost=null; dockClose=false;
  }
  /* Docked card: sits in normal flow directly below the map card, so it can never cover a node. */
  function dock(host,pinned){
    var card=host.closest('.viz-card')||host;
    if(dockHost!==host){
      undock();
      dockHost=host;
      spacer=document.createElement('div'); spacer.className='web-dock-slot';
      card.parentNode.insertBefore(spacer,card.nextSibling);
      spacer.appendChild(n);
    }
    dockClose=!pinned;
    if(!pinned && !n.querySelector('.vp-x')){ var a=document.createElement('div'); a.className='vp-actions'; a.innerHTML='<button type="button" class="vp-x">Close</button>'; n.appendChild(a); }
    n.classList.add('web-dock'); n.classList.toggle('pinned',true);
    n.style.position='static'; n.style.left=''; n.style.top=''; n.style.width='auto'; n.style.maxWidth='none';
  }
  /* Web placement: scan the whole viewport on a fine grid; a spot that touches any node is rejected.
     Among node-free spots prefer ones that also miss the part labels, then the closest to the node. */
  function placeWeb(rect,pt,el,host){
    var vw=document.documentElement.clientWidth, vh=window.innerHeight, m=8;
    n.style.maxWidth=Math.min(320,vw-2*m)+'px'; n.style.left='0px'; n.style.top='0px';
    var w=n.offsetWidth, h=n.offsetHeight;
    var ax=rect?rect.left+rect.width/2:pt.x, ay=rect?rect.top+rect.height/2:pt.y;
    var nodes=nodeRects(host), labs=rectsOf(host,'.web-label text');
    if(vw<=640){ return false; }
    var best=null, bestLab=null, step=6;
    for(var y=m; y<=vh-h-m+0.5; y+=step) for(var x=m; x<=vw-w-m+0.5; x+=step){
      if(hits(x,y,w,h,nodes,6)) continue;
      var d=Math.hypot(x+w/2-ax,y+h/2-ay);
      if(!best||d<best.d) best={x:x,y:y,d:d};
      if(!hits(x,y,w,h,labs,4) && (!bestLab||d<bestLab.d)) bestLab={x:x,y:y,d:d};
    }
    var pick=bestLab||best;
    if(!pick) return false;
    n.style.left=Math.round(pick.x)+'px'; n.style.top=Math.round(pick.y)+'px';
    return true;
  }
  function place(pt,rect,el){
    var vw=document.documentElement.clientWidth, vh=window.innerHeight, m=8, top0=72;
    n.style.maxWidth=Math.min(320,vw-2*m)+'px'; n.style.left='0px'; n.style.top='0px';
    var w=n.offsetWidth, h=n.offsetHeight;
    var ax=rect?rect.left+rect.width/2:pt.x, ay=rect?rect.top+rect.height/2:pt.y;
    var host=hostOf(el,rect?{x:ax,y:ay}:pt);
    /* Chip War on narrow screens: the stacked mobile map and the ladder fill the whole width, so no floating spot
       is free of nodes or bars. Show the explanation as a docked card directly below the chart instead. */
    /* Chip War on desktop: with 31 concept nodes the map fills the card, and the default search (limited to a
       window around the hovered node) sometimes settles on a spot over other nodes. Scan the whole viewport for a
       spot that touches no node (as the spider-web maps do); if none exists, dock the card below the map.
       Scoped to the Chip War knowledge map so every other book keeps its current tooltip placement. */
    if(vw>640 && /\/books\/(chip-war|intelligent-investor|how-to-win-friends|the-hero-with-a-thousand-faces|the-almanack-of-naval-ravikant|the-design-of-everyday-things)\//.test(location.pathname) && host && host.id==='mindmap'){
      if(dockHost && dockHost!==host) undock();
      if(placeWeb(rect,pt,el,host)){ if(dockHost) undock(); return; }
      dock(host,cur.pinned); return;
    }
    if(vw<=640 && /\/books\/(chip-war|immune|intelligent-investor|how-to-win-friends|the-hero-with-a-thousand-faces|the-almanack-of-naval-ravikant|the-design-of-everyday-things)\//.test(location.pathname) && host && host.matches && host.matches('#mindmap, #ladderHost, [data-viz="ladder"]')){
      dock(host,cur.pinned); return;
    }
    if(isWeb(host)){
      if(dockHost && dockHost!==host) undock();
      if(placeWeb(rect,pt,el,host)){ if(dockHost) undock(); return; }
      dock(host,cur.pinned); return;
    }
    if(dockHost) undock();
    var key=[vw,vh,Math.round(window.scrollX),Math.round(window.scrollY)].join('|');
    if(!hm || hm.host!==host || hm.key!==key) hm=buildMap(host);
    var narrow=vw<700, xlo=narrow?m:Math.max(m,ax-w-300), xhi=narrow?vw-w-m:Math.min(vw-w-m,ax+300), ylo=narrow?top0:Math.max(top0,ay-h-260), yhi=narrow?vh-h-m:Math.min(vh-h-m,ay+260);
    if(xhi<xlo){ xlo=xhi=clamp(ax-w/2,m,Math.max(m,vw-w-m)); } if(yhi<ylo){ ylo=yhi=clamp(ay-h/2,m,Math.max(m,vh-h-m)); }
    var best=null, step=narrow?16:20, SS=narrow?12:10;
    function cost(x,y){
      var c=0;
      for(var yy=y+SS/2; yy<y+h; yy+=SS) for(var xx=x+SS/2; xx<x+w; xx+=SS){
        var i=Math.floor((xx-hm.x0)/hm.C), j=Math.floor((yy-hm.y0)/hm.C);
        if(i<0||j<0||i>=hm.cols||j>=hm.rows) continue;
        var k=j*hm.cols+i, v=hm.w[k]; if(!v) continue; c+=v; if(el && hm.own[k]===el) c+=20;
      }
      if(rect){ if(x<rect.right+10 && x+w>rect.left-10 && y<rect.bottom+10 && y+h>rect.top-10) c+=400; }
      else if(x<pt.x+16 && x+w>pt.x-16 && y<pt.y+16 && y+h>pt.y-16) c+=400;
      return c+Math.hypot(x+w/2-ax,y+h/2-ay)*0.06;
    }
    function tryAt(x,y){ x=clamp(x,m,Math.max(m,vw-w-m)); y=clamp(y,m,Math.max(m,vh-h-m)); var c=cost(x,y); if(!best||c<best.c) best={x:x,y:y,c:c}; }
    for(var y=ylo;y<=yhi+0.5;y+=step) for(var x=xlo;x<=xhi+0.5;x+=step) tryAt(x,y);
    tryAt(xlo,ylo); tryAt(xhi,ylo); tryAt(xlo,yhi); tryAt(xhi,yhi);
    if(!rect && hm.last && hm.lastEl===el && n.classList.contains('on')){ var pc=cost(hm.last.x,hm.last.y); if(pc<=best.c+4) best={x:hm.last.x,y:hm.last.y,c:pc}; }
    hm.last={x:best.x,y:best.y}; hm.lastEl=el;
    n.style.left=Math.round(best.x)+'px'; n.style.top=Math.round(best.y)+'px';
  }
  function show(c,o){
    o=o||{}; cur.pinned=!!o.pinned; cur.el=o.el||null; cur.go=c.go||null; cur.onHide=o.onHide||null; cur.sy=window.scrollY; cur.t=Date.now();
    dockClose=false;
    n.innerHTML=render(c,cur.pinned); n.classList.toggle('pinned',cur.pinned);
    place(o.pt,o.rect||null,o.el||null); n.classList.add('on'); n.setAttribute('aria-hidden','false');
  }
  function move(pt){ if(!cur.pinned && n.classList.contains('on')) place(pt,null,cur.el); }
  function hide(force){
    if(cur.pinned && !force) return;
    if(force) hm=null;
    var cb=cur.onHide; cur.pinned=false; cur.onHide=null; cur.go=null;
    n.classList.remove('on','pinned'); n.setAttribute('aria-hidden','true'); if(dockHost) undock(); if(cb) cb();
  }
  n.addEventListener('click',function(e){
    var b=e.target.closest('button'); if(!b) return;
    if(dockHost && !cur.pinned && b.classList.contains('vp-x')){ hide(true); return; }
    if(Date.now()-(cur.t||0)<450) return; /* ignore the ghost click that follows the tap which opened the popover */
    if(b.classList.contains('vp-go') && cur.go){ var g=cur.go; hide(true); g(); } else if(b.classList.contains('vp-x')){ hide(true); }
  });
  document.addEventListener('pointerdown',function(e){ if(cur.pinned && !n.contains(e.target) && !(e.target.closest && e.target.closest('.vz-t'))) hide(true); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') hide(true); });
  window.addEventListener('scroll',function(){ if(dockHost) return; if(n.classList.contains('on') && Math.abs(window.scrollY-cur.sy)>36) hide(true); },{passive:true});
  return {show:show,move:move,hide:hide,node:n,isOn:function(){return n.classList.contains('on');}};
})();

function jump(anchor){
  var t=document.querySelector(anchor); if(!t) return;
  if(t.tagName==='DETAILS') t.open=true;
  t.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});
  try{ history.replaceState(null,'',anchor); }catch(e){}
  t.classList.remove('flash-target'); void t.offsetWidth; t.classList.add('flash-target');
  setTimeout(function(){ t.classList.remove('flash-target'); },1600);
}

/* generic hover / focus / tap binding for any SVG element */
var pinnedEl=null;
function bindTip(g,o){
  g.classList.add('vz-t');
  function content(pin){ var c=o.content(); if(pin && o.go){ c.go=o.go; c.goLabel=o.goLabel; } return c; }
  g.addEventListener('pointerenter',function(e){ if(e.pointerType==='touch') return; if(o.enter) o.enter(); Pop.show(content(false),o.anchor==='rect'?{rect:g.getBoundingClientRect(),el:g}:{pt:{x:e.clientX,y:e.clientY},el:g}); });
  g.addEventListener('pointermove',function(e){ if(e.pointerType==='touch'||o.anchor==='rect') return; Pop.move({x:e.clientX,y:e.clientY}); });
  g.addEventListener('pointerleave',function(e){ if(e.pointerType==='touch') return; if(o.leave) o.leave(); Pop.hide(); });
  g.addEventListener('focus',function(){ if(o.enter) o.enter(); Pop.show(content(false),{rect:g.getBoundingClientRect(),el:g}); });
  g.addEventListener('blur',function(){ if(pinnedEl!==g){ if(o.leave) o.leave(); Pop.hide(); } });
  g.addEventListener('keydown',function(e){ if((e.key==='Enter'||e.key===' ') && o.go){ e.preventDefault(); Pop.hide(true); if(o.leave) o.leave(); o.go(); } });
  g.addEventListener('click',function(e){
    var touch=(e.pointerType==='touch') || (e.pointerType!=='mouse' && e.pointerType!=='pen' && isTouch());
    if(touch){
      if(pinnedEl===g){ Pop.hide(true); if(o.go) o.go(); return; }
      if(o.enter) o.enter(); pinnedEl=g;
      var wh=g.closest('.mm-host'); if(wh && wh.classList.contains('mm-web')){ [].forEach.call(wh.querySelectorAll('g.node.tapped'),function(q){ q.classList.remove('tapped'); }); g.classList.add('tapped'); }
      Pop.show(content(true),{rect:g.getBoundingClientRect(),el:g,pinned:true,onHide:function(){ if(pinnedEl===g) pinnedEl=null; g.classList.remove('tapped'); if(o.leave) o.leave(); }});
    } else if(o.go){ Pop.hide(true); if(o.leave) o.leave(); o.go(); }
  });
}

/* ---------- knowledge map ---------- */
function MindMap(host,data){
  var reg={}, nodeEls={}, edgeEls={}, builtW=0, builtMode='', svg;
  var n=data.pillars.length;
  reg.root={id:'root',kind:'root',d:data.root,parent:null,children:[],ci:-1,chip:data.root.chip,anchor:data.root.anchor};
  data.pillars.forEach(function(p,i){
    reg[p.id]={id:p.id,kind:'pillar',d:p,parent:'root',children:[],ci:i,chip:p.chip,anchor:p.anchor,side:p.side||(i<Math.ceil(n/2)?'left':'right')};
    reg.root.children.push(p.id);
    (p.children||[]).forEach(function(c){ reg[c.id]={id:c.id,kind:'concept',d:c,parent:p.id,children:[],ci:i,chip:p.chip,anchor:c.anchor||p.anchor}; reg[p.id].children.push(c.id); });
  });
  function title(id){ var d=reg[id].d; return d.title||(Array.isArray(d.label)?d.label.join(' '):d.label); }
  function colorOf(id){ var r=reg[id]; return r.ci<0?'var(--teal)':'var(--pc'+r.ci+')'; }
  function related(id){ var set={}, cur=id; while(cur){ set[cur]=1; cur=reg[cur].parent; } (function down(i){ reg[i].children.forEach(function(c){ set[c]=1; down(c); }); })(id); return set; }
  function focus(id){ var set=related(id); host.classList.add('has-focus'); Object.keys(nodeEls).forEach(function(k){ nodeEls[k].classList.toggle('hl',!!set[k]); }); Object.keys(edgeEls).forEach(function(k){ edgeEls[k].classList.toggle('hl',!!set[k]); }); }
  function blur(){ host.classList.remove('has-focus'); Object.keys(nodeEls).forEach(function(k){ nodeEls[k].classList.remove('hl','pinned'); }); Object.keys(edgeEls).forEach(function(k){ edgeEls[k].classList.remove('hl'); }); }
  function nodeContent(id){ var r=reg[id], d=r.d; return {title:title(id),chip:r.chip,color:colorOf(id),explain:d.explain,example:d.example,hint:'Click node to jump to chapter'}; }
  function edgeContent(id){ var r=reg[id], d=r.d, p=r.parent; return {title:title(p)+' → '+title(id),chip:r.chip,color:colorOf(id),explain:(d.link?d.link+' ':'')+(r.kind==='pillar'?'Part of the whole book.':'Part of '+title(p)+'.'),example:d.example,hint:'Click to jump to chapter'}; }

  function measure(str,pillar){ var g=S('g',{class:'node'+(pillar?' node-pillar':'')},svg), t=S('text',{},g,str), w=0; try{ w=t.getComputedTextLength(); }catch(e){} svg.removeChild(g); return w||str.length*7; }
  function curve(x1,y1,x2,y2){ var mx=(x1+x2)/2; return 'M'+x1.toFixed(1)+' '+y1.toFixed(1)+' C'+mx.toFixed(1)+' '+y1.toFixed(1)+' '+mx.toFixed(1)+' '+y2.toFixed(1)+' '+x2.toFixed(1)+' '+y2.toFixed(1); }
  function lines(g,arr,cx,cy,lh){ var k=arr.length; arr.forEach(function(s,i){ S('text',{x:cx.toFixed(1),y:(cy+(i-(k-1)/2)*lh).toFixed(1),'text-anchor':'middle'},g,s); }); }

  function addEdge(id,d,layer){
    var r=reg[id], g=S('g',{class:'edgeg c'+Math.max(0,r.ci)},layer);
    S('path',{class:'edge',d:d},g); var hit=S('path',{class:'edge-hit',d:d},g);
    edgeEls[id]=g;
    bindTip(hit,{content:function(){return edgeContent(id);},enter:function(){focus(id);},leave:blur,go:function(){jump(r.anchor);},goLabel:'Jump to chapter →'});
  }
  function addNode(id,x,y,w,h,txt,cls,fs){
    var r=reg[id], g=S('g',{class:'node '+cls+' c'+Math.max(0,r.ci),tabindex:0,role:'button','aria-label':title(id)+'. '+(r.chip||'')+'. Press Enter to jump to the chapter.','data-id':id},nodeLayer);
    S('rect',{class:'pill',x:x.toFixed(1),y:y.toFixed(1),width:w.toFixed(1),height:h,rx:cls.indexOf('pillar')>=0?12:h/2},g);
    lines(g,Array.isArray(txt)?txt:[txt],x+w/2,y+h/2,Array.isArray(txt)&&txt.length>1?16:0);
    if(fs){ [].forEach.call(g.querySelectorAll('text'),function(t){ t.style.fontSize=fs+'px'; }); }
    nodeEls[id]=g;
    bindTip(g,{anchor:'rect',content:function(){return nodeContent(id);},enter:function(){focus(id);},leave:blur,go:function(){jump(r.anchor);},goLabel:'Jump to chapter →'});
    return g;
  }
  var nodeLayer;

  /* ---------- spider-web layout (opt-in with "layout":"web"; other maps are unchanged) ----------
     Central hub, one coloured radial spoke per part (data.spokes), chapter-group pillars and their concepts
     placed by data.pos (centres, hub at 0,0), faint concentric rings and web threads between neighbouring
     strands, cross-part links (data.cross) as dashed curved threads, part labels outside the web.
     On narrow screens the web keeps its natural size and the host scrolls sideways, so labels stay readable. */
  function web(edgeLayer){
    var C=data.web||{}, pos=data.pos||{}, spokes=data.spokes||[], narrow=host.clientWidth<640;
    host.classList.add('mm-web');
    function txtW(str,cls){ var g=S('g',{class:'node '+cls},svg), t=S('text',{},g,str), w=0; try{ w=t.getComputedTextLength(); }catch(e){} svg.removeChild(g); return w||str.length*7; }
    function wrap(label,maxw){
      if(Array.isArray(label)) return label;
      if(txtW(label,'node-concept')+20<=maxw) return [label];
      var words=String(label).split(' '), best=null;
      for(var k=1;k<words.length;k++){ var a=words.slice(0,k).join(' '), b=words.slice(k).join(' '); var w=Math.max(txtW(a,'node-concept'),txtW(b,'node-concept')); if(!best||w<best.w) best={w:w,l:[a,b]}; }
      return best?best.l:[label];
    }
    var hubR=C.hubR||56, maxw=C.maxLabel||112, box={};
    function setBox(id,cx,cy,w,h,ln){ box[id]={cx:cx,cy:cy,w:w,h:h,lines:ln}; }
    setBox('root',0,0,2*hubR,2*hubR);
    var partOf={};
    spokes.forEach(function(sp,si){ (sp.pillars||[]).forEach(function(pid){ partOf[pid]=si; var p=reg[pid]; if(p){ p.ci=sp.color==null?si:sp.color; p.children.forEach(function(c){ reg[c].ci=p.ci; }); } }); });
    data.pillars.forEach(function(p){
      var q=pos[p.id]; if(!q) return;
      var lab=Array.isArray(p.label)?p.label:[p.label];
      var lw=Math.max.apply(null,lab.map(function(t){ return txtW(t,'node-pillar'); }));
      setBox(p.id,q[0],q[1],Math.max(lw+24,112),44,lab);
      (p.children||[]).forEach(function(c){
        var r=pos[c.id]; if(!r) return;
        var ln=wrap(c.label,maxw), w=Math.max.apply(null,ln.map(function(t){ return txtW(t,'node-concept'); }))+20;
        setBox(c.id,r[0],r[1],w,ln.length>1?40:28,ln);
      });
    });
    var strands=[]; spokes.forEach(function(sp){ (sp.pillars||[]).forEach(function(pid){ strands.push(pid); }); });
    function rad(d){ return d*Math.PI/180; }
    function col(si){ return 'var(--pc'+(spokes[si].color==null?si:spokes[si].color)+')'; }
    // outer extent of nodes along each direction, for rings, labels and viewBox
    var maxR=0;
    Object.keys(box).forEach(function(k){ var b=box[k]; [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){ maxR=Math.max(maxR,Math.hypot(b.cx+s[0]*b.w/2,b.cy+s[1]*b.h/2)); }); });
    // ---- background: part sectors + concentric rings
    var bg=S('g',{class:'web-bg','aria-hidden':'true'},edgeLayer);
    var sectorR=maxR+6;
    spokes.forEach(function(sp,si){
      var half=sp.half==null?36:sp.half, a0=rad(sp.angle-half), a1=rad(sp.angle+half), r0=hubR+6;
      var d='M'+(r0*Math.cos(a0)).toFixed(1)+' '+(r0*Math.sin(a0)).toFixed(1)+' L'+(sectorR*Math.cos(a0)).toFixed(1)+' '+(sectorR*Math.sin(a0)).toFixed(1)
        +' A'+sectorR.toFixed(1)+' '+sectorR.toFixed(1)+' 0 0 1 '+(sectorR*Math.cos(a1)).toFixed(1)+' '+(sectorR*Math.sin(a1)).toFixed(1)
        +' L'+(r0*Math.cos(a1)).toFixed(1)+' '+(r0*Math.sin(a1)).toFixed(1)+' A'+r0+' '+r0+' 0 0 0 '+(r0*Math.cos(a0)).toFixed(1)+' '+(r0*Math.sin(a0)).toFixed(1)+' Z';
      S('path',{class:'web-sector',d:d,style:'fill:'+col(si)},bg);
    });
    (C.rings||[]).forEach(function(r){ S('circle',{class:'web-ring',cx:0,cy:0,r:r},bg); });
    // ---- faint web threads: join the same level of neighbouring strands all the way round
    var th=S('g',{class:'web-threads','aria-hidden':'true'},edgeLayer);
    function levelBox(pid,lv){ if(lv===0) return box[pid]; var c=reg[pid]&&reg[pid].children[lv-1]; return c?box[c]:null; }
    var sag=C.sag==null?0.92:C.sag;
    for(var lv=0; lv<=4; lv++){
      for(var k=0;k<strands.length;k++){
        var A=levelBox(strands[k],lv), B=levelBox(strands[(k+1)%strands.length],lv);
        if(!A||!B) continue;
        var mx=(A.cx+B.cx)/2*sag, my=(A.cy+B.cy)/2*sag;
        S('path',{class:'web-thread',d:'M'+A.cx.toFixed(1)+' '+A.cy.toFixed(1)+' Q'+mx.toFixed(1)+' '+my.toFixed(1)+' '+B.cx.toFixed(1)+' '+B.cy.toFixed(1)},th);
      }
    }
    // ---- spokes from the hub to each part, and links from pillars to their concepts
    function edgePoint(b,tx,ty){ // point where the segment from the box centre to (tx,ty) leaves the box
      var dx=tx-b.cx, dy=ty-b.cy, sx=dx?Math.abs(b.w/2/dx):Infinity, sy=dy?Math.abs(b.h/2/dy):Infinity, s=Math.min(sx,sy);
      if(!isFinite(s)) s=0; return [b.cx+dx*s, b.cy+dy*s];
    }
    data.pillars.forEach(function(p){
      var b=box[p.id]; if(!b) return;
      var e=edgePoint(b,0,0), d=Math.hypot(b.cx,b.cy)||1;
      addEdge(p.id,'M'+(hubR*b.cx/d).toFixed(1)+' '+(hubR*b.cy/d).toFixed(1)+' L'+e[0].toFixed(1)+' '+e[1].toFixed(1),edgeLayer);
      var prev=p.id;
      (p.children||[]).forEach(function(c){
        var a=box[prev], q=box[c.id]; if(!a||!q) return;
        var p1=edgePoint(a,q.cx,q.cy), p2=edgePoint(q,a.cx,a.cy);
        addEdge(c.id,'M'+p1[0].toFixed(1)+' '+p1[1].toFixed(1)+' L'+p2[0].toFixed(1)+' '+p2[1].toFixed(1),edgeLayer);
        prev=c.id;
      });
    });
    // ---- cross-part links as curved threads
    (data.cross||[]).forEach(function(L,i){
      var A=box[L.from], B=box[L.to]; if(!A||!B) return;
      var mx=(A.cx+B.cx)/2, my=(A.cy+B.cy)/2, bend=L.bend==null?0.45:L.bend;
      var cxp=mx+(mx*bend-mx), cyp=my+(my*bend-my);
      if(L.via){ cxp=L.via[0]; cyp=L.via[1]; }
      var p1=edgePoint(A,cxp,cyp), p2=edgePoint(B,cxp,cyp);
      var d='M'+p1[0].toFixed(1)+' '+p1[1].toFixed(1)+' Q'+cxp.toFixed(1)+' '+cyp.toFixed(1)+' '+p2[0].toFixed(1)+' '+p2[1].toFixed(1);
      var g=S('g',{class:'edgeg web-cross c'+Math.max(0,reg[L.from].ci)},edgeLayer);
      S('path',{class:'edge web-cross-line',d:d},g); var hit=S('path',{class:'edge-hit',d:d},g);
      edgeEls['cross'+i]=g;
      bindTip(hit,{content:function(){ return {title:title(L.from)+' → '+title(L.to),chip:'Cross-part link',color:colorOf(L.from),explain:L.explain,example:L.example}; },enter:function(){ focus(L.from); focus(L.to); },leave:blur});
    });
    // ---- nodes
    var rg=S('g',{class:'node node-root c0 vz-root',tabindex:0,role:'button','aria-label':title('root')},nodeLayer);
    S('circle',{class:'rootc',cx:0,cy:0,r:hubR},rg); lines(rg,data.root.label,0,0,20);
    nodeEls.root=rg;
    bindTip(rg,{anchor:'rect',content:function(){return nodeContent('root');},enter:function(){focus('root');},leave:blur,go:function(){jump(reg.root.anchor);},goLabel:'Jump to the introduction →'});
    data.pillars.forEach(function(p){
      var a=box[p.id]; if(!a) return;
      addNode(p.id,a.cx-a.w/2,a.cy-a.h/2,a.w,a.h,p.label,'node-pillar',0);
      (p.children||[]).forEach(function(c){ var b=box[c.id]; if(!b) return; addNode(c.id,b.cx-b.w/2,b.cy-b.h/2,b.w,b.h,b.lines,'node-concept',0); });
    });
    // ---- part labels outside the web
    var labR=maxR+(C.labelGap||30), labPad=C.labelPad||44;
    var lg=S('g',{class:'web-labels','aria-hidden':'true'},nodeLayer);
    var x0=1e9, y0=1e9, x1=-1e9, y1=-1e9;
    Object.keys(box).forEach(function(k){ var b=box[k]; x0=Math.min(x0,b.cx-b.w/2-20-(C.padLeft||0)); y0=Math.min(y0,b.cy-b.h/2-20); x1=Math.max(x1,b.cx+b.w/2+20); y1=Math.max(y1,b.cy+b.h/2+20); });
    spokes.forEach(function(sp,si){
      var a=rad(sp.angle), ux=Math.cos(a), uy=Math.sin(a), tl=Array.isArray(sp.label)?sp.label:[sp.label];
      var horiz=Math.abs(ux)>0.6, g=S('g',{class:'web-label'},lg), at=sp.labelAt;
      tl.forEach(function(t,j){
        var tx2, ty2, anchor='middle';
        if(at){ tx2=at[0]; ty2=at[1]+j*17; anchor=sp.labelAnchor||'middle'; }
        else if(horiz){ tx2=labR*ux; ty2=labR*uy+(j-(tl.length-1)/2)*17; anchor=ux>0?'start':'end'; }
        else if(uy<0){ tx2=labR*ux; ty2=labR*uy-(tl.length-1-j)*17; }
        else { tx2=labR*ux; ty2=labR*uy+j*17; }
        var el=S('text',{x:tx2.toFixed(1),y:ty2.toFixed(1),'text-anchor':anchor,style:'fill:'+col(si)},g,t);
        try{ var bb=el.getBBox(); x0=Math.min(x0,bb.x-8); y0=Math.min(y0,bb.y-8); x1=Math.max(x1,bb.x+bb.width+8); y1=Math.max(y1,bb.y+bb.height+8); }catch(e){}
      });
    });
    var VW=x1-x0, VH=y1-y0;
    svg.setAttribute('viewBox',[x0,y0,VW,VH].map(function(v){ return v.toFixed(1); }).join(' '));
    svg.setAttribute('data-layout','web');
    if(narrow){ svg.style.width=Math.ceil(VW*(C.narrowScale||1))+'px'; svg.style.maxWidth='none'; svg.style.height='auto'; }
  }
  function build(){
    var cw=Math.floor(host.clientWidth)||800, mode=cw>=640?'radial':'tree';
    Pop.hide(true); host.innerHTML=''; host.classList.remove('has-focus'); nodeEls={}; edgeEls={};
    svg=S('svg',{role:'group','aria-label':'Interactive knowledge map of '+(data.root.title||'the book')},host);
    var edgeLayer=S('g',{},svg); nodeLayer=S('g',{},svg);
    if(data.layout==='web'){ web(edgeLayer); mode='web'; } else if(mode==='radial') radial(edgeLayer); else tree(edgeLayer,cw);
    builtW=cw; builtMode=mode;
  }
  function radial(edgeLayer){
    var VW=940, rowH=32, pillH=28, gap=20, padY=26, cx=VW/2, pw=140, ph=44, R=58;
    var sides={left:[],right:[]}; data.pillars.forEach(function(p){ sides[reg[p.id].side].push(p); });
    function groupH(p){ return p.children.length*rowH-(rowH-pillH); }
    function colH(list){ var h=0; list.forEach(function(p,k){ h+=groupH(p)+(k?gap:0); }); return h; }
    var H=Math.max(colH(sides.left),colH(sides.right))+2*padY; H=Math.max(H,500);
    svg.setAttribute('viewBox','0 0 '+VW+' '+H); var cy=H/2;
    var pos={};
    ['left','right'].forEach(function(side){
      var sign=side==='left'?-1:1, list=sides[side], y0=(H-colH(list))/2;
      list.forEach(function(p){
        var kids=p.children, cys=kids.map(function(c,j){ return y0+pillH/2+j*rowH; });
        var py=(cys[0]+cys[cys.length-1])/2, pcx=cx+sign*175;
        pos[p.id]={x:pcx-pw/2,y:py-ph/2,w:pw,h:ph,cx:pcx,cy:py,inner:pcx-sign*pw/2,outer:pcx+sign*pw/2,sign:sign};
        kids.forEach(function(c,j){
          var shift=22*Math.pow(Math.abs(cys[j]-cy)/(H/2),2), edge=cx+sign*(290-shift), tw=measure(c.label,false)+26;
          pos[c.id]={x:sign<0?edge-tw:edge,y:cys[j]-pillH/2,w:tw,h:pillH,cy:cys[j],inner:edge,sign:sign};
        });
        y0+=groupH(p)+gap;
      });
    });
    data.pillars.forEach(function(p){
      var a=pos[p.id], ang=Math.atan2(a.cy-cy,a.inner-cx);
      addEdge(p.id,curve(cx+R*Math.cos(ang),cy+R*Math.sin(ang),a.inner,a.cy),edgeLayer);
      p.children.forEach(function(c){ var b=pos[c.id]; addEdge(c.id,curve(a.outer,a.cy,b.inner,b.cy),edgeLayer); });
    });
    var rg=S('g',{class:'node node-root c0 vz-root',tabindex:0,role:'button','aria-label':title('root')},nodeLayer);
    S('circle',{class:'rootc',cx:cx,cy:cy,r:R},rg); lines(rg,data.root.label,cx,cy,20);
    nodeEls.root=rg;
    bindTip(rg,{anchor:'rect',content:function(){return nodeContent('root');},enter:function(){focus('root');},leave:blur,go:function(){jump(reg.root.anchor);},goLabel:'Jump to the introduction →'});
    data.pillars.forEach(function(p){ var a=pos[p.id]; addNode(p.id,a.x,a.y,a.w,a.h,p.label,'node-pillar',0); p.children.forEach(function(c){ var b=pos[c.id]; addNode(c.id,b.x,b.y,b.w,b.h,c.label,'node-concept',0); }); });
  }
  function treeStacked(edgeLayer,W){
    var pad=8, spine=22, px=38, rowH=32, pillH=28, gap=16, fs=12.5, ph=44, cxx=px+14, cwid=W-pad-cxx;
    var rg=S('g',{class:'node node-tree-root c0',tabindex:0,role:'button','aria-label':title('root')},nodeLayer);
    var htwf=/\/books\/(how-to-win-friends|the-hero-with-a-thousand-faces)\//.test(location.pathname), rh=htwf?48:40; /* How to Win Friends / The Hero with a Thousand Faces: the full title is wider than the mobile root pill, so show the short two-line label there. */ S('rect',{class:'pill',x:pad,y:pad,width:W-2*pad,height:rh,rx:rh>=48?16:20},rg); /* How to Win Friends: the full title is wider than the mobile root pill, so show the short two-line label there. */ if(htwf) lines(rg,data.root.label,W/2,pad+rh/2,18); else lines(rg,[data.root.title||data.root.label.join(' ')],W/2,pad+20,0);
    nodeEls.root=rg;
    bindTip(rg,{anchor:'rect',content:function(){return nodeContent('root');},enter:function(){focus('root');},leave:blur,go:function(){jump(reg.root.anchor);},goLabel:'Jump to the introduction →'});
    var top=pad+(typeof rh==='number'?rh:40), y=top+16, rows=[];
    data.pillars.forEach(function(p){
      var ls=Array.isArray(p.label)?p.label:[p.label], need=0;
      ls.forEach(function(t){ need=Math.max(need,measure(t,true)); });
      var pwid=Math.min(W-pad-px, Math.max(112, Math.ceil(need)+24)), phh=ls.length>1?ph:36;
      var py=y+phh/2, ky0=y+phh+8;
      rows.push({p:p,py:py,phh:phh,pwid:pwid,ky0:ky0});
      y=ky0+p.children.length*rowH-(rowH-pillH)+gap;
    });
    var H=y-gap+pad; svg.setAttribute('viewBox','0 0 '+W+' '+H);
    rows.forEach(function(r){
      var p=r.p;
      addEdge(p.id,'M'+spine+' '+top+' L'+spine+' '+(r.py-10)+' Q'+spine+' '+r.py+' '+px+' '+r.py,edgeLayer);
      p.children.forEach(function(c,j){ var cy2=r.ky0+pillH/2+j*rowH; addEdge(c.id,'M'+(px+16)+' '+(r.py+r.phh/2)+' L'+(px+16)+' '+(cy2-8)+' Q'+(px+16)+' '+cy2+' '+(px+26)+' '+cy2+' L'+cxx+' '+cy2,edgeLayer); });
    });
    rows.forEach(function(r){
      var p=r.p;
      addNode(p.id,px,r.py-r.phh/2,r.pwid,r.phh,p.label,'node-pillar',0);
      p.children.forEach(function(c,j){
        var tw=measure(c.label,false), size=fs; if(tw+20>cwid){ size=Math.max(10.5,fs*(cwid-20)/tw); }
        addNode(c.id,cxx,r.ky0+j*rowH,cwid,pillH,c.label,'node-concept',size);
      });
    });
  }
  function tree(edgeLayer,W){
    var pad=8, spine=22, px=38, pw=112, ph=44, cxx=px+pw+16, rowH=32, pillH=28, gap=14, fs=12.5;
    svg.setAttribute('viewBox','0 0 '+W+' 100');
    /* Long pillar labels (e.g. Chip War) can be wider than the fixed 112px pillar pill and spill over the child
       pills beside them. When that happens, stack each pillar above its children instead of beside them.
       Scoped to the Chip War page so every other book's mobile map renders exactly as before. */
    var widePillar=/\/books\/(chip-war|immune|intelligent-investor|how-to-win-friends|the-hero-with-a-thousand-faces)\//.test(location.pathname) && data.pillars.some(function(p){ var ls=Array.isArray(p.label)?p.label:[p.label]; return ls.some(function(t){ return measure(t,true)+20>pw; }); });
    if(widePillar){ treeStacked(edgeLayer,W); return; }
    var y=pad, cwid=W-pad-cxx;
    var rg=S('g',{class:'node node-tree-root c0',tabindex:0,role:'button','aria-label':title('root')},nodeLayer);
    S('rect',{class:'pill',x:pad,y:y,width:W-2*pad,height:40,rx:20},rg); lines(rg,[data.root.title||data.root.label.join(' ')],W/2,y+20,0);
    nodeEls.root=rg;
    bindTip(rg,{anchor:'rect',content:function(){return nodeContent('root');},enter:function(){focus('root');},leave:blur,go:function(){jump(reg.root.anchor);},goLabel:'Jump to the introduction →'});
    var top=y+40, y0=top+18, lastY=y0;
    var rows=[];
    data.pillars.forEach(function(p){
      var k=p.children.length, gh=Math.max(ph,k*rowH-(rowH-pillH)), py=y0+gh/2;
      rows.push({p:p,py:py,y0:y0,gh:gh}); y0+=gh+gap; lastY=py;
    });
    var H=y0-gap+pad; svg.setAttribute('viewBox','0 0 '+W+' '+H);
    rows.forEach(function(r){
      var p=r.p, a=reg[p.id];
      addEdge(p.id,'M'+spine+' '+top+' L'+spine+' '+(r.py-10)+' Q'+spine+' '+r.py+' '+(px)+' '+r.py,edgeLayer);
      var ky0=r.y0+(r.gh-(p.children.length*rowH-(rowH-pillH)))/2;
      p.children.forEach(function(c,j){ var cy2=ky0+pillH/2+j*rowH; addEdge(c.id,curve(px+pw,r.py,cxx,cy2),edgeLayer); });
    });
    rows.forEach(function(r){
      var p=r.p;
      addNode(p.id,px,r.py-ph/2,pw,ph,p.label,'node-pillar',0);
      var ky0=r.y0+(r.gh-(p.children.length*rowH-(rowH-pillH)))/2;
      p.children.forEach(function(c,j){
        var tw=measure(c.label,false), size=fs; if(tw+20>cwid){ size=Math.max(10.5,fs*(cwid-20)/tw); }
        addNode(c.id,cxx,ky0+j*rowH,cwid,pillH,c.label,'node-concept',size);
      });
    });
  }
  build();
  if(window.ResizeObserver){
    var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(host.clientWidth); var mode=data.layout==='web'?'web':(w>=640?'radial':'tree'); if(w && (mode!==builtMode || Math.abs(w-builtW)>24)) build(); },120); }).observe(host);
  }
}

/* ---------- flows & behavior chart ---------- */
function simulate(mode,variant){
  var p=Object.assign({},mode.params,variant&&variant.params||{}), N=240, out={t:[],s:[],T:p.T,ymax:p.ymax,p:p}, i;
  if(mode.type==='balancing'){ for(i=0;i<=N;i++){ var t=i*p.T/N; out.t.push(t); out.s.push(p.goal-(p.goal-p.s0)*Math.exp(-t/p.tau)); } }
  else if(mode.type==='reinforcing'){ for(i=0;i<=N;i++){ var t2=i*p.T/N; out.t.push(t2); out.s.push(p.s0*Math.exp(p.rate*t2)); } }
  else if(mode.type==='delay'){
    var dt=0.05, steps=Math.round(p.T/dt), d=Math.round(p.delay/dt), S0=[p.s0], k;
    for(k=0;k<steps;k++){ var seen=S0[Math.max(0,k-d)]; S0.push(S0[k]+dt*p.k*(p.goal-seen)); }
    for(i=0;i<=N;i++){ var idx=Math.round(i*steps/N); out.t.push(idx*dt); out.s.push(S0[idx]); }
  } else if(mode.type==='limits'){
    var dt2=0.05, st=Math.round(p.T/dt2), A=[p.s0];
    for(k=0;k<st;k++){ var s=A[k], tt=k*dt2, h=tt>=p.startHarvest?p.quota:0; var ns=s+dt2*(p.r*s*(1-s/p.K)-(s>0?h:0)); A.push(Math.max(0,ns)); }
    for(i=0;i<=N;i++){ var id2=Math.round(i*st/N); out.t.push(id2*dt2); out.s.push(A[id2]); }
  }
  return out;
}
function resolveAt(a,sim){
  if(typeof a==='number') return a;
  var s=sim.s, idx=0, i;
  if(a==='peak'){ for(i=0;i<s.length;i++){ if(s[i]>s[idx]) idx=i; } return sim.t[idx]; }
  if(a==='trough'){ var pk=0; for(i=0;i<s.length;i++){ if(s[i]>s[pk]) pk=i; } var m=pk; for(i=pk;i<s.length;i++){ if(s[i]<s[m]) m=i; } return sim.t[m]; }
  if(a==='end'){ var end=s.length-1; for(i=s.length-1;i>0;i--){ if(s[i]>0.5){ end=i; break; } } return sim.t[Math.max(0,Math.min(end,s.length-1))]; }
  return 0;
}

function Flows(host,data){
  var mi=0, vi=0, sim=null, W=0, cw=0;
  var common=data.diagram.common;
  host.innerHTML='<div class="vz-tabs" role="tablist" aria-label="Behavior mode"></div><div class="vz-sub" hidden></div>'+
    '<div class="viz-hint"><span><b>Hover</b> (or tap) any part of the diagram for an explanation</span></div><div class="fx-wrap"></div><p class="fx-caption" aria-live="polite"></p>'+
    '<div class="viz-hint"><span>Behavior over time — <b>hover</b> or drag across the chart; arrow keys also work</span></div><div class="ch-wrap"></div>';
  var tabs=host.querySelector('.vz-tabs'), sub=host.querySelector('.vz-sub'), fxWrap=host.querySelector('.fx-wrap'), cap=host.querySelector('.fx-caption'), chWrap=host.querySelector('.ch-wrap');
  data.modes.forEach(function(m,i){
    var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.setAttribute('aria-selected',String(i===0)); b.innerHTML=esc(m.tab)+'<small>'+esc(m.sub||'')+'</small>';
    b.addEventListener('click',function(){ mi=i; vi=0; update(true); }); tabs.appendChild(b);
  });
  /* diagram (static geometry; labels/visibility change per mode) */
  var dg=S('svg',{class:'vz-svg fx-svg',viewBox:'0 0 720 250',role:'group','aria-label':'Stock, flow and feedback diagram'},fxWrap);
  var parts={};
  function part(name,label){ var g=S('g',{class:'fx-part',tabindex:0,role:'button','aria-label':label,'data-part':name},dg); parts[name]=g; bindTip(g,{content:function(){ return tip(name); },enter:function(){ g.classList.add('hl'); },leave:function(){ g.classList.remove('hl'); }}); return g; }
  function bow(g,x,y){ S('polygon',{class:'shape fx-valve',points:(x-20)+','+(y-20)+' '+x+','+y+' '+(x-20)+','+(y+20)},g); S('polygon',{class:'shape fx-valve',points:(x+20)+','+(y-20)+' '+x+','+y+' '+(x+20)+','+(y+20)},g); }
  var gi=part('inflow','Inflow');
  S('ellipse',{class:'shape fx-cloud',cx:46,cy:130,rx:30,ry:20},gi); S('rect',{class:'shape fx-pipe',x:76,y:118,width:194,height:24},gi); S('polygon',{class:'fx-arrow',points:'254,118 272,130 254,142'},gi); bow(gi,170,130);
  S('text',{class:'fx-text',x:170,y:176},gi,'Inflow'); S('text',{class:'fx-text fx-small',x:46,y:166},gi,'source');
  var gs=part('stock','Stock');
  S('rect',{class:'shape fx-stock',x:270,y:62,width:180,height:150,rx:10},gs);
  var water=S('rect',{class:'fx-water',x:274,y:150,width:172,height:58,rx:6},gs);
  S('text',{class:'fx-text',x:360,y:84,style:'paint-order:stroke;stroke:var(--panel);stroke-width:4px;letter-spacing:.12em'},gs,'STOCK');
  var sval=S('text',{class:'fx-sval',x:360,y:150,style:'paint-order:stroke;stroke:var(--panel);stroke-width:4px'},gs,'');
  var go=part('outflow','Outflow');
  S('rect',{class:'shape fx-pipe',x:450,y:118,width:196,height:24},go); S('polygon',{class:'fx-arrow',points:'630,118 648,130 630,142'},go); S('ellipse',{class:'shape fx-cloud',cx:684,cy:130,rx:30,ry:20},go); bow(go,545,130);
  S('text',{class:'fx-text',x:545,y:176},go,'Outflow'); S('text',{class:'fx-text fx-small',x:684,y:166},go,'sink');
  var gf=part('feedback','Feedback loop');
  var fbd='M360 62 L360 34 L170 34 L170 100';
  S('path',{class:'fx-fbhit',d:fbd},gf); S('path',{class:'shape fx-fb',d:fbd},gf); S('polygon',{class:'fx-arrow',style:'fill:var(--gold)',points:'161,96 170,110 179,96'},gf);
  S('circle',{class:'shape fx-badge',cx:300,cy:34,r:14},gf); var badgeT=S('text',{class:'fx-badge-t',x:300,y:34},gf,'B');
  var loopLbl=S('text',{class:'fx-text fx-lbl-loop',x:255,y:14},gf,'Balancing Loop');
  var gd=part('delay','Delay'); gd.classList.add('fx-delay');
  S('rect',{class:'shape',x:178,y:21,width:64,height:26,rx:13},gd); var delayT=S('text',{class:'fx-delay-t',x:210,y:34},gd,'no delay');
  var gl=part('limit','Limit'); var ld='M360 212 L360 236 L545 236 L545 148';
  S('path',{class:'fx-fbhit',d:ld},gl); S('path',{class:'shape fx-fb fx-fb2',d:ld},gl); S('polygon',{class:'fx-arrow',style:'fill:var(--pc3)',points:'536,156 545,142 554,156'},gl);
  S('text',{class:'fx-text fx-lbl-limit',x:452,y:226},gl,'Limit / regeneration');

  function mode(){ return data.modes[mi]; }
  function variant(){ var m=mode(); return m.variants?m.variants[vi]:null; }
  function tip(name){ var m=mode(), t=(m.tips&&m.tips[name])||common[name]||{title:name,explain:''}; return {title:t.title,chip:t.chip,color:'var(--pc0)',explain:t.explain,example:t.example,hint:'Switch modes above to compare behaviors'}; }

  /* chart */
  var ch={};
  function drawChart(redraw){
    var m=mode(), v=variant(), width=Math.max(300,Math.floor(chWrap.clientWidth)||600); cw=width;
    var H=width>=600?300:250, ml=44, mr=18, mt=20, mb=38, pw=width-ml-mr, ph=H-mt-mb;
    sim=simulate(m,v); var T=sim.T, ym=sim.ymax;
    function X(t){ return ml+t/T*pw; } function Y(s){ return mt+ph-clamp(s/ym,0,1)*ph; }
    chWrap.innerHTML=''; Pop.hide(true);
    var svg=S('svg',{class:'vz-svg ch-svg',viewBox:'0 0 '+width+' '+H,role:'group','aria-label':'Stock behavior over time: '+m.tab},chWrap);
    var grid=S('g',{class:'ch-grid'},svg), q;
    for(q=0;q<=4;q++){ var yy=mt+ph*q/4; S('line',{x1:ml,x2:ml+pw,y1:yy,y2:yy},grid); S('text',{class:'ch-t end',x:ml-7,y:yy+4},svg,String(Math.round(ym*(4-q)/4))); }
    [0,0.5,1].forEach(function(f){ S('text',{class:'ch-t '+(f===0?'':f===1?'end':'mid'),x:ml+pw*f,y:mt+ph+17},svg,String(Math.round(T*f))); });
    S('text',{class:'ch-t end',x:ml+pw,y:H-6},svg,'Time →'); S('text',{class:'ch-t',x:ml,y:11},svg,m.yLabel||'Stock');
    S('line',{class:'ch-axis',x1:ml,x2:ml+pw,y1:mt+ph,y2:mt+ph},svg); S('line',{class:'ch-axis',x1:ml,x2:ml,y1:mt,y2:mt+ph},svg);
    var regions=(v&&v.regions)||m.regions||[], anns=(v&&v.annotations)||m.annotations||[];
    var regEls=regions.map(function(r){ return S('rect',{class:'ch-region',x:X(r.from),y:mt,width:X(r.to)-X(r.from),height:ph},svg); });
    var goalT=null, goalV=m.type==='limits'?sim.p.K:sim.p.goal;
    if(m.goalLabel && goalV!=null){ S('line',{class:'ch-goal',x1:ml,x2:ml+pw,y1:Y(goalV),y2:Y(goalV)},svg); goalT=S('text',{class:'ch-goal-t',x:ml+6,y:Y(goalV)-6},svg,m.goalLabel); }
    var d=''; for(var i=0;i<sim.t.length;i++){ d+=(i?'L':'M')+X(sim.t[i]).toFixed(1)+' '+Y(sim.s[i]).toFixed(1); }
    var curve=S('path',{class:'ch-curve'+(redraw&&!reduced()?' draw':''),d:d,pathLength:1,style:'stroke-dasharray:'+(redraw&&!reduced()?'1':'none')},svg);
    var annEls=anns.map(function(a){
      var t=resolveAt(a.at,sim), idx=clamp(Math.round(t/T*(sim.t.length-1)),0,sim.t.length-1), x=X(sim.t[idx]), y=Y(sim.s[idx]);
      S('circle',{class:'ch-ann',cx:x,cy:y,r:5.5},svg);
      var hw=a.label.length*3.3+4, lx=clamp(x,ml+hw,ml+pw-hw), tx=S('text',{class:'ch-ann-t',x:lx,y:a.pos==='below'?y+22:y-12},svg,a.label);
      return {a:a,t:sim.t[idx],x:x,y:y,el:tx};
    });
    /* keep annotation labels from colliding with each other or the goal label */
    (function(){
      var placed=[]; if(goalT){ placed.push(goalT.getBBox()); }
      function hit(p,q){ return p.x<q.x+q.width+3 && p.x+p.width+3>q.x && p.y<q.y+q.height+2 && p.y+p.height+2>q.y; }
      annEls.forEach(function(e){
        var el=e.el, bb0=el.getBBox(), base=parseFloat(el.getAttribute('y')), x0=parseFloat(el.getAttribute('x')), below=e.a.pos==='below';
        var tries=[[0,0],[0,below?-34:34],[0,below?16:-16],[0,below?-52:52],[-1,0],[1,0],[-1,below?-34:34],[1,below?-34:34]], pick=null, i;
        for(i=0;i<tries.length && !pick;i++){
          var dx=tries[i][0]*(bb0.width/2+10), dy=tries[i][1], nx=clamp(x0+dx,ml+bb0.width/2,ml+pw-bb0.width/2), ny=base+dy;
          var box={x:nx-bb0.width/2,y:ny-bb0.height*0.8,width:bb0.width,height:bb0.height};
          if(box.y<mt-4 || box.y+box.height>mt+ph+2) continue;
          var bad=false; placed.forEach(function(q){ if(hit(box,q)) bad=true; });
          if(!bad) pick={x:nx,y:ny,box:box};
        }
        if(pick){ el.setAttribute('x',pick.x); el.setAttribute('y',pick.y); placed.push(pick.box); } else { placed.push({x:x0-bb0.width/2,y:base-bb0.height*0.8,width:bb0.width,height:bb0.height}); }
      });
    })();
    var cross=S('line',{class:'ch-cross',y1:mt,y2:mt+ph,x1:0,x2:0},svg), dot=S('circle',{class:'ch-dot',r:6,cx:0,cy:0},svg);
    var overlay=S('rect',{class:'ch-overlay vz-t',x:ml,y:mt,width:pw,height:ph,tabindex:0,role:'application','aria-label':'Behavior chart. Use left and right arrow keys to explore.'},svg);
    var curT=0;
    function show(t,o){
      var idx=clamp(Math.round(t/T*(sim.t.length-1)),0,sim.t.length-1), tt=sim.t[idx], s=sim.s[idx], x=X(tt), y=Y(s);
      curT=tt; cross.setAttribute('x1',x); cross.setAttribute('x2',x); cross.classList.add('on'); dot.setAttribute('cx',x); dot.setAttribute('cy',y); dot.classList.add('on');
      var f=clamp(s/ym,0,1); water.setAttribute('height',Math.max(0,(f*140)).toFixed(1)); water.setAttribute('y',(208-f*140).toFixed(1)); sval.textContent=Math.round(s);
      var best=null; annEls.forEach(function(e){ var dx=Math.abs(e.x-x); if(dx<=15 && (!best||dx<best.dx)){ best={e:e,dx:dx}; } });
      var ri=-1; regions.forEach(function(r,k){ if(tt>=r.from && tt<=r.to && ri<0) ri=k; }); regEls.forEach(function(e,k){ e.classList.toggle('on',k===ri); });
      var read='t = '+Math.round(tt)+'  ·  stock = '+Math.round(s), c;
      if(best){ c={title:best.e.a.title,chip:best.e.a.chip||'Behavior chart',color:'var(--pc3)',readout:read,explain:best.e.a.explain,example:best.e.a.example}; }
      else if(ri>=0){ c={title:regions[ri].title,chip:'Behavior chart',color:'var(--pc0)',readout:read,explain:regions[ri].explain}; }
      else { c={title:'Stock over time',chip:'Behavior chart',readout:read,explain:'Move along the curve to see how this loop behaves.'}; }
      if(o&&o.touch){ var dr=dot.getBoundingClientRect(); Pop.show(c,{rect:dr,pinned:true,onHide:off}); } else if(o&&o.pt){ Pop.show(c,{pt:o.pt}); } else { Pop.show(c,{rect:dot.getBoundingClientRect()}); }
    }
    function off(){ cross.classList.remove('on'); dot.classList.remove('on'); regEls.forEach(function(e){ e.classList.remove('on'); }); }
    function tAt(cx){ var r=overlay.getBoundingClientRect(); return clamp((cx-r.left)/r.width,0,1)*T; }
    overlay.addEventListener('pointerenter',function(e){ if(e.pointerType==='touch') return; show(tAt(e.clientX),{pt:{x:e.clientX,y:e.clientY}}); });
    overlay.addEventListener('pointermove',function(e){ if(e.pointerType==='touch'&&e.buttons===0) return; show(tAt(e.clientX),e.pointerType==='touch'?{touch:true}:{pt:{x:e.clientX,y:e.clientY}}); });
    overlay.addEventListener('pointerdown',function(e){ if(e.pointerType==='touch') show(tAt(e.clientX),{touch:true}); });
    overlay.addEventListener('pointerleave',function(e){ if(e.pointerType==='touch') return; off(); Pop.hide(); });
    overlay.addEventListener('keydown',function(e){ if(e.key==='ArrowRight'||e.key==='ArrowLeft'){ e.preventDefault(); curT=clamp(curT+(e.key==='ArrowRight'?1:-1)*T/40,0,T); show(curT,{}); } });
    overlay.addEventListener('blur',function(){ off(); Pop.hide(); });
    overlay.addEventListener('focus',function(){ show(curT,{}); });
    ch={svg:svg,show:show,overlay:overlay,dot:dot,regions:regions,annEls:annEls,X:X,Y:Y};
    show(0,{ }); off(); Pop.hide(true);
    if(sim.s.length) { var f0=clamp(sim.s[0]/ym,0,1); water.setAttribute('height',(f0*140).toFixed(1)); water.setAttribute('y',(208-f0*140).toFixed(1)); sval.textContent=Math.round(sim.s[0]); }
  }
  function update(redraw){
    var m=mode(), v=variant();
    [].forEach.call(tabs.children,function(b,i){ b.setAttribute('aria-selected',String(i===mi)); });
    badgeT.textContent=m.loop; loopLbl.textContent=m.loopLabel;
    var on=m.type==='delay'; parts.delay.classList.toggle('on',on); parts.delay.classList.toggle('off',!on); delayT.textContent=m.delayLabel||(on?'DELAY':'no delay');
    parts.limit.style.display=m.showLimit?'':'none';
    cap.textContent=(v&&v.caption)||m.caption;
    if(m.variants){ sub.hidden=false; sub.innerHTML='<span>Harvest:</span><div class="seg" role="group" aria-label="Harvest level"></div>'; var seg=sub.querySelector('.seg'); m.variants.forEach(function(vv,i){ var b=document.createElement('button'); b.type='button'; b.textContent=vv.label; b.setAttribute('aria-pressed',String(i===vi)); b.addEventListener('click',function(){ vi=i; update(true); }); seg.appendChild(b); }); }
    else { sub.hidden=true; sub.innerHTML=''; }
    Pop.hide(true); drawChart(redraw);
  }
  update(false);
  host.__flows={setMode:function(i,j){ mi=i; vi=j||0; update(true); }};
  if(window.ResizeObserver){ var rt; new ResizeObserver(function(){ clearTimeout(rt); rt=setTimeout(function(){ var w=Math.floor(chWrap.clientWidth); if(w && Math.abs(w-cw)>20) drawChart(false); },120); }).observe(chWrap); }
}

/* ---------- leverage points power chart ---------- */
function Leverage(host,L){
  var tiers={}; L.tiers.forEach(function(t){ tiers[t.id]=t; });
  host.innerHTML='<div class="lv-legend" aria-label="Tier colors"></div><div class="viz-hint"><span><b>Hover</b> (or tap) a bar for what the lever is and Meadows’ example. Longer bar = more leverage.</span></div><div class="lv-wrap"></div>';
  var legend=host.querySelector('.lv-legend'), wrap=host.querySelector('.lv-wrap'), builtW=0, svg;
  [4,3,2,1].forEach(function(id){ legend.innerHTML+='<span class="lv-t'+id+'"><i></i>'+esc(tiers[id].label)+'</span>'; });
  function render(){
    var W=Math.max(300,Math.floor(wrap.clientWidth)||700), compact=W<560; builtW=W; Pop.hide(true); wrap.innerHTML='';
    var rowH=compact?54:38, gap=10, labelW=232, top=6, pts=L.points, prevTier=null, y=top, rows=[];
    pts.forEach(function(p){ if(prevTier!==null && p.tier!==prevTier) y+=gap; rows.push({p:p,y:y}); y+=rowH; prevTier=p.tier; });
    var H=y+4;
    svg=S('svg',{class:'lv-svg',viewBox:'0 0 '+W+' '+H,role:'group','aria-label':'Leverage points ranked by power'},wrap);
    rows.forEach(function(r){
      var p=r.p, g=S('g',{class:'lv-row lv-t'+p.tier,tabindex:0,role:'button','aria-label':'Leverage point '+p.rank+': '+p.label},svg), by, bx, bw, bh;
      S('rect',{x:0,y:r.y,width:W,height:rowH-4,fill:'transparent'},g);
      var power=(13-p.rank)/12;
      if(compact){ bx=8; bw=W-16; by=r.y+27; bh=16; S('text',{class:'lv-num',x:8,y:r.y+14},g,'#'+p.rank); S('text',{class:'lv-lbl',x:40,y:r.y+14},g,p.label); if(p.highlight){ S('text',{class:'lv-hl',x:W-8,y:r.y+14,'text-anchor':'end'},g,p.highlight); } }
      else { bx=labelW+8; bw=W-bx-8; by=r.y+7; bh=22; S('text',{class:'lv-num',x:6,y:r.y+23},g,'#'+p.rank); S('text',{class:'lv-lbl',x:42,y:r.y+23},g,p.label); }
      S('rect',{class:'lv-track',x:bx,y:by,width:bw,height:bh,rx:bh/2},g);
      S('rect',{class:'lv-bar',x:bx,y:by,width:Math.max(bh,bw*power),height:bh,rx:bh/2},g);
      if(p.highlight && !compact){ S('text',{class:'lv-hl',x:bx+Math.max(bh,bw*power)+10,y:by+bh/2+4.5},g,p.highlight); }
      bindTip(g,{content:function(){ return {title:'#'+p.rank+' · '+p.label,chip:tiers[p.tier].short,color:'var(--pc'+({1:'6',2:'1',3:'2',4:'0'})[p.tier]+')',explain:p.explain,example:p.example,hint:'Click to see it on the ladder'}; },
        enter:function(){ svg.classList.add('has-focus'); g.classList.add('hl'); }, leave:function(){ svg.classList.remove('has-focus'); g.classList.remove('hl'); },
        go:function(){ jump(L.anchor||'#leverage'); }, goLabel:'See the ladder →'});
    });
  }
  render();
  if(window.ResizeObserver){ var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(wrap.clientWidth); if(w && Math.abs(w-builtW)>20) render(); },120); }).observe(wrap); }
}


/* ---------- seven stages of action + the two gulfs (data-viz="stages") ---------- */
function Stages(host,D){
  var mi=0, builtW=0, svg;
  var nodes={}; D.nodes.forEach(function(n){ nodes[n.id]=n; });
  host.innerHTML='<div class="vz-tabs" role="tablist" aria-label="Design quality"></div><div class="viz-hint"><span><b>Hover</b> (or tap) any stage or gulf for a plain-English explanation; switch tabs to compare bad vs. good design</span></div><div class="st-wrap"></div><p class="fx-caption" aria-live="polite"></p>';
  var tabs=host.querySelector('.vz-tabs'), wrap=host.querySelector('.st-wrap'), cap=host.querySelector('.fx-caption');
  D.modes.forEach(function(m,i){ var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.setAttribute('aria-selected',String(i===0)); b.innerHTML=esc(m.tab)+'<small>'+esc(m.sub||'')+'</small>'; b.addEventListener('click',function(){ mi=i; render(); }); tabs.appendChild(b); });
  function mode(){ return D.modes[mi]; }
  function tipFor(id,kind){
    var m=mode(), base=kind==='gulf'?D.gulfs[id]:nodes[id], o=(m.tips&&m.tips[id])||{};
    return {title:base.title||base.label,chip:base.chip||(kind==='gulf'?'The two gulfs':'Stage of action'),color:kind==='gulf'?(m.gulf==='wide'?'var(--pc3)':'var(--pc0)'):'var(--pc'+(base.group==='eval'?2:base.group==='exec'?1:0)+')',readout:base.question?'Design question: '+base.question:null,explain:o.explain||base.explain,example:o.example||base.example,exLabel:o.example?m.tab:'Example',hint:'Click to jump to Chapter 2'};
  }
  function render(){
    var W=Math.max(300,Math.floor(wrap.clientWidth)||700), mob=W<560, H=mob?430:400; builtW=W; Pop.hide(true); wrap.innerHTML='';
    var m=mode(); [].forEach.call(tabs.children,function(b,i){ b.setAttribute('aria-selected',String(i===mi)); }); cap.textContent=m.caption||'';
    svg=S('svg',{class:'vz-svg st-svg st-'+(m.gulf||'wide'),viewBox:'0 0 '+W+' '+H,role:'group','aria-label':'Seven stages of action with the gulfs of execution and evaluation'},wrap);
    var nw=Math.min(150,W*0.3), nh=mob?34:36, exX=Math.max(nw/2+6,W*0.2), evX=W-exX, cx=W/2, fs=mob?12.5:14;
    var ys=mob?[128,206,284]:[118,198,278], gy=mob?30:26, wy=H-(mob?58:54);
    var wide=m.gulf!=='narrow', gw=wide?Math.min(90,W*0.13):Math.max(14,Math.min(26,W*0.05));
    var inner=exX+nw/2, gxE=inner+(cx-inner)/2, gxV=W-gxE;
    var bandY=ys[0]-22, bandH=ys[2]-ys[0]+44;
    var edges=S('g',{class:'st-edges'},svg), layer=S('g',{},svg);
    function gulf(id,x){
      var g=S('g',{class:'st-gulf st-g-'+id,tabindex:0,role:'button','aria-label':D.gulfs[id].title},layer);
      S('rect',{class:'st-band',x:(x-gw/2).toFixed(1),y:bandY,width:gw.toFixed(1),height:bandH,rx:Math.min(12,gw/2)},g);
      var t=S('text',{class:'st-gulf-t',x:x.toFixed(1),y:(bandY+bandH/2).toFixed(1),transform:'rotate(-90 '+x.toFixed(1)+' '+(bandY+bandH/2).toFixed(1)+')'},g,D.gulfs[id].short||D.gulfs[id].title);
      t.style.fontSize=(mob?11:12.5)+'px';
      bindTip(g,{anchor:'rect',content:function(){ return tipFor(id,'gulf'); },enter:function(){ g.classList.add('hl'); },leave:function(){ g.classList.remove('hl'); },go:function(){ jump(D.anchor||'#ch2'); },goLabel:'Jump to Chapter 2 →'});
    }
    function box(id,x,y,w,h,cls){
      var n=nodes[id], g=S('g',{class:'st-node '+cls,tabindex:0,role:'button','aria-label':(n.title||n.label)+'. '+(n.question||'')},layer);
      S('rect',{class:'st-box',x:(x-w/2).toFixed(1),y:(y-h/2).toFixed(1),width:w.toFixed(1),height:h,rx:h/2},g);
      var t=S('text',{class:'st-t',x:x.toFixed(1),y:y.toFixed(1)},g,(n.num?n.num+' · ':'')+n.label); t.style.fontSize=fs+'px';
      bindTip(g,{anchor:'rect',content:function(){ return tipFor(id,'node'); },enter:function(){ g.classList.add('hl'); },leave:function(){ g.classList.remove('hl'); },go:function(){ jump(n.anchor||D.anchor||'#ch2'); },goLabel:'Jump to chapter →'});
    }
    function arrow(d,cls){ S('path',{class:'st-arrow '+(cls||''),d:d,'marker-end':'url(#stArrow'+(cls==='ev'?'2':'1')+')'},edges); }
    var defs=S('defs',{},svg);
    [['stArrow1','ex'],['stArrow2','ev']].forEach(function(a){ var mk=S('marker',{id:a[0],viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'},defs); S('path',{d:'M0 0 L10 5 L0 10 z',class:'st-head st-head-'+a[1]},mk); });
    var bw=Math.min(190,W*0.42);
    arrow('M'+(cx-bw/2)+' '+gy+' C'+exX+' '+gy+' '+exX+' '+gy+' '+exX+' '+(ys[0]-nh/2-3),'ex');
    arrow('M'+exX+' '+(ys[0]+nh/2)+' L'+exX+' '+(ys[1]-nh/2-3),'ex');
    arrow('M'+exX+' '+(ys[1]+nh/2)+' L'+exX+' '+(ys[2]-nh/2-3),'ex');
    arrow('M'+exX+' '+(ys[2]+nh/2)+' C'+exX+' '+wy+' '+exX+' '+wy+' '+(cx-bw/2-3)+' '+wy,'ex');
    arrow('M'+(cx+bw/2)+' '+wy+' C'+evX+' '+wy+' '+evX+' '+wy+' '+evX+' '+(ys[2]+nh/2+3),'ev');
    arrow('M'+evX+' '+(ys[2]-nh/2)+' L'+evX+' '+(ys[1]+nh/2+3),'ev');
    arrow('M'+evX+' '+(ys[1]-nh/2)+' L'+evX+' '+(ys[0]+nh/2+3),'ev');
    arrow('M'+evX+' '+(ys[0]-nh/2)+' C'+evX+' '+gy+' '+evX+' '+gy+' '+(cx+bw/2+3)+' '+gy,'ev');
    gulf('execution',gxE); gulf('evaluation',gxV);
    box('goal',cx,gy,bw,40,'st-goal'); box('world',cx,wy,bw,40,'st-world');
    var ex=D.nodes.filter(function(n){return n.group==='exec';}), ev=D.nodes.filter(function(n){return n.group==='eval';});
    ex.forEach(function(n,i){ box(n.id,exX,ys[i],nw,nh,'st-exec'); });
    ev.forEach(function(n,i){ box(n.id,evX,ys[2-i],nw,nh,'st-eval'); });
    var lbl=mob?H-10:H-12;
    S('text',{class:'st-side st-side-ex',x:mob?4:exX,y:lbl,style:mob?'text-anchor:start':''},svg,D.labels&&D.labels.exec||'Doing (execution)');
    S('text',{class:'st-side st-side-ev',x:mob?W-4:evX,y:lbl,style:mob?'text-anchor:end':''},svg,D.labels&&D.labels.eval||'Checking (evaluation)');
  }
  render();
  host.__stages={setMode:function(i){ mi=i; render(); }};
  if(window.ResizeObserver){ var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(wrap.clientWidth); if(w && Math.abs(w-builtW)>20) render(); },120); }).observe(wrap); }
}

/* ---------- Swiss cheese model of accidents (data-viz="cheese") ---------- */
function Cheese(host,D){
  var si=0, builtW=0, svg;
  host.innerHTML='<div class="vz-tabs" role="tablist" aria-label="Scenario"></div><div class="viz-hint"><span><b>Hover</b> (or tap) a slice, the hazard or the outcome; switch scenarios to see the holes line up</span></div><div class="sc-wrap"></div><p class="fx-caption" aria-live="polite"></p>';
  var tabs=host.querySelector('.vz-tabs'), wrap=host.querySelector('.sc-wrap'), cap=host.querySelector('.fx-caption');
  D.scenarios.forEach(function(s,i){ var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.setAttribute('aria-selected',String(i===0)); b.innerHTML=esc(s.tab)+'<small>'+esc(s.sub||'')+'</small>'; b.addEventListener('click',function(){ si=i; render(true); }); tabs.appendChild(b); });
  function render(anim){
    var sc=D.scenarios[si], W=Math.max(300,Math.floor(wrap.clientWidth)||700), mob=W<560, H=mob?250:260; builtW=W; Pop.hide(true); wrap.innerHTML='';
    [].forEach.call(tabs.children,function(b,i){ b.setAttribute('aria-selected',String(i===si)); }); cap.textContent=sc.caption||'';
    svg=S('svg',{class:'vz-svg sc-svg',viewBox:'0 0 '+W+' '+H,role:'group','aria-label':'Swiss cheese model: '+sc.tab},wrap);
    var n=D.layers.length, x0=W*(mob?0.24:0.2), x1=W*(mob?0.76:0.78), sw=Math.min(44,W*0.085), top=34, sh=150, ay=top+sh/2, step=(x1-x0)/Math.max(1,n-1);
    var block=sc.aligned?-1:(sc.blockAt==null?n-1:sc.blockAt);
    var endX=sc.aligned?W-(mob?14:24):x0+block*step-sw/2-2;
    var hz=S('g',{class:'sc-hz',tabindex:0,role:'button','aria-label':D.hazard.title},svg);
    S('circle',{class:'sc-src',cx:mob?16:24,cy:ay,r:mob?8:10},hz); S('text',{class:'sc-lbl',x:mob?4:8,y:ay-22,style:'text-anchor:start'},hz,D.hazard.label||'Hazard');
    bindTip(hz,{anchor:'rect',content:function(){ return {title:D.hazard.title,chip:'Swiss cheese',color:'var(--pc3)',explain:D.hazard.explain,example:D.hazard.example,hint:'Click to jump to Chapter 5'}; },go:function(){ jump(D.anchor||'#ch5'); },goLabel:'Jump to Chapter 5 →'});
    var line=S('path',{class:'sc-path'+(sc.aligned?' bad':' ok')+(anim&&!reduced()?' draw':''),d:'M'+(mob?24:34)+' '+ay+' L'+endX.toFixed(1)+' '+ay,pathLength:1,'marker-end':'url(#scHead)'},svg);
    var defs=S('defs',{},svg), mk=S('marker',{id:'scHead',viewBox:'0 0 10 10',refX:8,refY:5,markerWidth:6,markerHeight:6,orient:'auto'},defs); S('path',{d:'M0 0 L10 5 L0 10 z',class:'sc-head '+(sc.aligned?'bad':'ok')},mk);
    D.layers.forEach(function(L,i){
      var x=x0+i*step, g=S('g',{class:'sc-layer',tabindex:0,role:'button','aria-label':'Layer '+(i+1)+': '+L.title},svg), sk=sw*0.35;
      S('path',{class:'sc-slice',d:'M'+(x-sw/2)+' '+(top+sk)+' L'+(x+sw/2)+' '+top+' L'+(x+sw/2)+' '+(top+sh-sk)+' L'+(x-sw/2)+' '+(top+sh)+' Z'},g);
      var holes=(L.holes||[0.2,0.55,0.8]).slice(), hy;
      holes.forEach(function(h){ hy=top+sh*h; if(Math.abs(hy-ay)<16) return; S('ellipse',{class:'sc-hole',cx:x,cy:hy,rx:sw*0.22,ry:7},g); });
      if(sc.aligned || i!==block) { if(sc.aligned || i<block) S('ellipse',{class:'sc-hole sc-hole-path',cx:x,cy:ay,rx:sw*0.24,ry:9},g); }
      S('text',{class:'sc-lbl',x:x,y:top+sh+24},g,L.label);
      bindTip(g,{anchor:'rect',content:function(){ return {title:L.title,chip:'Layer '+(i+1)+' of '+n,color:'var(--pc'+[0,1,2,4][i%4]+')',explain:L.explain,example:L.example,hint:'Click to jump to Chapter 5'}; },enter:function(){ g.classList.add('hl'); },leave:function(){ g.classList.remove('hl'); },go:function(){ jump(D.anchor||'#ch5'); },goLabel:'Jump to Chapter 5 →'});
    });
    var o=sc.aligned?D.accident:D.stopped, og=S('g',{class:'sc-out '+(sc.aligned?'bad':'ok'),tabindex:0,role:'button','aria-label':o.title},svg);
    var ox=sc.aligned?W-(mob?6:12):x0+block*step, oy=sc.aligned?ay-24:top-12;
    S('text',{class:'sc-lbl sc-out-t',x:ox,y:oy,style:'text-anchor:'+(sc.aligned?'end':'middle')},og,o.label);
    if(!sc.aligned){ S('path',{class:'sc-x',d:'M'+(endX-7)+' '+(ay-7)+' l14 14 M'+(endX+7)+' '+(ay-7)+' l-14 14'},og); }
    bindTip(og,{anchor:'rect',content:function(){ return {title:o.title,chip:sc.tab,color:sc.aligned?'var(--pc3)':'var(--pc5)',explain:o.explain,example:o.example,hint:'Switch scenarios above to compare'}; }});
  }
  render(false);
  host.__cheese={setScenario:function(i){ si=i; render(true); }};
  if(window.ResizeObserver){ var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(wrap.clientWidth); if(w && Math.abs(w-builtW)>20) render(false); },120); }).observe(wrap); }
}


/* ---------- attention & message flow (data-viz="message") — Smart Brevity ---------- */
function Message(host,D){
  var mi=0, builtW=0, svg, raf=0;
  host.innerHTML='<div class="vz-tabs" role="tablist" aria-label="Message flow mode"></div><div class="viz-hint"><span><b>Hover</b> (or tap) any block, layer, bar or zone for a plain-English explanation; switch modes to compare</span></div><div class="ms-wrap"></div><p class="fx-caption" aria-live="polite"></p>';
  var tabs=host.querySelector('.vz-tabs'), wrap=host.querySelector('.ms-wrap'), cap=host.querySelector('.fx-caption');
  D.modes.forEach(function(m,i){ var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.setAttribute('aria-selected',String(i===0)); b.innerHTML=esc(m.tab)+'<small>'+esc(m.sub||'')+'</small>'; b.addEventListener('click',function(){ mi=i; render(true); }); tabs.appendChild(b); });
  function tipOf(t,m,color){ return {title:t.title||t.label,chip:t.chip||m.tab,color:color||'var(--pc0)',readout:t.readout||null,explain:t.explain,example:t.example,hint:t.anchor||m.anchor?'Click to jump to the guide':'Switch modes above to compare'}; }
  function target(g,t,m,color){ g.setAttribute('tabindex',0); g.setAttribute('role','button'); g.setAttribute('aria-label',(t.title||t.label)+'. '+(t.explain||''));
    var a=t.anchor||m.anchor; bindTip(g,{anchor:'rect',content:function(){ return tipOf(t,m,color); },enter:function(){ g.classList.add('hl'); svg.classList.add('has-focus'); },leave:function(){ g.classList.remove('hl'); svg.classList.remove('has-focus'); },go:a?function(){ jump(a); }:null,goLabel:'Jump to the guide →'}); }
  function meter(m,W,mob){
    var A=D.attention||{}, max=A.max||60, at=A.seconds||26, x0=mob?8:14, x1=W-(mob?8:14), bw=x1-x0, y=34, h=14, g=S('g',{class:'ms-meter'},svg);
    S('text',{class:'ms-cap',x:x0,y:16},g,A.label||'Reader’s attention budget');
    S('rect',{class:'ms-track',x:x0,y:y,width:bw,height:h,rx:7},g);
    S('rect',{class:'ms-att',x:x0,y:y,width:bw*at/max,height:h,rx:7},g);
    var ax=x0+bw*at/max; S('line',{class:'ms-tick',x1:ax,y1:y-6,x2:ax,y2:y+h+6},g);
    S('text',{class:'ms-cap ms-end',x:x1,y:16,'text-anchor':'end'},g,'≈ '+at+' s, then gone');
    var px=x0+bw*clamp(m.pointAt,0,max)/max, late=m.pointAt>at, pg=S('g',{class:'ms-point '+(late?'late':'early')},svg);
    S('circle',{cx:px,cy:y+h/2,r:8},pg);
    var lbl=(late?'Point arrives at ':'Point lands at ')+m.pointAt+' s'+(m.pointAt>=max?'+':''), anchor=px>W*0.7?'end':(px<W*0.3?'start':'middle');
    S('text',{class:'ms-pt-t',x:anchor==='start'?Math.max(x0,px-8):(anchor==='end'?Math.min(x1,px+8):px),y:y+h+22,'text-anchor':anchor},pg,lbl);
    target(pg,{title:late?'Your point arrives too late':'Your point lands first',chip:'Attention budget',readout:'Attention ≈ '+at+' s · point at '+m.pointAt+' s',explain:m.pointExplain,example:m.pointExample},m,late?'var(--pc3)':'var(--pc0)');
    return y+h+34;
  }
  function wall(m,W,mob,top){
    var cw=Math.min(W-16,560), cx0=(W-cw)/2, y=top+8, lh=mob?9:10, gap=8, g0=S('g',{},svg), H0=y;
    S('rect',{class:'ms-doc',x:cx0,y:y,width:cw,height:10,rx:12},g0); var doc=g0.lastChild; y+=14;
    var scanPts=[];
    m.blocks.forEach(function(b,i){
      var g=S('g',{class:'ms-block ms-'+(b.kind||'filler')},svg), by=y;
      S('text',{class:'ms-blk-t',x:cx0+14,y:y+12},g,b.label);
      y+=20; for(var k=0;k<b.lines;k++){ var lw=(cw-28)*(k===b.lines-1?0.62:(0.86+((i+k)%3)*0.05)); S('rect',{class:'ms-line',x:cx0+14,y:y,width:Math.min(cw-28,lw),height:lh-3,rx:3},g); y+=lh; }
      S('rect',{class:'ms-hit',x:cx0+6,y:by,width:cw-12,height:y-by+2,rx:8},g);
      if(i<2) scanPts.push([cx0+cw*0.82,by+10],[cx0+20,by+24]);
      target(g,b,m,b.kind==='buried'?'var(--pc3)':'var(--pc1)'); y+=gap;
    });
    doc.setAttribute('height',y-H0+4);
    var d='M'+scanPts.map(function(p){return p[0].toFixed(1)+' '+p[1].toFixed(1);}).join(' L');
    S('path',{class:'ms-scan bad',d:d,pathLength:1},svg);
    var last=scanPts[scanPts.length-1]; S('text',{class:'ms-x',x:last[0]+4,y:last[1]+5},svg,'✕');
    return y+12;
  }
  function pyramid(m,W,mob,top){
    var n=m.layers.length, pw=Math.min(W-16,560), x0=(W-pw)/2, lh=mob?52:50, gap=6, y=top+10, shrink=pw*0.09;
    m.layers.forEach(function(L,i){
      var wTop=pw-2*shrink*i, wBot=pw-2*shrink*(i+1), xa=x0+(pw-wTop)/2, xb=x0+(pw-wBot)/2, g=S('g',{class:'ms-layer ms-l'+i},svg);
      S('path',{class:'ms-lshape',d:'M'+xa+' '+y+' L'+(xa+wTop)+' '+y+' L'+(xb+wBot)+' '+(y+lh)+' L'+xb+' '+(y+lh)+' Z'},g);
      S('text',{class:'ms-l-t',x:W/2,y:y+(L.sub&&!mob?lh/2-7:lh/2)},g,(i+1)+' · '+L.label);
      if(L.sub && !mob){ S('text',{class:'ms-l-s',x:W/2,y:y+lh/2+11},g,L.sub); }
      target(g,L,m,'var(--pc'+[0,2,1,4][i%4]+')'); y+=lh+gap;
    });
    S('path',{class:'ms-scan good',d:'M'+(W/2-pw*0.3)+' '+(top+18)+' L'+(W/2+pw*0.3)+' '+(top+18),pathLength:1},svg);
    return y+6;
  }
  function curve(m,W,mob,top){
    var T=m.T||30, ml=mob?34:44, mr=mob?10:18, mt=top+6, ph=mob?170:190, pw=W-ml-mr;
    function X(t){ return ml+t/T*pw; } function Y(v){ return mt+ph-v/100*ph; }
    var g=S('g',{class:'ms-chart'},svg);
    [0,50,100].forEach(function(v){ S('line',{class:'ms-grid',x1:ml,y1:Y(v),x2:ml+pw,y2:Y(v)},g); S('text',{class:'ms-ax',x:ml-6,y:Y(v)+4,'text-anchor':'end'},g,v+'%'); });
    (m.ticks||[0,10,20,30]).forEach(function(t){ S('text',{class:'ms-ax',x:X(t),y:mt+ph+16,'text-anchor':t===0?'start':(t===T?'end':'middle')},g,t+(t===T?' min':'')); });
    (m.zones||[]).forEach(function(z){ var zg=S('g',{class:'ms-zone'},svg); S('rect',{class:'ms-zr',x:X(z.from),y:mt,width:Math.max(6,X(z.to)-X(z.from)),height:ph},zg); target(zg,z,m,z.bad?'var(--pc3)':'var(--pc0)'); });
    (m.series||[]).forEach(function(se){ S('path',{class:'ms-series '+(se.cls||''),d:'M'+se.points.map(function(p){return X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1);}).join(' L')},svg); });
    (m.notes||[]).forEach(function(nt){ var a=nt.t<T*0.25?'start':(nt.t>T*0.75?'end':'middle'); S('text',{class:'ms-note '+(nt.cls||''),x:X(nt.t),y:Y(nt.v),'text-anchor':a},svg,(mob&&nt.mobLabel)?nt.mobLabel:nt.label); });
    if(m.bracket){ var b=m.bracket, by=mt+ph+30; S('path',{class:'ms-br',d:'M'+X(b.from)+' '+(by-6)+' L'+X(b.from)+' '+by+' L'+X(b.to)+' '+by+' L'+X(b.to)+' '+(by-6)},svg); S('text',{class:'ms-br-t',x:(X(b.from)+X(b.to))/2,y:by+16},svg,b.label); return by+26; }
    return mt+ph+28;
  }
  function compress(m,W,mob,top,anim){
    var x0=mob?8:14, bw=W-2*x0, max=Math.max.apply(null,m.bars.map(function(b){return b.total;})), y=top+6, bh=mob?30:34, counters=[];
    m.bars.forEach(function(B,bi){
      var lbl=S('text',{class:'ms-bar-t',x:x0,y:y+12},svg,B.label+' · '); var num=S('tspan',{class:'ms-num'},lbl,String(anim&&B.from&&!reduced()?B.from:B.total)); S('tspan',{},lbl,' words'); if(B.badge) S('tspan',{class:'ms-badge',dx:8},lbl,B.badge);
      if(anim&&B.from&&!reduced()) counters.push({el:num,from:B.from,to:B.total});
      y+=20; var x=x0, full=bw*B.total/max;
      B.segments.forEach(function(sg,si){
        var w=full*sg.words/B.total, g=S('g',{class:'ms-seg ms-'+(sg.kind||'pad')},svg);
        S('rect',{class:'ms-segr',x:x+0.5,y:y,width:Math.max(2,w-1),height:bh,rx:4},g);
        var t=sg.short||sg.label; if(w>t.length*6.3+8) S('text',{class:'ms-seg-t',x:x+w/2,y:y+bh/2+4},g,t);
        target(g,{title:sg.label+' · '+sg.words+' words',chip:B.label,explain:sg.explain,example:sg.example,anchor:sg.anchor},m,sg.kind==='pad'?'var(--pc3)':'var(--pc0)'); x+=w;
      });
      y+=bh+(bi<m.bars.length-1?22:14);
    });
    if(counters.length){ var t0=null; cancelAnimationFrame(raf); var step=function(ts){ if(t0===null) t0=ts; var p=Math.min(1,(ts-t0)/1100), e=1-Math.pow(1-p,3); counters.forEach(function(c){ c.el.textContent=String(Math.round(c.from+(c.to-c.from)*e)); }); if(p<1) raf=requestAnimationFrame(step); }; raf=requestAnimationFrame(step); }
    return y;
  }
  function render(anim){
    var W=Math.max(300,Math.floor(wrap.clientWidth)||700), mob=W<560, m=D.modes[mi]; builtW=W; Pop.hide(true); wrap.innerHTML='';
    [].forEach.call(tabs.children,function(b,i){ b.setAttribute('aria-selected',String(i===mi)); }); cap.textContent=m.caption||'';
    svg=S('svg',{class:'vz-svg ms-svg ms-'+m.type+(anim&&!reduced()?' anim':''),viewBox:'0 0 '+W+' 400',role:'group','aria-label':'Smart Brevity message flow: '+m.tab},wrap);
    var top=(m.type==='wall'||m.type==='pyramid')?meter(m,W,mob):6, H;
    if(m.type==='wall') H=wall(m,W,mob,top); else if(m.type==='pyramid') H=pyramid(m,W,mob,top); else if(m.type==='curve') H=curve(m,W,mob,top); else H=compress(m,W,mob,top,anim);
    svg.setAttribute('viewBox','0 0 '+W+' '+Math.ceil(H));
  }
  render(false);
  host.__message={setMode:function(i){ mi=i; render(true); }};
  if(window.ResizeObserver){ var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(wrap.clientWidth); if(w && Math.abs(w-builtW)>20) render(false); },120); }).observe(wrap); }
}

/* ---------- ranked impact / priority ladder (data-viz="ladder") ---------- */
function Ladder(host,D){
  var groups={}; (D.groups||[]).forEach(function(g,i){ groups[g.id]=g; g.ci=g.color!=null?g.color:i; });
  host.innerHTML='<div class="lv-legend" aria-label="Group colors"></div><div class="viz-hint"><span>'+esc(D.hint||'Hover (or tap) a bar for what it means and an example. Longer bar = more impact.')+'</span></div><div class="ld-wrap"></div>';
  var legend=host.querySelector('.lv-legend'), wrap=host.querySelector('.ld-wrap'), builtW=0, svg;
  (D.groups||[]).forEach(function(g){ legend.innerHTML+='<span class="c'+g.ci+'"><i></i>'+esc(g.label)+'</span>'; });
  function render(){
    var W=Math.max(300,Math.floor(wrap.clientWidth)||700), compact=W<620; builtW=W; Pop.hide(true); wrap.innerHTML='';
    var rowH=compact?54:38, labelW=300, y=4, items=D.items;
    var H=y+items.length*rowH+4;
    svg=S('svg',{class:'lv-svg ld-svg',viewBox:'0 0 '+W+' '+H,role:'group','aria-label':D.title||'Ranked chart'},wrap);
    items.forEach(function(p,i){
      var gr=groups[p.group]||{ci:0,label:''}, ry=y+i*rowH, g=S('g',{class:'lv-row ld-row c'+gr.ci,tabindex:0,role:'button','aria-label':'#'+(i+1)+': '+p.label+', impact '+p.score},svg), bx, bw, by, bh;
      S('rect',{x:0,y:ry,width:W,height:rowH-4,fill:'transparent'},g);
      if(compact){ bx=8; bw=W-56; by=ry+27; bh=16; S('text',{class:'lv-num',x:8,y:ry+14},g,'#'+(i+1)); S('text',{class:'lv-lbl',x:40,y:ry+14},g,p.label); }
      else { bx=labelW+8; bw=W-bx-52; by=ry+7; bh=22; S('text',{class:'lv-num',x:6,y:ry+23},g,'#'+(i+1)); S('text',{class:'lv-lbl',x:42,y:ry+23},g,p.label); }
      S('rect',{class:'lv-track',x:bx,y:by,width:bw,height:bh,rx:bh/2},g);
      var fw=Math.max(bh,bw*p.score/100); S('rect',{class:'lv-bar',x:bx,y:by,width:fw,height:bh,rx:bh/2},g);
      S('text',{class:'ld-score',x:bx+bw+8,y:by+bh/2+4.5},g,String(p.score));
      bindTip(g,{content:function(){ return {title:'#'+(i+1)+' · '+p.label,chip:gr.label,color:'var(--pc'+gr.ci+')',readout:'Impact score '+p.score+' / 100',explain:p.explain,example:p.example,hint:'Click to jump to the guide'}; },
        enter:function(){ svg.classList.add('has-focus'); g.classList.add('hl'); }, leave:function(){ svg.classList.remove('has-focus'); g.classList.remove('hl'); },
        go:function(){ jump(p.anchor||D.anchor||'#segments'); }, goLabel:'Jump to the guide →'});
    });
  }
  render();
  if(window.ResizeObserver){ var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(wrap.clientWidth); if(w && Math.abs(w-builtW)>20) render(); },120); }).observe(wrap); }
}

/* ---------- SVG text wrapping helper (Thinking, Fast and Slow visuals) ---------- */
function wrapT(parent,str,x,y,maxW,lh,cls,anchor){
  var t=S('text',{class:cls||'',x:x,y:y,'text-anchor':anchor||'start'},parent), words=String(str==null?'':str).split(/\s+/).filter(Boolean), lines=[], cur='', probe=S('tspan',{},t);
  words.forEach(function(w){ var test=cur?cur+' '+w:w, len=0; probe.textContent=test; try{ len=probe.getComputedTextLength(); }catch(e){} if(!len) len=test.length*6.8; if(len>maxW && cur){ lines.push(cur); cur=w; } else cur=test; });
  if(cur) lines.push(cur); t.removeChild(probe);
  lines.forEach(function(l,i){ S('tspan',{x:x,dy:i?lh:0},t,l); });
  return Math.max(1,lines.length);
}

/* ---------- 4-mode Kahneman visual (data-viz="kahneman") — Thinking, Fast and Slow ---------- */
function Kahneman(host,D){
  var mi=0, builtW=0, svg;
  host.innerHTML='<div class="vz-tabs" role="tablist" aria-label="Kahneman visual mode"></div><div class="viz-hint"><span><b>Hover</b> (or tap) any point, cell, box or curve for a plain-English explanation; switch modes to compare</span></div><div class="kh-wrap"></div><div class="kh-extra"></div><p class="fx-caption" aria-live="polite"></p>';
  var tabs=host.querySelector('.vz-tabs'), wrap=host.querySelector('.kh-wrap'), extra=host.querySelector('.kh-extra'), cap=host.querySelector('.fx-caption');
  D.modes.forEach(function(m,i){ var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.setAttribute('aria-selected',String(i===0)); b.innerHTML=esc(m.tab)+'<small>'+esc(m.sub||'')+'</small>'; b.addEventListener('click',function(){ mi=i; render(true); }); tabs.appendChild(b); });
  function target(g,t,m,color){
    t=t||{}; g.setAttribute('tabindex',0); g.setAttribute('role','button'); g.setAttribute('aria-label',(t.title||t.label||'')+'. '+(t.explain||'')); g.classList.add('kh-t');
    var a=t.anchor||m.anchor;
    bindTip(g,{anchor:'rect',content:function(){ return {title:t.title||t.label,chip:t.chip||m.tab,color:color||'var(--pc0)',readout:t.readout||null,explain:t.explain,example:t.example,hint:a?'Click to jump to the guide':'Switch modes above to compare'}; },
      enter:function(){ g.classList.add('hl'); svg.classList.add('has-focus'); }, leave:function(){ g.classList.remove('hl'); svg.classList.remove('has-focus'); },
      go:a?function(){ jump(a); }:null, goLabel:'Jump to the guide →'});
  }
  function money(x){ return (x<0?'−$':'+$')+Math.abs(x).toLocaleString('en-US'); }

  /* Mode 1 — prospect theory value curve */
  function value(m,W,mob){
    var lam=m.lambda||2, al=m.alpha||0.88, X=m.range||500;
    function v(x){ return x>=0?Math.pow(x,al):-lam*Math.pow(-x,al); }
    var ml=mob?8:24, mr=mob?8:24, mt=10, ph=mob?260:300, pw=W-ml-mr, cx=ml+pw/2, yTop=v(X)*1.15, yBot=v(-X)*1.04;
    function PX(x){ return cx+x/X*(pw/2); } function PY(val){ return mt+(yTop-val)/(yTop-yBot)*ph; }
    var y0=PY(0), g=S('g',{class:'kh-axes'},svg);
    S('rect',{class:'kh-q kh-qg',x:cx,y:mt,width:pw/2,height:y0-mt},g);
    S('rect',{class:'kh-q kh-ql',x:ml,y:y0,width:pw/2,height:mt+ph-y0},g);
    S('line',{class:'kh-axis',x1:ml,y1:y0,x2:ml+pw,y2:y0},g);
    S('line',{class:'kh-axis',x1:cx,y1:mt,x2:cx,y2:mt+ph},g);
    S('text',{class:'kh-ax',x:ml+2,y:y0+16},g,'← Losses');
    S('text',{class:'kh-ax',x:ml+pw-2,y:y0+16,'text-anchor':'end'},g,'Gains →');
    [-X/2,X/2].forEach(function(x){ S('line',{class:'kh-axis',x1:PX(x),y1:y0-4,x2:PX(x),y2:y0+4},g); S('text',{class:'kh-ax',x:PX(x),y:y0+16,'text-anchor':'middle'},g,money(x)); });
    S('text',{class:'kh-ax',x:cx+6,y:mt+12},g,'Feels good ↑');
    S('text',{class:'kh-ax',x:cx+6,y:mt+ph-4},g,'Feels bad ↓');
    var dG='', dL='';
    for(var k=0;k<=72;k++){ var x=X*k/72; dG+=(k?' L':'M')+PX(x).toFixed(1)+' '+PY(v(x)).toFixed(1); dL+=(k?' L':'M')+PX(-x).toFixed(1)+' '+PY(v(-x)).toFixed(1); }
    var gd=S('g',{class:'kh-guides'},svg);
    [100,-100].forEach(function(x){ var px=PX(x), py=PY(v(x)); S('line',{class:'kh-guide',x1:px,y1:y0,x2:px,y2:py},gd); S('line',{class:'kh-guide',x1:cx,y1:py,x2:px,y2:py},gd); });
    var cg=S('g',{class:'kh-branch kh-gainb'},svg); S('path',{class:'kh-curve kh-gain',d:dG},cg); S('path',{class:'kh-hitp',d:dG},cg); target(cg,m.gains,m,'var(--pc0)');
    var cl=S('g',{class:'kh-branch kh-lossb'},svg); S('path',{class:'kh-curve kh-loss',d:dL},cl); S('path',{class:'kh-hitp',d:dL},cl); target(cl,m.losses,m,'var(--pc3)');
    var co=S('g',{class:'kh-callout'},svg), ax=cx-10;
    S('text',{class:'kh-lbl',x:ax,y:mt+16,'text-anchor':'end'},co,'Reference point: $0');
    S('text',{class:'kh-lbl g',x:ax,y:mt+35,'text-anchor':'end'},co,'+$100 feels +'+Math.round(v(100)));
    S('text',{class:'kh-lbl l',x:ax,y:mt+54,'text-anchor':'end'},co,'−$100 feels −'+Math.round(-v(-100)));
    S('text',{class:'kh-lbl',x:ax,y:mt+73,'text-anchor':'end'},co,'Losses loom ≈'+lam+'× larger');
    if(m.noteGain){ var ng=S('g',{class:'kh-notes'},svg); wrapT(ng,m.noteGain,cx+14,y0+44,pw/2-28,15,'kh-note','start'); }
    if(m.noteLoss && !mob){ var nl=S('g',{class:'kh-notes'},svg); wrapT(nl,m.noteLoss,ml+6,y0+44,pw*0.24,15,'kh-note','start'); }
    var live=S('circle',{class:'kh-live',r:8},svg);
    (m.points||[-500,-250,-100,100,250,500]).forEach(function(x){
      var val=v(x), mir=v(-x), pg=S('g',{class:'kh-pt '+(x>0?'g':'l')},svg);
      S('circle',{class:'kh-hitc',cx:PX(x),cy:PY(val),r:15},pg); S('circle',{cx:PX(x),cy:PY(val),r:6},pg);
      var t=x>0?{title:'A '+money(x)+' gain',readout:'Felt value ≈ +'+Math.round(val)+' (an equal loss ≈ '+String(Math.round(mir)).replace('-','−')+')',explain:'Gains feel good, but each extra dollar adds a little less — the curve flattens. '+(x>100?'That is why a sure gain is so tempting: people lock it in (risk averse).':'Compare the same-size loss on the left: it pulls about '+lam+'× harder.'),example:'Selling a winning stock too early to “lock in” the profit.',anchor:'#part4'}
                :{title:'A '+money(x)+' loss',readout:'Felt value ≈ '+String(Math.round(val)).replace('-','−')+' (an equal gain ≈ +'+Math.round(mir)+')',explain:'Losses are measured from the same $0 reference point but hurt about '+lam+'× as much. The curve is convex below zero, so people gamble to avoid a sure loss (risk seeking).',example:'Holding a falling share “until it gets back to what I paid.”',anchor:'#part4'};
      target(pg,t,m,x>0?'var(--pc0)':'var(--pc3)');
    });
    var rf=S('g',{class:'kh-ref'},svg); S('circle',{class:'kh-hitc',cx:cx,cy:y0,r:15},rf); S('circle',{cx:cx,cy:y0,r:7},rf); target(rf,m.ref,m,'var(--pc1)');
    extra.innerHTML='<label class="kh-slider"><span>Try an amount</span><input type="range" min="'+(-X)+'" max="'+X+'" step="10" value="-100" aria-label="Gain or loss in dollars"><output aria-live="polite"></output></label>';
    var inp=extra.querySelector('input'), out=extra.querySelector('output');
    function upd(){ var x=+inp.value, val=v(x), mir=v(-x); live.setAttribute('cx',PX(x).toFixed(1)); live.setAttribute('cy',PY(val).toFixed(1));
      out.innerHTML = x===0 ? 'At the reference point ($0) nothing feels gained or lost.' : (x>0 ? 'A <b>'+money(x)+'</b> gain feels like <b class="g">+'+Math.round(val)+'</b>; the same-size loss would feel like <b class="l">'+String(Math.round(mir)).replace('-','−')+'</b> — about '+lam+'× stronger.' : 'A <b>'+money(x)+'</b> loss feels like <b class="l">'+String(Math.round(val)).replace('-','−')+'</b>; the same-size gain would feel like only <b class="g">+'+Math.round(mir)+'</b>.'); }
    inp.addEventListener('input',upd); upd();
    return mt+ph+8;
  }

  /* Mode 2 — fourfold pattern 2×2 */
  function fourfold(m,W,mob){
    var pad=mob?2:4, lw=mob?0:124, gw=W-lw-2*pad, gap=10, cw=mob?gw:(gw-gap)/2, y=pad;
    var colById={}; m.cols.forEach(function(c){ colById[c.id]=c; });
    if(!mob){ m.cols.forEach(function(c,j){ var x=pad+lw+j*(cw+gap), hg=S('g',{class:'kh-colh'},svg); S('text',{class:'kh-head',x:x+cw/2,y:y+18,'text-anchor':'middle'},hg,c.label); target(hg,c,m,j?'var(--pc3)':'var(--pc0)'); }); y+=32; }
    m.rows.forEach(function(r){
      var rowY=y, cells=m.cells.filter(function(c){ return c.row===r.id; }), maxH=0, rects=[];
      if(!mob){ var rg=S('g',{class:'kh-rowh'},svg), n=wrapT(rg,r.label,pad,0,lw-14,17,'kh-head','start'); if(r.sub) wrapT(rg,r.sub,pad,n*17+2,lw-14,14,'kh-sub','start'); rg.setAttribute('transform','translate(0,'+(rowY+24)+')'); target(rg,r,m,'var(--pc2)'); }
      cells.forEach(function(c,j){
        var x=pad+lw+(mob?0:j*(cw+gap)), cy=mob?y:rowY, g=S('g',{class:'kh-cell kh-'+(c.mode||'averse')},svg);
        var rect=S('rect',{class:'kh-cellr',x:x,y:cy,width:cw,height:40,rx:12},g), ty=cy+21, ix=x+12, iw=cw-24, n;
        if(mob){ S('text',{class:'kh-tag',x:ix,y:ty},g,((r.short||r.label)+' × '+(colById[c.col]?colById[c.col].label:c.col)).toUpperCase()); ty+=19; }
        n=wrapT(g,c.bet,ix,ty,iw,17,'kh-bet','start'); ty+=(n-1)*17+18;
        n=wrapT(g,c.feeling,ix,ty,iw,16,'kh-feel','start'); ty+=(n-1)*16+19;
        S('text',{class:'kh-beh',x:ix,y:ty},g,c.behavior); ty+=18;
        n=wrapT(g,c.example,ix,ty,iw,16,'kh-exm','start'); ty+=(n-1)*16+14;
        var h=ty-cy; rects.push(rect); maxH=Math.max(maxH,h);
        if(mob){ rect.setAttribute('height',h); y+=h+gap; }
        target(g,c,m,c.mode==='seeking'?'var(--pc3)':'var(--pc0)');
      });
      if(!mob){ rects.forEach(function(rc){ rc.setAttribute('height',maxH); }); y=rowY+maxH+gap; }
    });
    return y+pad;
  }

  /* Mode 3 — System 1 → System 2 handoff */
  function handoff(m,W,mob){
    var pad=4, y=pad, defs=S('defs',{},svg), mk=S('marker',{id:'khArr',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'},defs);
    S('path',{class:'kh-arrowhead',d:'M0 0 L10 5 L0 10 z'},mk);
    var edges=S('g',{class:'kh-edges'},svg);
    function box(t,x,by,w,cls,color){
      var g=S('g',{class:'kh-box '+cls},svg), r=S('rect',{class:'kh-boxr',x:x,y:by,width:w,height:40,rx:12},g), ty=by+23, n;
      n=wrapT(g,t.title,x+12,ty,w-24,18,cls==='kh-chip'?'kh-chipt':'kh-bt','start'); ty+=(n-1)*18;
      if(t.sub){ ty+=17; n=wrapT(g,t.sub,x+12,ty,w-24,15,'kh-bs','start'); ty+=(n-1)*15; }
      (t.lines||[]).forEach(function(l){ ty+=18; n=wrapT(g,'• '+l,x+12,ty,w-24,15,'kh-bl','start'); ty+=(n-1)*15; });
      var h=ty-by+(cls==='kh-chip'?11:15); r.setAttribute('height',h); target(g,t,m,color); return {g:g,r:r,x:x,y:by,w:w,h:h};
    }
    function arrow(d,hot){ S('path',{class:'kh-arrow'+(hot?' hot':''),d:d,'marker-end':'url(#khArr)'},edges); }
    function lbl(x,yy,s,anchor){ var g=S('g',{class:'kh-albls'},svg); S('text',{class:'kh-albl',x:x,y:yy,'text-anchor':anchor||'start'},g,s); }
    if(!mob){
      var sw=Math.floor((W-2*pad)*0.33), gut=30, midX=pad+sw+gut, midW=W-2*pad-2*sw-2*gut, iw=Math.min(400,W*0.52);
      var inb=box(m.input,(W-iw)/2,y,iw,'kh-in','var(--pc2)'); y+=inb.h+34;
      var y2=y, s1=box(m.s1,pad,y2,sw,'kh-s1','var(--pc3)'), s2=box(m.s2,W-pad-sw,y2,sw,'kh-s2','var(--pc0)');
      var hg=S('g',{class:'kh-albls'},svg); S('text',{class:'kh-head',x:midX+midW/2,y:y2+15,'text-anchor':'middle'},hg,m.triggersTitle||'Slow down if…');
      var cyy=y2+26; m.triggers.forEach(function(t){ var c=box(t,midX,cyy,midW,'kh-chip','var(--pc1)'); cyy+=c.h+8; });
      var rowH=Math.max(s1.h,s2.h,cyy-8-y2); s1.r.setAttribute('height',rowH); s2.r.setAttribute('height',rowH);
      var my=y2+26+(cyy-8-y2-26)/2;
      arrow('M'+(W/2)+' '+(inb.y+inb.h)+' C'+(W/2)+' '+(y2-10)+' '+(pad+sw/2)+' '+(inb.y+inb.h+4)+' '+(pad+sw/2)+' '+(y2-3));
      arrow('M'+(pad+sw+2)+' '+my+' L'+(midX-3)+' '+my,true);
      arrow('M'+(midX+midW+2)+' '+my+' L'+(W-pad-sw-3)+' '+my,true);
      var y3=y2+rowH+40, o1=box(m.out1,pad,y3,sw,'kh-out','var(--pc3)'), o2=box(m.out2,W-pad-sw,y3,sw,'kh-out','var(--pc0)');
      var oh=Math.max(o1.h,o2.h); o1.r.setAttribute('height',oh); o2.r.setAttribute('height',oh);
      arrow('M'+(pad+sw/2)+' '+(y2+rowH+2)+' L'+(pad+sw/2)+' '+(y3-3));
      arrow('M'+(W-pad-sw/2)+' '+(y2+rowH+2)+' L'+(W-pad-sw/2)+' '+(y3-3),true);
      lbl(pad+sw/2+8,y2+rowH+24,m.noTrigger||'no trigger');
      lbl(W-pad-sw/2+8,y2+rowH+24,m.yesTrigger||'checked');
      return y3+oh+pad;
    }
    var w=W-2*pad, b, prev;
    function down(p,n,hot){ arrow('M'+(W/2)+' '+(p.y+p.h+2)+' L'+(W/2)+' '+(n-3),hot); }
    b=box(m.input,pad,y,w,'kh-in','var(--pc2)'); y+=b.h+30; prev=b;
    b=box(m.s1,pad,y,w,'kh-s1','var(--pc3)'); down(prev,y); y+=b.h+30; prev=b;
    b=box(m.out1,pad,y,w,'kh-out','var(--pc3)'); down(prev,y); lbl(W/2+8,y-12,m.noTrigger||'no trigger'); y+=b.h+30;
    var hg2=S('g',{class:'kh-albls'},svg); S('text',{class:'kh-head',x:W/2,y:y-6,'text-anchor':'middle'},hg2,m.triggersAlt||'…but slow down if:');
    var cw=(w-8)/2, rowY=y, rh=0, chips=[];
    m.triggers.forEach(function(t,i){ var c=box(t,pad+(i%2)*(cw+8),y,cw,'kh-chip','var(--pc1)'); chips.push(c); rh=Math.max(rh,c.h); if(i%2===1){ chips.forEach(function(cc){ cc.r.setAttribute('height',rh); }); chips=[]; y+=rh+8; rh=0; } });
    if(chips.length){ y+=rh+8; }
    var trigEnd={y:rowY,h:y-8-rowY}; y+=22;
    b=box(m.s2,pad,y,w,'kh-s2','var(--pc0)'); down(trigEnd,y,true); y+=b.h+30; prev=b;
    b=box(m.out2,pad,y,w,'kh-out','var(--pc0)'); down(prev,y,true); y+=b.h;
    return y+pad;
  }

  /* Mode 4 — peak-end rule (cold-water trial) */
  function peakend(m,W,mob){
    var ml=mob?30:42, mr=mob?12:22, mt=22, ph=mob?190:220, pw=W-ml-mr, T=m.T||90, P=10;
    function X(t){ return ml+t/T*pw; } function Y(p){ return mt+ph-p/P*ph; }
    var g=S('g',{class:'kh-axes'},svg);
    S('text',{class:'kh-ax',x:ml,y:12},g,m.yLabel||'Discomfort (0–10)');
    [0,5,10].forEach(function(p){ S('line',{class:'kh-grid',x1:ml,y1:Y(p),x2:ml+pw,y2:Y(p)},g); S('text',{class:'kh-ax',x:ml-6,y:Y(p)+4,'text-anchor':'end'},g,String(p)); });
    [0,30,60,90].forEach(function(t){ S('text',{class:'kh-ax',x:X(t),y:mt+ph+16,'text-anchor':t===0?'start':(t===T?'end':'middle')},g,t+' s'); });
    (m.zones||[]).forEach(function(z,i){
      var zg=S('g',{class:'kh-zone kh-z'+(i+1)},svg), x0=X(z.from), x1=X(z.to);
      S('rect',{class:'kh-zr',x:x0,y:mt,width:x1-x0,height:ph},zg);
      var lt=S('g',{},zg), n=wrapT(lt,z.label,(x0+x1)/2,0,x1-x0-10,14,'kh-zl','middle'); lt.setAttribute('transform','translate(0,'+(mt+ph-8-(n-1)*14)+')');
      target(zg,z,m,'var(--pc6)');
    });
    function area(pts){ var a=0; for(var i=1;i<pts.length;i++){ a+=(pts[i][0]-pts[i-1][0])*(pts[i][1]+pts[i-1][1])/2; } return a; }
    var stats=[];
    (m.series||[]).forEach(function(s){
      var d='M'+s.points.map(function(p){ return X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1); }).join(' L'), sg=S('g',{class:'kh-ser kh-s'+s.id.toLowerCase()},svg);
      S('path',{class:'kh-series',d:d},sg); S('path',{class:'kh-hitp',d:d},sg);
      var peak=Math.max.apply(null,s.points.map(function(p){return p[1];})), end=s.points[s.points.length-1][1], rem=(peak+end)/2, tot=area(s.points);
      stats.push({s:s,rem:rem,tot:tot,peak:peak,end:end});
      target(sg,{title:s.label,readout:'Peak '+peak.toFixed(1)+' · End '+end.toFixed(1)+' · Remembered ≈ '+rem.toFixed(1)+' · Total ≈ '+Math.round(tot)+' pain-seconds',explain:s.explain,example:s.example,anchor:s.anchor||'#part5'},m,s.id==='A'?'var(--pc3)':'var(--pc0)');
    });
    (m.marks||[]).forEach(function(k){ var kg=S('g',{class:'kh-mark'},svg); S('circle',{cx:X(k.t),cy:Y(k.p),r:6},kg); S('text',{class:'kh-lbl',x:X(k.t)+(k.dx||0),y:Y(k.p)+(k.dy||-12),'text-anchor':k.anchorText||'middle'},kg,k.label); target(kg,k,m,'var(--pc1)'); });
    var y=mt+ph+34, labW=mob?78:132, x0=4+labW, bw=W-x0-52;
    (m.bars||[]).forEach(function(B){
      var tg=S('g',{class:'kh-albls'},svg); S('text',{class:'kh-head',x:4,y:y+12},tg,B.title); y+=22;
      var vals=stats.map(function(st){ return B.key==='total'?st.tot:st.rem; }), mx=B.max||Math.max.apply(null,vals)*1.1;
      stats.forEach(function(st,i){
        var vv=vals[i], rg=S('g',{class:'kh-barrow'},svg);
        S('text',{class:'kh-barlbl',x:4,y:y+14},rg,st.s.short||st.s.id);
        S('rect',{class:'kh-bart',x:x0,y:y+2,width:bw,height:16,rx:8},rg);
        S('rect',{class:'kh-barf '+st.s.id.toLowerCase(),x:x0,y:y+2,width:Math.max(16,bw*vv/mx),height:16,rx:8},rg);
        S('text',{class:'kh-barv',x:W-4,y:y+15,'text-anchor':'end'},rg,B.key==='total'?String(Math.round(vv)):vv.toFixed(1));
        target(rg,{title:(st.s.short||st.s.id)+' · '+B.title,readout:(B.key==='total'?Math.round(vv)+' pain-seconds':'Remembered ≈ '+vv.toFixed(1)+' / 10'),explain:B.explain,example:B.example,anchor:'#part5'},m,st.s.id==='A'?'var(--pc3)':'var(--pc0)');
        y+=24;
      });
      y+=10;
    });
    extra.innerHTML='<div class="kh-legend">'+(m.series||[]).map(function(s){ return '<span class="'+s.id.toLowerCase()+'"><i></i>'+esc(s.label)+'</span>'; }).join('')+'</div>';
    return y;
  }

  function render(anim){
    var W=Math.max(300,Math.floor(wrap.clientWidth)||700), mob=W<560, m=D.modes[mi], H; builtW=W; Pop.hide(true); wrap.innerHTML=''; extra.innerHTML='';
    [].forEach.call(tabs.children,function(b,i){ b.setAttribute('aria-selected',String(i===mi)); }); cap.textContent=m.caption||'';
    svg=S('svg',{class:'vz-svg kh-svg kh-'+m.type+(anim&&!reduced()?' anim':''),viewBox:'0 0 '+W+' 400',width:W,role:'group','aria-label':'Thinking, Fast and Slow: '+m.tab},wrap);
    if(m.type==='value') H=value(m,W,mob); else if(m.type==='fourfold') H=fourfold(m,W,mob); else if(m.type==='handoff') H=handoff(m,W,mob); else H=peakend(m,W,mob);
    svg.setAttribute('viewBox','0 0 '+W+' '+Math.ceil(H)); svg.removeAttribute('width');
  }
  render(false);
  host.__kahneman={setMode:function(i){ mi=i; render(true); },modes:D.modes.length};
  if(window.ResizeObserver){ var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(wrap.clientWidth); if(w && Math.abs(w-builtW)>20) render(false); },120); }).observe(wrap); }
}

/* ---------- multi-episode video series player (data-viz="episodes", data-src=".../video/status.json") ----------
   Deep links: ?ep=N (1-indexed) selects episode N on load. Continuous playback: "Auto-play next" (on by default)
   shows a 3-second "Up next" countdown when a live video ends and the next episode is ready; after the last
   episode playback simply stops (never loops back to Episode 1). */
function Episodes(host,D){
  var eps=D.episodes||[], dir=(host.dataset.src||'').replace(/[^/]*$/,''), ei=0, N=eps.length, readyN=eps.filter(function(e){ return e.ready&&e.file; }).length;
  var autoNext=true, cdTimer=null, cdTick=null, cdNext=-1, playing=false;
  function isReady(e){ return !!(e&&e.ready&&e.file); }
  function num(i){ return eps[i].n||i+1; }
  function dur(e){ return e.length||e.duration||''; }
  var totalTxt=String(D.total||'');
  var totalRun=(totalTxt.split('·')[1]||'').trim();
  host.classList.add('epl-host');
  host.innerHTML='<div class="epl">'
    +'<div class="epl-bar"><span class="epl-pos"></span>'
    +((readyN>1||N>1)?'<label class="ep-auto" title="When an episode ends, play the next ready episode after a 3-second countdown"><input type="checkbox" class="ep-auto-cb" checked> Auto-play next</label>':'')
    +'</div>'
    +'<div class="video-frame ep-frame epl-frame"></div><div class="epl-meta" aria-live="polite"></div>'
    +'<div class="epl-side"><div class="epl-side-h"><span>Episodes</span><small>'+N+(readyN<N?' · '+readyN+' ready':'')+'</small></div><div class="epl-list" role="tablist" aria-label="Episodes" aria-orientation="vertical"></div></div>'
    +'</div>';
  var list=host.querySelector('.epl-list'), frame=host.querySelector('.epl-frame'), meta=host.querySelector('.epl-meta'), pos=host.querySelector('.epl-pos'), autoCb=host.querySelector('.ep-auto-cb');
  eps.forEach(function(e,i){
    var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.id='ep-tab-'+(i+1); b.setAttribute('aria-selected',String(i===0));
    var ready=isReady(e), d=dur(e);
    if(!ready) b.classList.add('is-soon');
    var sub=[e.part&&!e.chapters?e.part:'',e.chapters].filter(Boolean).join(' · ');
    b.innerHTML='<span class="epl-n" aria-hidden="true"><span class="epl-n-t">'+num(i)+'</span><span class="epl-eq"><i></i><i></i><i></i></span></span>'
      +'<span class="epl-tx"><span class="epl-tt">'+esc(e.title)+'</span><span class="epl-sub">'+esc(sub)+(ready?'':'<span class="epl-soon">'+esc(e.statusLabel||D.statusLabel||'Coming soon')+'</span>')+'</span></span>'
      +'<span class="epl-dur"'+(e.placeholderDuration?' data-placeholder-duration':'')+'>'+(d?esc(d):'')+'</span>';
    b.addEventListener('click',function(){ set(i); });
    list.appendChild(b);
  });
  list.addEventListener('keydown',function(ev){
    var k=ev.key, n=-1;
    if(k==='ArrowDown'||k==='ArrowRight') n=(ei+1)%N; else if(k==='ArrowUp'||k==='ArrowLeft') n=(ei-1+N)%N; else if(k==='Home') n=0; else if(k==='End') n=N-1;
    if(n<0) return; ev.preventDefault(); set(n); list.children[n].focus();
  });
  function nextReady(i){ for(var k=i+1;k<N;k++){ if(isReady(eps[k])) return k; } return -1; }
  function paintState(){
    [].forEach.call(list.children,function(b,k){ b.classList.toggle('is-playing',k===ei&&playing); });

  }
  function render(){
    var e=eps[ei], n=num(ei), ready=isReady(e), st=ready?'Ready to watch':(e.statusLabel||D.statusLabel||'In Production (Offline Review)');
    playing=false;
    frame.innerHTML=ready ? '<video controls preload="metadata" playsinline poster="'+esc(D.poster||'')+'"><source src="'+esc(dir+e.file)+'" type="video/mp4"></video>'
      : '<div class="ep-ph epl-ph"><img class="epl-ph-cover" src="'+esc(D.poster||'')+'" alt="'+esc((D.posterAlt||'Book cover'))+'"><div class="epl-ph-txt"><span class="epl-soon epl-soon-lg">'+esc(e.statusLabel||D.statusLabel||'Coming soon')+'</span><span class="epl-ph-k">Episode '+n+'</span><span class="epl-ph-t">'+esc(e.title)+'</span><span class="ep-ph-s">'+esc([e.part,e.chapters].filter(Boolean).join(' · '))+'</span></div></div>';
    var summary=e.summary||e.hook||'';
    meta.innerHTML='<div class="epl-kick"><span class="status'+(ready?' ready':'')+'">'+esc(st)+'</span><span class="epl-kick-ep">Episode '+n+' of '+N+'</span></div>'
      +'<h3 class="epl-title">'+esc(e.title)+'</h3>'
      +(summary?'<p class="epl-sum">“'+esc(summary)+'”</p>':'')
      +'<div class="epl-meta-row">'+esc([e.part,e.chapters].filter(Boolean).join(' · '))+(dur(e)?(e.part||e.chapters?' · ':'')+(e.placeholderDuration?'<span data-placeholder-duration>'+esc(dur(e))+'</span>':esc(dur(e))):'')+'</div>'
      +(e.covers&&e.covers.length?'<ul class="epl-covers">'+e.covers.map(function(c){ return '<li>'+esc(c)+'</li>'; }).join('')+'</ul>':'')
      +(!ready&&e.note?'<p class="ep-note">'+esc(e.note)+'</p>':'')
      +(e.anchor?'<a class="btn secondary ep-go epl-go" href="'+esc(e.anchor)+'">Read '+esc(e.part||'this part')+' in the guide →</a>':'');
    pos.innerHTML='<b>Episode '+n+'</b> of '+N+'<span class="epl-pos-sep">·</span>'+N+' episodes'+(totalRun?' · '+esc(totalRun)+' total':'')+(readyN<N&&readyN>0?'<span class="epl-pos-sep">·</span>'+readyN+' of '+N+' ready':'');
    var go=meta.querySelector('.ep-go'); if(go) go.addEventListener('click',function(ev){ ev.preventDefault(); jump(e.anchor); });
    var v=frame.querySelector('video');
    if(v){
      v.addEventListener('ended', onEnded);
      v.addEventListener('play',function(){ playing=true; paintState(); });
      v.addEventListener('pause',function(){ playing=false; paintState(); });
    }
    paintState();
  }
  function set(i){ cancelCountdown(); ei=i; [].forEach.call(list.children,function(b,k){ b.setAttribute('aria-selected',String(k===i)); b.tabIndex=k===i?0:-1; }); render(); }

  function cancelCountdown(){
    if(cdTimer){ clearTimeout(cdTimer); cdTimer=null; }
    if(cdTick){ clearInterval(cdTick); cdTick=null; }
    cdNext=-1;
    var ov=frame.querySelector('.ep-upnext'); if(ov) ov.remove();
  }
  function onEnded(){
    playing=false; paintState();
    if(!autoNext) return;
    var ni=nextReady(ei);
    if(ni<0) return;
    startCountdown(ni);
  }
  function startCountdown(ni){
    cancelCountdown();
    cdNext=ni;
    var e=eps[ni], left=3;
    var ov=document.createElement('div'); ov.className='ep-upnext'; ov.setAttribute('role','status'); ov.setAttribute('aria-live','polite');
    ov.innerHTML='<div class="ep-upnext-box"><span class="ep-upnext-k">Up next</span><span class="ep-upnext-t"></span><div class="ep-upnext-btns"><button type="button" class="ep-un-play">▶ Play now</button><button type="button" class="ep-un-cancel">Cancel</button></div></div>';
    frame.appendChild(ov);
    var t=ov.querySelector('.ep-upnext-t');
    function paint(){ t.textContent='Ep '+num(ni)+' · '+e.title+' in '+left+'s…'; }
    paint();
    cdTick=setInterval(function(){ left=Math.max(1,left-1); paint(); },1000);
    cdTimer=setTimeout(function(){ advance(); },3000);
    ov.querySelector('.ep-un-play').addEventListener('click',function(){ advance(); });
    ov.querySelector('.ep-un-cancel').addEventListener('click',function(){ cancelCountdown(); });
  }
  function syncUrl(i){
    try{ var u=new URL(location.href); u.searchParams.set('ep',String(num(i))); history.replaceState(history.state,'',u.pathname+u.search+u.hash); }catch(e){}
  }
  function advance(){
    var ni=cdNext; cancelCountdown();
    if(ni<0 || !isReady(eps[ni])) return;
    set(ni); syncUrl(ni);
    var v=frame.querySelector('video');
    if(v){ try{ var p=v.play(); if(p&&p.catch) p.catch(function(){}); }catch(e){} }
  }
  if(autoCb) autoCb.addEventListener('change',function(){ autoNext=autoCb.checked; if(!autoNext) cancelCountdown(); });

  function fromQuery(){
    var q=null; try{ q=new URLSearchParams(location.search).get('ep'); }catch(e){}
    if(q==null || !/^\d+$/.test(String(q).trim())) return -1;
    var n=parseInt(q,10);
    for(var i=0;i<N;i++){ if((eps[i].n||i+1)===n) return i; }
    return -1;
  }
  var qi=fromQuery();
  set(qi>=0?qi:0);
  window.addEventListener('popstate',function(){ var k=fromQuery(); if(k>=0) set(k); });
  host.__episodes={setEp:set,count:N,cancelCountdown:cancelCountdown,isCountingDown:function(){ return cdNext>=0; }};
}

function init(){
  [].forEach.call(document.querySelectorAll('[data-viz]'),function(h){
    var kind=h.dataset.viz;
    fetch(h.dataset.src,{cache:'no-cache'}).then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }).then(function(d){
      if(kind==='map') MindMap(h,d); else if(kind==='flows') Flows(h,d); else if(kind==='leverage') Leverage(h,d.leverage||d); else if(kind==='stages') Stages(h,d.stages||d); else if(kind==='cheese') Cheese(h,d.cheese||d); else if(kind==='message') Message(h,d.message||d); else if(kind==='ladder') Ladder(h,d.ladder||d); else if(kind==='kahneman') Kahneman(h,d.kahneman||d); else if(kind==='episodes') Episodes(h,d);
      h.dataset.ready='1';
    }).catch(function(){ h.innerHTML='<p style="padding:12px;color:var(--mut)">Could not load this interactive.</p>'; });
  });
}
window.BooksViz={MindMap:MindMap,Flows:Flows,Leverage:Leverage,Stages:Stages,Cheese:Cheese,Message:Message,Ladder:Ladder,Kahneman:Kahneman,Episodes:Episodes,Pop:Pop,jump:jump};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
