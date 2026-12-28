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
  // A tall phone's virtual 16:9 artboard can be wider than a 4K laptop.
  // Keep the native HD frame, without paying the 3.5K decoder cost there.
  const touchApple=apple&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.maxTouchPoints>1);
  const handheld=touchApple||/Android|Mobile/.test(navigator.userAgent);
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
  let unit=stage.getBoundingClientRect().width/1920,scale=unit*devicePixelRatio;
  let active,planned,rate=0,lastSlow=-Infinity,fast=0,sustained=0,upSamples=0;
  let confirmed=0,measuredAt=0,raisedAt=-Infinity,recoverAt=-Infinity;
  let hint=link?.downlink||0,priorSample=0;
  const hinted=()=>link?.saveData||/^(slow-)?2g$/.test(link?.effectiveType);
  const slowest=()=>variations?'lite':'screen';
  // The screen encodes span 1.28 pixels per design unit. In a narrow
  // portrait window allow 25% enlargement before paying for the 2.08x copy.
  const fitsHD=()=>handheld||scale<=(stage.classList.contains('portrait')?1.6:1.28);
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
      // Only verified sub-megabit bodies or explicit data saving justify
      // the emergency encode. Small initial scripts are not a video test.
      if(value<.84&&bodySamples)return 'lite';
      if(value<(preferVP9?1.78:1.56))return 'save';
      if(value<(preferVP9?4.55:3.8))return 'lean';
    }
    if(!rate&&link?.effectiveType==='3g')return variations?'lean':'screen';
    if(preferVP9||fitsHD()||value>0&&value<12)return 'screen';
    return 'fine';
  }
  let bodySamples=0;
  // Check each actual encode. A short dress clip and a jumping full-frame
  // actor can differ by more than 3x in bytes at the same resolution.
  function withinBudget(key,choice){
    if(!variations||override||hinted()||!rate)return choice;
    const bytes=q=>rendition(key,q)[1];
    const early=performance.now()-lastSlow<8500;
    // Leave time both for a bursty first second and for the next transfer.
    const budget=Math.max(0,rate*(early?342000:463000)-67000);
    const hdBudget=preferVP9&&handheld?Math.min(budget,rate*397000-85000):budget;
    // Spend idle capacity on sharp, cheap clips. Never promote to a 4K
    // download on the basis of an isolated small transfer.
    if(!early&&bodySamples&&choice!=='fine'&&rate>=2.3&&
      bytes('screen')<=hdBudget&&profiles.indexOf(choice)>=2)return 'screen';
    if(choice==='lite')return bytes('save')<=budget?'save':'lite';
    if(choice==='save')return !early&&rate>=1.13&&bytes('lean')<=budget?'lean':'save';
    if(choice==='fine'&&bytes('fine')<=budget)return 'fine';
    if(choice==='screen'||choice==='fine'){
      if(bytes('screen')<=hdBudget)return 'screen';
    }
    if(bytes('lean')<=budget||rate>=2.8)return 'lean';
    return 'save';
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
    if(!p||profiles.indexOf(p)<profiles.indexOf(wanted)||(p==='fine'&&fitsHD()))return;
    localProfiles.delete(key);
    // Chromium exposed a hint only. Mark it complete on actual progress.
    if(window.closetSavedMovies)available.set(key,{tier:p,scale});
    return p;
  }
  function upgrade(key,old,wanted,automatic){
    const index=profiles.indexOf(old);
    if(!variations||override||hinted()||index>=3||navigator.onLine===false)return old;
    const now=performance.now();
    if(now-lastSlow<8000)return old;
    // Two consecutive measured rates must fund an upgrade. A cached
    // save or lite is not a permanent decision after the network improves.
    const goal=Math.min(3,profiles.indexOf(wanted));
    const floors=[0,.94,preferVP9?1.78:1.56,preferVP9?4.55:3.8];
    if(goal>index&&confirmed>=floors[goal])return profiles[goal];
    // With a fully cached lap there may be no new throughput readings.
    // Use one small *upcoming* movie (never a separate speed-test file).
    // Allow another if the first real sample indicated a recovery.
    if(!automatic)return old;
    const stronger=recoverAt>raisedAt&&now-recoverAt<30000;
    // A steady downlink hint warrants a full cached lap before probing.
    // Safari has no such hint. Give its first inexpensive spare a chance.
    const stale=available.size>=window.Closet.shots.length-1&&
      now-measuredAt>(hint>0?90000:12000)&&now-raisedAt>90000;
    if(!stronger&&!stale)return old;
    const next=profiles[index+1];
    // On a stale cached lap, fund no more than one small step. This
    // film can be delivered during the preceding look plus its own start.
    const budget=Math.min(970000,Math.max(.45,rate)*555000);
    if(rendition(key,next)[1]<=budget)return next;
    return old;
  }
  const profileFor=(key,automatic=false)=>{
    const previous=available.get(key);
    const wanted=withinBudget(key,planned);
    if(previous&&(Math.abs(previous.scale/scale-1)<.35||
        previous.tier!=='fine'&&profiles.indexOf(previous.tier)>=profiles.indexOf(wanted)))
      return upgrade(key,previous.tier,wanted,automatic);
    return cachedProfile(key,wanted)||wanted;
  };
  function measure(){
    scale=unit*devicePixelRatio;
    planned=fromRate();
  }
  // The portrait artboard is sized for the glass. Its separately scaled
  // person can stay exactly the same size across a window resize.
  function layout(value){
    if(value>0){unit=value;measure();}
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
    bodySamples++;
    // Bound the influence of old fast samples immediately after a drop.
    fast=fast?Math.min(fast*.32+x*.68,x*1.14):x;
    sustained=sustained?Math.min(sustained*.64+x*.36,x*1.5):x;
    const earlier=rate;
    rate=+Math.min(fast,sustained).toFixed(2);
    measuredAt=performance.now();
    confirmed=Math.min(priorSample,x,rate);priorSample=x;
    if(x>earlier*1.45&&x>1.45)recoverAt=measuredAt;
    const wanted=fromRate();
    const down=profiles.indexOf(wanted)<profiles.indexOf(planned);
    const up=profiles.indexOf(wanted)>profiles.indexOf(planned);
    // Move down quickly. A short cache burst cannot promote the next film.
    if(down||!up){planned=wanted;upSamples=0;}
    else if((++upSamples>=2||wanted!=="fine"&&rate>=5.8)&&performance.now()-lastSlow>4500){planned=wanted;upSamples=0;}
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
      // iOS may report the script inflated or served in one buffered
      // burst. Start in HD at most until a real media sample comes in.
      if(touchApple)rate=Math.min(rate,6);
      remember();
    }else{
      try{
        const [time,last]=JSON.parse(sessionStorage.getItem(rateKey)||'[]');
        if(Date.now()-time<300000&&Number.isFinite(last)&&last>0)rate=last;
      }catch{}
      // A new tab can reuse player.js without a saved transfer rate.
      // Then the freshly downloaded HTML (including the embedded type)
      // is still a useful signal. Ignore cache hits, tiny bodies and 304s.
      // A single navigation never counts as a confirmed video sample.
      if(!rate&&!assets.length&&nav?.transferSize>300&&nav.encodedBodySize>35000&&
          nav.responseStart>0&&nav.responseEnd>=nav.responseStart){
        const elapsed=Math.max(1,nav.responseEnd-nav.responseStart);
        rate=+Math.min(touchApple?6:80,nav.encodedBodySize*.008/elapsed).toFixed(2);
      }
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
  // Range requests may leave a cached tail after a gap. Only the
  // contiguous range covering the playhead can protect playback.
  function bufferedEnd(film,at){
    const ranges=film.buffered;
    for(let i=0;i<ranges.length;i++){
      if(ranges.start(i)>at+.025)break;
      if(ranges.end(i)>=at)return ranges.end(i);
    }
    return 0;
  }
  const pending=new WeakMap();
  function watch(film,key,profile,file,bytes){
    if(!variations)return;
    measured.set(new URL(file,document.baseURI).href,{size:bytes,film});
    const cached=available.get(key);
    const previous=cached&&profiles.indexOf(profile)>profiles.indexOf(cached.tier)?cached.tier:null;
    if(previous)raisedAt=performance.now();
    if(lastTail===film)lastTail=null;
    pending.delete(film);
    const probe=!override&&(previous||(!cached&&bytes>530000&&profiles.indexOf(profile)>1))?
      {key,at:performance.now(),profile,previous,bytes,position:0,loaded:0,stream:false,sample:null}:null;
    if(probe)pending.set(film,probe);
    film.onprogress=film.oncanplaythrough=()=>{
      const end=bufferedEnd(film,0);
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
      lastSlow=performance.now();confirmed=priorSample=0;recoverAt=-Infinity;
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
  function lead(key,duration){
    if(!remote)return Math.min(duration*.48,1.15);
    const profile=profileFor(key,true);
    const bytes=rendition(key,profile)[1];
    const reserve=profile==='fine'||profile==='screen'?150000:70000;
    const mbps=Math.max(.7,Math.min(32,rate||link?.downlink||8));
    const transfer=(bytes+reserve)*8/(mbps*1e6);
    const setup=Math.max(.45,Math.min(1,(link?.rtt||80)/1000+.43));
    // Leave a full mobile hand-off window. Only the spare is warmed, never
    // the rest of the carousel. Don't touch the outgoing slot during its exit.
    const cold=variations&&!override&&!hinted()&&available.get(key)?.tier!==profile;
    const minimum=cold?(handheld?duration-.48:rate>7?3.2:3.95):touchApple?1.9:1.6;
    return Math.min(duration-.48,Math.max(minimum,transfer*1.25+setup));
  }
  let lastTail,tailAt;
  function canQueue(film,seconds){
    if(!variations)return true;
    if(!film.buffered.length)return film.readyState>=3;
    const remaining=seconds-film.currentTime;
    const end=bufferedEnd(film,film.currentTime);
    const headroom=end-film.currentTime;
    // If a preloaded file is still arriving late in its own playback,
    // let the bandwidth estimate catch up before picking its successor.
    if(handheld&&film.currentTime>1.1&&remaining>1.14&&headroom>=remaining-.06){
      if(lastTail!==film){lastTail=film;tailAt=performance.now();}
      if(performance.now()-tailAt<160)return false;
    }
    if(headroom>=remaining-.06)return true;
    if(rate&&rate<1.55)return false;
    if(handheld&&film.parentNode.dataset.key===opening){
      // The outfit switch near 2.88 s has a large keyframe. Protect
      // that part of the opening before sharing bandwidth with G.
      return end>=4.1&&headroom>=1.2;
    }

    // Protect a transfer which could not finish during the previous clip.
    // Sharing limited bandwidth here is what used to interrupt the tail.
    if(handheld&&headroom<3.25&&film.networkState===2)return false;
    // On a full-size stream, starting the next wardrobe too early competes
    // with the visible close-up and makes its image transfer look too slow.
    if((active==='screen'||active==='fine')&&headroom<2.8)return false;
    return headroom>=Math.min(2.15,remaining-.06);
  }
  // Only a not-yet-visible preload can change. A real transfer slowdown
  // must put playback in jeopardy, not just cross a quality threshold.
  function restore(film,p){
    // A rejected upgrade is not a bandwidth measurement. In particular,
    // buffered seconds can advance slowly through a large first keyframe.
    pending.delete(film);
    confirmed=priorSample=0;recoverAt=-Infinity;raisedAt=performance.now();
    return p.previous;
  }
  function rescue(film,remaining){
    const p=pending.get(film);
    if(!p||film.id==='film')return;
    if(film.error)return p.previous?restore(film,p):undefined;
    if(remaining<.8)return;
    const now=performance.now(),elapsed=now-p.at;
    let speed;
    if(p.partial){
      if(p.loaded>p.bytes*.45){p.partial=null;return;}
      const {speed:recent,left}=p.partial;p.partial=null;
      // A clothing batch or one expensive frame can slow just one
      // measurement. Require a second read and check the whole transfer.
      if(p.ms<670||left*.000008<recent*(remaining+2.65))return;
      speed=Math.max(recent,p.loaded*.008/p.ms);
    }else if(p.stream){
      if(elapsed<400||p.loaded>=p.bytes*.86)return;
      speed=(p.loaded-p.position)*.008/elapsed;
      p.at=now;p.position=p.loaded;
      if((p.bytes-p.loaded)*.000008<speed*(remaining+.25))return;
    }else if(p.sample&&!p.ms&&!(touchApple&&navigator.serviceWorker?.controller)){
      const {rate:velocity,end}=p.sample;p.sample=null;
      if(end>1.7||velocity*(remaining+4.7)>5-end)return;
      speed=velocity*p.bytes*.000008/5;
    }else return;
    // A delayed first response or iOS metadata-only preload is not evidence
    // of a slow stream. Only change a spare with actual transfer progress
    // when the smaller file can arrive in time and save substantial bytes.
    const cap={fine:10,screen:3.7,lean:1.65}[p.profile];
    if(!cap||speed>cap)return;
    const left=p.loaded?p.bytes-p.loaded:p.bytes*(1-p.position/5);
    const possible=Math.max(.4,speed*.92);
    if(p.loaded>=p.bytes*.5||bufferedEnd(film,0)>1.8)return;
    if(left*.000008<possible*(remaining+3.9))return;
    if(p.previous)return restore(film,p);
    const tier=possible<.73&&rate<1.3?'lite':possible<(preferVP9?1.86:1.6)?'save':possible<4?'lean':'screen';
    if(profiles.indexOf(tier)>=profiles.indexOf(p.profile))return;
    const cost=rendition(p.key,tier)[1];
    if(cost>left*.62||cost*.000008>possible*(remaining+2.55))return;
    pending.delete(film);
    rateSample(possible);
    return tier;
  }
  function bufferOpening(film){
    if(!variations||override||!rate||rate>=.94||touchApple&&!film.buffered.length)return;
    // Below 700 kbps leave room for G's more demanding first second too.
    const initial=Math.min(2.7,Math.max(.65,.65+(.9-rate)*1.9+Math.max(0,.71-rate)*9));
    const enough=()=>bufferedEnd(film,0)>=initial;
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
    const [file,bytes,,,crop]=rendition(key,profile);
    // The active picture keeps its authored scale. This is a single fixed
    // rectangle over every frame, including the outfit change and return.
    film.viewport=crop||null;
    const [x,y,w,h]=crop||[0,0,1,1];
    Object.assign(film.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%',objectFit:crop?'fill':'contain'});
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
  window.addEventListener('resize',measure,{passive:true});
  link?.addEventListener('change',()=>{
    const next=link.downlink||0;
    if(next>Math.max(hint,rate)*1.5)recoverAt=performance.now();
    hint=next;
    measure();
  });
  window.addEventListener('online',()=>{recoverAt=performance.now()});
  measure();select();
  window.Delivery={start,layout,select,lead,setVideo,opticsSheet,posters,piece,profileFor,canQueue,tiles,oneTake,touchApple,bufferOpening,rescue,
    get rate(){return rate},
    get next(){return planned},get current(){return active}, remote};
})();
