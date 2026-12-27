// Animate just a small, precomputed alpha silhouette behind the untouched
// foreground movie. No full-screen filter or readback from a 4K frame.
(() => {
  'use strict';
  const clips=window.TrailClips;
  const cache=new Map(),jobs=new Set();
  function load(key,sheet=0){
    const file=clips[key]?.sheets[sheet];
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
  function mount(slot,dir,animation,mode){
    const blue=slot.el.classList.contains('changed');
    const tag=slot.box.dataset.key+(blue?'-blue':'');
    const film=blue?slot.el.querySelector('.outfit-film'):slot.film;
    const clip=clips[tag];
    if(!film||!clip)return;
    const {frames}=clip;
    const exit=mode==='exit',intro=mode==='intro';
    const frozen=find(frames,film.currentTime),frameList=exit?[frozen]:frames.filter(f=>f.t<=.54);
    const tile=load(tag,exit?frozen.r[0]:0);
    if(!tile)return;
    const xs=frameList.map(f=>f.r[5]),ys=frameList.map(f=>f.r[6]);
    const stride=exit?53:57,margin=4*stride+10;
    const left=Math.floor(Math.min(...xs))-(dir===1?2:margin),top=Math.floor(Math.min(...ys))-2;
    const width=Math.ceil(Math.max(...frameList.map(f=>f.r[5]+f.r[7])))-left+(dir===1?margin:2);
    const height=Math.ceil(Math.max(...frameList.map(f=>f.r[6]+f.r[8])))-top+2;
    const [x,y,w,h]=blue?[0,0,1920,1080]:clip.place;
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
      if(t<0||!tile.complete||!tile.naturalWidth)return;
      const f=exit?frozen:find(frames,film.currentTime);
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
