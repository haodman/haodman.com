// The web edit already switches outfits in the primary movie at frame 69.
// Editable local takes still use a separate transparent blue foreground.
(() => {
  'use strict';
  const change=window.Closet.shots.find(s=>s.change)?.change;
  if(!change)return;
  const cut=change.frame/change.fps;
  const joined=Delivery.oneTake;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const blue=document.createElement('video');
  blue.className='outfit-film';blue.preload='auto';blue.defaultMuted=true;blue.muted=true;
  blue.playsInline=true;blue.disablePictureInPicture=true;blue.setAttribute('aria-hidden','true');
  const [x,y,w,h]=change.place;
  Object.assign(blue.style,{left:x/19.2+'%',top:y/10.8+'%',width:w/19.2+'%',height:h/10.8+'%'});
  let host,clothes,flipped=false,frame=0,starting=false,warmed=false,pendingSeek=false;
  const stage=document.getElementById('stage');
  const active=()=>!stage.inert&&host?.el.classList.contains('current');
  function rewind(){
    blue.pause();starting=false;flipped=false;
    pendingSeek=false;
    host?.el.classList.remove('changed');
    if(blue.readyState>=1&&blue.currentTime>.001)blue.currentTime=0;
    blue.getAnimations().forEach(a=>a.cancel());
  }
  function warm(){
    if(!host||warmed)return;
    warmed=true;
    if(!joined)Delivery.setVideo(blue,'D-blue',host.profile);
    clothes=Water.prepare(window.Closet.looks[change.look],host.profile);
    Optics.prepare('D-blue',0,host.profile);
    if(!reduced.matches)Trails.prepare('D-blue');
  }
  function prime(slot,shot){
    if(host===slot){
      if(frame)host.film.cancelVideoFrameCallback?.(frame);
      frame=0;rewind();host=null;blue.remove();warmed=false;
      if(blue.hasAttribute('src')){blue.removeAttribute('src');blue.load();}
      clothes=null;
    }
    if(!shot.change)return;
    host=slot;
    if(!joined)slot.el.append(blue);
    const watch=(_,meta)=>{
      if(host!==slot)return;
      if(active()&&!slot.film.seeking&&!slot.film.paused)update(meta.mediaTime);
      frame=slot.film.requestVideoFrameCallback(watch);
    };
    if(slot.film.requestVideoFrameCallback)frame=slot.film.requestVideoFrameCallback(watch);
  }
  function glint(){
    if(reduced.matches)return;
    // The art snaps at once. A narrow glint runs around the existing lenses;
    // there is no fade between faces and no zoom of either figure.
    for(const rim of document.querySelectorAll('.orb-wall')){
      rim.animate([
        {boxShadow:'inset 0 0 0.38em 0.12em #fff, inset 0 0 1.4em .16em #93cfffcb'},
        {boxShadow:'inset 0 0 .35em .06em #fff9, inset 0 0 .7em .12em #b7deff70',offset:.37},
        {}
      ],{duration:320,easing:'ease-out'});
    }
  }
  function start(){
    if(!active()||!flipped||!blue.paused||starting||host.film.paused||host.film.readyState<3||document.hidden)return;
    starting=true;
    blue.play().catch(e=>{
      if(e.name==='AbortError'||!active()||!flipped)return;
      // Preserve a moving foreground if a device cannot decode a second clip.
      rewind();Water.paint(host.clothes);
    }).finally(()=>{starting=false;});
  }
  function update(t,seek=false){
    if(!active()||host.film.seeking)return;
    if(t>=(joined ? .93 : Delivery.remote ? .32 : .72))warm();
    if(t<cut-.0001){
      pendingSeek=false;
      if(flipped&&(seek||t<cut-.09)){rewind();Water.paint(host.clothes);}
      return;
    }
    if(joined){
      if(!flipped){
        flipped=true;host.el.classList.add('changed');
        Water.paint(clothes);
        if(!seek){glint();window.Lettering?.wink();}
      }
      return;
    }
    if(blue.error||blue.readyState<2||blue.seeking){pendingSeek||=seek||!flipped;return;}
    seek||=pendingSeek;
    pendingSeek=false;
    if(!flipped){
      // Synchronize once if a delayed connection missed the switch frame.
      if(t>cut+.1)seek=true;
      flipped=true;
      host.el.classList.add('changed');
      Water.paint(clothes);
      if(!seek){glint();window.Lettering?.wink();}
    }
    if(seek&&Math.abs(blue.currentTime-(t-cut))>.035)blue.currentTime=Math.max(0,t-cut);
    start();
  }
  function hold(){
    if(joined)return;
    if(host){blue.pause();if(flipped)pendingSeek=true;}
  }
  function align(){
    if(active())update(host.film.currentTime,true);
  }
  blue.addEventListener('canplay',()=>{if(active())update(host.film.currentTime);});
  blue.addEventListener('seeked',start);
  window.Costume={prime,hold,align,update,restart:()=>{if(active())rewind();}};
})();
