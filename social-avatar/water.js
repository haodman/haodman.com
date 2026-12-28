(() => {
  'use strict';
  const {catalog} = window.Closet;
  const TAU = Math.PI * 2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // [center x, center y, item angle, vertical travel, horizontal travel,
  //  period, phase]. Centers use the 1920 × 1080 Figma artboard.
  const anchors = {
    top:         [647,304,-14,10.8,3.5,5.72,.16],
    accessories:[1301,377,  0,11.8,3.7,6.46,.60],
    bottom:      [616,712,-14, 9.2,4.3,6.91,.78],
    shoes:      [1290,799, 16,10.2,3.9,5.98,.37]
  };
  const names = {top:'上衣',bottom:'下装',shoes:'鞋子',accessories:'配饰'};
  const fieldURL=Optics.fieldURL;
  const beads=[];
  // Only the printed letters move through this field. The glass highlights,
  // clothes and videos keep their own layers and their original clocks.
  const title=document.getElementById('wordmark'),stage=document.getElementById('stage');
  const span=256,texels=span*2,reach=94;
  const probe=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  let fontReady=false,motion=false,field=null,table=null;
  function intersects(x,y,r){
    // 91.34 units is the furthest sample of the 512px original field.
    // Leave space for filtering and antialiasing. Never skip a near edge.
    const a=Math.max(0,r.left-x,x-r.right),b=Math.max(0,r.top-y,y-r.bottom);
    return a*a+b*b<=reach*reach;
  }
  function labels(){
    const inverse=title.getScreenCTM().inverse(),letters=[];
    for(const word of title.querySelectorAll(':scope > text')){
      const cs=getComputedStyle(word),m=inverse.multiply(word.getScreenCTM());
      const chars=Array.from(word.textContent);
      if(chars.length!==word.getNumberOfChars()||Math.abs(m.b)+Math.abs(m.c)>.001||
        !(m.a>0&&m.d>0)||!cs.fill.startsWith('rgb('))return null;
      const font=[cs.fontStyle,cs.fontWeight,cs.fontSize,cs.fontFamily].join(' ');
      probe.font=font;
      for(let i=0;i<chars.length;i++){
        const ch=chars[i],p=word.getStartPositionOfChar(i),box=probe.measureText(ch);
        const x=m.a*p.x+m.e,y=m.d*p.y+m.f;
        const rect={left:x-m.a*box.actualBoundingBoxLeft-2,right:x+m.a*box.actualBoundingBoxRight+2,
          top:y-m.d*box.actualBoundingBoxAscent-2,bottom:y+m.d*box.actualBoundingBoxDescent+2};
        if(!Number.isFinite(rect.left+rect.right+rect.top+rect.bottom))return null;
        letters.push({ch,x,y,sx:m.a,sy:m.d,rect,font,color:cs.fill});
      }
    }
    return letters;
  }
  // A single LUT for all four lenses. R/G are the exact sRGB channels of
  // Optics.fieldURL. The offset to a fixed letter is applied after warping.
  function mapping(edge){
    if(table?.edge===edge)return table;
    const x=new Float32Array(edge*edge),y=new Float32Array(x.length);
    const {data,width,height}=field;
    for(let row=0,k=0;row<edge;row++)for(let col=0;col<edge;col++,k++){
      const u=140*((col+.5)/edge-.5),v=140*((row+.5)/edge-.5);
      const tx=(u/280+.5)*width-.5,ty=(v/280+.5)*height-.5;
      const i=tx|0,j=ty|0,fx=tx-i,fy=ty-j;
      const p=(j*width+i)*4,q=p+width*4;
      const warp=n=>( ((1-fx)*data[p+n]+fx*data[p+n+4])*(1-fy)
        +((1-fx)*data[q+n]+fx*data[q+n+4])*fy )*(96/255)-48;
      x[k]=(u+warp(0)+span/2)*2-.5;
      y[k]=(v+warp(1)+span/2)*2-.5;
    }
    return table={edge,x,y};
  }
  function makeInk(b,letters,edge){
    // Include the complete swipe arc in the static backing texture.
    const glyphs=letters.filter(({rect:r})=>intersects(b.x,b.y,
      {left:r.left-35,right:r.right+35,top:r.top-31,bottom:r.bottom+31}));
    if(!glyphs.length)return {empty:true};
    if(!field||glyphs.some(g=>g.color!==glyphs[0].color))return null;
    const source=probe.canvas;
    source.width=source.height=texels;
    probe.fillStyle=glyphs[0].color;
    for(const {ch,x,y,sx,sy,font} of glyphs){
      probe.setTransform(2*sx,0,0,2*sy,texels/2+(x-b.x)*2,texels/2+(y-b.y)*2);
      probe.font=font;
      probe.fillText(ch,0,0);
    }
    const rgba=probe.getImageData(0,0,texels,texels).data;
    const alpha=new Uint8Array(texels*texels);
    for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];
    if(!b.surface){
      const c=b.surface=document.createElement('canvas');
      c.className='refracted-type';
      c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;border-radius:50%;filter:blur(.025cqw);display:none';
      c.style.opacity=getComputedStyle(b.print).opacity;
      b.print.ownerSVGElement.after(c);
    }
    const c=b.surface;
    if(c.width!==edge||c.height!==edge)c.width=c.height=edge;
    const ctx=c.getContext('2d'),img=ctx.createImageData(edge,edge);
    const rgb=glyphs[0].color.match(/[\d.]+/g).map(Number);
    for(let i=0;i<img.data.length;i+=4){
      img.data[i]=rgb[0];img.data[i+1]=rgb[1];img.data[i+2]=rgb[2];
    }
    return {ctx,img,alpha,glyphs,lut:mapping(edge)};
  }
  function drawInk(cache,dx,dy){
    const {lut:{x,y},alpha,img,ctx}=cache;
    const data=img.data;
    for(let i=0;i<x.length;i++){
      const u=x[i]+dx,v=y[i]+dy;
      const col=u|0,row=v|0,k=row*texels+col,fx=u-col,fy=v-row;
      const a=alpha[k],b=alpha[k+texels];
      data[i*4+3]=(a+(alpha[k+1]-a)*fx)*(1-fy)+(b+(alpha[k+texels+1]-b)*fx)*fy;
    }
    ctx.putImageData(img,0,0);
  }
  function printAt(b){
    const {px,py,ink}=b;
    // The incoming letters, metallic shapes, miniature clothes and glitter
    // remain live SVG during their native transition, including rotations.
    const live=b.intersects&&(motion||!ink);
    let draw=false;
    if(live){
      const value='translate('+(-px).toFixed(1)+'px,'+(-py).toFixed(1)+'px)';
      if(value!==b.translation){b.translation=value;b.scene.style.transform=value;}
    }else if(b.intersects&&ink&&!ink.empty){
      for(const {rect} of ink.glyphs)if(intersects(px,py,rect)){draw=true;break;}
      if(draw){
        const x=Math.round(px*10),y=Math.round(py*10);
        if(x!==ink.x||y!==ink.y){
          drawInk(ink,(x/10-b.x)*2,(y/10-b.y)*2);
          ink.x=x;ink.y=y;
        }
      }
    }
    if(live!==b.live){b.live=live;b.print.style.display=live?'':'none';}
    if(b.surface&&draw!==b.draw){b.draw=draw;b.surface.style.display=draw?'block':'none';}
  }
  function lettering(){
    const on=!!document.getElementById('closet-motion')?.firstElementChild;
    if(motion===on)return;
    motion=on;
    for(const b of beads)printAt(b);
  }
  function loadField(){
    if(!probe)return;
    const img=new Image();
    img.onload=()=>{
      try{
        probe.canvas.width=img.naturalWidth;probe.canvas.height=img.naturalHeight;
        probe.drawImage(img,0,0);
        field=probe.getImageData(0,0,img.naturalWidth,img.naturalHeight);
      }catch{return;}
      if(fontReady)refresh();
    };
    img.src=fieldURL;
  }
  function mount(sphere) {
    const slot=sphere.dataset.slot, [x,y,angle,amp,swing,period,phase]=anchors[slot];
    const id='lens-'+slot;
    sphere.style.setProperty('--angle',angle+'deg');
    sphere.style.left=x/19.2+'%'; sphere.style.top=y/10.8+'%';
    sphere.innerHTML=`<span class="orb" aria-hidden="true">
      <svg class="refraction" viewBox="-70 -70 140 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
        <defs>
          <filter id="${id}" x="-140" y="-140" width="280" height="280" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feImage href="${fieldURL}" x="-140" y="-140" width="280" height="280" result="field"/>
            <feDisplacementMap in="SourceGraphic" in2="field" xChannelSelector="R" yChannelSelector="G" scale="96" />
            <feGaussianBlur stdDeviation=".48" />
          </filter>
        </defs>
        <circle class="light" r="70"/>
        <g class="print" filter="url(#${id})"><g class="scene"><use href="#wordmark"/></g></g>
      </svg>
      <span class="finish"><span class="glass-reflection"></span>
      <span class="mirror"><span class="cast"></span></span>
      <span class="prism"></span>
      <span class="inner"></span>
      <span class="orb-wall"></span>
      <span class="glint"></span>
      <span class="shine"></span></span>
    </span>`;
    const el = {sphere,slot,x,y,angle,amp,swing,period,phase,
      print:sphere.querySelector('.print'),scene:sphere.querySelector('.scene'),inner:sphere.querySelector('.inner'),
      cast:sphere.querySelector('.cast'),key:'',sway:null};
    beads.push(el);Optics.equip(el);
    return el;
  }
  function tint(items) {
    // Eight measured directions from the real garments. For a two-piece
    // orb the upper/right reflection belongs to the upper/right item.
    const tones=Array.from({length:8},(_,i) => {
      const item=items.length===1 || [0,1,2,3,7].includes(i) ? items[0] : items[1];
      return item.tint[i+1];
    });
    return 'conic-gradient(from 0deg,'+[...tones,tones[0]].join(',')+')';
  }
  // The next look is decoded offstage with its matching video. Keep only
  // live and incoming clothes in memory, including the mirrored reflections.
  function prepare(slots,profile=Delivery.current) {
    const outfit=beads.map(bead=>{
      const ids=slots[bead.slot].slice(0,2), items=ids.map(k=>catalog[k]);
      const images=items.map(item=>{
        const im=new Image();
        im.alt=''; im.draggable=false; im.className='item'; im.decoding='async'; im.src=Delivery.piece(item,profile);
        return im;
      });
      const mirrors=images.map(im=>{const dup=im.cloneNode();dup.className='mirror-item';return dup;});
      return {bead,items,images,mirrors,key:ids.join('/')};
    });
    // A failed thumbnail must not release five other undecoded items.
    // Use the other size of the same garment, never a different outfit.
    const ready=Promise.allSettled(outfit.flatMap(set=>set.images.map(async(im,i)=>{
      try{await im.decode();}
      catch{
        const alt=Delivery.piece(set.items[i],['lite','save','lean'].includes(profile)?'screen':'lean');
        if(alt!==im.getAttribute('src')){
          set.mirrors[i].src=im.src=alt;
          try{await im.decode();return;}catch{}
        }
        im.hidden=set.mirrors[i].hidden=true;
        if(set.bead.inner.contains(im))set.bead.key='';
      }
    })));
    return {outfit,ready};
  }
  function dress(set,dir,delay) {
    const {bead,key,items,images}=set;
    if(bead.key===key)return;
    const {sphere,cast}=bead;
    let inner=bead.inner;
    const move=dir&&bead.key&&active&&!reduced.matches;
    bead.key=images.some(im=>im.hidden)?'':key;
    const label=(key==='24.05'?'内搭':names[bead.slot])+' · '+items.map(i=>i.name).join('、');
    sphere.setAttribute('aria-label',label);
    let old;
    if(move){
      old=inner;
      inner=bead.inner=document.createElement('span');
      inner.className='inner';
      old.classList.add('previous');
      old.after(inner);
    }
    const pair=items.length>1;
    for(const node of [sphere,cast,inner])node.classList.toggle('pair',pair);
    sphere.style.setProperty('--echo',tint(items));
    cast.replaceChildren(...set.mirrors);
    inner.replaceChildren(...images);
    sphere.dataset.items=key;
    if(!move)return;
    // The liquid surface never disappears. Only the articles sweep inside it.
    const r=bead.angle, pose=(x,turn)=>'translateX('+(x*dir)+'%) rotate('+(r+turn*dir)+'deg)';
    const fade=old.animate([
      {transform:pose(0,0),opacity:1},{transform:pose(-45,-28),opacity:0}
    ],{duration:174,delay,fill:'both',easing:'cubic-bezier(.45,0,.88,.48)'});
    fade.finished.then(()=>old.remove(),()=>old.remove());
    inner.animate([
      {transform:pose(52,26),opacity:0},
      {transform:pose(12,8),opacity:1,offset:.42},
      {transform:pose(-2,-3),opacity:1,offset:.73},
      {transform:pose(0,0),opacity:1}
    ],{duration:337,delay:delay+88,fill:'backwards',easing:'cubic-bezier(.25,.65,.36,1)'});
    bead.sway={at:elapsed+delay/1000,dir};
  }
  function settle(){
    for(const a of document.getElementById('spheres').getAnimations({subtree:true}))a.cancel();
    document.querySelectorAll('.previous').forEach(el=>el.remove());
    for(const b of beads){
      if(b.sway){b.sway=null;place(b,elapsed,reduced.matches);}
    }
  }
  function paint({outfit},dir=0,lead=0){
    settle();
    for(const set of outfit){
      const {slot,x}=set.bead;
      const near=dir>0?x<960:x>960;
      const low=slot==='bottom'||slot==='shoes';
      dress(set,dir,lead+(near?0:65)+(low?34:0));
    }
  }
  let active=true,elapsed=0,prev=0,frame=0;
  function place(bead,seconds,still){
    const {x,y,amp,swing,phase,period,sphere}=bead;
    const a=TAU*(seconds/period+phase);
    let dx=still?0:swing*(.84*Math.cos(a)+.16*Math.cos(a*2+.25));
    let dy=still?0:amp*(.94*Math.sin(a)+.06*Math.sin(2*a-.65));
    if(!still&&bead.sway){
      const t=(seconds-bead.sway.at)/.62;
      if(t>=1)bead.sway=null;
      else if(t>0){
        const arc=Math.sin(Math.PI*t);
        dx-=bead.sway.dir*53*Math.sin(2*Math.PI*t)*arc*(1-t);
        dy+=(y<540?-1:1)*18*arc*arc;
      }
    }
    const px=x+dx,py=y+dy;
    bead.px=px;bead.py=py;
    sphere.style.transform='translate3d('+(-50+dx/1.4).toFixed(4)+'%,'+(-50+dy/1.4).toFixed(4)+'%,0)';
    if(bead.bed)bead.bed.style.transform=sphere.style.transform;
    printAt(bead);
  }
  let layoutKey='';
  function refresh(){
    const frame=stage.getBoundingClientRect();
    const u=frame.width/1920;
    if(!u)return;
    const lines=Array.from(title.querySelectorAll(':scope > text')).map(n=>{
      const r=n.getBoundingClientRect();
      return {x:(r.left-frame.left)/u,y:(r.top-frame.top)/u,width:r.width/u,height:r.height/u};
    });
    const edge=Math.min(280,Math.max(140,8*Math.ceil(140*u*devicePixelRatio/8)));
    // The glyphs stay fixed on the wide composition, even as the viewport
    // changes. Rebuild their ink only for an actual change of type or scale.
    const key=[fontReady,!!field,edge,title.textContent,
      ...lines.flatMap(r=>[r.x,r.y,r.width,r.height].map(n=>Math.round(n*64))),
      ...beads.flatMap(b=>[b.x,b.y])].join('|');
    if(key===layoutKey)return;
    layoutKey=key;
    let letters=null;
    if(fontReady&&probe)try{letters=labels();}catch{}
    for(const b of beads) {
      b.intersects=lines.some(box=>b.x+106>box.x && b.x-106<box.x+box.width && b.y+104>box.y && b.y-104<box.y+box.height);
      if(b.bed){b.bed.style.left=b.sphere.style.left;b.bed.style.top=b.sphere.style.top;}
      b.ink=null;
      if(b.intersects&&letters)try{b.ink=makeInk(b,letters,edge);}catch{}
      place(b,elapsed,reduced.matches);
    }
  }
  function layout(points){
    for(const b of beads){
      const [x,y]=(points||anchors)[b.slot];
      b.x=x;b.y=y;
      b.sphere.style.left=x/19.2+'%';b.sphere.style.top=y/10.8+'%';
    }
    refresh();
  }
  function animate(ts){
    frame=0;
    if(!active||document.hidden||reduced.matches){prev=0;return;}
    if(prev) elapsed+=Math.min(64,ts-prev)/1000;
    prev=ts;
    for(const b of beads)place(b,elapsed,false);
    frame=requestAnimationFrame(animate);
  }
  function sync(){
    cancelAnimationFrame(frame);prev=0;
    if(reduced.matches)beads.forEach(b=>place(b,0,true));
    else if(active&&!document.hidden)frame=requestAnimationFrame(animate);
  }
  document.querySelectorAll('.sphere').forEach(mount);
  Optics.setSize();
  loadField();
  document.fonts.ready.then(()=>{fontReady=true;refresh();});
  new MutationObserver(lettering).observe(title,{childList:true,subtree:true});
  // The showcase updates the artboard, type, anchors and optics in one layout.
  const changes=new MutationObserver(()=>{layoutKey='';refresh();});
  for(const label of document.querySelectorAll('#wordmark > text')){
    changes.observe(label,{subtree:true,childList:true,characterData:true,attributeFilter:['x','y','font-size','font-family','letter-spacing']});
  }
  reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  refresh();sync();
  window.Water={prepare,paint,settle,refresh,layout,
    motion:play=>{if(active!==play){active=play;if(!play)settle();sync();}}};
})();
