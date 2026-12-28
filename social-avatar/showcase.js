(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {shots,looks}=window.Closet;
  const root=$('showcase'), letters=$('letters'), toggle=$('toggle'), sound=$('sound');
  const away=()=>document.hidden||root.classList.contains('on-create');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let seconds=shots[0].duration;
  const index=new Map(shots.map((s,i)=>[s.key,i]));
  const mobileSafari=Delivery.remote&&Delivery.touchApple;
  const ahead=(i,n=1)=>(i+n+shots.length)%shots.length;
  const caption=shot=>[shot.key,shot.style,shot.title].join(' · ');
  const narrowRail=matchMedia('(max-width:559px)');
  const dock=letters.closest('.dock');
  dock.style.setProperty('--count',shots.length);
  let hintTimer,focusedHint;
  const controls=shots.map((shot,i)=>{
    const node=document.createElement('button');
    node.type='button';node.dataset.key=shot.key;node.className='letter';
    node.setAttribute('aria-label',caption(shot)+'，第 '+(i+1)+' 条，共 '+shots.length+' 条');
    node.setAttribute('aria-keyshortcuts',shot.key==='AB'&&!index.has('B')?'B Shift+B':shot.key.length===2?'Shift+'+shot.key[1]:shot.key);
    node.innerHTML='<span class="elapsed" aria-hidden="true"><span class="ink"></span></span><span class="shot-key" aria-hidden="true">'+shot.key+'</span>';
    node.addEventListener('click',e=>{
      choose(i,i<target?-1:1);
      if(e.pointerType==='touch'||(e.detail&&matchMedia('(hover:none)').matches)){
        focusedHint?.classList.remove('peek');clearTimeout(hintTimer);
        focusedHint=node;node.classList.add('peek');
        hintTimer=setTimeout(()=>node.classList.remove('peek'),950);
      }
    });
    letters.append(node);
    return {node,ink:node.querySelector('.ink')};
  });
  // Eight visible shots on phones. The two smallest dots indicate more
  // clips just offscreen. All buttons stay reachable by touch and keyboard.
  const visible=8;
  let railStep=0,railStart=-1;
  function taper(){
    const start=railStep?Math.round(letters.scrollLeft/railStep):0;
    if(start===railStart)return;
    railStart=start;
    controls.forEach(({node},i)=>{
      const right=i-start>=visible-2&&start+visible<shots.length;
      const left=start>0&&i<=start+1;
      const depth=right?start+visible-1-i:left?i-start:2;
      node.style.setProperty('--size',!railStep||depth>=2?1:depth===1 ? .76 : .48);
    });
  }
  function reveal(i,instant=false){
    if(!railStep)return;
    const start=Math.max(0,Math.min(i-3,shots.length-visible));
    const left=start*railStep;
    if(instant||motion.matches||!start&&i===0)letters.scrollLeft=left;
    else letters.scrollTo({left,behavior:'smooth'});
    taper();
  }
  function measureRail(){
    railStep=narrowRail.matches&&shots.length>visible?letters.clientWidth/(visible+1):0;
    railStart=-1;taper();reveal(target,true);
  }
  letters.addEventListener('scroll',taper,{passive:true});
  // The fill is clipped inside the capsule. A round leading edge is always
  // visible. No independent timer, CSS animation or poster decode drives it.
  function progress(i,time){
    const part=Math.min(1,Math.max(0,time/shots[i].duration));
    const t=motion.matches?Math.floor(part*20)/20:part;
    controls[i].ink.style.transform='translateX(calc('+(t-1).toFixed(5)+' * (100% - var(--dot))))';
  }
  let current=null,target=0,running=true,wantsSound=true,blocked=false;
  let generation=0,timer=0,raf=0,preloadAt=Infinity,wind=null,holding=false;
  let lastChoice=-Infinity,queued=0,manualCue=null,manualDir=1;
  // Allow the small, authored anticipation to run while the next movie
  // prepares. Never exit until its first picture is available.
  function cueManual(old,dir){
    if(!running||motion.matches||away()||!old||old.film.error)return;
    manualDir=dir;
    Optics.moving(84);
    manualCue=old.el.animate([{transform:move(0)},{transform:move(7*dir,1)}],
      {duration:34,easing:'ease-in-out',fill:'forwards'});
    const anchor=document.timeline?.currentTime;
    if(anchor!=null)manualCue.startTime=anchor;
  }
  const actors=Array.from(root.querySelectorAll('.actor'),el=>{
    const box=el.querySelector('.source'),film=box.querySelector('video'),still=box.querySelector('img');
    const slot={el,box,film,still,i:-1,clothes:null,poster:0,profile:null};
    const gotPicture=()=>{
      if(film.readyState>=2&&!film.seeking&&film.videoWidth){
        // On iOS, preload=auto often only loads the container. Stop the
        // muted spare on its first decoded picture, with no cut to its pose.
        if(slot.warming){
          slot.warming=false;
          if(slot!==current||slot.el.classList.contains('waiting-for-entrance')){
            film.pause();
            if(film.currentTime>.006){film.currentTime=0;return;}
          }
        }
        clearTimeout(slot.poster);
        box.classList.add('ready');
        slot.resolve?.();
      }
    };
    film.addEventListener('loadeddata',gotPicture);
    film.addEventListener('canplay',gotPicture);
    film.addEventListener('seeked',()=>{gotPicture();if(slot===current){progress(slot.i,film.currentTime);window.Costume?.align();clock();}});
    film.addEventListener('playing',()=>{gotPicture();if(slot===current){window.Costume?.update(film.currentTime);clock();}});
    film.addEventListener('waiting',()=>{if(slot===current)window.Costume?.hold();});
    film.addEventListener('timeupdate',()=>{
      if(slot===current&&!film.seeking&&film.currentTime>=seconds)advance(slot);
    });
    film.addEventListener('ended',()=>advance(slot));
    film.addEventListener('error',()=>{
      if(!film.error)return;
      if(slot!==current&&rescueSpare(slot,0))return;
      if(slot===current||slot.i===target)slot.loadPoster?.();
      slot.resolve?.();
      if(slot===current&&slot.i===target)failure(slot);
    });
    return slot;
  });
  const spare=()=>actors[0]===current?actors[1]:actors[0];
  // Union of the visible alpha over the entire action in 1920×1080 space.
  // Wide layouts keep the complete action. The phone uses a closer framing.
  const reach={AD:[5,1074],G:[23,1003],X:[13,998],I:[23,995],Y:[12,999,1592]};
  const fitted=new Map();
  function place(box,shot){
    const [x,y,w,h]=fitted.get(shot.key)||shot.place;
    Object.assign(box.style,{left:x/19.2+'%',top:y/10.8+'%',width:w/19.2+'%',height:h/10.8+'%'});
  }
  function portraitLayout(frame,unit,bar){
    const stage=$('stage'),width=root.clientWidth;
    const portrait=getComputedStyle(stage).getPropertyValue('--portrait').trim()==='1';
    const wasPortrait=stage.classList.contains('portrait');
    stage.classList.toggle('portrait',portrait);
    let personUnit=unit;
    if(portrait){
      // Use the actual distance between safe-area controls. The same transform
      // covers both outfits, moving actors, the still fallback and the trails.
      const top=$('sections').getBoundingClientRect().bottom,H=bar.top-top;
      const body=Math.min(width*1.5,H*.72),center=top+H*.516;
      const size=Math.min(width*.313,H*.189);
      const base=top+H*.046+size*.728;
      const point=(x,y)=>[(x-frame.left)/unit,(y-frame.top)/unit];
      const line=(id,x,y,px)=>{
        const word=$(id);
        word.setAttribute('transform','translate('+point(x,y).join(' ')+') scale('+(px/(120*unit))+') translate('+(-word.getAttribute('x'))+' '+(-word.getAttribute('y'))+')');
      };
      stage.style.setProperty('--body-y',(center-frame.top-frame.height/2)+'px');
      personUnit=body/660;
      stage.style.setProperty('--body-scale',personUnit/unit);
      line('social',(width-size*2.49)/2,base,size);
      line('avatar',(width-size*2.76)/2,base+size*.835,size);
      const script=Math.min(size*.95,width*.29);
      line('closet',(width-script*2.5)/2,bar.top-H*.051,script);
      Water.layout({
        top:point(width*.144,top+H*.413),accessories:point(width*.85,top+H*.494),
        bottom:point(width*.163,top+H*.666),shoes:point(width*.844,top+H*.744)
      });
    }else if(wasPortrait){
      for(const id of ['social','avatar','closet'])$(id).removeAttribute('transform');
      for(const name of ['--body-y','--body-scale'])stage.style.removeProperty(name);
      Water.layout();
    }
    Delivery.layout(personUnit);
    if(portrait||wasPortrait)window.Lettering?.align();
    return portrait;
  }
  function measureActions(){
    const frame=$('stage').getBoundingClientRect(),unit=frame.width/1920;
    if(!unit)return;
    const bar=dock.getBoundingClientRect();
    const portrait=portraitLayout(frame,unit,bar);
    const dot=parseFloat(getComputedStyle(letters.querySelector('.elapsed')).height);
    const minY=(Math.max(4,8*unit)-frame.top)/unit;
    const maxY=(bar.top+(bar.height-dot)/2-Math.max(8,10*unit)-frame.top)/unit;
    const maxX=(root.clientWidth-8-frame.left)/unit;
    fitted.clear();
    for(const shot of shots){
      if(portrait||!reach[shot.key])continue;
      const [top,bottom,right]=reach[shot.key];
      const [x,y,w,h]=shot.place,cx=x+w/2,cy=y+h/2;
      // Share the width correction between a small horizontal offset and
      // scaling so the subject stays close to the other opening poses.
      const dx=right?Math.max(-55,Math.min(0,(maxX-right)*.4)):0;
      const s=Math.max(.5,Math.min(1,(maxY-minY)/(bottom-top),right?(maxX-dx-cx)/(right-cx):1));
      const dy=Math.min(0,maxY-cy-(bottom-cy)*s);
      if(s<1||dx||dy)fitted.set(shot.key,[cx+dx-w*s/2,cy+dy-h*s/2,w*s,h*s]);
    }
    for(const slot of actors)if(slot.i!==-1)place(slot.box,shots[slot.i]);
    if(!portrait)Water.refresh();
    Optics.setSize();
  }
  // Preparing a movie lays out one immutable rectangle. All subsequent movement
  // is on its parent, only during a hand-off, with no per-frame fitting.
  function primeFrame(slot,opening=false){
    if(!mobileSafari||!running||away()||slot.warming||(!opening&&slot===current)||
      slot.film.error||slot.box.classList.contains('ready'))return;
    const ticket=slot.warming={};
    slot.film.muted=true;
    slot.film.play().catch(()=>{
      if(slot.warming===ticket)slot.warming=false;
    });
  }
  function loadFilm(slot){
    slot.warming=false;
    Delivery.setVideo(slot.film,shots[slot.i].key,slot.profile);
    if(slot.monitor)primeFrame(slot);
  }
  function prepareClothes(slot){
    clearTimeout(slot.dressTimer);
    slot.clothes??=Water.prepare(looks[shots[slot.i].look],slot.profile);
  }
  function prepare(slot,i,force=false,automatic=false){
    const {box,still,film}=slot,shot=shots[i];
    if(!force&&slot.i===i&&!film.error&&(slot.warming||film.currentTime<.01)&&!film.ended)return;
    slot.i=i;
    slot.monitor=automatic;
    slot.profile=Delivery.profileFor(shot.key,automatic);
    slot.el.classList.toggle('one-take',!!shot.change&&Delivery.oneTake);
    film.pause();film.muted=true;
    box.classList.remove('ready');
    place(box,shot);
    box.dataset.key=shot.key;
    box.dataset.quality=slot.profile;
    // Give the one visible movie priority. Do not decode a 4K still, a
    // second costume movie and the next actor all in the same paint.
    film.setAttribute('aria-label',caption(shot));
    slot.picture=new Promise(resolve=>{slot.resolve=resolve;});
    // Queue the movie first. A slow clothing thumbnail must never delay
    // the first byte or determine the picture quality of a complete video.
    loadFilm(slot);
    clearTimeout(slot.dressTimer);
    slot.clothes=null;
    // The browser queues images before video in the same event turn.
    // A direct tap can always bring this work forward at activation.
    if(automatic&&Delivery.remote){
      slot.dressTimer=setTimeout(()=>prepareClothes(slot),Delivery.rate&&Delivery.rate<3.5?380:85);
    }else prepareClothes(slot);
    // A retry can replace a decoded movie before this poster finishes.
    // Signal the latest wait for this selection only, never a later tap.
    const selection=slot.selection={};
    const ready=()=>{if(selection===slot.selection)slot.resolve?.()};
    clearTimeout(slot.poster);
    still.removeAttribute('src');
    slot.loadPoster=()=>{
      if(slot.selection!==selection||box.classList.contains('ready')||still.hasAttribute('src'))return;
      still.src=Delivery.posters[shot.key];
      still.decode().then(ready,()=>{
        // Keep the outgoing frame visible on a broken poster. A real
        // frame (or the video's own error state) releases the handoff.
        if(slot.selection===selection)still.removeAttribute('src');
      });
    };
    Optics.prepare(shot.key,0,slot.profile);
    if(!motion.matches)Trails.prepare(shot.key);
    window.Costume?.prime(slot,shot);
  }
  let forecast;
  function nextUp(){
    const next=ahead(current.i);
    forecast=Delivery.rate;
    const standby=spare();
    if(standby.i===next&&!standby.film.error&&(standby.warming||standby.film.currentTime<.01)){
      preloadAt=Infinity;
      primeFrame(standby);
    }else preloadAt=seconds-Delivery.lead(shots[next].key,seconds);
  }
  function rescueSpare(slot,remaining){
    const tier=Delivery.rescue(slot.film,remaining);
    if(!tier)return false;
    slot.monitor=false;
    slot.profile=slot.box.dataset.quality=tier;
    // A tap may be awaiting the original promise when an upgrade fails.
    // Replace only a promise that has already delivered a video frame.
    if(slot.box.classList.contains('ready')){
      slot.box.classList.remove('ready');
      slot.picture=new Promise(resolve=>{slot.resolve=resolve;});
    }
    loadFilm(slot);
    primeFrame(slot);
    return true;
  }
  function prefetch(t){
    if(holding||target!==current.i||away())return;
    if(preloadAt===Infinity){
      const slot=spare();
      if(!slot.monitor||slot.i!==ahead(current.i))return;
      rescueSpare(slot,seconds-t);
      return;
    }
    if(Delivery.rate!==forecast)nextUp();
    if(t<preloadAt||!Delivery.canQueue(current.film,seconds))return;
    preloadAt=Infinity;
    prepare(spare(),ahead(current.i),false,true);
  }
  function icon(button,name,title){
    button.querySelector('use').setAttribute('href','#'+name);
    button.setAttribute('aria-label',title);button.title=title;
  }
  function sync(){
    const audible=wantsSound&&!blocked;
    icon(toggle,running?'pause':'play',running?'暂停':'播放');
    icon(sound,audible?'loud':'quiet',audible?'关闭原声':'开启原声');
    sound.setAttribute('aria-pressed',String(audible));
    Water.motion(running&&!away());
  }
  function indicate(i){
    controls.forEach(({node},k)=>{
      if(k===i)node.setAttribute('aria-current','true');
      else node.removeAttribute('aria-current');
    });
    progress(i,0);reveal(i);
  }
  function stopClock(){
    clearTimeout(timer);cancelAnimationFrame(raf);
    timer=raf=0;
  }
  function settle(){
    window.Lettering?.reset();
    Trails.reset();
    $('person').getAnimations().forEach(a=>a.cancel());
    for(const slot of actors){
      slot.el.classList.remove('waiting-for-entrance');
      slot.el.getAnimations().forEach(a=>a.cancel());
    }
    wind=manualCue=null;
    Water.settle();
  }
  function failure(slot) {
    if(slot!==current)return;
    pause();
    slot.box.classList.remove('ready');
    slot.loadPoster?.();
    $('fallback').querySelector('span').textContent=slot.film.error?.code===4?
      '浏览器无法播放 HEVC 透明视频，请用 Mac 上的 Safari 打开。':'视频暂时无法播放。';
    $('fallback').hidden=false;
  }
  function gain(film,t) {
    // Fade only the local AAC output at an edit. Never change source audio.
    const level=Math.max(0,Math.min(1,.035+t/.09,(seconds-t)/.132));
    try{if(film.volume!==level)film.volume=level;}catch{}
  }
  async function play(slot=current){
    if(!running||away()||holding||slot!==current||!slot)return;
    const {film}=slot,token=generation;
    if(film.error){failure(slot);return;}
    film.muted=!wantsSound||blocked;
    gain(film,film.currentTime);
    try{
      await film.play();
    }catch(err){
      if(token!==generation||!running||err.name==='AbortError'||away())return;
      if(err.name!=='NotAllowedError'){failure(slot);return;}
      if(film.muted){pause();return;}
      blocked=wantsSound;film.muted=true;sync();
      try{await film.play();}catch(e){
        if(token===generation&&e.name!=='AbortError')pause();
        return;
      }
    }
    if(token===generation&&running&&!away())clock();
  }
  function stopStandby(){
    if(!mobileSafari||!current)return;
    const slot=spare();
    if(slot.warming){slot.warming=false;slot.film.pause();}
  }
  function pause(){
    stopStandby();
    running=false;current?.film.pause();window.Costume?.hold();stopClock();settle();sync();
  }
  function resume(){
    if(!current){running=true;updateVisibility();return;}
    if(current.film.error){go(current.i,1,false,true);return;}
    running=true;sync();play();nextUp();
  }
  // A CSS pixel in these keyframes corresponds to a Figma unit at 1920x1080.
  // The actor is translated as a whole. Both outgoing and incoming characters
  // keep their original proportions, including during the overshoot.
  const move=(x,y=0)=>'translate3d('+(x/19.2)+'%,'+(y/10.8)+'%,0)';
  const easeIn='cubic-bezier(.54,0,.76,.48)', easeOut='cubic-bezier(.2,.7,.26,1)';
  const match=(i,j)=>shots[i].look===shots[j].look;
  function anticipate(slot){
    if(wind||motion.matches||match(slot.i,ahead(slot.i)))return;
    Optics.moving(200);
    const ms=Math.max(32,(seconds-slot.film.currentTime)*1000);
    wind=slot.el.animate([{transform:move(0)},{transform:move(21,3)}],
      {duration:ms,easing:'cubic-bezier(.35,0,.46,1)',fill:'forwards'});
  }
  function handoff(old,next,dir,natural,pulled,rapid,cue) {
    // Consecutive takes of the same pose cut on the beat with matching feet.
    if(!running||motion.matches||away()||old===next)return [0,0];
    if(old&&natural&&match(old.i,next.i))return [0,0];
    // A tap is already an anticipation cue. Keep a brief pull-back and
    // preserve the full authored wind-up when advancing automatically.
    const lead=!old||pulled||rapid?0:natural?102:Math.max(0,34-(cue?.localTime||0));
    const phase=cue?.progress||0;
    const pull=natural?21:7, lift=natural?3:1;
    const x=(n,y)=>move(n*dir,y);
    const out=old?.el,into=next.el;
    if(!old){
      const px=$('stage').getBoundingClientRect().width/1920;
      // The first body begins entirely outside the viewport. The first
      // decoded image and the titles are ready before releasing this cue.
      const offscreen=Math.max(1180,innerWidth/(2*px)+220);
      $('person').animate([{zIndex:4},{zIndex:4}],{duration:322});
      const arrival=into.animate([
        {transform:x(offscreen,40),easing:'cubic-bezier(.31,.05,.62,.68)'},
        {transform:x(584,24),offset:.185,easing:'cubic-bezier(.22,.42,.56,.81)'},
        {transform:x(260,9),offset:.285,easing:easeOut},
        {transform:x(-16,-3),offset:.635,easing:'cubic-bezier(.34,0,.16,1)'},
        {transform:x(0)}
      ],{duration:575,fill:'backwards'});
      Trails.mount(next,dir,arrival,'intro');
      return [dir,0];
    }
    // Use the same timeline tick for the 3D handoff, including engines
    // that defer starting composited WAAPI animations to a later frame.
    const batch=!natural&&!rapid?document.timeline?.currentTime:null;
    const front=$('person').animate([{zIndex:4},{zIndex:4}],{delay:lead+29,duration:259});
    const held=cue?move(7*manualDir*phase,phase):x(0);
    const pullback=lead&&out.animate([{transform:held,opacity:1},{transform:x(pull,lift),opacity:1}],
      {duration:lead,easing:'ease-in-out'});
    const exit=out.animate([
      {transform:rapid||(!lead&&cue)?held:x(pull,lift),opacity:1,easing:easeIn},
      {transform:x(-226,-12),opacity:1,offset:.48,easing:'cubic-bezier(.25,.27,.65,.65)'},
      {transform:x(-616,-26),opacity:1,offset:.777},
      {transform:x(-846,-28),opacity:0}
    ],{duration:254,delay:lead});
    Trails.mount(old,dir,exit,'exit');
    const arrival=into.animate([
      {transform:x(807,30),opacity:0,easing:'linear'},
      {transform:x(578,25),opacity:1,offset:.089,easing:'linear'},
      {transform:x(278,13),opacity:1,offset:.205,easing:easeOut},
      {transform:x(-17,-3),opacity:1,offset:.627,easing:'cubic-bezier(.34,0,.16,1)'},
      {transform:x(0),opacity:1}
    ],{duration:510,delay:lead+29,fill:'backwards'});
    if(batch!=null){
      if(pullback)pullback.startTime=batch;
      front.startTime=exit.startTime=arrival.startTime=batch;
    }
    Trails.mount(next,dir,arrival,'entry');
    return [dir,lead+45];
  }
  // A media-time boundary handles both 24 fps and variable-rate originals.
  // The timeout follows the decoder clock; it never runs on background time.
  function advance(slot){
    if(slot!==current||!running||away())return;
    if(holding){freeze(slot);return;}
    go(ahead(slot.i),1,true);
  }
  function boundary(){
    const {film}=current;
    if(!running||away()||film.seeking||film.paused)return;
    const left=seconds-film.currentTime;
    if(left<=.001){advance(current);return;}
    timer=setTimeout(boundary,Math.max(3,Math.min(820,1000*left-3)));
  }
  // A dormant WebKit worker can delay its first Range response by about
  // a second. Open only its local media store once near a cut. This does
  // not start a download, read the video body, or run while off-screen.
  let primedFor=-1;
  function primeStore(){
    if(!window.closetStoreReady)return;
    try{navigator.serviceWorker.controller?.postMessage({type:'prepare-media-store'});}catch{}
  }
  function draw(ts){
    raf=0;
    const {i,film}=current;
    if(!running||away()||film.paused)return;
    const t=film.currentTime;
    if(t>=seconds){advance(current);return;}
    window.Costume?.update(t);
    window.Optics?.follow?.(film,ts);
    prefetch(t);
    if(!holding&&primedFor!==generation&&t>=seconds-1.04){
      primedFor=generation;primeStore();
    }
    if(!holding&&t>=seconds-.125)anticipate(current);
    if(!holding)progress(i,t);
    gain(film,t);
    raf=requestAnimationFrame(draw);
  }
  function clock(){
    stopClock();boundary();
    if(running&&!away()&&!current.film.paused)raf=requestAnimationFrame(draw);
  }
  function freeze(slot){
    stopClock();
    slot.film.pause();
    window.Costume?.hold();
    slot.film.muted=true;
  }
  function activate(slot,old,dir,natural,token,rapid){
    if(generation!==token)return;
    const pulled=natural&&!!wind;
    const cue=manualCue?.effect.getComputedTiming();
    slot.warming=false;
    if(old)freeze(old);
    settle();
    for(const other of actors){
      other.el.classList.remove('current');
      other.el.setAttribute('aria-hidden','true');
      other.box.removeAttribute('id');other.film.removeAttribute('id');
    }
    current=slot;slot.monitor=false;seconds=shots[slot.i].duration;holding=false;
    prepareClothes(slot);
    Delivery.select(slot.profile);
    slot.el.classList.add('current');
    slot.el.removeAttribute('aria-hidden');slot.box.id='source';slot.film.id='film';
    sync();
    const enter=()=>{
      if(token!==generation)return;
      slot.warming=false;
      slot.el.classList.remove('waiting-for-entrance');
      const start=performance.now();
      const [direction,delay]=handoff(old,slot,dir,natural,pulled,rapid,cue);
      Optics.moving?.(direction?760:0);
      if(direction)window.Lettering?.enter(direction,delay,!old);
      if(old)slot.clothes.ready.then(()=>{
        if(token!==generation)return;
        const waited=performance.now()-start;
        Water.paint(slot.clothes,waited<delay+115?direction:0,Math.max(0,delay-waited));
      });
      if(slot.film.error){failure(slot);return;}
      const reserve=!old&&running&&Delivery.bufferOpening(slot.film);
      if(reserve)reserve.then(()=>{if(token===generation&&running&&!away()){play();nextUp();}});
      else if(running){play();nextUp();}
    };
    if(!old){
      Water.paint(slot.clothes);
      if(!motion.matches){
        slot.el.classList.add('waiting-for-entrance');
        primeFrame(slot,true);
        const timeout=ms=>new Promise(resolve=>setTimeout(resolve,ms));
        Promise.all([Promise.race([slot.picture,timeout(Delivery.oneTake?2600:900)]),
          Promise.race([window.Lettering?.ready||document.fonts.ready,timeout(900)])]).then(()=>{
          if(token===generation&&slot.el.classList.contains('waiting-for-entrance'))enter();
        });
        return;
      }
    }
    enter();
  }
  function go(i,dir=1,natural=false,force=false,rapid=false){
    clearTimeout(queued);queued=0;
    const old=current;
    const token=++generation;
    target=i;holding=true;
    preloadAt=Infinity;
    // A second selection can arrive before the first picture. Keep
    // the old pose until the final choice is ready, even on reversal.
    const carrying=manualCue&&old&&!force&&old.i!==i;
    if(!natural&&!carrying)settle();
    $('fallback').hidden=true;
    if(force)running=true;
    // A manual jump may need the network. Let the previous image keep
    // moving up to its own cut, then hand off when the next frame is ready.
    if(old&&(natural||force||old.i===i))freeze(old);
    indicate(i);
    if(old&&old.i===i&&!force&&!old.film.error){
      window.Costume?.restart();
      old.film.currentTime=0;
      holding=false;Optics.moving?.(0);sync();
      old.clothes.ready.then(()=>{if(token===generation)Water.paint(old.clothes);});
      if(running){play();nextUp();}
      return;
    }
    const next=spare();
    prepare(next,i,force);
    clearTimeout(next.poster);
    if(!next.box.classList.contains('ready')){
      // Under a 1 Mbps cap the regular poster would race the first frame
      // for 45 KB, often finishing after the movie is already visible.
      const slow=Delivery.rate>0&&Delivery.rate<1.5;
      next.poster=setTimeout(next.loadPoster,old?(mobileSafari?180:750):Delivery.oneTake?(slow?1950:1350):490);
    }
    // Direct taps can arrive before the automatic preload, including
    // during an earlier manual jump. Start decoding before waiting on iOS.
    if(old)primeFrame(next);
    if(old&&!carrying&&!natural&&!force&&!rapid&&!next.film.error&&!next.box.classList.contains('ready')&&
        !(next.still.complete&&next.still.naturalWidth))cueManual(old,dir);
    const enter=()=>activate(next,old,dir,natural,token,rapid);
    if(!old||next.box.classList.contains('ready')||next.film.error||
        next.still.complete&&next.still.naturalWidth)enter();
    else next.picture.then(enter);
  }
  function choose(i,dir){
    const now=performance.now(),rapid=now-lastChoice<150;
    lastChoice=now;
    if(!rapid){go(i,dir);return;}
    // A burst of navigation should not create a 4K decoder and a wardrobe
    // for every skipped letter. Acknowledge each press, load the final choice.
    clearTimeout(queued);preloadAt=Infinity;
    generation++;target=i;holding=true;indicate(i);
    queued=setTimeout(()=>go(i,dir,false,false,true),72);
  }
  function step(dir){choose(ahead(target,dir),dir);}
  function unlock(){
    if(away()||!current||!wantsSound||!blocked)return;
    blocked=false;
    current.film.muted=false;
    sync();
    if(running)play();
  }
  document.addEventListener('click',e=>{
    if(e.isTrusted&&!e.target.closest('#sound,#sections'))unlock();
  },true);
  sound.addEventListener('click',()=>{
    wantsSound=blocked||!wantsSound;blocked=false;
    if(current)current.film.muted=!wantsSound;
    sync();
    if(running)play();
  });
  toggle.addEventListener('click',()=>running?pause():resume());
  $('retry').addEventListener('click',()=>go(target,1,false,true));
  document.addEventListener('keydown',e=>{
    if(away()||!current||e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.key==='Tab')return;
    const letter=e.key.toUpperCase();
    const key=e.shiftKey&&index.has('A'+letter)?'A'+letter:letter==='B'&&!index.has('B')&&index.has('AB')?'AB':letter;
    if(e.target.closest?.('#sections')&&!index.has(key))return;
    if(e.isTrusted&&e.target!==sound)unlock();
    const arrow=e.key==='ArrowLeft'||e.key==='ArrowRight';
    if(arrow||(!e.repeat&&index.has(key))){
      e.preventDefault();
      if(arrow)step(e.key==='ArrowLeft'?-1:1);
      else{const i=index.get(key);choose(i,i<target?-1:1);}
      if(letters.contains(e.target)){
        focusedHint?.classList.remove('peek');
        controls[target].node.focus({preventScroll:true});
      }
    }else if(e.code==='Space'){e.preventDefault();if(!e.repeat)running?pause():resume();}
  });
  let touch=null;
  root.addEventListener('pointerdown',e=>{
    if(!away()&&e.isPrimary&&e.pointerType==='touch'&&!e.target.closest('button,#sections,#letters'))touch=[e.clientX,e.clientY];
  });
  root.addEventListener('pointerup',e=>{
    if(!touch||away()||!e.isPrimary)return;
    const dx=e.clientX-touch[0],dy=e.clientY-touch[1];touch=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>1.6*Math.abs(dy)){unlock();step(dx<0?1:-1);}
  });
  root.addEventListener('pointercancel',()=>{touch=null;});
  // Switching to Create stops the media clocks, including the second
  // costume, without resetting the current time or the user's controls.
  function updateVisibility(){
    if(away()){
      touch=null;
      stopStandby();
      current?.film.pause();
      window.Costume?.hold();
      stopClock();settle();
      if(queued){clearTimeout(queued);queued=0;}
    }else if(!current){
      go(target);
    }else{
      Optics.invalidate();
      if(running)primeStore();
      if(holding)go(target);
      else if(running){
        if(current.film.ended||current.film.currentTime>=seconds)advance(current);
        else{play();nextUp();}
      }
    }
    sync();
  }
  document.addEventListener('visibilitychange',updateVisibility);
  window.addEventListener('closet-section',updateVisibility);
  motion.addEventListener('change',e=>{
    // An opening still waiting for its first frame has no animation
    // to cancel. Keep its start cue so playback can begin without motion.
    if(e.matches&&!current?.el.classList.contains('waiting-for-entrance'))settle();
    Optics.invalidate();
  });
  // Old review bookmarks could carry a letter. Every visit starts on the
  // opening shot, and the carousel leaves the browser address untouched.
  if(/^#[a-z]\d?$/i.test(location.hash))try{
    history.replaceState(null,'',location.href.split('#')[0]);
  }catch{}
  measureActions();
  Delivery.start();
  const layoutObserver=new ResizeObserver(measureActions);
  for(const node of [root,$('stage'),$('sections'),dock])layoutObserver.observe(node);
  // Do not block the title, navigation or non-WebKit first paint on cache
  // startup. Fall through promptly if storage is unavailable.
  if(window.closetStoreReady&&!navigator.serviceWorker?.controller&&!away()){
    Promise.race([window.closetStoreReady,new Promise(resolve=>setTimeout(resolve,155))])
      .then(()=>{if(!current)updateVisibility()});
  }else updateVisibility();
  measureRail();
  new ResizeObserver(measureRail).observe(letters);
  requestAnimationFrame(()=>dock.classList.add('live'));
})();
