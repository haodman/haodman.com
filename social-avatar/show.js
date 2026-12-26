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
const STEP=3.50, HOLD=2.94, TRAVEL=STEP-HOLD, INTRO=.48;
const fields=$('field'),words=$('words'),social=$('social'),avatar=$('avatar'),signature=$('signature');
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
 paper.style.opacity='1';
 picture(paper,background+'.webp').style.opacity='.95';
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
 if(manual)return {a:manual.a,b:wrap(manual.a+manual.dir),dir:manual.dir,raw:clamp(manual.elapsed/TRAVEL),local:HOLD+TRAVEL*clamp(manual.elapsed/TRAVEL),opening:0};
 if(time<0){const a=view===8?0:2;return {a,b:wrap(a+1),dir:1,raw:0,local:time,opening:clamp(-time/INTRO)}}
 const z=time%(STEP*4),a=Math.floor((z+1e-8)/STEP)%4,local=Math.max(0,z-a*STEP);
 return {a,b:wrap(a+1),dir:1,raw:clamp((local-HOLD)/TRAVEL),local,opening:0};
}
// Move the deck as one strip. The previous card recedes left exactly as the next card arrives from the right.
function deck(t,d,intro,cam,sec,dir,centered){
 const far=Math.abs(d),edge=Math.min(1,far),near=1-edge,outer=clamp(far-1);
 const close=centered?cam.push:0;
 const side=Math.sign(d);
 const offset=960*d+side*(edge*cam.lens*177-outer*300-136*S(edge));
 const lift=S(edge);
 const y=-19*lift+intro*17+2.5*near*Math.sin(sec*tau*5/(STEP*4));
 const depth=-42*near-42*lift-outer*70-142*intro;
 const zturn=t.rz*near+lift*side*3.85+intro*5.2;
 const scale=(1-.25*edge-.16*outer)*(1-.03*intro);
 const yTurn=16*d+near*t.ry+side*9.8*lift+intro*22+close*.81*near+near*.43*Math.sin(sec*tau*4/(STEP*4));
 const xTurn=t.rx*near+lift*3.8+intro*4;
 const dx=offset+1300*intro;
 setT(t.card,xyz(dx,y,depth)+' rotateX('+xTurn.toFixed(2)+'deg) rotateY('+yTurn.toFixed(2)+'deg)'+rot(zturn)+sc(scale));
 setO(t.card,(1-ramp(outer,.2,.75))*(centered?ramp(1-intro,.02,.42):ramp(1-intro,.82,.999)));
 t.card.style.zIndex=String(Math.round(100*near)+1);
 const drift=near*(.8*Math.sin(sec*tau*4/(STEP*4))+.6);
 setT(t.body,'translate(-50%,-50%)'+xyz(side*17*lift+drift+close*(t.id==='girl'?89:0)+102*intro,12*intro-3*lift)+sc(1+.025*lift));
 setO(t.shine,Math.max(lift,intro)*.41);
 setT(t.shine,xyz((edge-.5)*960*dir,0));
}
function clean(t,old,raw,intro,close,dir){
 const p=ease(raw),v=old?p:1-p;
 const dx=dir*(old?-1:1)*v*(696+604*ramp(v,.56,1))+1280*intro;
 setT(t.card,xyz(dx,8*v-14*S(v)+18*intro)+rot((old?-2.25:2.25)*v*dir+2.1*intro)+sc(1-.074*v-.036*intro));
 setO(t.card,(1-ramp(v,.68,.98))*ramp(1-intro,0,.43));
 setT(t.body,'translate(-50%,-50%)'+xyz(t.id==='girl'?76*close:0,0));
 setO(t.light,old?1-ramp(raw,.16,.69):ramp(raw,.20,.74));
 setT(t.light,xyz(dx*.46,0)+sc(1+.18*close));
 t.card.style.zIndex=String(old?1:2);
}
const sites={
 8:[[-403.9,172.1,-14],[-375.4,-264.88,-14],[383.6,281.1,14],[429.32,-246.68,16]],
 11:[[-343.9,172.1,-14],[-328.4,-274.9,-14],[373.6,281.1,14],[429.32,-246.68,16]]
};
const phases=[.17,1.03,3.4,2.27],delays=[.052,0,.126,.08];
// Position accessories clear of the fingertip and of the two projected baselines.
const orbits=[
 [[-403,179],[-386,-290],[414,291],[460,-261]],
 [[-461,198],[-442,-293],[442,311],[487,-269]],
 [[-480,342],[-607,-297],[490,312],[492,-384]],
 [[-521,204],[-518,-364],[553,345],[512,-364]]
];
function wardrobe(t,old,p,opening,near,sec,dir){
 t.pieces.forEach((el,i)=>{
  const [x,y,a]=sites[view][i],side=x>0?1:-1,delay=delays[i];
  const u=old?ramp(p,delay*.58,.355+delay*.58):out((p-.415-delay*.72)/(.583-delay*.72));
  const dis=old?u:1-u,entrance=1-out((1-opening-.14-delay)/(.86-delay));
  const away=clamp(dis+entrance);
  const drift=(sec*tau*(i<2?4:5)/(STEP*4)+phases[i]+.17*t.k);
  const [cx,cy]=orbits[t.k][i];
  const bx=Math.sin(sec*tau*4/(STEP*4)+phases[i])*5;
  const by=Math.sin(drift)*13+Math.sin(drift*2)*1.4;
  const xx=lerp(x,cx,near)+bx+dir*away*(old&&!entrance?-220:278);
  const yy=lerp(y,cy,near)+by-19*S(away)+away*(old&&!entrance?-26:27);
  const tilt=a+2.7*Math.sin(drift+.73)+side*(away*17+near*8);
  setT(el,xyz(xx,yy)+rot(tilt)+sc((1-.11*near)*(1-.28*away)));
  setO(el,(1-ramp(away,.12,.91))*(1-near*.10));
 });
}

