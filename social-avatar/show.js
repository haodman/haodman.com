(() => {
"use strict";
const $=id=>document.getElementById(id);
const {body}=document;
const reduce=matchMedia('(prefers-reduced-motion:reduce)'),touch=matchMedia('(pointer:coarse)');
const params=new URLSearchParams(location.search);
const webkit=/AppleWebKit/.test(navigator.userAgent) && (!/Chrome|Chromium|Edg\//.test(navigator.userAgent) || /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const packed=window.SA_FILES;
const blobs={};
function file(id){
  if(!packed) return 'assets/'+id;
  if(blobs[id])return blobs[id];
  const pack=packed[id];
  if(!pack)throw Error('Asset '+id);
  if(!/\.(mov|webm)$/.test(id))return pack;
  const bytes=Uint8Array.from(atob(pack),x=>x.charCodeAt(0));
  return blobs[id]=URL.createObjectURL(new Blob([bytes],{type:id.endsWith('.mov')?'video/quicktime':'video/webm'}));
}
function layer(parent,tag,className){
 const el=document.createElement(tag);el.className=className;parent.append(el);return el;
}
function picture(parent,filename,cls=''){
 const im=layer(parent,'img',cls);im.alt='';im.draggable=false;
 im.addEventListener('error',()=>{if(!packed)setTimeout(()=>{im.src=file(filename)+'?r=1'},130)},{once:true});
 im.src=file(filename);return im;
}
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,p)=>a+(b-a)*p;
const smooth=t=>(t=clamp(t),t*t*(3-2*t));
const ramp=(t,a,b)=>smooth((t-a)/(b-a));
const tau=Math.PI*2;
const S=t=>Math.sin(t*Math.PI);
const ease=t=>{t=clamp(t);return t<.42?.5*Math.pow(t/.42,2.3):1-.5*Math.pow((1-t)/.58,3.18)};
const out=t=>1-Math.pow(1-clamp(t),3.2);
const wrap=(v,l=4)=>(v%l+l)%l;
const cast=[
 // Preserve the original layer centers and 3D angles in SA Web08 and Web11.
 ['mint','candy','#adebcf','Short waves',1,-4,1],
 ['navy','indigo','#accffe','The wave',-1.4,5.2,-1.8],
 ['girl','sky','#c2e7a2','Peace out',.7,-4.5,-1],
 ['boy','grid','#f0c5c5','Close up',-.8,4,1.5]
];
const firstView=/^(11|clean)$/.test(params.get('v')||location.hash.slice(1)||body.dataset.start)?11:8;
let view=firstView;
const STEP=5.20, HOLD=4.08, TRAVEL=STEP-HOLD, INTRO=.84;
const fields=$('field'),words=$('words'),social=$('social'),avatar=$('avatar'),signature=$('signature'),tag=$('tag'),star=$('star');
const tracks=[]; let active=null, lastActive=-1;
let time=reduce.matches?(view===11?2*STEP:0):-INTRO,playing=!reduce.matches,ready=false,frameRequest=0,lastTick=0;
let manual=null, quietTimer, down, reduceNow=reduce.matches, pendingChange=0;
function setT(n,t){if(n.style.transform!==t)n.style.transform=t}
function setO(n,num){const o=String(Math.round(clamp(num)*1000)/1000);if(n.style.opacity!==o)n.style.opacity=o}
const xyz=(x,y,z=0)=>'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,'+z.toFixed(2)+'px)';
const rot=a=>' rotate('+a.toFixed(2)+'deg)';
const sc=a=>' scale('+a.toFixed(5)+')';
function setup([id,background,tone,caption,rx,ry,rz],k){
 const card=layer($('scenes'),'div','card '+id);
 const paper=layer(card,'div','paper');
 picture(paper,background+'.webp');
 const light=layer($('light'),'div','lamp '+id);
 light.style.setProperty('--tone',tone);
 if(k>=2)picture(light,id+'-light.svg');
 const shine=layer(paper,'div','shine');
 const body=layer(card,'div','cutout');
 const poster=picture(body,id+'.webp','still');
 const video=layer(body,'video','motion');
 video.playsInline=true;video.defaultMuted=true;video.muted=true;video.autoplay=false;
 video.setAttribute('muted','');video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','');
 video.disablePictureInPicture=true;video.disableRemotePlayback=true;
 video.preload='auto';video.controls=false;video.poster=poster.src;
 const rack=layer($('closet'),'div','rack '+id);
 const pieces=[];
 for(const i of [0,1,2,3]){
   const item=layer(rack,'div','piece'),circle=layer(item,'div','disc');
   picture(circle,id+'-'+i+'.webp','item'+i);
   if(i===3)picture(circle,id+'-4.webp','item4');
   pieces.push(item);
 }
 const t={id,k,rx,ry,rz,tone,caption,video,light,poster,paper,body,card,rack,pieces,shine,seconds:k>1?6:97/24,started:false,waiting:false,failed:false,wasPlaying:false,seekAt:0,live:false};
 video.addEventListener('playing',()=>{if(active!==t||!playing||document.hidden){video.pause();return}if(!video.seeking)showVideo(t,true)});
 video.addEventListener('seeked',()=>{if(active===t&&t.started&&!t.failed)showVideo(t,true)});
 video.addEventListener('loadeddata',()=>{if(active===t&&playing&&!document.hidden)sync(t,phase().local,true)});
 video.addEventListener('error',()=>{t.failed=true;showVideo(t,false)});
 tracks.push(t);
}
function prepare(t){
 if(t.requested)return;
 t.requested=true;t.video.src=file(t.id+(webkit?'.mov':'.webm'));t.video.load();
}
function showVideo(t,on){
 if(t.live===on)return;
 t.body.classList.toggle('live',on);t.live=on;
}
function stopTrack(t){
 if(!t)return;
 t.video.pause();showVideo(t,false);t.started=false;t.wasPlaying=false;
 if(t.video.readyState>0&&t.video.currentTime>.03)t.video.currentTime=0;
}
function pauseVideos(){for(const t of tracks)t.video.pause()}
function sync(t,local,force=false){
 if(!playing||document.hidden||!ready||capture||local<0||local>=HOLD+.05||t.failed)return;
 const v=t.video;
 prepare(t);
 if(v.readyState<1||v.seeking)return;
 const length=Number.isFinite(v.duration)?v.duration:t.seconds;
 const rate=length/HOLD,position=clamp(local*rate,0,length-.043);
 if(local>HOLD-.05&&v.ended)return;
 const drift=position-v.currentTime;
 if(Math.abs(drift)>.16 && (force||!t.started||performance.now()-t.seekAt>540)){
    t.seekAt=performance.now();v.currentTime=position;
 }
 if(Math.abs(v.playbackRate-rate)>.002)v.playbackRate=rate;
 if(v.paused&&!v.ended&&!t.waiting){
    t.started=true;t.waiting=true;
    const attempt=v.play();
    if(attempt)attempt.then(()=>{t.waiting=false;if(active===t&&playing&&!v.seeking)showVideo(t,true)}).catch(e=>{
      t.waiting=false;
      if(e.name==='NotAllowedError'&&active===t){stopTrack(t);time=STEP*t.k;pause(true);showUI()}
    });else t.waiting=false;
 }
}
function phase(){
 if(manual)return {a:manual.a,b:wrap(manual.a+manual.dir),dir:manual.dir,raw:clamp(manual.elapsed/.82),local:HOLD+TRAVEL*clamp(manual.elapsed/.82),opening:0};
 if(time<0){const a=view===8?0:2;return {a,b:wrap(a+1),dir:1,raw:0,local:time,opening:clamp(-time/INTRO)}}
 const z=time%(STEP*4),a=Math.floor((z+1e-8)/STEP)%4,local=Math.max(0,z-a*STEP);
 return {a,b:wrap(a+1),dir:1,raw:clamp((local-HOLD)/TRAVEL),local,opening:0};
}
// A character on the deck has a steady planted position. Only the frame and camera move between looks.
function deck(t,d,wave,intro,close,sec,dir){
 const far=Math.abs(d),edge=Math.min(1,far),near=1-edge,outer=clamp(far-1);
 const enter=1-intro;
 const offset=960*d-outer*300*Math.sign(d);
 const lift=S(edge),rotation=16*d+near*t.ry-12*lift*Math.sign(d);
 const y=-26*lift+intro*24*(t.k===0?1:-1)+2.5*near*Math.sin(sec*tau*5/(STEP*4));
 const depth=-42*near-66*lift-outer*70-180*intro;
 const zturn=t.rz*near+lift*Math.sign(d)*3.7+intro*5.2;
 const scale=(1-.25*edge-.16*outer)*(1-.03*intro);
 const yTurn=rotation+intro*26+(close*.81*near)+near*.43*Math.sin(sec*tau*4/(STEP*4));
 const xTurn=t.rx*near+lift*4.8+intro*4;
 const dx=offset-1170*intro;
 setT(t.card,xyz(dx,y,depth)+' rotateX('+xTurn.toFixed(2)+'deg) rotateY('+yTurn.toFixed(2)+'deg)'+rot(zturn)+sc(scale));
 setO(t.card,(1-ramp(outer,.2,.75))*ramp(enter,.025,.43));
 t.card.style.zIndex=String(Math.round(100*near)+1);
 const drift=near*(.8*Math.sin(sec*tau*4/(STEP*4))+.6);
 setT(t.body,'translate(-50%,-50%)'+xyz(-Math.sign(d)*18*lift+drift+close*(t.id==='girl'?89:0)-128*intro,12*intro-3*lift)+sc(1+.025*lift));
 setO(t.shine,Math.max(lift,intro)*.4);
 setT(t.shine,xyz((.5-edge)*960*dir,0));
}
function clean(t,old,raw,intro,close,dir){
 const u=old?ramp(raw,.04,.67):out((raw-.19)/.81);
 const enter=old?1:0;
 const v=old?u:1-u;
 const dx=dir*(old?1256*v:-1224*v)-1216*intro;
 setT(t.card,xyz(dx,20*v-26*S(v)+22*intro)+rot((old?3:-3)*v*dir-2.5*intro)+sc(1-.1*v-.04*intro));
 setO(t.card,(old?1-ramp(raw,.43,.65):ramp(raw,.195,.344))*ramp(1-intro,0,.52));
 setT(t.body,'translate(-50%,-50%)'+xyz(t.id==='girl'?76*close:0,0));
 setO(t.light,old?1-ramp(raw,.16,.74):ramp(raw,.31,.82));
 setT(t.light,xyz(dx*.31,0)+sc(1+.18*close));
 t.card.style.zIndex=String(enter+1);
}

const sites={
 8:[[-403.9,172.1,-14],[-375.4,-264.88,-14],[383.6,281.1,14],[429.32,-246.68,16]],
 11:[[-343.9,172.1,-14],[-328.4,-274.9,-14],[373.6,281.1,14],[429.32,-246.68,16]]
};
const phases=[.17,1.03,3.4,2.27],delays=[.052,0,.126,.08];
// Keep the float quiet while the face and hand are near the lens.
function wardrobe(t,old,p,opening,near,sec,dir){
 t.pieces.forEach((el,i)=>{
  const [x,y,a]=sites[view][i],side=x>0?1:-1,delay=delays[i];
  const u=old?ramp(p,delay*.52,.252+delay*.52):out((p-.52-delay*.72)/(.473-delay*.72));
  const dis=old?u:1-u,entrance=1-out((1-opening-.22-delay)/(.78-delay));
  const away=clamp(dis+entrance);
  const drift=(sec*tau*(i<2?5:6)/(STEP*4)+phases[i]+.17*t.k);
  const reach=t.k===2&&side<0?(view===8?194:269):t.k===1?142:view===8?100:134;
  const bx=Math.sin(sec*tau*4/(STEP*4)+phases[i])*5+side*near*reach;
  const by=Math.sin(drift)*13+Math.sin(drift*2)*1.4;
  const xx=x+bx+dir*away*(old&&!entrance?133:-186);
  const yy=y+by-40*S(away)+away*(old&&!entrance?-38:50)+(y<0?-12:14)*near;
  const tilt=a+2.7*Math.sin(drift+.73)+side*away*17;
  setT(el,xyz(xx,yy)+rot(tilt)+sc((1-.13*near)*(1-.33*away)));
  setO(el,(1-ramp(away,.09,.88))*(1-near*.19));
 });
}
function letter(t,next,raw,opening,boost,sec,dir){
 const card=view===8;
 const pulse=Math.pow(S(raw),2);
 const rise=1-out((1-opening-.04)/.91);
 const settle=sec<0?ramp(sec,-.69,0):1;
 const spread=card?(149+boost*(t.k===2?106:60)):boost*(t.k===2?209:182);
 const expand=pulse*(card?21:42)+(card?spread*settle:spread);
 const z=card?1000/1074:1;
 setT(words,sc(z-.052*pulse-.04*rise));
 setT(social,xyz(-expand-(t.k===2?boost*57:0)+116*rise,6*pulse+20*rise)+sc(1-.045*boost));
 setT(avatar,xyz(expand+18*card-116*rise,-6*pulse+20*rise)+sc(1-.045*boost));
 const crossing=ramp(raw,.015,.254)*(1-ramp(raw,.58,.94));
 setO(words,(1-rise)*(1-(card?.86:.975)*crossing));
 const change=raw<.46?ramp(raw,.02,.46):1-out((raw-.46)/.54);
 const coming=1-out((1-opening-.27)/.73);
 const angle=raw<.46?-73*change:72*change;
 setT(signature,xyz((card?2:4)*pulse+boost*(card?72:211)+32*coming+(card?96:0),(raw<.46?-1:1)*change*35+34*coming+boost*10));
 setT(tag,'rotateX('+(angle+coming*68).toFixed(3)+'deg)'+sc(1-.04*boost));
 setT(star,rot(180*ramp(raw,.1,.97)*dir+coming*103+Math.sin(sec*tau*8/(STEP*4))*4+boost*26));
 tag.style.color=(raw<.46?t:next).tone;
 setO(signature,(1-ramp(change,.2,.95))*(1-coming)*(1-crossing));
}
let capture=false;
function render(){
 const {a,b,local,dir,raw,opening}=phase();
 const t=tracks[a],next=tracks[b];
 const p=ease(raw);
 const intro=1-out(1-opening);
 const pos=clamp(local/HOLD);
 const sec=(reduceNow&&!playing?0:time);
 let close=0;
 if(t.k===1)close=.48*ramp(pos,.125,.33)*(1-ramp(pos,.68,.92));
 if(t.k===2)close=ramp(pos,.305,.448)*(1-ramp(pos,.68,.818));
 if(t.k===3)close=ramp(pos,.175,.32)*(1-ramp(pos,.676,.834));
 if(active!==t){
   stopTrack(active);active=t;
   if(!reduceNow||playing)prepare(t);
 }
 if(!capture&&playing&&local>.13)prepare(next);
 tracks.forEach((item,k)=>{
   // Ring distance from the active, perspective-adjusted card. The far card crosses the seam offscreen.
   const d=wrap(a+dir*p-k+2)-2;
   const useful=view===8?Math.abs(d)<1.78:k===a||(k===b&&raw>0);
   item.card.hidden=!useful;
   item.light.hidden=!(view===11&&useful);
   if(useful){
     if(view===8)deck(item,d,raw,intro,k===a?close:0,sec,dir);
     else clean(item,k===a,raw,intro,k===a?close:0,dir);
   }
   item.rack.hidden=k!==a&&(k!==b||raw===0);
   if(!item.rack.hidden)wardrobe(item,k===a,raw,opening,k===a?close:0,sec,dir);
 });
 letter(t,next,raw,opening,close,sec,dir);
 if(local>=0&&local<HOLD+.05)sync(t,local);
 if(lastActive!==a){fields.dataset.active=t.id;lastActive=a;}
}
function tick(ts){
 frameRequest=0;
 if(!ready||document.hidden||capture||(!playing&&!manual))return;
 const dt=lastTick?clamp((ts-lastTick)/1000,0,.105):0;lastTick=ts;
 if(manual){
   manual.elapsed+=dt;
   if(manual.elapsed>=.82){
     const end=wrap(manual.a+manual.dir);
     manual=null;time=end*STEP;
     if(pendingChange!==0){const direction=Math.sign(pendingChange);pendingChange-=direction;startStep(direction)}
   }
 } else if(playing){
   const prev=time;time+=dt;
   if(prev<0&&time>=0)time=(view===8?0:2*STEP);
   if(time>=4*STEP)time-=4*STEP;
 }
 render();schedule();
}
function schedule(){if(!frameRequest&&ready&&!document.hidden&&!capture&&(playing||manual))frameRequest=requestAnimationFrame(tick)}
function updateToggles(){
 body.classList.toggle('paused',!playing);
 $('play').setAttribute('aria-label',playing?'暂停':'播放');
 $('card').setAttribute('aria-pressed',view===8);
 $('clean').setAttribute('aria-pressed',view===11);
 fields.dataset.view=String(view);
}
function pause(off){
 playing=!off;lastTick=0;
 if(!playing){pauseVideos();if(manual){const st=phase();time=STEP*(st.raw<.44?st.a:st.b);manual=null;pendingChange=0;render()}}
 else {reduceNow=false;render();schedule()}
 updateToggles();
}
function setView(newView,reset=true){
 const prev=phase();
 view=newView;manual=null;pendingChange=0;lastTick=0;
 stopTrack(active);active=null;
 time=reset?(playing&&!reduceNow?-INTRO:(view===8?0:STEP*2)):prev.a*STEP;
 updateToggles();render();schedule();
 $('status').textContent=view===8?'08，透视卡片':'11，纯白背景';
 if(!capture&&location.protocol!=='file:')try{history.replaceState(null,'',location.pathname+location.search+(view===8?'#08':'#11'))}catch{}
}
function startStep(dir){
 const current=phase();let idx=current.raw>.43?current.b:current.a;
 if(reduceNow||!playing){time=STEP*wrap(idx+dir);manual=null;render();return}
 if(current.opening>0)time=STEP*idx;
 if(active&&active.video.readyState>1)active.video.playbackRate=1;
 manual={a:idx,dir,elapsed:0};prepare(tracks[wrap(idx+dir)]);
 lastTick=0;schedule();
}
function step(dir){
 if(manual){pendingChange=clamp(pendingChange+dir,-3,3);return}
 startStep(dir);
}
function size(){
 const w=$('show').clientWidth,h=$('show').clientHeight;
 fields.style.setProperty('--s',Math.min(w/1920,h/1080));
}
function showUI(){
 body.classList.add('show-ui');
 window.clearTimeout(quietTimer);
 if(playing)quietTimer=setTimeout(()=>body.classList.remove('show-ui'),touch.matches?(innerHeight-innerWidth*9/16>=150?4350:2750):1900);
}
function hideUI(){
 body.classList.remove('show-ui');document.activeElement?.blur?.();clearTimeout(quietTimer)
}
const fsHost=document.documentElement;
const full=()=>document.fullscreenElement||document.webkitFullscreenElement;
function checkFull(){
 body.classList.toggle('full',!!full());
 $('expand').setAttribute('aria-label',full()?'退出全屏':'全屏');size()
}
async function fullscreen(){
 try{
   if(full())await(document.exitFullscreen?document.exitFullscreen():document.webkitExitFullscreen());
   else await(fsHost.requestFullscreen?fsHost.requestFullscreen({navigationUI:'hide'}):fsHost.webkitRequestFullscreen());
   hideUI();
 }catch{showUI()}
}
const handlers={card:()=>setView(8),clean:()=>setView(11),play:()=>pause(playing),back:()=>step(-1),next:()=>step(1),expand:fullscreen};
for(const [id,fn] of Object.entries(handlers))$(id).addEventListener('click',ev=>{
  ev.stopPropagation();if(ev.detail)ev.currentTarget.blur();fn();if(id!=='expand')showUI();
});
$('expand').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
['fullscreenchange','webkitfullscreenchange'].forEach(evt=>document.addEventListener(evt,checkFull));
window.addEventListener('keydown',ev=>{
 if(ev.metaKey||ev.altKey||ev.ctrlKey||ev.isComposing||ev.repeat)return;
 if(ev.target.tagName==='BUTTON'&&[' ','Enter'].includes(ev.key))return;
 const action={'1':handlers.card,'2':handlers.clean,' ':handlers.play,ArrowLeft:handlers.back,ArrowRight:handlers.next,f:fullscreen,F:fullscreen,Escape:hideUI,Home:()=>setView(view),r:()=>setView(view),R:()=>setView(view)}[ev.key];
 if(!action)return;
 ev.preventDefault();action();if(ev.key===' ')showUI();else hideUI();
});
$('show').addEventListener('pointermove',ev=>{if(ev.pointerType==='mouse')showUI()});
$('show').addEventListener('pointerdown',ev=>{
 if(ev.target.closest('button,#transport')){clearTimeout(quietTimer);return}
 if(!ev.isPrimary)return;
 down={x:ev.clientX,y:ev.clientY};ev.currentTarget.setPointerCapture?.(ev.pointerId);
});
$('show').addEventListener('pointerup',ev=>{
 if(!down||!ev.isPrimary)return;
 const x=ev.clientX-down.x,y=ev.clientY-down.y;down=null;
 if(Math.abs(x)>36&&Math.abs(x)>Math.abs(y)*1.4){step(x<0?-1:1);hideUI();return}
 if(Math.abs(x)+Math.abs(y)<16)body.classList.contains('show-ui')?hideUI():showUI();
});
$('show').addEventListener('pointercancel',()=>{down=null;if(playing&&body.classList.contains('show-ui'))showUI()});
$('show').addEventListener('dblclick',event=>{if(event.pointerType!=='touch'&&event.target===$('show')&& !$('expand').hidden)fullscreen()});
window.addEventListener('hashchange',()=>setView(location.hash==='#11'?11:8));
window.addEventListener('resize',size);window.visualViewport?.addEventListener('resize',size);
document.addEventListener('visibilitychange',()=>{
 lastTick=0;
 if(document.hidden){pauseVideos();cancelAnimationFrame(frameRequest);frameRequest=0}
 else{size();if(ready){render();schedule()}}
});
reduce.addEventListener('change',ev=>{
 reduceNow=ev.matches;
 if(reduceNow){const {a}=phase();time=a*STEP;pause(true);stopTrack(active);render();showUI()}
});
cast.forEach(setup);size();updateToggles();
if(!reduce.matches)prepare(tracks[view===8?0:2]);
const boot=async()=>{
 const loading=[document.fonts.load('400 160px Instrument'),document.fonts.load('italic 120px Editorial'),...Array.from(fields.querySelectorAll('img'),im=>im.decode())];
 await Promise.race([Promise.allSettled(loading),new Promise(r=>setTimeout(r,2500))]);
 ready=true;render();body.classList.add('ready');schedule();
 if(reduce.matches||touch.matches&&innerHeight>innerWidth*.72)showUI();
};
boot();
// CAPTURE_HOOK
})();
