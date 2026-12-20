
(() => {
  const $ = (s, o=document)=>o.querySelector(s);
  const theme=$("#theme");
  theme.addEventListener("click",()=>{
    const next=document.documentElement.dataset.theme==="dark"?"light":"dark";
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem("books-theme",next);}catch{}
    theme.setAttribute("aria-pressed",String(next==="dark"));
  });
  theme.setAttribute("aria-pressed",String(document.documentElement.dataset.theme==="dark"));
  const metadata=JSON.parse($("#episode-data").textContent);
  const preview=location.hostname==="127.0.0.1" || location.hostname==="localhost";
  const deck=$("#player"), player=$("#movie"), cc=$("#cc"), episodeTitle=$("#player-title"), episodeMeta=$("#player-meta"), dl=$("#episode-file"), epBtns=[...document.querySelectorAll("[data-episode]")];
  let subtitles=false;
  function refreshCaption(){
    cc.textContent=subtitles?"CC On":"CC Off";
    cc.setAttribute("aria-pressed",String(subtitles));
    const track=player.textTracks[0];if(track)track.mode=subtitles?"showing":"disabled";
  }
  function selectEpisode(n){
    const item=metadata.episodes.find(e=>e.n===n);if(!item)return;
    for(const button of epBtns)button.setAttribute("aria-pressed",String(Number(button.dataset.episode)===n));
    player.pause();player.removeAttribute("src");player.replaceChildren();
    const file=preview?new URL("video/episode-"+n+".mp4",location.href).href:new URL(item.file,new URL("video/",location.href)).href;
    const track=document.createElement("track");track.kind="captions";track.srclang="en";track.label="English";track.src=new URL("video/"+item.captions,location.href).href;
    track.addEventListener("load",refreshCaption);player.append(track);player.src=file;player.load();
    episodeTitle.textContent=item.title;episodeMeta.textContent=item.chapters+" · "+item.duration;
    dl.href=file;refreshCaption();
  }
  player.addEventListener("loadedmetadata",refreshCaption);
  player.addEventListener("error",()=>{$("#video-message").hidden=false;});
  player.addEventListener("loadeddata",()=>{$("#video-message").hidden=true;});
  cc.addEventListener("click",()=>{subtitles=!subtitles;refreshCaption();});
  for(const button of epBtns)button.addEventListener("click",()=>selectEpisode(Number(button.dataset.episode)));
  for(const link of document.querySelectorAll("[data-watch]"))link.addEventListener("click",()=>selectEpisode(Number(link.dataset.watch)));
  selectEpisode(1);
  const mapData=JSON.parse($("#place-data").textContent);
  const frame=$("#map-frame"), bubble=$("#map-bubble"), regionButtons=[...document.querySelectorAll("[data-region]")];
  let focused=null;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  function clear(){
    if(focused)focused.classList.remove("is-active");
    focused=null;bubble.hidden=true;
  }
  function show(pin){
    const place=mapData[Number(pin.dataset.place)]; if(!place)return;
    if(focused&&focused!==pin)focused.classList.remove("is-active");
    focused=pin;pin.classList.add("is-active");
    $("#bubble-place").textContent=place[0];
    $("#bubble-region").textContent=place[1];
    $("#bubble-description").textContent=place[5];
    $("#bubble-episode").textContent="Episode "+place[4]+" · "+metadata.episodes[place[4]-1].title;
    bubble.hidden=false;
    const f=frame.getBoundingClientRect(), m=pin.querySelector(".pin").getBoundingClientRect(), w=bubble.offsetWidth, h=bubble.offsetHeight;
    const x=m.left-f.left+m.width/2,y=m.top-f.top+m.height/2;
    let left=x+15;if(left+w>f.width-9)left=x-w-15;left=Math.max(9,Math.min(left,f.width-w-9));
    let top=y-h-13;if(top<9)top=y+13;top=Math.max(9,Math.min(top,f.height-h-9));
    bubble.style.left=left+"px";bubble.style.top=top+"px";
  }
  for(const pin of document.querySelectorAll(".map-marker")){
    pin.addEventListener("pointerenter",ev=>{if(ev.pointerType!=="touch")show(pin);});
    pin.addEventListener("pointerleave",ev=>{if(ev.pointerType!=="touch"&&document.activeElement!==pin)clear();});
    pin.addEventListener("focus",()=>show(pin));
    pin.addEventListener("blur",()=>clear());
    pin.addEventListener("pointerdown",ev=>{if(ev.pointerType==="touch"){if(focused===pin){pin.blur();clear();}else show(pin);ev.stopPropagation();}});
    pin.addEventListener("keydown",ev=>{if(ev.key==="Escape"){clear();pin.blur();}});
  }
  for(const b of regionButtons)b.addEventListener("click",()=>{
    for(const other of regionButtons)other.setAttribute("aria-pressed",String(other===b));
    for(const v of document.querySelectorAll("[data-map-view]"))v.hidden=v.dataset.mapView!==b.dataset.region;
    clear();
  });
  document.addEventListener("pointerdown",ev=>{if(ev.pointerType==="touch"&&!frame.contains(ev.target))clear();});
  window.addEventListener("resize",()=>{if(focused)show(focused);});
})();