// The type is a single projected line in the same 1920 x 1080 space as the four film plates.
// These outlines keep the Instrument Sans + Instrument Serif weights and tracking of the original design.
const outline={"Social":[["M",52.81,138.45],["Q",32.66,138.45,20.7,128.52],["Q",8.79,118.6,6.72,100.2],["L",19.53,100.2],["Q",21.29,113.48,29.61,120.2],["Q",37.93,126.92,52.66,126.92],["Q",65.12,126.92,71.45,122.2],["Q",77.77,117.47,77.77,108.37],["Q",77.77,100.52,73.44,95.91],["Q",69.1,91.26,60,88.21],["L",40.63,81.49],["Q",25.94,76.38,18.87,69.11],["Q",11.84,61.8,11.84,50.59],["Q",11.84,41.34,16.48,34.54],["Q",21.13,27.7,29.61,23.88],["Q",38.09,20.05,49.3,20.05],["Q",66.56,20.05,76.95,29.11],["Q",87.34,38.13,88.95,54.77],["L",76.17,54.77],["Q",74.06,42.74,67.58,37.16],["Q",61.13,31.57,48.95,31.57],["Q",37.42,31.57,31.02,36.22],["Q",24.65,40.83,24.65,49.3],["Q",24.65,56.53,29.1,60.87],["Q",33.59,65.16,43.05,68.37],["L",63.67,75.55],["Q",77.11,80.2,83.83,88.13],["Q",90.55,96.02,90.55,108.21],["Q",90.55,122.59,80.7,130.52],["Q",70.9,138.45,52.81,138.45],["Z"],["M",137.27,138.6],["Q",125.27,138.6,116.13,133.02],["Q",107.03,127.39,101.99,117.74],["Q",96.95,108.05,96.95,95.87],["Q",96.95,83.56,102.07,74.15],["Q",107.19,64.7,116.21,59.27],["Q",125.27,53.8,137.27,53.8],["Q",149.41,53.8,158.44,59.27],["Q",167.5,64.7,172.54,74.15],["Q",177.58,83.56,177.58,95.87],["Q",177.58,108.05,172.54,117.74],["Q",167.5,127.39,158.44,133.02],["Q",149.41,138.6,137.27,138.6],["Z"],["M",137.27,127.7],["Q",145.59,127.7,151.64,123.64],["Q",157.73,119.58,161.09,112.39],["Q",164.45,105.16,164.45,95.71],["Q",164.45,81.65,156.99,73.17],["Q",149.57,64.7,137.27,64.7],["Q",125.12,64.7,117.58,73.17],["Q",110.08,81.65,110.08,95.71],["Q",110.08,105.16,113.44,112.39],["Q",116.8,119.58,122.93,123.64],["Q",129.1,127.7,137.27,127.7],["Z"],["M",222.71,138.6],["Q",211.5,138.6,202.79,133.09],["Q",194.08,127.55,189.04,117.9],["Q",184,108.21,184,95.87],["Q",184,83.56,189.04,74.15],["Q",194.08,64.7,202.79,59.27],["Q",211.5,53.8,222.55,53.8],["Q",231.66,53.8,238.92,57.31],["Q",246.23,60.83,250.95,67.31],["Q",255.68,73.8,256.97,82.43],["L",245.13,82.43],["Q",243.53,74.62,237.75,69.66],["Q",232.01,64.7,222.87,64.7],["Q",215.02,64.7,209.27,68.52],["Q",203.53,72.35,200.33,79.42],["Q",197.13,86.45,197.13,95.87],["Q",197.13,105.32,200.33,112.55],["Q",203.53,119.73,209.35,123.72],["Q",215.21,127.7,223.02,127.7],["Q",231.85,127.7,237.75,122.86],["Q",243.69,117.98,245.29,110.13],["L",257.13,110.13],["Q",255.68,118.6,250.8,125.09],["Q",245.91,131.57,238.69,135.09],["Q",231.5,138.6,222.71,138.6],["Z"],["M",268.64,137],["L",268.64,55.4],["L",281.41,55.4],["L",281.41,137],["L",268.64,137],["Z"],["M",267.66,36.84],["L",267.66,21.8],["L",282.39,21.8],["L",282.39,36.84],["L",267.66,36.84],["Z"],["M",350.25,137],["Q",349.59,134.27,349.35,130.75],["Q",349.12,127.23,349.12,121.8],["L",348.34,121.8],["L",348.34,82.74],["Q",348.34,73.48,344.08,69.11],["Q",339.82,64.7,330.41,64.7],["Q",321.11,64.7,315.6,68.45],["Q",310.09,72.2,309.43,79.07],["L",297.13,79.07],["Q",297.91,67.23,307.01,60.52],["Q",316.15,53.8,330.88,53.8],["Q",346.07,53.8,353.41,61.02],["Q",360.8,68.21,360.8,82.59],["L",360.8,121.8],["Q",360.8,125.32,361.27,129.11],["Q",361.77,132.86,362.55,137],["L",350.25,137],["Z"],["M",322.24,138.6],["Q",309.59,138.6,302.13,132.47],["Q",294.7,126.3,294.7,115.55],["Q",294.7,104.85,302.05,98.95],["Q",309.43,93.02,323.53,90.59],["L",352.01,85.79],["L",352.01,96.38],["L",325.45,100.52],["Q",316.46,101.96,311.81,105.32],["Q",307.2,108.68,307.2,115.09],["Q",307.2,121.34,311.42,124.54],["Q",315.68,127.7,324,127.7],["Q",334.7,127.7,341.5,122.86],["Q",348.34,117.98,348.34,110.13],["L",350.41,121.49],["Q",347.83,129.66,340.37,134.15],["Q",332.95,138.6,322.24,138.6],["Z"],["M",379.05,137],["L",379.05,21.8],["L",391.82,21.8],["L",391.82,137],["L",379.05,137],["Z"]],"Avatar":[["M",5.74,137],["L",50.23,21.8],["L",61.76,21.8],["L",18.4,137],["L",5.74,137],["Z"],["M",97.27,137],["L",53.91,21.8],["L",66.25,21.8],["L",110.7,137],["L",97.27,137],["Z"],["M",27.85,90.44],["L",88.01,90.44],["L",88.01,101.96],["L",27.85,101.96],["L",27.85,90.44],["Z"],["M",136,137],["L",102.25,55.4],["L",116,55.4],["L",144.16,128.37],["L",139.05,128.37],["L",167.05,55.4],["L",180.14,55.4],["L",146.39,137],["L",136,137],["Z"],["M",236.97,137],["Q",236.3,134.27,236.07,130.75],["Q",235.84,127.23,235.84,121.8],["L",235.05,121.8],["L",235.05,82.74],["Q",235.05,73.48,230.8,69.11],["Q",226.54,64.7,217.13,64.7],["Q",207.83,64.7,202.32,68.45],["Q",196.81,72.2,196.15,79.07],["L",183.84,79.07],["Q",184.63,67.23,193.73,60.52],["Q",202.87,53.8,217.59,53.8],["Q",232.79,53.8,240.13,61.02],["Q",247.52,68.21,247.52,82.59],["L",247.52,121.8],["Q",247.52,125.32,247.98,129.11],["Q",248.49,132.86,249.27,137],["L",236.97,137],["Z"],["M",208.96,138.6],["Q",196.3,138.6,188.84,132.47],["Q",181.42,126.3,181.42,115.55],["Q",181.42,104.85,188.77,98.95],["Q",196.15,93.02,210.25,90.59],["L",238.73,85.79],["L",238.73,96.38],["L",212.16,100.52],["Q",203.18,101.96,198.53,105.32],["Q",193.92,108.68,193.92,115.09],["Q",193.92,121.34,198.14,124.54],["Q",202.4,127.7,210.72,127.7],["Q",221.42,127.7,228.22,122.86],["Q",235.05,117.98,235.05,110.13],["L",237.13,121.49],["Q",234.55,129.66,227.09,134.15],["Q",219.66,138.6,208.96,138.6],["Z"],["M",296.15,138.45],["Q",282.55,138.45,276.38,132.27],["Q",270.25,126.1,270.25,114.42],["L",270.25,36.38],["L",283.02,31.57],["L",283.02,114.27],["Q",283.02,121.14,286.54,124.34],["Q",290.09,127.55,298.06,127.55],["Q",301.27,127.55,303.57,127.16],["Q",305.91,126.77,307.36,126.1],["L",307.36,137],["Q",305.76,137.63,302.79,138.02],["Q",299.82,138.45,296.15,138.45],["Z"],["M",253.45,66.3],["L",253.45,55.4],["L",307.36,55.4],["L",307.36,66.3],["L",253.45,66.3],["Z"],["M",367.52,137],["Q",366.85,134.27,366.62,130.75],["Q",366.38,127.23,366.38,121.8],["L",365.6,121.8],["L",365.6,82.74],["Q",365.6,73.48,361.34,69.11],["Q",357.09,64.7,347.67,64.7],["Q",338.38,64.7,332.87,68.45],["Q",327.36,72.2,326.7,79.07],["L",314.39,79.07],["Q",315.17,67.23,324.27,60.52],["Q",333.41,53.8,348.14,53.8],["Q",363.34,53.8,370.68,61.02],["Q",378.06,68.21,378.06,82.59],["L",378.06,121.8],["Q",378.06,125.32,378.53,129.11],["Q",379.04,132.86,379.82,137],["L",367.52,137],["Z"],["M",339.51,138.6],["Q",326.85,138.6,319.39,132.47],["Q",311.97,126.3,311.97,115.55],["Q",311.97,104.85,319.31,98.95],["Q",326.7,93.02,340.8,90.59],["L",369.27,85.79],["L",369.27,96.38],["L",342.71,100.52],["Q",333.73,101.96,329.08,105.32],["Q",324.47,108.68,324.47,115.09],["Q",324.47,121.34,328.69,124.54],["Q",332.95,127.7,341.27,127.7],["Q",351.97,127.7,358.77,122.86],["Q",365.6,117.98,365.6,110.13],["L",367.67,121.49],["Q",365.09,129.66,357.63,134.15],["Q",350.21,138.6,339.51,138.6],["Z"],["M",396.33,137],["L",396.33,55.4],["L",408.32,55.4],["L",408.32,76.22],["L",409.1,76.22],["L",409.1,137],["L",396.33,137],["Z"],["M",409.1,94.42],["L",407.03,75.09],["Q",409.92,64.7,417.27,59.27],["Q",424.65,53.8,434.22,53.8],["Q",438.24,53.8,439.69,54.42],["L",439.69,66.77],["Q",438.87,66.45,437.42,66.38],["Q",435.98,66.3,433.91,66.3],["Q",421.76,66.3,415.43,73.56],["Q",409.1,80.83,409.1,94.42],["Z"]],"Closet":[["M",30.73,105.08],["Q",17.99,105.08,12.28,97.06],["Q",6.59,89,6.59,73.77],["Q",6.59,66.44,8.38,58.53],["Q",10.2,50.59,13.62,43.09],["Q",17.05,35.59,21.83,29.62],["Q",26.63,23.61,32.7,20.01],["Q",38.76,16.4,45.85,16.4],["Q",54.23,16.4,61.08,22.03],["Q",62.29,22.99,61.93,24.69],["L",58.33,42.8],["Q",57.95,44.73,56.51,44.73],["Q",55.08,44.73,55.08,42.8],["L",54.96,38.11],["Q",54.73,28.15,52.09,23.96],["Q",49.45,19.77,44.53,19.77],["Q",39.84,19.77,35.51,23.55],["Q",31.2,27.33,27.48,33.63],["Q",23.76,39.93,20.92,47.54],["Q",18.11,55.16,16.55,62.84],["Q",15,70.51,15,77.11],["Q",15,87.92,18.28,94.77],["Q",21.59,101.6,29.27,101.6],["Q",33.84,101.6,37.38,98.32],["Q",40.93,95.01,44.65,86.95],["L",47.29,81.32],["Q",47.87,79.89,49.07,79.89],["Q",51.01,79.89,50.39,82.17],["L",45.59,100.89],["Q",45.12,102.68,43.68,103.03],["Q",41.63,103.77,37.79,104.41],["Q",33.96,105.08,30.73,105.08],["Z"],["M",65.38,105.2],["Q",61.42,105.2,59.72,102.27],["Q",58.05,99.31,59.61,92.6],["L",74.87,27.21],["Q",75.46,25.04,74.9,24.2],["Q",74.37,23.35,72.7,23.23],["L",69.1,22.88],["Q",67.31,22.76,67.54,21.32],["Q",67.78,20.24,69.21,20.01],["Q",73.55,19.27,76.89,18.28],["Q",80.26,17.25,82.31,15.55],["Q",83.25,14.85,84.1,14.85],["Q",85.53,14.85,85.18,16.64],["L",67.43,92.72],["Q",66.81,95.36,67.22,96.85],["Q",67.66,98.35,69.45,98.35],["Q",71.62,98.35,74.2,95.18],["Q",76.77,91.99,80.03,83.11],["Q",80.49,81.56,81.7,81.56],["Q",83.51,81.56,82.66,83.73],["Q",80.14,91.87,77.07,96.62],["Q",74.02,101.36,71,103.3],["Q",68.01,105.2,65.38,105.2],["Z"],["M",103.28,105.08],["Q",95.84,105.08,91.51,98.9],["Q",87.2,92.72,87.2,82.17],["Q",87.2,74.35,89.72,67.17],["Q",92.24,59.97,96.37,54.34],["Q",100.53,48.69,105.63,45.38],["Q",110.72,42.07,115.88,42.07],["Q",123.32,42.07,127.63,48.19],["Q",131.96,54.31,131.96,65.01],["Q",131.96,72.8,129.45,80.01],["Q",126.93,87.21,122.77,92.87],["Q",118.63,98.49,113.54,101.8],["Q",108.44,105.08,103.28,105.08],["Z"],["M",103.05,102.21],["Q",106.89,102.21,110.55,98.49],["Q",114.21,94.77,117.2,88.65],["Q",120.19,82.53,121.97,75.03],["Q",123.79,67.53,123.79,59.97],["Q",123.79,44.97,116,44.97],["Q",112.28,44.97,108.56,48.63],["Q",104.84,52.29,101.88,58.41],["Q",98.95,64.51,97.13,72.01],["Q",95.34,79.51,95.34,87.07],["Q",95.34,102.21,103.05,102.21],["Z"],["M",147.88,105.08],["Q",143.93,105.08,139.54,103.88],["Q",135.17,102.68,132.88,100.89],["Q",132.04,100.16,132.18,98.73],["L",134.82,82.99],["Q",135.05,81.44,136.25,81.44],["Q",137.57,81.44,137.57,83.11],["L",137.81,88.88],["Q",138.04,95.71,141.09,98.9],["Q",144.16,102.07,148.62,102.07],["Q",152.46,102.07,155.21,99.63],["Q",157.96,97.17,157.96,92.37],["Q",157.96,89.59,157.11,87.27],["Q",156.29,84.93,154.48,82.23],["Q",152.69,79.51,149.55,75.67],["Q",145.48,70.4,143.49,66.62],["Q",141.53,62.84,141.53,58.77],["Q",141.53,51.21,146.27,46.64],["Q",151.02,42.07,158.31,42.07],["Q",161.57,42.07,164.61,43.03],["Q",167.69,44,169.74,45.93],["Q",170.79,46.75,170.44,48.07],["L",167.07,64.16],["Q",166.72,65.71,165.64,65.71],["Q",164.55,65.71,164.32,64.04],["L",163.97,58.27],["Q",163.5,51.09,162.09,47.98],["Q",160.72,44.85,156.41,44.85],["Q",152.57,44.85,150.17,47.49],["Q",147.77,50.12,147.77,53.84],["Q",147.77,57.8,149.91,61.11],["Q",152.07,64.39,155.79,69.43],["Q",160.72,75.93,162.45,79.77],["Q",164.2,83.61,164.2,87.56],["Q",164.2,92.6,161.98,96.56],["Q",159.78,100.51,156.06,102.8],["Q",152.34,105.08,147.88,105.08],["Z"],["M",185.19,105.08],["Q",178.83,105.08,174.99,100.1],["Q",171.15,95.12,171.15,86.01],["Q",171.15,78.07,173.97,70.28],["Q",176.81,62.49,181.35,56.13],["Q",185.92,49.77,191.37,45.93],["Q",196.85,42.07,202,42.07],["Q",207.63,42.07,210.09,44.79],["Q",212.55,47.49,212.55,52.03],["Q",212.55,57.45,208.77,62.78],["Q",204.99,68.11,198.2,72.33],["Q",191.43,76.52,182.32,78.57],["Q",179.68,79.16,179.56,81.56],["Q",179.45,82.41,179.45,83.32],["Q",179.45,84.2,179.45,85.04],["Q",179.45,91.87,181.79,95.36],["Q",184.13,98.84,188.21,98.84],["Q",192.75,98.84,196.99,94.65],["Q",201.27,90.44,204.17,82.76],["Q",204.52,81.68,205.61,81.68],["Q",206.31,81.68,206.49,82.29],["Q",206.69,82.88,206.43,83.73],["Q",202.59,94.27,197.14,99.69],["Q",191.69,105.08,185.19,105.08],["Z"],["M",180.76,74],["Q",180.53,74.85,181.06,75.41],["Q",181.61,75.93,182.43,75.67],["Q",189.88,73.65,194.91,69.52],["Q",199.95,65.36,202.53,60.2],["Q",205.11,55.04,205.11,50.12],["Q",205.11,45.08,201.15,45.08],["Q",197.67,45.08,193.6,49.16],["Q",189.52,53.23,186.04,59.85],["Q",182.55,66.44,180.76,74],["Z"],["M",223.21,105.08],["Q",219.14,105.08,216.86,101.86],["Q",214.57,98.61,216.13,91.4],["L",226.09,47.96],["Q",226.44,46.17,224.65,46.17],["L",220.08,46.17],["Q",218.41,46.17,218.41,44.59],["Q",218.41,43.77,219,43.3],["Q",219.61,42.8,220.46,42.8],["L",224.77,42.8],["Q",227.52,42.8,228.02,40.28],["L",230.89,27.45],["Q",231.24,26.13,232.56,26.13],["L",237.48,26.13],["Q",239.18,26.13,238.8,27.68],["L",235.81,41.01],["Q",235.46,42.8,237.25,42.8],["L",244.07,42.8],["Q",246.13,42.8,246.13,44.35],["Q",246.13,46.17,243.61,46.17],["L",237.13,46.17],["Q",234.49,46.17,233.88,48.69],["L",223.8,92.6],["Q",223.21,95.24,223.98,96.73],["Q",224.77,98.23,226.7,98.23],["Q",229.46,98.23,231.8,95.12],["Q",234.14,91.99,236.78,83.23],["Q",237.25,81.68,238.33,81.68],["Q",239.18,81.68,239.42,82.41],["Q",239.65,83.11,239.04,85.04],["Q",236.78,93.19,234.05,97.53],["Q",231.36,101.83,228.61,103.47],["Q",225.85,105.08,223.21,105.08],["Z"]],"*":[["M",31.44,53.84],["Q",29.27,53.61,28.36,52],["Q",27.48,50.36,27.95,48.57],["Q",28.45,46.75,29.5,45.2],["Q",30.59,43.65,31.96,41.74],["Q",33.37,39.81,34.45,36.91],["Q",34.69,36.21,34.25,35.97],["Q",33.84,35.71,33.25,36.09],["Q",29.03,38.49,27.1,40.84],["Q",25.2,43.15,22.56,44.12],["Q",20.89,44.85,19.13,44.26],["Q",17.4,43.65,16.67,41.6],["Q",16.08,39.55,17.08,37.82],["Q",18.11,36.09,19.8,35.36],["Q",21.71,34.65,23.5,34.83],["Q",25.31,35.01,27.54,35.06],["Q",29.77,35.12,32.75,34.27],["Q",34.57,33.92,33.11,32.84],["Q",30.73,31.17,28.56,30.7],["Q",26.4,30.2,24.64,29.85],["Q",22.91,29.47,21.47,28.27],["Q",20.16,27.21,19.92,25.37],["Q",19.69,23.49,21.24,21.68],["Q",22.91,20.01,24.76,19.89],["Q",26.63,19.77,27.83,20.83],["Q",29.27,22.03,30,23.67],["Q",30.73,25.28,31.61,27.27],["Q",32.52,29.23,34.45,31.52],["Q",34.8,31.99,35.21,31.81],["Q",35.65,31.64,35.77,30.93],["Q",36.12,27.8,35.68,25.72],["Q",35.27,23.61,34.92,21.82],["Q",34.57,20.01,34.92,18.19],["Q",35.27,16.4,36.77,15.14],["Q",38.29,13.88,40.55,14.23],["Q",42.71,14.47,43.62,16.11],["Q",44.53,17.72,44.03,19.51],["Q",43.68,21.32,42.54,22.88],["Q",41.4,24.43,40.02,26.3],["Q",38.64,28.15,37.56,31.17],["Q",37.44,31.87,37.73,32.19],["Q",38.03,32.49,38.64,32.13],["Q",41.51,30.55,43.18,29],["Q",44.88,27.45,46.26,26.07],["Q",47.64,24.69,49.45,23.96],["Q",51.12,23.23,52.85,23.84],["Q",54.61,24.43,55.31,26.48],["Q",55.93,28.53,54.9,30.26],["Q",53.88,31.99,52.21,32.72],["Q",50.39,33.31,48.52,33.19],["Q",46.67,33.07,44.44,32.96],["Q",42.25,32.84,39.23,33.8],["Q",37.44,34.16,38.88,35.24],["Q",41.28,36.79,43.42,37.35],["Q",45.59,37.88,47.37,38.26],["Q",49.19,38.61,50.51,39.81],["Q",51.83,40.89,52.06,42.74],["Q",52.32,44.59,50.77,46.4],["Q",49.19,48.07,47.31,48.19],["Q",45.47,48.31,44.15,47.25],["Q",42.83,46.05,42.1,44.5],["Q",41.4,42.92,40.49,40.95],["Q",39.61,38.96,37.68,36.68],["Q",37.21,36.21,36.77,36.32],["Q",36.36,36.44,36.24,37.17],["Q",36.01,40.16,36.36,42.33],["Q",36.71,44.47,37.12,46.23],["Q",37.56,47.96,37.09,49.89],["Q",36.71,51.68,35.21,52.94],["Q",33.72,54.2,31.44,53.84],["Z"]]};
const svgNS='http://www.w3.org/2000/svg';
const svg=document.createElementNS(svgNS,'svg');
svg.setAttribute('viewBox','0 0 1920 1080');
svg.style.cssText='position:absolute;inset:0;width:1920px;height:1080px;overflow:visible;stroke:none;fill:#000;pointer-events:none';
const runs=Object.entries(outline).map(([word,ops],i)=>{
 const path=document.createElementNS(svgNS,'path');
 path.dataset.word=word;svg.appendChild(path);
 const [origin,width,cy,height]=[[6.72,385.1,79.325,118.55],[5.74,433.95,80.2,116.8],[6.59,292.46,60.025,90.35],[6.59,292.46,60.025,90.35]][i];
 // Keep the original advance of each glyph in reading order.
 return {path,ops:ops.map(([op,...args])=>{
   const points=[];
   for(let j=0;j<args.length;j+=2){
     const x=args[j]+(i===3?243.12:0),y=args[j+1];
     const u=(x-origin)/width;
     points.push({x,y,u,v:(y-cy)/height});
   }
   return {op,points};
 })};
});
words.appendChild(svg);
social.hidden=avatar.hidden=signature.hidden=true;
const rounded=n=>Math.round(n*10)/10;
// The V sign advances very fast, then hangs and drops. The red-haired boy comes in on a longer arc.
function camera(k,pos){
 const frame=pos*(k<2?97:144);
 let push;
 if(k===2){
    push=ramp(frame,56,67)*(1-ramp(frame,99,113));
    return {push,lens:push};
 }
 if(k===3){
    push=ramp(frame,13,53)*(1-ramp(frame,83,124));
    return {push,lens:push};
 }
 if(k===1){
    push=ramp(frame,10,31)*(1-ramp(frame,65,90));
    return {push,lens:0};
 }
 push=ramp(frame,11,33)*(1-ramp(frame,60,91));
 return {push,lens:0};
}
// Hold the baseline through a cut. Only the perspective of the plate changes the type.
// Each tuple describes the start and end of a line in reading order:
// left x, baseline, cap height, right x, baseline, cap height, shear, horizontal foreshortening.
function planes(k){
 switch(k){
  case 2:{
    // Her hand extends towards camera-left. Both words recede in the same direction.
    const line=(a,b,h,j,w)=>[a,542-(a-960)*.37,h,b,542-(b-960)*.37,j,.18,w];
    return [line(98,843,376,194,.38),line(1118,1661,158,85,.32),
            [1200,672,118,1610,477,60,.18,.29]];
  }
  case 3:return [
    [97,339,79,766,684,388,-.13,-.56],
    [1154,684,388,1823,339,79,.13,.56],
    [1242,837,162,1702,535,66,.16,.47]
  ];
  default:return null;
 }
}
let lastInk='';
function letter(t,next,raw,cam){
 const {lens}=cam,card=view===8;
 const blend=ramp(raw,.28,.68);
 const shade=blend===0?t.tone:blend===1?next.tone:'#'+[1,3,5].map(i=>Math.round(lerp(
    parseInt(t.tone.slice(i,i+2),16),parseInt(next.tone.slice(i,i+2),16),blend
 )).toString(16).padStart(2,'0')).join('');
 const key=[view,lens===0?0:t.k,lens.toFixed(4)].join('/');
 if(runs[2].path.getAttribute('fill')!==shade){
   runs[2].path.setAttribute('fill',shade);runs[3].path.setAttribute('fill',shade);
 }
 if(lastInk===key)return;
 lastInk=key;
 const target=planes(t.k);
 const zoom=card?1000/1074:1;
 for(let i=0;i<4;i++){
   const {path,ops}=runs[i];
   const [x1,b1,h1,x2,b2,h2,shear,k]=target?target[Math.min(i,2)]:[0,0,0,0,0,0,0,0];
   const baseX=card?[252,1251,1283,1283][i]:[401,1084,1165,1165][i];
   const baseY=i<2?364.5:540;
   const x0=960+(baseX-960)*zoom,y0=540+(baseY-540)*zoom;
   let data='';
   for(const {op,points} of ops){
     data+=op;
     for(const {x,y,u,v} of points){
        const q=u+k*u*(1-u);
        const h=lerp(h1,h2,q);
        const px=lerp(x0+zoom*x,lerp(x1,x2,q)+v*h*shear,lens);
        const py=lerp(y0+zoom*y,lerp(b1,b2,q)+(v-.5)*h,lens);
        data+=rounded(px)+' '+rounded(py)+' ';
     }
   }
   path.setAttribute('d',data);
 }
}

