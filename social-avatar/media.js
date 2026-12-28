// A clip keeps the same source from its first frame to its last. Adapt only
// the next request, based on actual body transfers and the current buffer.
(() => {
  'use strict';
  const {movies,posters,pieces,optics,webm,adaptive}=window.ClosetMedia;
  const stage=document.getElementById('stage');
  const decoder=document.createElement('video');
  const apple=/Macintosh|Mac OS X|iPhone|iPad|iPod/.test(navigator.userAgent);
  const preferVP9=webm&&(!apple||/Firefox\//.test(navigator.userAgent))&&
    !!decoder.canPlayType('video/webm; codecs="vp9"');
  const remote=/^https?:$/.test(location.protocol);
  const variations=remote&&adaptive?.movies;
  const format=preferVP9?'webm':'mov';
  const manual=new URLSearchParams(location.search).get('quality');
  const override=['screen','lean','save','fine','original','lite'].includes(manual)&&
    (variations?.[manual]?.D?.[format]||(!preferVP9&&movies.D[manual]))?manual:null;
  const oneTake=!!variations&&override!=='original';
  const rendition=(key,tier)=>variations?.[tier]?.[key]?.[format]||(preferVP9?webm[key]:movies[key][tier]);
  const wardrobe=new Map(Object.values(window.Closet.catalog).map(item=>[item,item.src]));
  const piece=(item,tier)=>{
    const path=wardrobe.get(item);
    if(variations&&(tier==='lite'||tier==='save'||tier==='lean'))return adaptive.pieces[path]||pieces[path]||path;
    if(variations&&tier==='fine'&&scale<=2.4)return pieces[path]||path;
    return tier!=='fine'&&tier!=='original'||stage.classList.contains('portrait')?pieces[path]||path:path;
  };
  const link=navigator.connection;
  const profiles=['lite','save','lean','screen','fine'];
  const measured=new Map(),available=new Map();
  const rateKey='closet-throughput:'+new URL('.',location.href).pathname;
  const introKey='closet-opening:'+new URL('.',location.href).pathname;
  let scale=stage.getBoundingClientRect().width*devicePixelRatio/1920;
  let active,planned,rate=0,lastSlow=-Infinity,fast=0,sustained=0,upSamples=0;
  const hinted=()=>link?.saveData||/^(slow-)?2g$/.test(link?.effectiveType);
  const slowest=()=>variations?'lite':'screen';
  function fromRate(){
    if(override)return override;
    if(!remote){
      if(preferVP9)return 'screen';
      if(scale>2.1&&movies.D.original)return 'original';
      return scale<=1.28?'screen':'fine';
    }
    if(hinted())return slowest();
    const value=rate||link?.downlink||0;
    if(variations&&value>0){
      if(value<(preferVP9?1.58:1.46))return 'lite';
      if(value<(preferVP9?3.15:2.75))return 'save';
      if(value<(preferVP9?6.5:6))return 'lean';
    }
    if(!rate&&link?.effectiveType==='3g')return variations?'save':'screen';
    if(preferVP9||scale<=1.28||value>0&&value<11)return 'screen';
    return 'fine';
  }
  // WebKit exposes the list of completed movies in our media-only cache.
  // Reuse a sharper local copy when the connection slowed between visits.
  // Resolve against this release so a past edit is never played by mistake.
  const localProfiles=new Map();
  let checkedSaved=false;
  function cachedProfile(key,wanted){
    if(!variations||override||hinted())return;
    if(!checkedSaved&&!preferVP9&&window.closetSavedMovies){
      checkedSaved=true;
      const saved=window.closetSavedMovies;
      for(const {key:k} of window.Closet.shots){
        for(const p of profiles){
          const src=rendition(k,p)?.[0];
          if(src&&saved.has(new URL(src,document.baseURI).href))localProfiles.set(k,p);
        }
      }
    }
    const p=localProfiles.get(key);
    if(!p||profiles.indexOf(p)<profiles.indexOf(wanted)||(p==='fine'&&scale<=1.28))return;
    localProfiles.delete(key);
    // Chromium exposed a hint only. Mark it complete on actual progress.
    if(window.closetSavedMovies)available.set(key,{tier:p,scale});
    return p;
  }
  const profileFor=key=>{
    const previous=available.get(key);
    // A complete clip already in this tab wins over a speed change on lap 2.
    // Re-evaluate if the display itself changed substantially, e.g. mirroring.
    if(previous&&Math.abs(previous.scale/scale-1)<.35)return previous.tier;
    // The first close-up benefits most from the extra detail. Spend it
    // only when the clip plus its two wardrobes fit below a five-second
    // bandwidth budget with room for the next first frame.
    const closer=variations&&!override&&!hinted()&&key==='D'&&planned==='save'&&
      rate>=1.86&&rendition(key,'lean')[1]+120000<=rate*540000;
    const wanted=closer?'lean':planned;
    return cachedProfile(key,wanted)||wanted;
  };
  function measure(){
    scale=stage.getBoundingClientRect().width*devicePixelRatio/1920;
    planned=fromRate();
  }
  function select(tier=planned){
    if(tier===active)return;
    active=tier;
    for(const [item,src] of wardrobe)item.src=tier==='fine'||tier==='original'?src:pieces[src]||src;
    stage.dataset.quality=active;
  }
  function remember(){
    if(!rate)return;
    try{sessionStorage.setItem(rateKey,JSON.stringify([Date.now(),rate]))}catch{}
  }
  function rateSample(sample){
    if(!Number.isFinite(sample)||sample<=0||override)return;
    const x=Math.min(80,sample);
    // Bound the influence of old fast samples immediately after a drop.
    fast=fast?Math.min(fast*.32+x*.68,x*1.14):x;
    sustained=sustained?Math.min(sustained*.64+x*.36,x*1.5):x;
    const earlier=rate;
    rate=+Math.min(fast,sustained).toFixed(2);
    const wanted=fromRate();
    const down=profiles.indexOf(wanted)<profiles.indexOf(planned);
    const up=profiles.indexOf(wanted)>profiles.indexOf(planned);
    // Move down quickly. A short cache burst cannot promote the next film.
    if(down||!up){planned=wanted;upSamples=0;}
    else if(++upSamples>=2&&performance.now()-lastSlow>6000){planned=wanted;upSamples=0;}
    if(earlier!==rate)remember();
  }
  function observe(entries){
    for(const e of entries){
      const req=measured.get(e.name);
      if(!req||e.encodedBodySize<req.size*.87||e.transferSize<=300||!e.responseStart)continue;
      const ms=e.responseEnd-e.responseStart;
      if(ms<12)continue;
      // Include concurrent image bodies in the sample. Cached responses
      // and old sessions are excluded, including a 304 or a blob read.
      const bytes=performance.getEntriesByType('resource').reduce((amount,p)=>{
        if(p.transferSize<=300||!p.responseStart||p.responseEnd<=e.responseStart||p.responseStart>=e.responseEnd)return amount;
        const overlap=Math.min(e.responseEnd,p.responseEnd)-Math.max(e.responseStart,p.responseStart);
        return amount+p.encodedBodySize*Math.min(1,overlap/Math.max(1,p.responseEnd-p.responseStart));
      },0);
      if(bytes>=e.encodedBodySize*.90)rateSample(bytes*.008/ms);
    }
  }
  function start(){
    if(!remote||override)return;
    const assets=performance.getEntriesByType('resource').filter(e=>
      e.name.startsWith(location.origin+'/')&&/\.(css|js)(\?|$)/i.test(e.name)&&
      e.transferSize>300&&e.encodedBodySize>9000&&e.responseStart>0);
    // The HTML containing the typefaces downloads at the same time as the
    // player. Count both across their common transfer window, excluding TTFB.
    const nav=performance.getEntriesByType('navigation')[0];
    let bytes=assets.reduce((n,e)=>n+e.encodedBodySize,0);
    let ms=Math.max(...assets.map(e=>e.responseEnd))-Math.min(...assets.map(e=>e.responseStart));
    if(nav?.transferSize>300&&nav.encodedBodySize&&nav.responseStart>0&&assets.length===1&&window.closetFirstByte){
      // Some network stacks expose responseStart before any body is
      // delivered. Time the parser's first chunk, and discard the idle gap
      // before the second response, bounded by the player request itself.
      const js=assets[0];
      const lag=Math.max(0,Math.min(200,window.closetFirstByte-nav.responseStart-6,ms*.90));
      const tail=js.responseEnd-Math.max(nav.responseEnd,js.responseStart+lag);
      ms=Math.max(0,nav.responseEnd-nav.responseStart-lag)+Math.max(0,tail);
      bytes+=nav.encodedBodySize;
    }
    if(bytes>35000&&ms>=0){
      rate=+Math.min(80,bytes*.008/Math.max(ms,1)).toFixed(2);
      remember();
    }else{
      try{
        const [time,last]=JSON.parse(sessionStorage.getItem(rateKey)||'[]');
        if(Date.now()-time<300000&&Number.isFinite(last)&&last>0)rate=last;
      }catch{}
    }
    fast=sustained=rate;
    measure();select();
    if(!variations)return;
    // Chromium's native media cache is shared across tabs, sessionStorage
    // isn't. Only consider the last completed opening if the immutable
    // player itself came from cache. Do not poll the network for a hit.
    if(eligible&&!hinted()&&!assets.length&&performance.getEntriesByType('resource')
      .some(e=>e.transferSize===0&&e.encodedBodySize>0&&e.name.endsWith('/player.js'))){
      try{
        const [at,p,width,path]=JSON.parse(localStorage.getItem(introKey)||'[]');
        if(Date.now()-at>=0&&Date.now()-at<300000&&Math.abs(width/scale-1)<.35&&
          profiles.includes(p)&&rendition('D',p)?.[0]===path)localProfiles.set('D',p);
        else if(at)localStorage.removeItem(introKey);
      }catch{}
    }
    if(window.closetStoreReady){
      // WebKit does not surface the underlying cold transfer in Resource
      // Timing. Use complete measurements for quality, interim samples to
      // avoid waiting for a too-large preload after a sudden signal drop.
      navigator.serviceWorker.addEventListener('message',event=>{
        if(event.source!==navigator.serviceWorker.controller||event.origin!==location.origin)return;
        const {movie,bytes,elapsed,received}=event.data||{},req=measured.get(movie);
        if(!req||bytes!==req.size||!Number.isFinite(elapsed)||elapsed<=0)return;
        if(received===bytes){rateSample(bytes*.008/elapsed);return;}
        const p=pending.get(req.film);
        if(!p||req.film.src!==movie||received<=p.loaded||elapsed<=(p.ms||0))return;
        p.partial={speed:(received-p.loaded)*.008/(elapsed-(p.ms||0)),left:bytes-received};
        p.ms=elapsed;p.loaded=received;
      });
    }
    if('PerformanceObserver'in window){
      try{
        performance.setResourceTimingBufferSize?.(512);
        new PerformanceObserver(list=>observe(list.getEntries())).observe({entryTypes:['resource']});
      }catch{}
    }
  }
  const pending=new WeakMap();
  function watch(film,key,profile,file,bytes){
    if(!variations)return;
    measured.set(new URL(file,document.baseURI).href,{size:bytes,film});
    pending.delete(film);
    const probe=!override&&!available.has(key)&&bytes>600000&&profiles.indexOf(profile)>1?
      {at:performance.now(),profile,bytes,position:0,loaded:0,stream:false,sample:null}:null;
    if(probe)pending.set(film,probe);
    film.onprogress=film.oncanplaythrough=()=>{
      const end=film.buffered.length?film.buffered.end(film.buffered.length-1):0;
      if(end>=film.duration-.055&&film.duration>0){
        if(key==='D'&&eligible&&!override&&!available.has(key)){
          try{localStorage.setItem(introKey,JSON.stringify([Date.now(),profile,scale,file]))}catch{}
        }
        available.set(key,{tier:profile,scale});
        pending.delete(film);
        film.onprogress=film.oncanplaythrough=null;
      }else if(probe&&!probe.stream&&film.id!=='film'&&end>0){
        const now=performance.now(),elapsed=now-probe.at;
        if(elapsed>=270){
          if(probe.position>0&&end>probe.position){
            probe.sample={rate:(end-probe.position)*1000/elapsed,end};
          }
          probe.at=now;probe.position=end;
        }
      }
    };
    film.onwaiting=()=>{
      if(film.currentTime<.04||film.seeking||film.id!=='film'||document.hidden||override)return;
      lastSlow=performance.now();
      const ceiling={fine:9,screen:4.5,lean:2.2,save:1.35,lite:.76}[profile];
      fast=sustained=rate=Math.min(ceiling,rate||ceiling);
      planned=fromRate();upSamples=0;remember();
    };
  }
  function opticsSheet(name,tier=active){
    const [small,large,width,height]=optics[name];
    return {src:tier==='fine'||tier==='original'?large:small,width,height};
  }
  // Use the actual foreground pixels in small layouts and bandwidth-limited
  // sessions. Large displays may use the pre-rendered full-detail patches.
  function tiles(key,tier){
    return !!window.GlassClips&&!stage.classList.contains('portrait')&&(!variations||
      (key!=='D'&&key!=='D-blue'&&tier==='fine'));
  }
  function lead(key,duration,automatic){
    if(!remote)return Math.min(duration*.48,1.15);
    const profile=profileFor(key);
    const bytes=rendition(key,profile)[1];
    const reserve=profile==='fine'||profile==='screen'?150000:70000;
    const mbps=Math.max(.7,Math.min(32,rate||link?.downlink||8));
    const transfer=(bytes+reserve)*8/(mbps*1e6);
    const setup=Math.max(.45,Math.min(1,(link?.rtt||80)/1000+.43));
    // A short outage can erase the entire download window for a small
    // next clip. Use idle bandwidth earlier on a slow, continuous play.
    // Leave taps, explicit quality settings and data saving alone.
    const smallNext=automatic&&variations&&!override&&!hinted()&&!available.has(key)&&
      rate>0&&rate<2.7&&bytes<350000;
    const minimum=smallNext?4.45:profile==='fine'||profile==='screen'?2.35:1.75;
    return Math.min(duration-.45,Math.max(minimum,transfer*1.38+setup));
  }
  function canQueue(film,seconds){
    if(!variations||!film.buffered.length)return true;
    const remaining=seconds-film.currentTime;
    const headroom=film.buffered.end(film.buffered.length-1)-film.currentTime;
    if(rate&&rate<1.55)return headroom>=remaining-.06;
    // On a full-size stream, starting the next wardrobe too early competes
    // with the visible close-up and makes its image transfer look too slow.
    if(active==='screen'&&remaining>2.55&&headroom<remaining-.06)return false;
    return headroom>=Math.min(2.15,remaining-.06);
  }
  // Only a not-yet-visible preload can change. A real transfer slowdown
  // must put playback in jeopardy, not just cross a quality threshold.
  function rescue(film,remaining){
    const p=pending.get(film);
    if(!p||remaining<.63||film.id==='film'||film.error)return;
    const now=performance.now(),elapsed=now-p.at;
    let speed;
    if(p.partial){
      const {speed:recent,left}=p.partial;p.partial=null;
      if(left*.000008<recent*(remaining+2.65)||p.loaded>=p.bytes*.75)return;
      speed=recent;
    }else if(p.stream){
      if(elapsed<400||p.loaded>=p.bytes*.86)return;
      speed=(p.loaded-p.position)*.008/elapsed;
      p.at=now;p.position=p.loaded;
      if((p.bytes-p.loaded)*.000008<speed*(remaining+.25))return;
    }else if(p.sample){
      const {rate:velocity,end}=p.sample;p.sample=null;
      if(end>2.45||velocity*(remaining+4.7)>5-end)return;
      speed=velocity*p.bytes*.000008/5;
    }else if(!p.position&&!film.buffered.length&&elapsed>1050){
      speed=1.32;
    }else return;
    const cap={fine:9,screen:4.5,lean:2.25}[p.profile];
    if(speed>cap||!cap)return;
    pending.delete(film);
    rateSample(Math.max(.6,speed*.90));
    if(profiles.indexOf(planned)<profiles.indexOf(p.profile))return planned;
  }
  // Check the next outfit first on a fast link. It has to be fetched anyway,
  // and will reveal a sudden slowdown before committing to a multi-MB video.
  function checkLook(key,tier){
    return variations&&!override&&!available.has(key)&&
      (tier==='fine'||tier==='screen'||tier==='lean')&&rendition(key,tier)[1]>600000;
  }
  function afterLook(key,tier,look,since){
    if(override||!variations||available.has(key))return tier;
    const items=new Set(look.outfit.flatMap(part=>part.images.map(im=>im.src)));
    const reads=performance.getEntriesByType('resource').filter(e=>items.has(e.name)&&
      e.startTime>=since-3&&e.transferSize>300&&e.encodedBodySize>0);
    const n=reads.reduce((a,e)=>a+e.encodedBodySize,0);
    const elapsed=Math.max(...reads.map(e=>e.responseEnd))-Math.min(...reads.map(e=>e.responseStart));
    if(n>26000&&elapsed>240){
      const speed=n*.008/Math.max(1,elapsed-45);
      // Never upgrade based on an image hit. Only use a significant fall.
      if(speed<Math.min(9,rate*.65))rateSample(speed);
    }else if(!reads.length&&!window.closetStoreReady&&performance.now()-since>=800){
      rateSample(Math.min(2.1,rate||2.1));
    }
    return profiles.indexOf(planned)<profiles.indexOf(tier)?planned:tier;
  }
  function bufferOpening(film){
    if(!variations||override||!rate||rate>=.94)return;
    // Below 700 kbps leave room for G's more demanding first second too.
    const initial=Math.min(2.7,Math.max(.65,.65+(.9-rate)*1.9+Math.max(0,.71-rate)*9));
    const enough=()=>film.buffered.length&&film.buffered.end(0)>=initial;
    if(enough())return;
    return new Promise(resolve=>{
      const release=()=>{
        clearTimeout(limit);
        film.removeEventListener('progress',test);
        film.removeEventListener('error',release);
        film.removeEventListener('emptied',release);
        resolve();
      };
      const limit=setTimeout(release,rate<.7?2150:1400);
      const test=()=>{if(enough())release()};
      film.addEventListener('progress',test);
      film.addEventListener('error',release);
      film.addEventListener('emptied',release);
    });
  }

  // Stream the opening clip. Offload only the large, versioned Chrome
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
    if(window.closetStoreReady&&!film.crossOrigin)film.crossOrigin='anonymous';
    watch(film,key,profile,file,bytes);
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
      const probe=pending.get(film);
      let response=r;
      if(!hit&&probe&&r.body&&typeof TransformStream==='function'){
        probe.stream=true;
        probe.at=performance.now();
        const meter=new TransformStream({transform(chunk,controller){
          probe.loaded+=chunk.byteLength;
          controller.enqueue(chunk);
        }});
        response=new Response(r.body.pipeThrough(meter),{headers:{'Content-Type':'video/quicktime'}});
      }
      const blob=await response.blob();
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
  window.Delivery={start,select,lead,setVideo,opticsSheet,posters,piece,profileFor,canQueue,tiles,oneTake,checkLook,afterLook,bufferOpening,rescue,
    get rate(){return rate},
    get next(){return planned},get current(){return active}, remote};
})();
