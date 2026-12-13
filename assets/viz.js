/* Learning Center interactive visuals (no external dependencies):
   shared hover popover, knowledge map, flow + behavior charts, leverage chart.
   Hosts: <div data-viz="map|flows|leverage" data-src="...json">. Data lives in each book folder, so any book can ship its own. */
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
  function render(c,pinned){
    var s='<div class="vp-head"><b>'+esc(c.title)+'</b>'+(c.chip?'<span class="vp-chip" style="--c:'+esc(c.color||'var(--teal)')+'">'+esc(c.chip)+'</span>':'')+'</div>';
    if(c.readout) s+='<div class="vp-read">'+esc(c.readout)+'</div>';
    if(c.explain) s+='<p class="vp-exp">'+esc(c.explain)+'</p>';
    if(c.example) s+='<div class="vp-ex"><span>'+esc(c.exLabel||'Example')+'</span>'+esc(c.example)+'</div>';
    if(pinned){ s+='<div class="vp-actions">'+(c.go?'<button type="button" class="vp-go">'+esc(c.goLabel||'Jump to chapter →')+'</button>':'')+'<button type="button" class="vp-x">Close</button></div>'; }
    else if(c.hint){ s+='<div class="vp-hint">'+esc(c.hint)+'</div>'; }
    return s;
  }
  function place(pt,rect){
    var vw=document.documentElement.clientWidth, vh=window.innerHeight, m=8;
    n.style.maxWidth=Math.min(340,vw-2*m)+'px'; n.style.left='0px'; n.style.top='0px';
    var w=n.offsetWidth, h=n.offsetHeight, x, y;
    if(rect){ x=rect.left+rect.width/2-w/2; y=rect.bottom+10; if(y+h>vh-m) y=rect.top-h-10; }
    else { x=pt.x+16; y=pt.y+18; if(x+w>vw-m) x=pt.x-w-16; if(y+h>vh-m) y=pt.y-h-16; }
    x=clamp(x,m,Math.max(m,vw-w-m)); y=clamp(y,m,Math.max(m,vh-h-m));
    n.style.left=Math.round(x)+'px'; n.style.top=Math.round(y)+'px';
  }
  function show(c,o){
    o=o||{}; cur.pinned=!!o.pinned; cur.go=c.go||null; cur.onHide=o.onHide||null; cur.sy=window.scrollY; cur.t=Date.now();
    n.innerHTML=render(c,cur.pinned); n.classList.toggle('pinned',cur.pinned);
    place(o.pt,o.rect||null); n.classList.add('on'); n.setAttribute('aria-hidden','false');
  }
  function move(pt){ if(!cur.pinned && n.classList.contains('on')) place(pt,null); }
  function hide(force){
    if(cur.pinned && !force) return;
    var cb=cur.onHide; cur.pinned=false; cur.onHide=null; cur.go=null;
    n.classList.remove('on','pinned'); n.setAttribute('aria-hidden','true'); if(cb) cb();
  }
  n.addEventListener('click',function(e){
    var b=e.target.closest('button'); if(!b) return;
    if(Date.now()-(cur.t||0)<450) return; /* ignore the ghost click that follows the tap which opened the popover */
    if(b.classList.contains('vp-go') && cur.go){ var g=cur.go; hide(true); g(); } else if(b.classList.contains('vp-x')){ hide(true); }
  });
  document.addEventListener('pointerdown',function(e){ if(cur.pinned && !n.contains(e.target) && !(e.target.closest && e.target.closest('.vz-t'))) hide(true); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') hide(true); });
  window.addEventListener('scroll',function(){ if(n.classList.contains('on') && Math.abs(window.scrollY-cur.sy)>36) hide(true); },{passive:true});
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
  g.addEventListener('pointerenter',function(e){ if(e.pointerType==='touch') return; if(o.enter) o.enter(); Pop.show(content(false),o.anchor==='rect'?{rect:g.getBoundingClientRect()}:{pt:{x:e.clientX,y:e.clientY}}); });
  g.addEventListener('pointermove',function(e){ if(e.pointerType==='touch'||o.anchor==='rect') return; Pop.move({x:e.clientX,y:e.clientY}); });
  g.addEventListener('pointerleave',function(e){ if(e.pointerType==='touch') return; if(o.leave) o.leave(); Pop.hide(); });
  g.addEventListener('focus',function(){ if(o.enter) o.enter(); Pop.show(content(false),{rect:g.getBoundingClientRect()}); });
  g.addEventListener('blur',function(){ if(pinnedEl!==g){ if(o.leave) o.leave(); Pop.hide(); } });
  g.addEventListener('keydown',function(e){ if((e.key==='Enter'||e.key===' ') && o.go){ e.preventDefault(); Pop.hide(true); if(o.leave) o.leave(); o.go(); } });
  g.addEventListener('click',function(e){
    var touch=(e.pointerType==='touch') || (e.pointerType!=='mouse' && e.pointerType!=='pen' && isTouch());
    if(touch){
      if(pinnedEl===g){ Pop.hide(true); if(o.go) o.go(); return; }
      if(o.enter) o.enter(); pinnedEl=g;
      Pop.show(content(true),{rect:g.getBoundingClientRect(),pinned:true,onHide:function(){ if(pinnedEl===g) pinnedEl=null; if(o.leave) o.leave(); }});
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
  function build(){
    var cw=Math.floor(host.clientWidth)||800, mode=cw>=640?'radial':'tree';
    Pop.hide(true); host.innerHTML=''; host.classList.remove('has-focus'); nodeEls={}; edgeEls={};
    svg=S('svg',{role:'group','aria-label':'Interactive knowledge map of '+(data.root.title||'the book')},host);
    var edgeLayer=S('g',{},svg); nodeLayer=S('g',{},svg);
    if(mode==='radial') radial(edgeLayer); else tree(edgeLayer,cw);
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
  function tree(edgeLayer,W){
    var pad=8, spine=22, px=38, pw=112, ph=44, cxx=px+pw+16, rowH=32, pillH=28, gap=14, fs=12.5;
    svg.setAttribute('viewBox','0 0 '+W+' 100');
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
    var t; new ResizeObserver(function(){ clearTimeout(t); t=setTimeout(function(){ var w=Math.floor(host.clientWidth); var mode=w>=640?'radial':'tree'; if(w && (mode!==builtMode || Math.abs(w-builtW)>24)) build(); },120); }).observe(host);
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

function init(){
  [].forEach.call(document.querySelectorAll('[data-viz]'),function(h){
    var kind=h.dataset.viz;
    fetch(h.dataset.src,{cache:'no-cache'}).then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }).then(function(d){
      if(kind==='map') MindMap(h,d); else if(kind==='flows') Flows(h,d); else if(kind==='leverage') Leverage(h,d.leverage||d);
      h.dataset.ready='1';
    }).catch(function(){ h.innerHTML='<p style="padding:12px;color:var(--mut)">Could not load this interactive.</p>'; });
  });
}
window.BooksViz={MindMap:MindMap,Flows:Flows,Leverage:Leverage,Pop:Pop,jump:jump};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
