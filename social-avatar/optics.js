// The video is the clock for both the original figure and its refracted
// images. On a context loss the native element and SVG patches take over.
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
  // Scratch canvas for older WebKit and the native fallback.
  const plane=document.createElement('canvas');
  const paint=plane.getContext('2d');
  let portrait=false;
  // One draw retains the original HTML video as the only decoder & clock.
  // All four lenses use exactly the frame shown outside them. The garment,
  // shadows, typography and highlights remain their independent DOM layers.
  const container=document.getElementById('spheres');
  const surface=document.createElement('canvas');
  surface.className='lens-display';surface.hidden=true;
  surface.setAttribute('aria-hidden','true');
  const ua=navigator.userAgent;
  const webkit=/AppleWebKit/.test(ua)&&(!/Chrome|Chromium|Edg\//.test(ua)||Delivery.touchApple);
  const hevc=/Macintosh|Mac OS X|iPhone|iPad|iPod/.test(ua)&&!/Firefox\//.test(ua);
  let lens=null,shown=null,reason='preparing',revision=0,serial=0,draws=0,uploads=0;
  const hidden=new Set(),echoes=new WeakMap();
  let foreground=false;
  function trail(film,dir,animation,mode,width){
    if(!lens||!film?.requestVideoFrameCallback||film.readyState<2)return false;
    const exit=mode==='exit',end=exit?254:mode==='intro'?512.5:465.5;
    echoes.set(film,{animation,dir,end,exit,width,delay:animation.effect.getTiming().delay});
    return true;
  }
  function leave(){
    if(!shown)return;
    for(const el of hidden)el.style.removeProperty('opacity');hidden.clear();
    shown=null;surface.hidden=true;container.classList.remove('one-frame');
  }
  function projection(field){
    const gl=surface.getContext('webgl2',{antialias:false,premultipliedAlpha:true,alpha:true,depth:false,
      stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
    if(!gl)throw Error('unavailable');
    const program=gl.createProgram();
    for(const [type,text] of [[gl.VERTEX_SHADER,`#version 300 es
precision highp float;
uniform vec4 view, layer;
uniform vec3 rose;
uniform vec2 center[4];
out vec2 plane, rel;
flat out int face;
void main(){
  vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);
  face=gl_InstanceID;
  rel=(p-.5)*140.;
  plane=face==0?layer.xy+p*layer.zw:center[clamp(face-1,0,3)]+rel;
  if(face==0&&rose.y>0.)plane.x+=4.*rose.x*(rose.x>0.?p.x:1.-p.x);
  gl_Position=vec4((plane-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`],[gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
uniform vec4 layer;
uniform bool convert709;
uniform vec3 rose;
uniform sampler2D picture, field;
in vec2 plane,rel;
flat in int face;
out vec4 result;
vec4 paint(vec2 p){
  vec2 uv=(p-layer.xy)/layer.zw;
  if(any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.))))return vec4(0.);
  return texture(picture,uv);
}
vec4 correct(vec4 c){
  if(!convert709||c.a<.001)return c;
  // Match the video layer's display transfer on Apple, in straight RGB.
  vec3 raw=clamp(c.rgb/c.a,0.,1.);
  vec3 hi=1.055*pow(raw,vec3(1.96/2.4))-.055;
  vec3 lo=12.92*pow(raw,vec3(1.96));
  return vec4(mix(lo,hi,step(vec3(.0528),raw))*c.a,c.a);
}
void main(){
  if(face==0){
    vec4 c=correct(paint(plane));
    if(rose.y>0.&&c.a<.998){
      vec2 d=vec2(rose.x,0.);
      float a=1.-(1.-rose.y*paint(plane-d).a)*(1.-.48*rose.y*paint(plane-2.*d).a)*
                 (1.-.31*rose.y*paint(plane-3.*d).a)*(1.-.14*rose.y*paint(plane-4.*d).a);
      c+=vec4(.95686,.71373,.98431,1.)*a*(1.-c.a);
    }
    result=c*rose.z;return;
  }
  float radius=length(rel)/70.;
  if(radius>1.)discard;
  vec2 d=(texture(field,rel/280.+.5).rg-.5)*96.;
  vec4 world=paint(plane+d)*.83;
  if(radius>.80){
    // Specular return from an aperture twice the size, softened and saturated.
    vec2 o=plane+rel;
    vec2 a=vec2(2.7,0.), b=a.yx;
    vec4 rim=.25*paint(o)+.125*(paint(o+a)+paint(o-a)+paint(o+b)+paint(o-b))+
              .0625*(paint(o+a+b)+paint(o-a-b)+paint(o-a+b)+paint(o+a-b));
    float l=dot(rim.rgb,vec3(.2126,.7152,.0722));
    rim.rgb=clamp(mix(vec3(l),rim.rgb,1.32),vec3(0.),vec3(rim.a));
    float m=radius<.86?mix(0.,.13333,(radius-.80)/.06):radius<.91?mix(.13333,.66667,(radius-.86)/.05):
            radius<.95?mix(.66667,1.,(radius-.91)/.04):max(0.,(1.-radius)/.05);
    rim*=.56*m;
    world=rim+(1.-rim.a)*world;
  }
  result=world;
}
`]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,text);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.disable(gl.DITHER);gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    const loc=id=>gl.getUniformLocation(program,id);
    const [view,layer,center,transfer]=['view','layer','center[0]','convert709'].map(loc);
    const coords=new Float32Array(8);
    function texture(id,index){
      const tex=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(loc(id),index);
      for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR);
      for(const f of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,f,gl.CLAMP_TO_EDGE);
    }
    texture('field',1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,field);
    gl.uniform1i(loc('picture'),0);gl.activeTexture(gl.TEXTURE0);
    const videoFrame=webkit&&typeof VideoFrame==='function';
    gl.uniform1i(transfer,hevc&&(!webkit||videoFrame)?1:0);
    if(!surface.isConnected)container.prepend(surface);
    const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    let epoch=-1;
    function size(){
      const r=stage.getBoundingClientRect(),u=r.width/1920;
      if(!u||!innerWidth||!innerHeight||limit<128)return false;
      // Native pixels through 4K. On larger panels sample to the finest
      // source density. Never change the grid in response to frame rate.
      const area=innerWidth*innerHeight;
      const scale=Math.min(devicePixelRatio,Math.max(Math.sqrt(8850000/area),2.12/u),
        Math.sqrt(15400000/area),(limit-64)/Math.max(innerWidth,innerHeight));
      const d=u*scale;
      const x=Math.floor(-r.left*scale),y=Math.floor(-r.top*scale);
      const w=Math.ceil(innerWidth*scale)+1,h=Math.ceil(innerHeight*scale)+1;
      front=null;
      // A change of window size never changes the source, media time or pose.
      // Round only allocation, keeping the physical sampling grid at 1:1.
      const sw=64*Math.ceil(w/64),sh=64*Math.ceil(h/64);
      surface.style.cssText='left:'+x/d/19.2+'%;top:'+y/d/10.8+'%;width:'+sw/d/19.2+'%;height:'+sh/d/10.8+'%';
      if(surface.width!==sw)surface.width=sw;
      if(surface.height!==sh)surface.height=sh;
      gl.viewport(0,0,sw,sh);gl.uniform4f(view,x/d,y/d,sw/d,sh/d);
      return true;
    }
    function backs(){
      for(const {bead:b} of entries){
        if(!b.bed){
          const bed=b.bed=document.createElement('span');
          bed.setAttribute('aria-hidden','true');bed.className='lens-paper';
          surface.before(bed);
          bed.append(b.sphere.querySelector('.refraction'));
          if(b.surface)bed.append(b.surface);
        }
        b.bed.style.transform=b.sphere.style.transform;
        b.bed.style.left=b.sphere.style.left;
        b.bed.style.top=b.sphere.style.top;
      }
    }
    function upload(data){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,data);
      uploads++;
    }
    // Keep two resident textures. The frozen outgoing pose and the next
    // actor can share a display refresh without ever re-uploading the former.
    const slots=new WeakMap();
    let successful=false,front=false;
    function textureFor(box){
      const {el,w,h,key}=box;
      let slot=slots.get(el);
      if(!slot){
        slot={tex:gl.createTexture(),stamp:-1};
        gl.bindTexture(gl.TEXTURE_2D,slot.tex);
        for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR);
        for(const f of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,f,gl.CLAMP_TO_EDGE);
        slots.set(el,slot);
      }else gl.bindTexture(gl.TEXTURE_2D,slot.tex);
      if(slot.stamp===serial&&slot.key===key)return;
      if(!box.z&&slot.key===key&&hidden.has(el))return;
      if(videoFrame){
        const f=new VideoFrame(el);
        try{upload(f);}finally{f.close();}
      }else if(webkit){
        if(plane.width!==w||plane.height!==h){plane.width=w;plane.height=h;}
        paint.clearRect(0,0,w,h);paint.drawImage(el,0,0);upload(plane);
      }else upload(el);
      slot.stamp=serial;slot.key=key;
    }
    const trace=loc('rose');
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return function draw(list){
      if(revision!==epoch){
        if(!size())return false;
        backs();epoch=revision;
      }
      if(!foreground){
        for(let i=0;i<entries.length;i++){
          const b=entries[i].bead;
          coords[2*i]=b.px??b.x;coords[2*i+1]=b.py??b.y;
        }
        gl.uniform2fv(center,coords);
      }
      if(list.some(b=>Math.max(b.w,b.h)>limit))return false;
      gl.clear(gl.COLOR_BUFFER_BIT);
      if(list.length>1)gl.enable(gl.BLEND);
      for(const box of list){
        textureFor(box);
        gl.uniform4f(layer,box.x,box.y,box.width,box.height);
        const echo=echoes.get(box.el);
        let dist=0,gain=0;
        if(echo){
          const {animation,delay,end,dir,exit,width}=echo;
          const t=(animation.currentTime||0)-delay;
          if(t>=end||animation.playState==='idle'||animation.playState==='finished')echoes.delete(box.el);
          else if(t>=0){
            const u=t/end;
            const step=exit?53*(1-(1-u)**1.74):57*(1-u)**1.24;
            dist=dir*step*box.width/width;
            gain=exit?Math.min(1,t/60):Math.min(1,(end-t)/106);
          }
        }
        gl.uniform3f(trace,dist,gain,box.alpha);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,foreground?1:5);
      }
      if(list.length>1)gl.disable(gl.BLEND);
      if(!successful){
        if(gl.getError()!==gl.NO_ERROR)throw Error('texture');
        successful=true;
      }
      for(const el of hidden)if(!list.some(box=>box.el===el)){
        el.style.removeProperty('opacity');hidden.delete(el);
      }
      for(const box of list)if(!hidden.has(box.el)){
        hidden.add(box.el);box.el.style.opacity='0';
      }
      if(front!==foreground){
        front=foreground;
        surface.style.zIndex=front?'1':'';
      }
      if(!shown){
        surface.hidden=false;
        container.classList.add('one-frame');
      }
      shown=list.at(-1).el;
      draws++;
      return true;
    };
  }

  const copyPath=/Chrome\//.test(ua)&&!Delivery.touchApple&&Delivery.oneTake;
  if(!copyPath&&Delivery.oneTake&&window.WebGL2RenderingContext){
    const img=new Image();
    function connect(){
      if(!img.naturalWidth||lens)return;
      try{lens=projection(img);reason='ready';invalidate();}
      catch(e){reason=e.message;}
    }
    surface.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      leave();lens=null;reason='context';invalidate();
    });
    surface.addEventListener('webglcontextrestored',connect);
    img.onload=connect;
    img.src=fieldURL;
  }
  function tryLens(list){
    if(lens&&list.length&&(foreground||list.length===1)&&list.every(b=>
      b.el.videoWidth&&b.el.readyState>=2&&!b.el.seeking&&b.el.requestVideoFrameCallback)){
      try{if(lens(list))return true;}catch(e){reason=e.message;lens=null;}
    }
    leave();return false;
  }
  // Each row describes a conservative horizontal extent of the actor's
  // visible pixels. The bounds include adjacent frames, and are sampled in
  // the actual layer's coordinates so portrait and landscape share them.
  const coverage=new Map(Object.entries(window.LensCoverage||{}).map(([key,b64])=>[key,atob(b64)]));
  // The outer rim samples to radius 140, the central refraction to 92.
  // Skip empty glass without suppressing a hand approaching the edge.
  function intersects(layer,x,y,radius=148){
    const rows=coverage.get(layer.key);
    if(!rows||!layer.el.videoWidth||layer.el.seeking||!Delivery.oneTake)return true;
    const start=Math.max(0,Math.min(39,Math.floor(layer.el.currentTime*8)))*64;
    const [u,v,w,h]=layer.el.viewport||[0,0,1,1];
    const sx=layer.width/w/96,sy=layer.height/h/32;
    x-=layer.x-u*96*sx;y-=layer.y-v*32*sy;
    const top=Math.max(0,Math.floor((y-radius)/sy));
    const bottom=Math.min(31,Math.floor((y+radius)/sy));
    for(let i=top;i<=bottom;i++){
      const a=rows.charCodeAt(start+i*2);
      if(a===255)continue;
      const b=rows.charCodeAt(start+i*2+1);
      if(a*sx<=x+radius&&(b+1)*sx>=x-radius)return true;
    }
    return false;
  }
  let fallbackEdge=280;
  let stale=true,step=0,last=-1,density=1,steady=null,transitionUntil=0;
  function moving(ms=0){
    transitionUntil=performance.now()+ms;
    invalidate();
  }
  function equip(bead){
    const area=bead.sphere.querySelector('.orb');
    const patch=document.createElement('canvas'),reflection=document.createElement('canvas');
    patch.className='world';reflection.className='environment';
    area.querySelector('.finish').before(patch,reflection);
    const image=patch.getContext('2d'),rim=reflection.getContext('2d');
    entries.push({bead,patch,reflection,image,rim,visible:false});
  }
  function setSize(){
    revision++;
    portrait=getComputedStyle(stage).getPropertyValue('--portrait').trim()==='1';
    density=Math.min(1.5,Math.max(.85,stage.getBoundingClientRect().width*devicePixelRatio/1920));
    // Avoid reallocating all eight surfaces at each single-pixel resize.
    // Round up, keeping at least the requested device resolution.
    const edge=Math.min(420,Math.ceil(span*density/8)*8);
    if(!lens)sizePatches(edge);
    // The fallback is allocated the first time an actual lens needs it.
    fallbackEdge=edge;
    resizeSurface();
  }
  function sizePatches(edge){
    for(const {patch,reflection} of entries){
      if(patch.width===edge&&reflection.width===edge/2)continue;
      patch.width=patch.height=edge;
      reflection.width=reflection.height=edge/2;
    }
  }
  function resizeSurface(){
    // Reuse the resident texture on a resize. Re-uploading the movie for
    // every new window width is wasteful, especially for paused playback.
    stale=true;steady=null;
    if((shown||lastEl)&&!document.hidden&&!stage.inert){
      stale=false;render();
    }else if(!step)step=requestAnimationFrame(tick);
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
    if(layer.plane){
      target=layer.plane.direct?strip:plane;
      fromX-=layer.plane.x;fromY-=layer.plane.y;
    }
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
    if(clear&&target===el&&el.videoWidth){
      rim.globalAlpha=1;
      rim.drawImage(patch,0,0,reflection.width,reflection.height);
    }else rim.drawImage(target,fromX,fromY,w,h,left*ratio,top*ratio,width*ratio,height*ratio);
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
    foreground=getComputedStyle(people).zIndex==='4';
    if(foreground&&!lens)return [];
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
  function capture(layer,mask){
    const {el}=layer;
    layer.plane=null;
    if(!mask||!el.videoWidth||layer.record)return;
    // A single desktop patch is cheaper to pull directly. The phone's
    // HEVC decoder benefits from a shared CPU surface even for one hit.
    if(!portrait&&!(mask&(mask-1)))return;
    const sx=layer.w/layer.width,sy=layer.h/layer.height;
    let x=layer.w,y=layer.h,right=0,bottom=0;
    for(let i=0;i<entries.length;i++){
      if(!(mask&(1<<i)))continue;
      const {bead}=entries[i];
      const cx=(bead.px??bead.x)-layer.x,cy=(bead.py??bead.y)-layer.y;
      x=Math.min(x,Math.floor((cx-142)*sx));y=Math.min(y,Math.floor((cy-142)*sy));
      right=Math.max(right,Math.ceil((cx+142)*sx));bottom=Math.max(bottom,Math.ceil((cy+142)*sy));
    }
    // Copy at integer source coordinates. There is no intermediate resize
    // and the visible movie itself never passes through this surface.
    const w=right-x,h=bottom-y;
    if(!w||!h||w*h>2100000||w>2048||h>2048)return;
    if(plane.width<w||plane.height<h){
      plane.width=Math.max(plane.width,Math.ceil(w/128)*128);
      plane.height=Math.max(plane.height,Math.ceil(h/128)*128);
    }
    paint.clearRect(0,0,w,h);
    paint.drawImage(el,x,y,w,h,0,0,w,h);
    layer.plane={x,y};
  }
  // The cropped movie and the four extracts are committed on the same refresh.
  const strip=document.createElement('canvas');
  strip.className='live-strip';strip.hidden=true;
  strip.setAttribute('aria-hidden','true');
  const ctx=copyPath?strip.getContext('2d',{alpha:true}):null;
  if(ctx&&hevc){
    // Map Apple's decoded HEVC levels to the native video layer in sRGB.
    // Applying this only to the outer surface keeps the lens tint intact.
    const values=Array.from({length:129},(_,i)=>{
      const linear=(i/128)**1.96;
      return (linear<.0031308?12.92*linear:1.055*linear**(1/2.4)-.055).toFixed(6);
    }).join(' ');
    defs.insertAdjacentHTML('beforeend',
      '<filter id="film-tone" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">'+
      '<feComponentTransfer>'+['R','G','B'].map(c=>'<feFunc'+c+' type="table" tableValues="'+values+'"/>').join('')+
      '</feComponentTransfer></filter>');
  }
  if(ctx){
    stage.insertBefore(strip,container);
    Object.assign(strip.style,{position:'absolute',pointerEvents:'none',zIndex:2,transform:'translateZ(0)'});
    if(hevc)strip.style.filter='url(#film-tone)';
    strip.addEventListener('contextlost',()=>{release();invalidate()});
    strip.addEventListener('contextrestored',invalidate);
  }
  let lastEl=null,lastKey=null,lastDraw=-1,lastBox=null;
  function release(){
    if(!lastEl)return;
    strip.hidden=true;
    lastEl.style.removeProperty('opacity');
    lastEl=lastBox=null;
  }
  function mirror(list){
    if(!ctx||ctx.isContextLost?.()||list.length!==1||!list[0].z||list[0].alpha<1||foreground)return release();
    const b=list[0],f=b.el;
    if(!(f.videoWidth&&f.readyState>=2&&!f.seeking&&f.requestVideoFrameCallback))return release();
    if(f!==lastEl||lastKey!==b.key){
      release();
      const {w,h}=b;
      if(strip.width!==w)strip.width=w;
      if(strip.height!==h)strip.height=h;
      lastEl=f;lastKey=b.key;lastDraw=-1;
    }
    // Never move a live canvas in and out of the animated parents.
    // Reuse the same rectangle already measured for the four patches.
    if(b!==lastBox){
      lastBox=b;
      Object.assign(strip.style,{left:b.x/19.2+'%',top:b.y/10.8+'%',
        width:b.width/19.2+'%',height:b.height/10.8+'%'});
    }
    if(lastDraw!==serial){
      try{
        ctx.globalCompositeOperation='copy';
        ctx.drawImage(f,0,0);
      }catch{return release()}
      lastDraw=serial;draws++;uploads++;
    }
    if(strip.hidden){
      strip.hidden=false;
      f.style.opacity='0';
    }
    b.plane={x:0,y:0,direct:true};
  }

  function render(){
    if(!entries.length||document.hidden)return;
    const list=layers();
    if(tryLens(list))return;
    if(copyPath)mirror(list);
    if(foreground)list.length=0;
    let painted=0;
    for(const layer of list){
      if(layer.z)prepare(layer.key,layer.el.currentTime||0,layer.profile);
      let mask=0;
      for(let i=0;i<entries.length;i++){
        const {bead}=entries[i];
        const x=bead.px??bead.x,y=bead.py??bead.y;
        if(x+140<=layer.x||x-140>=layer.x+layer.width||y+140<=layer.y||y-140>=layer.y+layer.height)continue;
        if(intersects(layer,x,y))mask|=1<<i;
      }
      if(mask&&entries[0].patch.width!==fallbackEdge)sizePatches(fallbackEdge);
      if(!layer.plane?.direct||layer.el!==lastEl)capture(layer,mask);
      for(let i=0;i<entries.length;i++){
        const bit=1<<i;
        if(!(mask&bit))continue;
        const entry=entries[i],{bead}=entry;
        if(sample(entry,layer,bead.px??bead.x,bead.py??bead.y,!(painted&bit)))painted|=bit;
      }
    }
    for(let i=0;i<entries.length;i++)expose(entries[i],!!(painted&(1<<i)));
  }
  // While a look is moving through the frame use screen time. In the
  // settled pose follow decoded frames directly, including variable PTS.
  // The water's own floating motion stays on the display clock.
  // With a 30 Hz display clock, Chromium can coalesce notifications for
  // two consecutive source frames. The decoder still has those pictures.
  // Use the existing playback clock to check their PTS while that lasts;
  // never rescale a surface or change the speed of the movie.
  let previousTick=0,slowTicks=0,sampling=false,observed=null,pts=null;
  let canRead=copyPath&&typeof VideoFrame==='function';
  function follow(movie,ts){
    if(!canRead)return;
    const gap=ts-previousTick;
    previousTick=ts;
    if(gap>100||gap<=0)slowTicks=0;
    else slowTicks=Math.max(0,Math.min(8,slowTicks+(gap>23?1:-1)));
    sampling=sampling?slowTicks>0:slowTicks>=5;
    if(!sampling||movie!==lastEl||!steady||step||ts<transitionUntil||
        movie.seeking||movie.readyState<2||ctx.isContextLost?.()){
      observed=null;return;
    }
    let frame,next;
    try{
      frame=new VideoFrame(movie);
      next=frame.timestamp;
    }catch{
      canRead=sampling=false;observed=null;
      invalidate();return;
    }finally{frame?.close()}
    if(observed===movie&&pts===next)return;
    observed=movie;pts=next;
    serial++;stale=false;render();
  }
  let watched=null,callback=0;
  function unwatch(){
    if(watched)watched.cancelVideoFrameCallback?.(callback);
    watched=null;
  }
  function watch(movie){
    if(!movie||movie.paused||!movie.requestVideoFrameCallback){unwatch();return;}
    if(watched===movie)return;
    unwatch();watched=movie;
    callback=movie.requestVideoFrameCallback(now=>{
      if(watched!==movie)return;
      watched=null;
      if(sampling&&movie===observed&&lastEl===movie&&steady&&now>=transitionUntil){
        watch(movie);return;
      }
      serial++;stale=true;
      if(!step)step=requestAnimationFrame(tick);
    });
  }
  function tick(ts){
    step=0;
    if(document.hidden||stage.inert){unwatch();return;}
    const movie=people.querySelector('.current .source video');
    const moving=ts<transitionUntil,manual=movie&&!movie.paused&&!movie.requestVideoFrameCallback;
    if(stale||moving||!steady||manual&&ts-last>=16){
      stale=false;last=ts;render();
    }
    if((moving||manual)&&!step)step=requestAnimationFrame(tick);
    watch(movie);
  }
  function invalidate(){
    unwatch();observed=null;serial++;stale=true;steady=null;
    if(!step)step=requestAnimationFrame(tick);
  }

  for(const event of ['loadeddata','playing','pause','seeked','emptied','load']){
    people.addEventListener(event,e=>{
      if(e.target.closest?.('.actor.current'))invalidate();
    },true);
  }
  new MutationObserver(mutations=>{
    if(mutations.some(m=>m.target.closest('.actor.current')))invalidate();
  }).observe(people,{subtree:true,attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',invalidate);

  window.Optics={follow:canRead?follow:null,trail,inspect:()=>({reason:lastEl?'copy':reason,draws,uploads,ready:!!(shown||lastEl)}),equip,setSize,fieldURL,invalidate,prepare,moving};
})();
