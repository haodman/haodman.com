'use strict';
const $=q=>document.querySelector(q),stage=$('#stage'),root=$('#review'),current=$('#film'),touch=$('#touch'),sound=$('#sound'),portrait=$('#portrait'),retry=$('#retry');
const timeline=window.SAFrame,reduced=matchMedia('(prefers-reduced-motion: reduce)'),items=new Map();
const paths=Array.from(document.querySelectorAll('#type path')),halo=$('#halo');
const FPS=48,COUNT=timeline.N*2;
const apple=/AppleWebKit/.test(navigator.userAgent)&&(!/Chrome|Chromium|Edg\//.test(navigator.userAgent)||/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const codec=apple?'mov':'webm';
let seen=new Set(),last=-1,tint='',lens='',point,block=false,restore=false,started=false,hideTimer;
const n=x=>Math.round(x*1e5)/1e5;
const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const res=Math.min(640,Math.max(256,Math.ceil(Math.min(innerWidth,innerHeight*16/9)*Math.min(3,devicePixelRatio)*.14/64)*64));
const neutral=[120,120,120];
function reflect(obj,q){
 const first=items.get(q.prev)?.color||neutral,second=items.get(q.next)?.color||neutral;
 const key=first.map((x,i)=>Math.round(x+(second[i]-x)*q.colorMix)).join(',');
 if(obj.key===key)return;
 const c='rgba('+key+',';
 obj.tone.style.backgroundImage='radial-gradient(circle closest-side,'+[[0,.006],[43,.016],[63,.062],[82,.204],[90,.315],[94,.222],[100,.06]].map(([pct,k])=>c+k+') '+pct+'%').join(',')+')';
 obj.key=key;
}
for(const [id,config] of Object.entries(SAItems)){
 const shape=document.createElement('div'),ball=document.createElement('i'),image=new Image(),tone=document.createElement('b'),shine=document.createElement('u');
 shape.className='piece';shape.dataset.item=id;shape.hidden=true;shape.setAttribute('aria-hidden','true');
 image.alt='';image.draggable=false;image.decoding='async';image.fetchPriority=id.startsWith('ink-')?'high':'auto';
 const obj={shape,ball,image,tone,shine,config,color:neutral,warped:null};
 shape.append(ball,tone,image,shine);stage.insertBefore(shape,portrait);items.set(id,obj);
 image.onload=()=>{
   try{
     const {layer,col}=SAWater(image,make,res);
     obj.warped?.remove();obj.warped=layer;layer.style.cssText=image.style.cssText;shape.insertBefore(layer,shine);
     image.hidden=true;obj.color=col;shape.dataset.color=col.join(',');
   }catch{obj.warped?.remove();image.hidden=false;obj.warped=null;obj.color=neutral}
   shape.style.visibility='visible';
   if(last>=0&&seen.has(id))paint(last,true);
 };
 image.onerror=()=>{shape.style.visibility='hidden'};
 image.src=config.src;image.decode?.().catch(()=>{});
}
function paint(f,force=false){
 const frame=Math.min(COUNT-1,Math.max(0,Math.round(f)));
 if(frame===last&&!force)return;
 const s=timeline.sample(frame/2),lensKey=s.lens===0?'flat':s.kind+'-'+s.lens;
 if(lens!==lensKey||force){
   paths.forEach((p,i)=>p.setAttribute('d',SAType(i,s)));lens=lensKey;
 }
 if(tint!==s.tone[0]||force){
   tint=s.tone[0];paths[2].setAttribute('fill',tint);paths[3].setAttribute('fill',tint);
   const c=s.tone[1];
   halo.style.background='radial-gradient(ellipse closest-side,'+c+'ad 0%,'+c+'7a 25%,'+c+'47 46%,'+c+'18 70%,'+c+'05 87%,'+c+'00 100%)';
 }
 const active=new Set();
 for(const q of s.items){
   const obj=items.get(q.id);if(!obj||obj.config.visible===false)continue;
   const {shape,shine,image,config,warped}=obj;
   if(!seen.has(q.id)||force){
     shape.style.cssText='left:'+n(q.x/19.2)+'%;top:'+n(q.y/10.8)+'%;width:'+n(q.disc/19.2)+'%;visibility:'+(warped||image.complete&&image.naturalWidth?'visible':'hidden');
     for(const el of [image,warped])if(el){
       el.style.left=n(50+100*config.x/q.disc)+'%';el.style.top=n(50+100*config.y/q.disc)+'%';
       el.style.transform='translate(-50%,-50%) rotate('+n(q.rotation+config.angle)+'deg)';
     }
   }
   reflect(obj,q);shape.style.transform='translate(-50%,-50%) scale('+n(q.ball)+')';
   shine.style.transform='translate(-50%,-50%) rotate('+n(q.shine)+'deg)';
   for(const el of [image,warped])if(el){el.style.width=n(100*q.side*config.scale/q.disc/q.ball)+'%';el.style.opacity=q.opacity}
   shape.hidden=false;active.add(q.id);
 }
 for(const k of seen)if(!active.has(k))items.get(k).shape.hidden=true;
 seen=active;stage.dataset.frame=frame;stage.dataset.person=timeline.ORDER[s.index];last=frame;
}
function update(id,opts){
 const obj=items.get(id);if(!obj)throw new Error('Unknown item');
 if(opts.src&&opts.src!==obj.config.src){obj.image.src=opts.src;obj.image.decode?.().catch(()=>{})}
 Object.assign(obj.config,opts);paint(Math.max(0,last),true);
}
window.SALayers={paint,update};
function render(time,precise=false){
 if((current.seeking||current.readyState<2)&&!(precise&&time<.015&&started))return;
 paint(precise?Math.round(time*FPS):Math.floor(time*FPS+.024));
 if(!started){
   started=true;current.classList.add('ready');portrait.hidden=true;
   document.body.classList.add('ready');retry.hidden=true;
 }
}
function mouse(){clearTimeout(hideTimer);root.classList.remove('idle');hideTimer=setTimeout(()=>root.classList.add('idle'),1150)}
function ui(){
 const running=!current.paused;
 root.classList.toggle('playing',running);
 touch.setAttribute('aria-label',running?'暂停动画':'播放动画');
 const on=!current.muted;
 sound.setAttribute('aria-pressed',String(on));sound.setAttribute('aria-label',on?'静音':'开启声音');
}
function play(){
 if(current.error){retry.hidden=true;current.load()}
 current.play()?.catch(e=>{if(e.name==='AbortError')return;ui();if(e.name==='NotSupportedError')retry.hidden=false});
}
function pause(){restore=false;current.pause();ui()}
function togglePlay(){if(current.paused)play();else pause()}
function toggleSound(){
 current.muted=!current.muted;
 // Keep the native media clock and audio track together across seeks and loops.
 if(!current.muted&&(!started||!reduced.matches&&current.paused&&current.currentTime===0))play();
 ui()
}
function seek(frame){
 const at=((Math.round(frame)%COUNT)+COUNT)%COUNT;
 const jump=()=>{current.currentTime=(at+.10)/FPS};
 if(current.readyState)jump();else current.addEventListener('loadedmetadata',jump,{once:true});
}
function skip(dir){
 const now=timeline.sample(Math.max(0,last)/2),i=(now.index+dir+timeline.ORDER.length)%timeline.ORDER.length;
 seek(i?timeline.END[i-1]*2:0)
}
function full(){
 try{let p;if(document.fullscreenElement||document.webkitFullscreenElement)p=(document.exitFullscreen||document.webkitExitFullscreen)?.call(document);
 else p=(root.requestFullscreen||root.webkitRequestFullscreen)?.call(root);p?.catch(()=>{})}catch{}
}
current.addEventListener('loadeddata',()=>render(current.currentTime));
current.addEventListener('seeked',()=>render(current.currentTime));
current.addEventListener('play',ui);
current.addEventListener('playing',()=>{ui();mouse();retry.hidden=true;render(current.currentTime)});
current.addEventListener('pause',()=>{ui();render(current.currentTime)});
current.addEventListener('error',()=>{retry.hidden=false;ui()});
current.addEventListener('volumechange',ui);
if(current.requestVideoFrameCallback){
 const next=(now,meta)=>{current.requestVideoFrameCallback(next);if(!current.paused)render(meta.mediaTime,true)};
 current.requestVideoFrameCallback(next);
}else{
 const next=()=>{if(!current.paused)render(current.currentTime);requestAnimationFrame(next)};
 requestAnimationFrame(next);
}
sound.onclick=toggleSound;retry.onclick=play;
touch.onclick=e=>{if(block&&e.detail){block=false;return}togglePlay()};
touch.onpointerdown=e=>{if(e.isPrimary){point=[e.clientX,e.clientY];block=false;touch.setPointerCapture(e.pointerId)}};
touch.onpointercancel=()=>{point=null};
touch.onpointerup=e=>{
 if(!point||!e.isPrimary)return;const dx=e.clientX-point[0],dy=e.clientY-point[1];point=null;
 if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.5){block=true;skip(dx<0?1:-1)}
};
root.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')mouse()});
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,select,textarea'))return;
 const k=e.key.toLowerCase();if(k===' '&&e.target.closest('button'))return;
 if(k===' '||k==='k')togglePlay();else if(k==='m')toggleSound();
 else if(k==='arrowleft'||k==='arrowright')skip(k==='arrowleft'?-1:1);
 else if(k==='.'||k===','){pause();seek(last+(k==='.'?1:-1))}
 else if(k==='r')seek(0);else if(k==='f')full();else return;
 e.preventDefault();
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){restore=!current.paused;current.pause()}
 else if(restore){restore=false;play()}
});
reduced.addEventListener?.('change',()=>{if(reduced.matches)pause()});
paint(0);current.defaultMuted=true;current.muted=true;current.playsInline=true;
current.src='cast.'+codec;
if(!reduced.matches&&!window.SAEdit)play();else current.load();
ui();


