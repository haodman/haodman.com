// Match the actual size of the fixed 1920×1080 stage, including device pixels.
// Never resize a running clip or request all encodings of the same shot.
(() => {
  'use strict';
  const {movies,posters,pieces,optics,webm}=window.ClosetMedia;
  const stage=document.getElementById('stage');
  // Native alpha on Apple hardware. Elsewhere an HEVC decoder can report
  // support while compositing against black. Load only a single rendition.
  const decoder=document.createElement('video');
  const apple=/Macintosh|Mac OS X|iPhone|iPad|iPod/.test(navigator.userAgent);
  const preferVP9=webm&&(!apple||/Firefox\//.test(navigator.userAgent))&&
    !!decoder.canPlayType('video/webm; codecs="vp9"');
  const rendition=(key,profile)=>preferVP9?webm[key]:movies[key][profile];
  const manual=new URLSearchParams(location.search).get('quality');
  const override=['screen','fine','original'].includes(manual)&&movies.D[manual]?manual:null;
  const link=navigator.connection;
  const remote=/^https?:$/.test(location.protocol);
  const wardrobe=new Map(Object.values(window.Closet.catalog).map(piece=>[piece,piece.src]));
  // The largest mobile trim, even in the title, is about 83 CSS px on a
  // 390 px phone. Share a single 256 px asset across the lens and the title.
  const piece=(item,profile)=>profile==='screen'||stage.classList.contains('portrait')?
    pieces[wardrobe.get(item)]||wardrobe.get(item):wardrobe.get(item);
  let scale=stage.getBoundingClientRect().width*devicePixelRatio/1920;
  let active,planned,rate=0;
  // Some desktop browsers report the same downlink on both a LAN and a
  // throttled link. Measure only actual transfers already made by this load.
  function start(){
    if(!remote||override)return;
    const key='closet-rate:'+new URL('.',location.href).pathname;
    const assets=performance.getEntriesByType('resource').filter(e=>
      e.name.startsWith(location.origin+'/')&&/\.(css|js)(\?|$)/i.test(e.name)&&
      e.transferSize>300&&e.encodedBodySize>20000&&e.responseStart>0);
    const bytes=assets.reduce((n,e)=>n+e.encodedBodySize,0);
    const ms=Math.max(...assets.map(e=>e.responseEnd))-Math.min(...assets.map(e=>e.responseStart));
    if(assets.length>1&&bytes>120000&&ms>0){
      rate=bytes*.008/ms;
      try{sessionStorage.setItem(key,JSON.stringify([Date.now(),rate]))}catch{}
    }else{
      try{
        const [time,mbps]=JSON.parse(sessionStorage.getItem(key)||'[]');
        if(Date.now()-time<300000&&Number.isFinite(mbps)&&mbps>0)rate=mbps;
      }catch{}
    }
    measure();select();
  }
  const tier=()=>{
    if(preferVP9)return 'screen';
    if(override)return override;
    if(remote&&(link?.saveData||/^(slow-)?2g$/.test(link?.effectiveType)||
        (rate?rate<9.5:link?.effectiveType==='3g')))return 'screen';
    if(scale<=1.28)return 'screen';
    // Local full-resolution masters are available for large review monitors.
    if(scale>2.1&&!remote&&movies.D.original)return 'original';
    return 'fine';
  };
  function measure(){
    scale=stage.getBoundingClientRect().width*devicePixelRatio/1920;
    planned=tier();
  }
  function select(profile=planned){
    if(profile===active)return;
    active=profile;
    for(const [item,src] of wardrobe)item.src=active==='screen'?pieces[src]||src:src;
    stage.dataset.quality=active;
  }
  function opticsSheet(name,profile=active){
    const [small,large,width,height]=optics[name];
    return {src:profile==='screen'?small:large,width,height};
  }
  function lead(key,duration){
    const bytes=rendition(key,planned)[1];
    // At most one queued movie. Slow connections need a little more runway.
    if(!remote)return Math.min(duration*.48,1.15);
    const mbps=Math.max(1.5,Math.min(22,rate||link?.downlink||10));
    const network=bytes*8/(mbps*1e6)+.48;
    return Math.min(duration-.55,Math.max(1.2,Math.min(3.55,network)));
  }
  // Keep the opening pair streaming. Offload only the large, versioned Chrome
  // preloads so the rest of the presentation still fits its normal HTTP cache.
  const slots=new WeakMap(),opening=window.Closet.shots[0].key;
  // A native Range load may already be in the browser's media cache.
  // Don't re-download the same URL with a full fetch on the next lap if
  // the connection estimate improved or the user jumped to it earlier.
  const streaming=new Set();
  const eligible=remote&&window.isSecureContext&&/Chrome\//.test(navigator.userAgent);
  let store,full=false;
  async function openStore(){
    const cache=await caches.open('closet-v1:'+new URL('media/',location.href).pathname);
    const files=new Set(Object.values(movies).map(m=>new URL(m.fine[0],document.baseURI).href));
    for(const req of await cache.keys())if(!files.has(req.url))await cache.delete(req);
    return cache;
  }
  function setVideo(film,key,profile){
    const [file,bytes]=rendition(key,profile);
    const old=slots.get(film);
    old?.pending.abort();
    if(old?.url)URL.revokeObjectURL(old.url);
    slots.delete(film);
    if(!eligible||profile!=='fine'||key===opening||key==='D-blue'||link?.saveData||
       !/^media\/fine\/[a-f0-9]{14}\/[\w-]+\.mov$/.test(file)||
       new URL(file,document.baseURI).origin!==location.origin){
      film.src=file;return;
    }
    const slot={pending:new AbortController()};
    slots.set(film,slot);
    const {signal}=slot.pending;
    if(film.hasAttribute('src')){film.removeAttribute('src');film.load();}
    (async()=>{
      const cache=await (store??=openStore());
      if(signal.aborted)return;
      const hit=await cache.match(file);
      if(signal.aborted)return;
      // Keep range streaming for a cold direct jump or a constrained link.
      if(!hit&&(streaming.has(file)||full||!navigator.onLine||/^(slow-)?2g$/.test(link?.effectiveType)||
           (link?.effectiveType==='3g'&&rate<9.5)||
           document.querySelector('.letter[aria-current="true"]')?.dataset.key===key)){
        streaming.add(file);film.src=file;return;
      }
      const r=hit||await fetch(file,{signal,mode:'same-origin',redirect:'error',cache:'no-store'});
      if(r.status!==200)throw Error();
      const blob=await r.blob();
      if(signal.aborted)return;
      if(blob.size!==bytes)throw Error();
      slot.url=URL.createObjectURL(blob);
      film.src=slot.url;
      if(!hit&&!/no-store/i.test(r.headers.get('Cache-Control')||'')){
        try{await cache.put(file,new Response(blob));}catch{full=true;}
      }
    })().catch(()=>{if(!signal.aborted){streaming.add(file);film.src=file;}});
  }
  new ResizeObserver(measure).observe(stage);
  window.addEventListener('resize',measure,{passive:true});
  link?.addEventListener('change',measure);
  measure();select();
  window.Delivery={start,select,lead,setVideo,opticsSheet,posters,piece,
    get next(){return planned},get current(){return active}, remote};
})();
