// One small silhouette behind the untouched movie. On the web, take it from
// the decoded foreground. Offline previews can also use the prepared sheets.
(() => {
  'use strict';
  const clips=window.TrailClips, bounds=window.TrailBounds;
  const cache=new Map(),jobs=new Set();
  function load(key,sheet=0){
    const file=clips?.[key]?.sheets[sheet];
    if(!file)return;
    if(cache.has(file)){
      const cached=cache.get(file);
      cache.delete(file);cache.set(file,cached);return cached;
    }
    const pic=new Image();
    pic.decoding='async';pic.src='art/trails/'+file;
    pic.decode().catch(()=>{});
    // Intermediate masks only matter on a manual exit. Don't retain their
    // decoded image across the reel. Normal playback only asks for sheet 0.
    if(!sheet){
      cache.set(file,pic);
      if(cache.size>3)cache.delete(cache.keys().next().value);
    }
    return pic;
  }
  function find(frames,t){
    let lo=0,hi=frames.length;
    while(hi-lo>1){
      const mid=(lo+hi)>>>1;
      if(frames[mid].t<=t+.0001)lo=mid;else hi=mid;
    }
    return frames[lo];
  }
  function liveMask(slot,film,area,exit){
    const [px,py,pw,ph]=window.Closet.shots[slot.i].place;
    const [x,y,w,h]=area;
    const mask=document.createElement('canvas');
    mask.width=Math.ceil(w*.68);mask.height=Math.ceil(h*.68);
    const paint=mask.getContext('2d');
    const sx=mask.width/w,sy=mask.height/h;
    let last=-1;
    return ()=>{
      // No getImageData, no extra decoder. The four impressions share
      // one small colorized texture. Reuse it between actual video frames.
      const src=film.readyState>=2&&film.videoWidth?film:slot.still;
      const n=src===film?film.getVideoPlaybackQuality?.().totalVideoFrames??Math.round(film.currentTime*60)+1:0;
      if(last>=0&&(exit||last===n))return mask;
      if(src!==film&&!src.naturalWidth)return;
      paint.globalCompositeOperation='source-over';
      paint.clearRect(0,0,mask.width,mask.height);
      const [u,v,rx,ry]=src.viewport||[0,0,1,1];
      paint.drawImage(src,(px+u*pw-x)*sx,(py+v*ph-y)*sy,pw*rx*sx,ph*ry*sy);
      paint.globalCompositeOperation='source-in';
      paint.fillStyle='#f4b6fb';
      paint.fillRect(0,0,mask.width,mask.height);
      last=n;
      return mask;
    };
  }
  function mount(slot,dir,animation,mode){
    const blue=slot.el.classList.contains('changed');
    const tag=slot.box.dataset.key+(blue?'-blue':'');
    const joined=blue&&slot.el.classList.contains('one-take');
    const film=blue&&!joined?slot.el.querySelector('.outfit-film'):slot.film;
    const change=joined&&window.Closet.shots[slot.i].change;
    const offset=change?change.frame/change.fps:0;
    const clip=clips?.[tag];
    const live=bounds?.[tag];
    if(!film||(!clip&&!live))return;
    const frameWidth=window.Closet.shots[slot.i].place[2]*(film.viewport?.[2]||1);
    if(Optics.trail(film,dir,animation,mode,frameWidth))return;
    const exit=mode==='exit',intro=mode==='intro';
    const area=live?.[exit?1:0];
    const stamp=area&&liveMask(slot,film,area,exit);
    const frames=area?[{t:0,r:[0,0,0,Math.ceil(area[2]*.68),Math.ceil(area[3]*.68),...area]}]:clip.frames;
    const frozen=find(frames,film.currentTime-offset),frameList=exit?[frozen]:frames.filter(f=>f.t<=.54);
    // A cold 300 kB manual-exit mask would arrive after the swipe itself.
    if(exit&&frozen.r[0]&&Delivery.remote&&['lean','save','lite'].includes(slot.profile))return;
    const sheet=!stamp&&load(tag,exit?frozen.r[0]:0);
    if(!sheet&&!stamp)return;
    const xs=frameList.map(f=>f.r[5]),ys=frameList.map(f=>f.r[6]);
    const stride=exit?53:57,margin=4*stride+10;
    const left=Math.floor(Math.min(...xs))-(dir===1?2:margin),top=Math.floor(Math.min(...ys))-2;
    const width=Math.ceil(Math.max(...frameList.map(f=>f.r[5]+f.r[7])))-left+(dir===1?margin:2);
    const height=Math.ceil(Math.max(...frameList.map(f=>f.r[6]+f.r[8])))-top+2;
    const [x,y,w,h]=blue?[0,0,1920,1080]:window.Closet.shots[slot.i].place;
    const surface=document.createElement('canvas');
    surface.className='rose';surface.setAttribute('aria-hidden','true');
    Object.assign(surface.style,{position:'absolute',pointerEvents:'none',left:(left-x)*100/w+'%',
      top:(top-y)*100/h+'%',width:width*100/w+'%',height:height*100/h+'%'});
    surface.width=Math.ceil(.72*width);surface.height=Math.ceil(.72*height);
    const ctx=surface.getContext('2d');
    ctx.setTransform(surface.width/width,0,0,surface.height/height,0,0);
    (blue?slot.el:slot.box).prepend(surface);
    const {delay}=animation.effect.getTiming();
    // Keep the rose tint for another 1.5 source frames. The foreground
    // still lands on its original cue and the outgoing film ends at 254ms.
    const end=exit?254:intro?512.5:465.5;
    const strengths=[0,1,.48,.31,.14];
    let id=0;
    const clean=()=>{cancelAnimationFrame(id);surface.remove();jobs.delete(clean);};
    jobs.add(clean);
    const frame=()=>{
      const t=(animation.currentTime||0)-delay;
      if(t>=end||animation.playState==='idle'||document.hidden)return clean();
      id=requestAnimationFrame(frame);
      if(t<0||exit&&t===0)return;
      const tile=stamp?stamp():sheet;
      if(!tile||!stamp&&(!tile.complete||!tile.naturalWidth))return;
      const f=exit?frozen:find(frames,film.currentTime-offset);
      if(f.r[0]!==frozen.r[0]&&exit||!exit&&f.r[0]!==0){clean();return;}
      const [,sx,sy,sw,sh,wx,wy,ww,wh]=f.r;
      const u=t/end;
      const distance=stride*(exit?1-(1-u)**1.74:(1-u)**1.24);
      const gain=exit?Math.min(1,t/60):Math.min(1,(end-t)/106);
      ctx.clearRect(0,0,width,height);
      for(let i=4;i>=1;i--){
        ctx.globalAlpha=gain*strengths[i];
        ctx.drawImage(tile,sx,sy,sw,sh,wx-left+dir*distance*i,wy-top,ww,wh);
      }
    };
    frame();
  }
  window.Trails={prepare:key=>load(key),mount,reset:()=>{for(const clean of jobs)clean()}};
})();
