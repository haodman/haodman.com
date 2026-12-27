// The image behind each glass is sampled in design coordinates. The video
// never goes through a canvas for display. Only the four lenses use patches.
(() => {
  'use strict';
  const span=280;
  const stage=document.getElementById('stage'),people=document.getElementById('person');
  const fieldURL=window.GlassMap;
  const defs=document.querySelector('.definitions defs');
  defs.insertAdjacentHTML('beforeend',
    '<filter id="live-lens" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">'+
    '<feImage href="'+fieldURL+'" x="0" y="0" width="1" height="1" result="field" preserveAspectRatio="none"/>'+
    '<feDisplacementMap in="SourceGraphic" in2="field" xChannelSelector="R" yChannelSelector="G" scale="'+96/span+'"/>'+
    '</filter>');
  const entries=[];
  // Each row describes a conservative horizontal extent of the actor's
  // visible pixels. The bounds include adjacent frames, and are sampled in
  // the actual layer's coordinates so portrait and landscape share them.
  const coverage=new Map(Object.entries(window.LensCoverage||{}).map(([key,b64])=>[key,atob(b64)]));
  function intersects(layer,x,y){
    const rows=coverage.get(layer.key);
    if(!rows||!layer.el.videoWidth||layer.el.seeking||!Delivery.oneTake)return true;
    const start=Math.max(0,Math.min(39,Math.floor(layer.el.currentTime*8)))*16;
    const sx=16/layer.width,sy=16/layer.height;
    const left=(x-layer.x-150)*sx,right=(x-layer.x+150)*sx;
    const top=Math.max(0,Math.floor((y-layer.y-150)*sy));
    const bottom=Math.min(15,Math.floor((y-layer.y+150)*sy));
    for(let i=top;i<=bottom;i++){
      const row=rows.charCodeAt(start+i);
      if(row!==240&&(row>>4)<=right&&1+(row&15)>=left)return true;
    }
    return false;
  }
  let stale=true,step=0,last=-1,density=1,steady=null,transitionUntil=0;
  function moving(ms=0){
    transitionUntil=performance.now()+ms;
    invalidate();
  }
  function equip(bead){
    const area=bead.sphere.querySelector('.orb');
    const patch=document.createElement('canvas'),reflection=document.createElement('canvas');
    patch.className='world';reflection.className='environment';
    area.querySelector('.glass-reflection').before(patch,reflection);
    const image=patch.getContext('2d'),rim=reflection.getContext('2d');
    entries.push({bead,patch,reflection,image,rim,visible:false});
  }
  function setSize(){
    density=Math.min(1.5,Math.max(.85,stage.getBoundingClientRect().width*devicePixelRatio/1920));
    for(const {patch,reflection} of entries){
      if(patch.width===Math.round(span*density)&&reflection.width===Math.round(140*density))continue;
      patch.width=patch.height=Math.round(span*density);
      reflection.width=reflection.height=Math.round(140*density);
    }
    invalidate();
  }
  function expose(entry,on){
    if(entry.visible===on)return;
    entry.visible=on;
    entry.bead.sphere.classList.toggle('scenery',on);
  }
  // The patches use the source PTS. A cached tile only affects the lenses.
  // Never synchronously read back pixels from one canvas to feed another.
  const framesets=window.GlassClips?.clips||{};
  const sheets=new Map(),schedule={};
  for(const [key,record] of Object.entries(framesets)){
    const times=schedule[key]=record.sheets.map(()=>[Infinity,-1]);
    for(const frame of record.frames)for(const bounds of Object.values(frame)){
      if(!Array.isArray(bounds))continue;
      const r=times[bounds[0]];
      r[0]=Math.min(r[0],frame.t);r[1]=frame.t;
    }
  }
  function load(name,profile){
    const meta=Delivery.opticsSheet(name,profile);
    let tile=sheets.get(meta.src);
    if(tile){
      if(sheets.size>1){sheets.delete(meta.src);sheets.set(meta.src,tile);}
      return tile;
    }
    const img=new Image();
    img.decoding='async';img.fetchPriority='low';img.src=meta.src;
    tile={img,width:meta.width,height:meta.height};
    img.decode().then(invalidate,()=>{});
    sheets.set(meta.src,tile);
    // One current texture, one following texture and one during the swipe.
    while(sheets.size>3)sheets.delete(sheets.keys().next().value);
    return tile;
  }
  function prepare(key,t=0,profile=Delivery.current){
    // Portrait has its own lens positions. Sample the actual video there
    // and avoid downloading tiles of the desktop framing.
    if(!Delivery.tiles(key,profile))return;
    const record=framesets[key];if(!record)return;
    for(let n=0;n<record.sheets.length;n++){
      const [first,last]=schedule[key][n];
      if(first<=t+(Delivery.remote?1:.65)&&last+.06>=t)load(record.sheets[n],profile);
    }
  }
  function at(record,t){
    if(!record||t>record.duration+.025)return;
    const frames=record.frames;
    let lo=0,hi=frames.length;
    while(hi-lo>1){
      const mid=(lo+hi)>>>1;
      if(frames[mid].t<=t+.00001)lo=mid;else hi=mid;
    }
    return frames[lo];
  }
  function sample(entry,layer,x,y,clear){
    const {image,patch,bead,rim,reflection}=entry;
    const {el,key,record,field}=layer;
    let target=el;
    let fromX=(x-140-layer.x)*layer.w/layer.width,fromY=(y-140-layer.y)*layer.h/layer.height;
    let w=span*layer.w/layer.width,h=span*layer.h/layer.height;
    let left=0,top=0,width=patch.width,height=patch.height;
    if(record&&field){
      const [px,py,pw,ph]=record.place;
      const mx=layer.width/pw,my=layer.height/ph;
      const [cx,cy]=window.GlassClips.anchors[bead.slot];
      const offX=(x-layer.x)/mx+px-cx,offY=(y-layer.y)/my+py-cy;
      if(Math.abs(offX)<31&&Math.abs(offY)<31){
        const bounds=field[bead.slot];
        if(!bounds)return false;
        const [number,sx,sy,sw,sh,wx,wy,ww,wh]=bounds;
        const unit=patch.width/span,ds=layer.x+(wx-px)*mx-x,dt=layer.y+(wy-py)*my-y;
        if(ds>140||dt>140||ds+ww*mx< -140||dt+wh*my< -140)return false;
        const tile=load(record.sheets[number],layer.profile);
        if(tile.img.complete&&tile.img.naturalWidth){
          target=tile.img;
          const kx=target.naturalWidth/tile.width,ky=target.naturalHeight/tile.height;
          fromX=sx*kx;fromY=sy*ky;w=sw*kx;h=sh*ky;
          left=(ds+140)*unit;top=(dt+140)*unit;
          width=mx*ww*unit;height=my*wh*unit;
        }
      }
    }
    if(clear){
      image.clearRect(0,0,patch.width,patch.height);
      rim.clearRect(0,0,reflection.width,reflection.height);
    }
    image.globalAlpha=rim.globalAlpha=layer.alpha;
    image.drawImage(target,fromX,fromY,w,h,left,top,width,height);
    const ratio=reflection.width/patch.width;
    rim.drawImage(target,fromX,fromY,w,h,left*ratio,top*ratio,width*ratio,height*ratio);
    return true;
  }
  // One display list for all four surfaces. It is drawn back to front. The
  // moving figure is in front of the glass during the fast part of the swipe.
  function layers(){
    const resting=performance.now()>transitionUntil;
    if(resting&&steady){
      steady.field=at(steady.record,steady.el.currentTime||0);
      return [steady];
    }
    if(getComputedStyle(people).zIndex==='4')return [];
    const frame=stage.getBoundingClientRect(),unit=1920/frame.width;
    const list=[];
    for(const actor of people.children){
      const alpha=+getComputedStyle(actor).opacity;
      if(alpha<.01)continue;
      const cut=actor.classList.contains('changed')&&!actor.classList.contains('one-take');
      const box=actor.querySelector('.source');
      const el=cut?actor.querySelector('.outfit-film'):
        box.querySelector(box.classList.contains('ready')?'video':'img');
      const w=el?.videoWidth||el?.naturalWidth, h=el?.videoHeight||el?.naturalHeight;
      if(!w||!h||el.readyState<2)continue;
      const rect=el.getBoundingClientRect();
      const key=box.dataset.key+(cut?'-blue':'');
      const record=Delivery.tiles(key,box.dataset.quality)?framesets[key]:null;
      const field=at(record,el.currentTime||0);
      list.push({el,w,h,alpha,key,record,field,profile:box.dataset.quality||Delivery.current,x:(rect.left-frame.left)*unit,y:(rect.top-frame.top)*unit,
        width:rect.width*unit,height:rect.height*unit,z:actor.classList.contains('current')?1:0});
    }
    if(resting&&list.length===1&&list[0].z&&list[0].alpha===1)steady=list[0];
    return list.sort((a,b)=>a.z-b.z);
  }
  function render(){
    if(!entries.length||document.hidden)return;
    const list=layers();
    for(const layer of list)if(layer.z)prepare(layer.key,layer.el.currentTime||0,layer.profile);
    for(const entry of entries){
      const {bead}=entry;
      const x=bead.px??bead.x,y=bead.py??bead.y;
      let painted=false;
      for(const l of list){
        if(x+140<=l.x||x-140>=l.x+l.width||y+140<=l.y||y-140>=l.y+l.height)continue;
        if(!intersects(l,x,y))continue;
        if(sample(entry,l,x,y,!painted))painted=true;
      }
      expose(entry,painted);
    }
  }
  function tick(ts){
    step=0;
    if(document.hidden||stage.inert)return;
    const moving=people.querySelector('.current .source video');
    if(stale||ts-last>=30){
      stale=false;last=ts;render();
    }
    if((moving&&!moving.paused)||ts<transitionUntil)step=requestAnimationFrame(tick);
  }
  function invalidate(){
    stale=true;steady=null;
    if(!step)step=requestAnimationFrame(tick);
  }
  for(const event of ['loadeddata','playing','pause','seeked','emptied','load']){
    people.addEventListener(event,invalidate,true);
  }
  new MutationObserver(invalidate).observe(people,{subtree:true,attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',invalidate);
  new ResizeObserver(setSize).observe(stage);
  window.Optics={equip,setSize,fieldURL,invalidate,prepare,moving};
})();
