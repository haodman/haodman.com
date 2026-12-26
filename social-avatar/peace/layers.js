'use strict';
(function(){
  const root=document.querySelector('#stage'),paths=Array.from(document.querySelectorAll('#type path'));
  const halo=document.getElementById('halo'),glint=document.getElementById('glint');
  const S=window.SAFrame,items=new Map();
  const n=x=>Math.round(x*100000)/100000;
  const px=x=>n(x/19.2)+'%',py=y=>n(y/10.8)+'%';
  // Each garment retains its own alpha image. No text or flat lay lives in the video.
  for(const [id,opt] of Object.entries(window.SAItems)){
    const shape=document.createElement('div'),disc=document.createElement('i'),image=new Image();
    shape.className='piece';shape.dataset.item=id;shape.hidden=true;
    shape.setAttribute('aria-hidden','true');image.alt='';image.draggable=false;
    image.fetchPriority=id.startsWith('ink-')?'high':'auto';
    // Decode while the piece is offstage. A fast seek can expose it immediately.
    image.decoding='sync';
    shape.style.visibility='hidden';
    image.onload=()=>{shape.style.visibility='visible'};
    image.onerror=()=>{shape.style.visibility='hidden'};
    image.src=opt.src;
    image.decode?.().catch(()=>{});
    shape.append(disc,image);root.insertBefore(shape,glint);
    items.set(id,{shape,disc,image,opt});
  }
  let before=new Set(),lens=-1,ink='',bg='',cacheKey='';
  function paint(key,f,forced=false) {
    const frame=Math.max(0,Math.min(143,Math.round(f)));
    const keyAt=key+'-'+frame;
    if(cacheKey===keyAt&&!forced)return;
    cacheKey=keyAt;
    const s=S.sample(frame,key),a=s.title.perspective;
    if(lens!==a || forced) {
      paths.forEach((el,i)=>el.setAttribute('d',S.path(i,a)));
      lens=a;
    }
    if(ink!==s.tone[0]){
      ink=s.tone[0];
      paths[2].setAttribute('fill',ink);paths[3].setAttribute('fill',ink);
    }
    const colour=s.tone[1],flare=Math.round((.68+s.transition.impulse*.048)*255).toString(16);
    if(bg!==colour+flare){
      bg=colour+flare;
      halo.style.background='radial-gradient(ellipse closest-side,'+colour+flare+' 0%, '+colour+'7a 25%,'+colour+'47 46%,'+colour+'18 70%,'+colour+'05 87%,'+colour+'00 100%)';
    }
    glint.style.opacity=s.transition.exposure>.001?String(s.transition.exposure*.64):'0';
    const visible=new Set();
    for(const p of s.items){
      if(p.opacity<.003||p.w<1||!items.has(p.id))continue;
      const {shape,disc,image,opt}=items.get(p.id);
      if(opt.visible===false)continue;
      const {side,disc:d,strength,shadow}=S.size(p,s.frame);
      const w=side*opt.scale;visible.add(p.id);
      shape.style.cssText='visibility:'+(image.complete&&image.naturalWidth?'visible':'hidden')+';left:'+px(p.x+opt.x)+';top:'+py(p.y+opt.y)+';width:'+px(w)+';z-index:'+(p.z>0?'5':'3')+';opacity:'+n(p.opacity)+';transform:translate(-50%,-50%) rotate('+n(p.rotation+opt.angle)+'deg) scaleX('+n(p.scaleX)+')';
      disc.style.width=n(100*d/w)+'%';disc.style.opacity=strength;
      image.style.filter=shadow>.001?'drop-shadow(0 .26cqw .31cqw rgba(4,4,5,'+n(.13*shadow)+'))':'none';
      shape.hidden=false;
    }
    for(const id of before)if(!visible.has(id))items.get(id).shape.hidden=true;
    before=visible;
    root.dataset.frame=String(frame);
    root.dataset.track=key;
  }
  function update(id,opt){
    const p=items.get(id);if(!p)throw new Error('Unknown piece '+id);
    if(opt.src && opt.src!==p.opt.src){
      p.image.src=opt.src;
      p.image.decode?.().catch(()=>{});
    }
    Object.assign(p.opt,opt);
    paint(root.dataset.track,Number(root.dataset.frame),true);
  }
  // A detached editing tool can call update() without reloading the clip.
  window.SALayers={paint,update};
})();