let capture=false;
function render(){
 const {a,b,local,dir,raw,opening}=phase();
 const t=tracks[a],next=tracks[b];
 const p=ease(raw);
 const intro=1-out(1-opening);
 const sec=(reduceNow&&!playing?0:time);
 // Follow the decoded plate when the network or playback clock is late.
 const live=!capture&&t.live&&Number.isFinite(t.video.duration)&&t.video.duration>0;
 const pos=capture?clamp(local/HOLD):live?t.video.currentTime/t.video.duration:0;
 const cam=camera(t.k,pos);
 if(raw>0){
   const retain=1-ramp(raw,0,.39);
   cam.push*=retain;cam.lens*=retain;
 }
 fields.dataset.lens=cam.lens.toFixed(3);
 fields.dataset.transition=raw.toFixed(3);
 if(active!==t){
   stopTrack(active);active=t;
   if(!reduceNow||playing)prepare(t);
 }
 if(!capture&&playing&&local>.13)prepare(next);
 tracks.forEach((item,k)=>{
   // Ring distance from the active, perspective-adjusted card. The far card crosses the seam offscreen.
   const d=wrap(k-a-dir*p+2)-2;
   const useful=view===8?Math.abs(d)<1.78:k===a||(k===b&&raw>0);
   item.card.hidden=!useful;
   item.light.hidden=!(view===11&&useful);
   if(useful){
     if(view===8)deck(item,d,intro,cam,sec,dir,k===a);
     else clean(item,k===a,raw,intro,k===a?cam.push:0,dir);
   }
   item.rack.hidden=k!==a&&(k!==b||raw===0);
   if(!item.rack.hidden)wardrobe(item,k===a,raw,opening,k===a?cam.push:0,sec,dir);
 });
 letter(t,next,raw,cam);
 if(local>=0&&local<HOLD+.05)sync(t,local);
 if(lastActive!==a){fields.dataset.active=t.id;lastActive=a;}
}
function tick(ts){
 frameRequest=0;
 if(!ready||document.hidden||capture||(!playing&&!manual))return;
 const dt=lastTick?clamp((ts-lastTick)/1000,0,.105):0;lastTick=ts;
 if(manual){
   manual.elapsed+=manual.rewind?-dt:dt;
   if(manual.elapsed>=TRAVEL||(manual.rewind&&manual.elapsed<=0)){
     const end=manual.rewind?manual.a:wrap(manual.a+manual.dir);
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
 // Swiping during the automatic push finishes it or reverses the same strip without a jump.
 if(current.raw>0){
   if(dir!==current.dir){
      manual={a:current.a,dir:current.dir,elapsed:current.raw*TRAVEL,rewind:true};
      lastTick=0;schedule();
   }
   return;
 }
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
 if(Math.abs(x)>36&&Math.abs(x)>Math.abs(y)*1.4){step(x<0?1:-1);hideUI();return}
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
