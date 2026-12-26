(function(){
const T=(()=>{
'use strict';
/*
 * Social Avatar — SIX SECONDS / ONE TAKE
 *
 * sample(frame, 'hybrid'|'match', { lower:true, jacket:true, maps:{night:[...]} })
 * No I/O, DOM, clock, random state or external dependencies. A fractional sample
 * is a shutter sample. Negative time and multiple turns wrap at 144 frames.
 *
 * Units: 1920 x 1080, 24 fps, centres in pixels, rotations in degrees.
 * camera.x/y = centre of an untrimmed 10:9 plate. Draw the full image at w,h
 * after translate(x,y), rotate(roll). scale is already included in w and h.
 * An item's w is the size of its original square alpha canvas, NOT alpha bounds.
 * z<0 behind the performer, z>0 in front. Draw type first. Do not move the type
 * with the performer. Perspective is one scalar for the entire wordmark.
 * Hard cuts on action, never alpha-mix two bodies. transition.shutter is the
 * optional exposure in frames for sub-sampling. Never sample across a plate cut.
 */
const FPS = 24, LENGTH = 144, W = 1920, H = 1080;
const mix = (a,b,t) => a + (b-a)*t;
const sat = t => Math.max(0,Math.min(1,t));
const wrap = f => ((f%LENGTH)+LENGTH)%LENGTH;
const step = (f,a,b) => { const t=sat((f-a)/(b-a)); return t*t*(3-2*t); };
const windowed = (f,a,b,c,d) => step(f,a,b)*(1-step(f,c,d));
const pulse = (f,p,before,after) => f<p?step(f,p-before,p):1-step(f,p,p+after);
function track(f, keys) {
  for (let k=1; k<keys.length; k++) {
    if (f>keys[k][0]) continue;
    const [a,x]=keys[k-1], [b,y]=keys[k];
    return mix(x,y,sat((f-a)/(b-a)));
  }
  return keys[keys.length-1][1];
}
// Build time for recognition at the front. Recover it from the almost still wink.
// 27→19, 34→24, 41→31. Hand launch and recovery travel at real speed.
const TIME = {
  hybrid:[[0,0],[7,6],[18,14],[27,19],[34,24],[41,31],[50,41],[70,61],
          [79,70],[83,75],[92,97],[103,108],[119,124],[136,136],[144,144]],
  match: [[0,0],[8,7],[20,16],[27,21],[35,27],[43,35],[54,47],[69,62],
          [78,71],[83,78],[93,99],[103,109],[119,125],[136,136],[144,144]]
};
// Measured correspondences, ref/green2160.mp4 to the 137-frame alternate takes.
// Pass maps keyed by logical name to override. A map indexes the ORIGINAL action,
// not the edited output frame. The nonuniform pauses are duplicated source poses.
const DEFAULT_MAPS = {
  night:[[0,0],[9,9],[10,9],[29,28],[30,28],[50,48],[51,48],[95,92],[96,92],
         [114,110],[115,110],[129,124],[131,124],[143,136]],
  prep: [[0,0],[9,9],[10,9],[40,39],[41,39],[50,48],[51,48],[96,93],[97,93],
         [115,111],[116,111],[129,124],[131,124],[143,136]]
};
const FILE = {ink:'ref/green2160.mp4', lower:'plate/denim-take.mp4',
  jacket:'plate/layer-take.mp4',night:'plate/night-take.mp4',prep:'plate/prep-take.mp4'};
function getPlateTime(id,t,maps) {
  const m=maps && (maps[id] || (id==='lower'?maps.denim:id==='jacket'?maps.layer:null));
  if (typeof m==='function') return m(t);
  if (m && m.length>0) {
    if (Array.isArray(m[0])) return track(t,m);
    const i=Math.min(Math.floor(t),m.length-1);
    return mix(m[i],m[Math.min(i+1,m.length-1)],t-i);
  }
  return id==='ink'?t:track(t,DEFAULT_MAPS[id] || DEFAULT_MAPS.night);
}
function makeCuts(variant,o) {
  const c=[];
  function add(at,plate,kind,x,y,dirX,dirY) {
    c.push({at,from:c.length?c[c.length-1].plate:'prep',plate,kind,x,y,dirX,dirY});
  }
  add(0,'ink','pose-match',974,584,0,-1);
  if (variant==='match') {
    add(27,'night','hair-whip',864,280,-1,-.12);
    add(99,'prep','hand-return',800,412,.83,-.36);
  } else {
    if(o.lower!==false) add(27,'lower','step-in',968,800,0,-1);
    if(o.jacket!==false) add(34,'jacket','shoulder',878,366,1,-.14);
    const at=o.jacket!==false ? 41 : o.lower!==false ? 34 : 29;
    add(at,'night',at===41?'hat-drop':'shoulder',at===41?965:884,at===41?142:364,
        at===41?-.13:1,at===41?1:-.14);
    add(74,'prep','hand-punch',682,478,-.72,.12);
  }
  return c;
}
// The optical move is already in the take. Give the camera inertia, not a
// second giant zoom. Let clothing land from the ground upwards.
function cameraAt(f,t,cuts,variant) {
  const lens=step(t,57,67)*(1-step(t,99,112));
  const open=windowed(f,1,22,42,61);
  const lean=windowed(t,37,49,56,62);
  const reach=pulse(t,65,5,10);
  const recoil=pulse(t,106,4,12);
  const finish=windowed(f,102,114,127,143);
  let dx=-10*open-15*lean+44*lens+8*reach-10*recoil-6*finish;
  let dy=  8*open+ 2*lean+ 11*lens+8*reach+ 8*recoil+3*finish;
  let scale=1+.033*open+.018*lean+.040*lens+.038*reach+.016*finish;
  let roll=-.6*open+.74*lean-1.15*reach+.42*recoil;
  for (const e of cuts) {
    const d=f-e.at;
    if (e.at===0 || d < -3 || d > 8) continue;
    const spring=pulse(d,0,3,3.5)-.25*pulse(d,4,2,4);
    const gain=e.kind==='hair-whip'?1.7:e.kind==='hand-punch'?.6:1;
    dx+=9*e.dirX*spring*gain; dy+=8*e.dirY*spring*gain;
    roll+=e.dirX*spring*gain*.64; scale+=.021*spring*gain;
  }
  const x=946.5+dx,y=538.4+dy;
  return {x,y,dx,dy,scale,roll,w:1236*scale,h:1112.4*scale,lens};
}
// Same rightward vanishing direction for both words. Each row contains
// x0, centre-y0, height0, x1, centre-y1, height1, shear, foreshortening.
// Exact points are exposed for renderers without the existing title routine.
const titleLine=(x0,x1,h0,h1,k)=>[x0,542-(x0-960)*.37,h0,x1,542-(x1-960)*.37,h1,.18,k];
const PLANES = [titleLine(98,843,376,194,.38),titleLine(1118,1661,158,85,.32),
              [1200,672,118,1610,477,60,.18,.29]];
function titlePoint(index,x,y,u,v,perspective) {
  const [x0,y0,h0,x1,y1,h1,skew,k]=PLANES[Math.min(index,2)];
  const q=u+k*u*(1-u), h=mix(h0,h1,q);
  return [mix(x,mix(x0,x1,q)+v*h*skew,perspective),
          mix(y,mix(y0,y1,q)+(v-.5)*h,perspective)];
}
function effectAt(f,cuts) {
  let near=cuts[0], delta=f<72?f:f-LENGTH;
  for(const c of cuts) if(Math.abs(f-c.at)<Math.abs(delta)){near=c; delta=f-c.at;}
  const on=delta>=-3 && delta<5;
  const impulse=pulse(delta,0,2.5,4);
  const force=near.at===0?.15:near.kind==='hair-whip'?1.2:1;
  return {kind:on?near.kind:'none',active:on,from:near.from,to:near.plate,
          at:near.at,delta,cut:delta>=0&&delta<1,progress:step(delta,-3,5),
          x:near.x,y:near.y,dirX:near.dirX,dirY:near.dirY,impulse,
          shutter:.26+.42*impulse*force,radialBlur:impulse*force*3.5,
          exposure:impulse*force*(near.plate==='prep'?.16:.06),bodyMix:0};
}
// The rails are couture portraits, not UI icons. The gap between the upper and
// lower pairs is reserved for the wordmark. x,y,w,roll, target x,y,w, bow x,y.
// Keep the final fast arc local: never launch tiny objects from off screen.
const RAILS = {
  'ink-top':       [608,161,228,-10, 658,181,210,0,0],
  'ink-bag':       [1370,177,230,12, 1290,184,214,0,0],
  'ink-skirt':     [595,734,254,-8,   659,732,220,0,0],
  'ink-boots':     [1346,816,244,10, 1290,794,213,0,0],
  'night-jeans':   [609,744,307,-9,   875,681,332, 7,-23],
  'night-boots':   [1346,815,244,10, 1098,838,233, 0, 24],
  'night-jacket':  [600,161,248,-9,   964,425,313,-35,103],
  'night-hat':     [1359,172,262,14,  914,135,266,-24,-17],
  'prep-cardigan': [605,166,246,-10,  874,371,305, 47, 10],
  'prep-bag':      [1366,176,230,12, 1281,225,210,-20, 15],
  'prep-skirt':    [601,747,258,-11,  955,580,276,  8,-57],
  'prep-loafers':  [1350,816,249,10, 1061,824,252,  4, 44],
  'prep-glasses':  [1366,176,248,13, 1050,162,213,-30,-24]
};
const INK=['ink-top','ink-bag','ink-skirt','ink-boots'];
const NIGHT=['night-jeans','night-boots','night-jacket','night-hat'];
const PREP=['prep-cardigan','prep-glasses','prep-skirt','prep-loafers'];
const FINALE=PREP;
function choreograph(variant,cuts) {
  const out=[];
  const cue=(id,start,ready,release,impact,action,slot)=>out.push({
    id,start,ready,release,impact,end:impact,action,slot});
  if(variant==='match'){
    // A contact-sheet cut. Keep the CURRENT four items until the matching shutter.
    INK.forEach((id,i)=>cue(id,137+i*.25,143,166,171,'exchange',i));
    NIGHT.forEach((id,i)=>cue(id,27,32,65+i*.5,71+i*.5,'fan',i));
    PREP.forEach((id,i)=>cue(id,99+i*.55,106+i*.55,132,137,'settle',i));
    return out;
  }
  // Play straight through the loop. No cut to black, no velocity reset.
  INK.forEach((id,i)=>cue(id,132+i,138+i,154+((i+2)%4),158+((i+2)%4),'exchange',i));
  const at=id=>cuts.find(c=>c.plate===id)?.at;
  const cap=at('night'), coat=at('jacket')??cap, jeans=at('lower')??coat;
  [jeans,jeans,coat,cap].forEach((end,i)=>{
    const enter=[14,15,16,17][i],dur=[5,4,6,5][i];
    cue(NIGHT[i],enter,enter+5,end-dur,end,'dress',i);
  });
  // On the punch the rails open outwards as if displaced by the hand passing
  // the lens. Leave the entire close-up free of floating clothes.
  PREP.forEach((id,i)=>cue(id,49+i*1.3,55+i*1.3,66+i*.64,72+i*.62,'fan',i));
  // In the match version the costume flips on withdrawal, not at the wink.
  // Reprise exactly the previewed four objects so the physical look can be compared.
  FINALE.forEach((id,i)=>{
    const start=[103,106,104,105][i] + (variant==='match'?2:0);
    cue(id,start,start+7,128+i,132+i,'settle',i);
  });
  return out;
}
function itemAt(f,c) {
  if(c.start>=132 && c.end>LENGTH && f<40) f+=LENGTH;
  if(f<c.start || f>=c.end) return null;
  const [ax,ay,aw,ar,tx,ty,tw,bx,by]=RAILS[c.id];
  const sign=ax<960?-1:1, up=ay<540?-1:1;
  const a=step(f,c.start,c.ready), r=step(f,c.release,c.impact);
  const time=f-c.ready, phi=2*Math.PI*(time/47+.079*c.slot);
  const driftX=4.1*Math.sin(phi*.84), driftY=7.3*Math.sin(phi);
  const settle=pulse(time,0,2.7,5.5);
  const after=c.action==='settle';
  let x=ax+driftX+(1-a)*sign*(after?-74:42);
  let y=ay+driftY+(1-a)*up*(after?-39:20);
  let w=aw*(.83+.17*a+.052*settle+.012*Math.sin(phi-.61));
  let rotation=ar+2.1*Math.sin(phi+.31)+sign*((1-a)*-14+settle*3);
  let yaw=sign*27*(1-a), opacity=a, z=-1, phase=time<0?'enter':'hold';
  if(c.id==='prep-bag' && after){
    rotation+=-14*Math.sin((time+4)*.43)*Math.exp(-Math.max(0,time)*.13)*a;
  }
  if(c.action==='dress'){
    // Pull back just before accelerating. Useful product silhouette stays
    // visible for the anticipation. The jacket slips behind her shoulder,
    // the boots turn edge-on and only the cap lands in front of the hair.
    const pre=pulse(f,c.release,2.6,2.1);
    x+=sign*14*pre;y+=up*5*pre;rotation+=sign*4.5*pre;
    if(pre>0) phase='anticipate';
    if(f>=c.release){
      const bend=4*r*(1-r);
      x=mix(x,tx,r)+bx*bend; y=mix(y,ty,r)+by*bend;
      w=mix(w,tw,r)*(1+.14*bend);
      rotation=mix(rotation,0,r)-sign*9*bend;
      yaw=sign*(17*bend+7*r);
      if (c.slot<2){
        yaw=sign*(12*bend+48*step(r,.21,1));
        opacity*=1-step(r,.52,.99);
      } else if (c.slot===3) rotation-=17*r;
      z=c.slot===3?4:-1; phase='dress';
    }
  } else if(c.action==='fan'){
    x+=sign*128*r; y+=up*54*r; w*=1+.18*r;
    rotation+=sign*up*14*r; yaw+=sign*38*r;
    opacity*=1-step(r,.12,1); if(r>0) phase='fan';
  } else {
    x+=sign*43*r; y-=up*12*r; w*=1-.19*r;
    rotation+=sign*8*r; yaw+=sign*48*r;
    opacity*=1-r; if(r>0) phase='exit';
  }
  if(opacity<=.001) return null;
  return {id:c.id,x,y,w,h:w,rotation,opacity,z,yaw,phase,
          scaleX:Math.cos(yaw*Math.PI/180),slot:c.slot,action:c.action,
          shadow:{dx:0,dy:12+8*Math.abs(z),blur:23,alpha:.095*opacity}};
}
function validate(variant){
  if(!Object.hasOwn(TIME,variant)) throw new RangeError("Use 'hybrid' or 'match'");
}
function describe(variant='hybrid',o={}){
  validate(variant);
  const cuts=makeCuts(variant,o);
  return {variant,width:W,height:H,fps:FPS,length:LENGTH,duration:LENGTH/FPS,cuts,
    cues:choreograph(variant,cuts),files:{...FILE},items:Object.keys(RAILS)};
}
function sample(frame,variant='hybrid',o={}){
  if(!Number.isFinite(frame)) throw new TypeError('Frame must be a finite number');
  const {cuts,cues}=describe(variant,o);
  const f=wrap(frame), t=Math.min(143,track(f,TIME[variant]));
  let cut=cuts[0];
  for(const c of cuts) if(f>=c.at) cut=c;
  const plate=cut.plate, plateTime=getPlateTime(plate,t,o.maps);
  const camera=cameraAt(f,t,cuts,variant);
  const title={perspective:camera.lens,lens:camera.lens,planes:PLANES.map(row=>row.slice()),
               x:0,y:0,opacity:1,z:-10};
  const items=cues.map(c=>itemAt(f,c)).filter(Boolean).sort((a,b)=>a.z-b.z);
  const events=[];
  for(const c of cuts) if(f>=c.at&&f<c.at+1) events.push({event:'cut',...c});
  for(const cue of cues) for(const tag of ['start','ready','release','impact']){
    const at=wrap(cue[tag]); if(wrap(f-at)<1) events.push({event:tag,at,id:cue.id,action:cue.action});
  }
  return {frame:f,seconds:f/FPS,variant,plate,file:FILE[plate],
          sourceFrame:Math.round(t),sourceTime:t,plateFrame:Math.round(plateTime),plateTime,
          camera,items,title,transition:effectAt(f,cuts),events};
}
const frames=(v='hybrid',o={})=>Array.from({length:LENGTH},(_,f)=>sample(f,v,o));
return {sample,describe,frames,titlePoint,FPS,LENGTH,W,H};

})();
const R=(()=>{
'use strict';
/*
 * Return to ink / 24 fps / 1920 x 1080.
 *   const prev = timeline.sample(f, variant, {maps});
 *   const s = turn.adjust(prev);            // pure; leaves prev untouched
 *   const k = s.returnShot;                 // also turn.sample(f)
 *
 * Before 119 use the existing performer. For 119 <= f < 134 composite
 * prep[s.plateFrame] and ink[s.sourceFrame] on EXACTLY the same camera.
 * The incoming ink pixel's weight is weight(k,screenX,screenY).
 * Interpolate premultiplied RGBA with that weight. Do not source-over two
 * whole bodies or dissolve with k.mix. From 134 to wrap use only ink.
 * To composite in Canvas, mask premultiplied layers by complementary
 * gradients from (x0,y0) to (x1,y1), then add with 'lighter' offscreen.
 * Title first, z<0 products, performer, z>0 products. The handbag is on top.
 */
const tl=T;
const N = 144, START = 119, DONE = 134, X = 960;
const clamp = t => Math.max(0,Math.min(1,t));
const smooth = t => { t=clamp(t); return t*t*(3-2*t); };
const ease = (t,a,b) => smooth((t-a)/(b-a));
const wrap = f => ((f%N)+N)%N;
const lerp = (a,b,t) => a + (b-a)*t;
// C1 monotone cubics hold velocity through each intermediate drawing,
// stopping only on an actual change of direction. No easing at every key.
function spline(keys) {
  const n=keys.length;
  const slopes=keys.map((p,i)=>p.map((v,j)=>{
    if(!j || !i || i===n-1) return 0;
    const q=keys[i-1],r=keys[i+1],h=p[0]-q[0],k=r[0]-p[0];
    const a=(v-q[j])/h,b=(r[j]-v)/k;
    if(a*b<=0) return 0;
    return 3*(h+k)/((2*k+h)/a+(2*h+k)/b);
  }));
  return f => {
    if(f<=keys[0][0]) return keys[0].slice(1);
    if(f>=keys[n-1][0]) return keys[n-1].slice(1);
    let i=0;
    while(keys[i+1][0]<f) i++;
    const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=(f-a[0])/h,v=1-u;
    return a.slice(1).map((value,j)=>{
      const k=j+1;
      return lerp(value,b[k],u*u*(3-2*u))+h*u*v*(v*slopes[i][k]-u*slopes[i+1][k]);
    });
  };
}
// The diagonal crosses shoe, hem, shoulder and head in that order. At 132
// its narrowest area travels under the opaque leather, below the bag handles.
// The face is fully registered before the leading side of the bag lifts.
const EDGE=spline([
  [119,1450,34],[120,1044,35],[121,956,32],[123,819,42],
  [125,657,44],[127,561,39],[129,463,33],[130,415,26],
  [131,359,18],[132,223,15],[133,66,20],[134,-360,26]
]);
const SLOPE=.31;
function sample(frame) {
  if (!Number.isFinite(frame)) throw new TypeError('Expected finite frame number');
  const f=wrap(frame),active=f>=START, complete=f>=DONE;
  const [edge,feather]=EDGE(f);
  const d=feather/(1+SLOPE*SLOPE);
  const mask={edge,feather,slope:SLOPE,cx:X,
    x0:X+SLOPE*d,y0:edge-d,x1:X-SLOPE*d,y1:edge+d};
  const mix=!active?0:complete?1:clamp((1100-edge)/1100);
  const phase=!active?'original':complete?'ink':f<124?'boots':f<128?'hem':f<131?'shoulder':'bag';
  return {frame:f,active,complete,mix,mask,phase,from:'prep',to:'ink',
    needsBoth:active&&!complete,hero:'ink-bag',
    // Blur the moving handbag only, never the eyes or wordmark.
    bagShutter:.24+.22*ease(f,127,130)*(1-ease(f,133,137))};
}
function weight(k,x,y) {
  if(typeof k==='number') k=sample(k);
  if(!k.active || k.complete) return k.mix;
  const m=k.mask;
  return smooth(.5+.5*(y-m.slope*(x-m.cx)-m.edge)/m.feather);
}
// Each draw is [frame,x,y,original-square-width,angle,yaw,alpha].
// Departing items use the same slots as the main film. Two adjacent
// garments never share the same screen location during their exchange.
const EXITS = {
  'prep-loafers': [119,123,  97,-37, 19],
  'prep-skirt':   [121,125, -85, 44,-15],
  'prep-cardigan':[123,128, -78,-45,-19],
  'prep-glasses': [125,130,  85,-37, 21]
};
const DRAWS = {
  'ink-boots': [
    [121.5,1180,865,168,-22,-45,0],[123,1220,846,214,-10,-25,.82],
    [125,1264,803,264,6,-10,1],[128,1366,797,251,16,5,1],
    [132,1341,824,239,8,0,1],[136,1343,813,246,10,0,1]
  ],
  'ink-skirt': [
    [124,818,617,166,13,40,0],[126,735,654,220,15,24,.88],
    [129,591,737,271,-13,-4,1],[131,577,749,263,-16,-4,1],
    [135,601,735,251,-6,0,1]
  ],
  'ink-top': [
    [127,766,305,162,13,-35,0],[129,700,255,212,11,-24,.83],
    [132,616,176,241,-13,3,1],[134,595,148,230,-17,4,1],
    [138,610,164,228,-9,0,1]
  ],
  // Match the ink bag to her left hand before it peels away. Arc through the crease in the
  // jumper, pass the lens, then become the upper right product at the loop.
  'ink-bag': [
    [123,922,732,166,-11,-7,0],[124,921,709,213,-16,-6,1],[125,904,671,235,-11,-4,1],[126.5,862,609,259,4,-5,1],
    [128,911,530,302,-7,-6,1],[129,980,463,362,-14,-3,1],[130,1004,389,409,-18,0,1],
    [131,1007,305,433,-15,-2,1],[132,1035,237,441,-10,0,1],
    [133,1111,175,397,-1,3,1],[134,1215,153,329,12,8,1],
    [136,1379,175,245,24,12,1],[137.5,1394,192,224,20,5,1],
    [140,1369,181,231,8,-2,1]
  ]
};
function pack(t,o){return [t,o.x,o.y,o.w,o.rotation,o.yaw||0,o.opacity];}
function cache(variant) {
  const rail=f=>tl.sample(f,variant).items;
  const final=rail(143);
  const next=rail(0);
  const get=(arr,id)=>arr.find(o=>o.id===id);
  return Object.keys(DRAWS).map(id=>{
    const end=get(final,id), first=get(next,id);
    const curve=spline([...DRAWS[id],pack(143,end),pack(144,first),pack(145,get(rail(1),id))]);
    return {id,curve,first:DRAWS[id][0][0],base:end};
  });
}
const SHOTS = {hybrid:cache('hybrid'),match:cache('match')};
function dress(item,x,y,w,rotation,yaw,opacity,z,phase) {
  return {...item,x,y,w,h:w,rotation,yaw,opacity,z,phase,action:'return',
    scaleX:Math.cos(yaw*Math.PI/180),
    shadow:{dx:0,dy:z<0?18:24,blur:z<0?23:30,alpha:(z<0?.095:.12)*opacity}};
}
function products(s,k=sample(s.frame)) {
  if(!k.active || k.frame>=143) return s.items;
  const f=k.frame, out=[];
  for(const item of s.items) {
    const e=EXITS[item.id]; if(!e) continue;
    const [start,stop,dx,dy,turn]=e;
    if(f<=start) {out.push(item);continue;}
    if(f>=stop) continue;
    const a=ease(f,start,stop),back=ease(f,start,start+1.25)*(1-ease(f,start+1.25,stop));
    const u=a-.17*back;
    out.push(dress(item,item.x+dx*u,item.y+dy*u,item.w*(1-.20*a),
      item.rotation+turn*u,(dx>0?1:-1)*49*a,item.opacity*(1-a),-1,'release'));
  }
  for(const shot of SHOTS[s.variant]||SHOTS.hybrid) {
    if(f<=shot.first) continue;
    const [x,y,w,rot,yaw,a]=shot.curve(f);
    const front=shot.id==='ink-bag' && f<138;
    out.push(dress(shot.base,x,y,w,rot,yaw,a,front?3:-1,front?'arc':'land'));
  }
  return out.sort((a,b)=>a.z-b.z);
}
function adjust(s) {
  const k=sample(s.frame);
  if(!k.active && k.frame>=5) return {...s,returnShot:k};
  const items=products(s,k);
  const wasLoop=s.transition?.at===0;
  // Remove the old shutter impulse as well as the old cut at the splice.
  const transition=wasLoop || k.active ? {...s.transition,
    kind:k.needsBoth?'handbag-return':'none',cut:false,active:k.needsBoth,
    from:'prep',to:'ink',progress:k.mix,impulse:0,radialBlur:0,exposure:0,bodyMix:0}
    :s.transition;
  const events=(s.events||[]).filter(e=>k.active?false:!(e.event==='cut'&&e.at===0));
  return {...s,items,returnShot:k,transition,events};
}
return {sample,adjust,products,weight,START,DONE};

})();
window.SAFrame=(()=>{
'use strict';


const glyphs={"Social":[["M",52.81,138.45],["Q",32.66,138.45,20.7,128.52],["Q",8.79,118.6,6.72,100.2],["L",19.53,100.2],["Q",21.29,113.48,29.61,120.2],["Q",37.93,126.92,52.66,126.92],["Q",65.12,126.92,71.45,122.2],["Q",77.77,117.47,77.77,108.37],["Q",77.77,100.52,73.44,95.91],["Q",69.1,91.26,60,88.21],["L",40.63,81.49],["Q",25.94,76.38,18.87,69.11],["Q",11.84,61.8,11.84,50.59],["Q",11.84,41.34,16.48,34.54],["Q",21.13,27.7,29.61,23.88],["Q",38.09,20.05,49.3,20.05],["Q",66.56,20.05,76.95,29.11],["Q",87.34,38.13,88.95,54.77],["L",76.17,54.77],["Q",74.06,42.74,67.58,37.16],["Q",61.13,31.57,48.95,31.57],["Q",37.42,31.57,31.02,36.22],["Q",24.65,40.83,24.65,49.3],["Q",24.65,56.53,29.1,60.87],["Q",33.59,65.16,43.05,68.37],["L",63.67,75.55],["Q",77.11,80.2,83.83,88.13],["Q",90.55,96.02,90.55,108.21],["Q",90.55,122.59,80.7,130.52],["Q",70.9,138.45,52.81,138.45],["Z"],["M",137.27,138.6],["Q",125.27,138.6,116.13,133.02],["Q",107.03,127.39,101.99,117.74],["Q",96.95,108.05,96.95,95.87],["Q",96.95,83.56,102.07,74.15],["Q",107.19,64.7,116.21,59.27],["Q",125.27,53.8,137.27,53.8],["Q",149.41,53.8,158.44,59.27],["Q",167.5,64.7,172.54,74.15],["Q",177.58,83.56,177.58,95.87],["Q",177.58,108.05,172.54,117.74],["Q",167.5,127.39,158.44,133.02],["Q",149.41,138.6,137.27,138.6],["Z"],["M",137.27,127.7],["Q",145.59,127.7,151.64,123.64],["Q",157.73,119.58,161.09,112.39],["Q",164.45,105.16,164.45,95.71],["Q",164.45,81.65,156.99,73.17],["Q",149.57,64.7,137.27,64.7],["Q",125.12,64.7,117.58,73.17],["Q",110.08,81.65,110.08,95.71],["Q",110.08,105.16,113.44,112.39],["Q",116.8,119.58,122.93,123.64],["Q",129.1,127.7,137.27,127.7],["Z"],["M",222.71,138.6],["Q",211.5,138.6,202.79,133.09],["Q",194.08,127.55,189.04,117.9],["Q",184,108.21,184,95.87],["Q",184,83.56,189.04,74.15],["Q",194.08,64.7,202.79,59.27],["Q",211.5,53.8,222.55,53.8],["Q",231.66,53.8,238.92,57.31],["Q",246.23,60.83,250.95,67.31],["Q",255.68,73.8,256.97,82.43],["L",245.13,82.43],["Q",243.53,74.62,237.75,69.66],["Q",232.01,64.7,222.87,64.7],["Q",215.02,64.7,209.27,68.52],["Q",203.53,72.35,200.33,79.42],["Q",197.13,86.45,197.13,95.87],["Q",197.13,105.32,200.33,112.55],["Q",203.53,119.73,209.35,123.72],["Q",215.21,127.7,223.02,127.7],["Q",231.85,127.7,237.75,122.86],["Q",243.69,117.98,245.29,110.13],["L",257.13,110.13],["Q",255.68,118.6,250.8,125.09],["Q",245.91,131.57,238.69,135.09],["Q",231.5,138.6,222.71,138.6],["Z"],["M",268.64,137],["L",268.64,55.4],["L",281.41,55.4],["L",281.41,137],["L",268.64,137],["Z"],["M",267.66,36.84],["L",267.66,21.8],["L",282.39,21.8],["L",282.39,36.84],["L",267.66,36.84],["Z"],["M",350.25,137],["Q",349.59,134.27,349.35,130.75],["Q",349.12,127.23,349.12,121.8],["L",348.34,121.8],["L",348.34,82.74],["Q",348.34,73.48,344.08,69.11],["Q",339.82,64.7,330.41,64.7],["Q",321.11,64.7,315.6,68.45],["Q",310.09,72.2,309.43,79.07],["L",297.13,79.07],["Q",297.91,67.23,307.01,60.52],["Q",316.15,53.8,330.88,53.8],["Q",346.07,53.8,353.41,61.02],["Q",360.8,68.21,360.8,82.59],["L",360.8,121.8],["Q",360.8,125.32,361.27,129.11],["Q",361.77,132.86,362.55,137],["L",350.25,137],["Z"],["M",322.24,138.6],["Q",309.59,138.6,302.13,132.47],["Q",294.7,126.3,294.7,115.55],["Q",294.7,104.85,302.05,98.95],["Q",309.43,93.02,323.53,90.59],["L",352.01,85.79],["L",352.01,96.38],["L",325.45,100.52],["Q",316.46,101.96,311.81,105.32],["Q",307.2,108.68,307.2,115.09],["Q",307.2,121.34,311.42,124.54],["Q",315.68,127.7,324,127.7],["Q",334.7,127.7,341.5,122.86],["Q",348.34,117.98,348.34,110.13],["L",350.41,121.49],["Q",347.83,129.66,340.37,134.15],["Q",332.95,138.6,322.24,138.6],["Z"],["M",379.05,137],["L",379.05,21.8],["L",391.82,21.8],["L",391.82,137],["L",379.05,137],["Z"]],"Avatar":[["M",5.74,137],["L",50.23,21.8],["L",61.76,21.8],["L",18.4,137],["L",5.74,137],["Z"],["M",97.27,137],["L",53.91,21.8],["L",66.25,21.8],["L",110.7,137],["L",97.27,137],["Z"],["M",27.85,90.44],["L",88.01,90.44],["L",88.01,101.96],["L",27.85,101.96],["L",27.85,90.44],["Z"],["M",136,137],["L",102.25,55.4],["L",116,55.4],["L",144.16,128.37],["L",139.05,128.37],["L",167.05,55.4],["L",180.14,55.4],["L",146.39,137],["L",136,137],["Z"],["M",236.97,137],["Q",236.3,134.27,236.07,130.75],["Q",235.84,127.23,235.84,121.8],["L",235.05,121.8],["L",235.05,82.74],["Q",235.05,73.48,230.8,69.11],["Q",226.54,64.7,217.13,64.7],["Q",207.83,64.7,202.32,68.45],["Q",196.81,72.2,196.15,79.07],["L",183.84,79.07],["Q",184.63,67.23,193.73,60.52],["Q",202.87,53.8,217.59,53.8],["Q",232.79,53.8,240.13,61.02],["Q",247.52,68.21,247.52,82.59],["L",247.52,121.8],["Q",247.52,125.32,247.98,129.11],["Q",248.49,132.86,249.27,137],["L",236.97,137],["Z"],["M",208.96,138.6],["Q",196.3,138.6,188.84,132.47],["Q",181.42,126.3,181.42,115.55],["Q",181.42,104.85,188.77,98.95],["Q",196.15,93.02,210.25,90.59],["L",238.73,85.79],["L",238.73,96.38],["L",212.16,100.52],["Q",203.18,101.96,198.53,105.32],["Q",193.92,108.68,193.92,115.09],["Q",193.92,121.34,198.14,124.54],["Q",202.4,127.7,210.72,127.7],["Q",221.42,127.7,228.22,122.86],["Q",235.05,117.98,235.05,110.13],["L",237.13,121.49],["Q",234.55,129.66,227.09,134.15],["Q",219.66,138.6,208.96,138.6],["Z"],["M",296.15,138.45],["Q",282.55,138.45,276.38,132.27],["Q",270.25,126.1,270.25,114.42],["L",270.25,36.38],["L",283.02,31.57],["L",283.02,114.27],["Q",283.02,121.14,286.54,124.34],["Q",290.09,127.55,298.06,127.55],["Q",301.27,127.55,303.57,127.16],["Q",305.91,126.77,307.36,126.1],["L",307.36,137],["Q",305.76,137.63,302.79,138.02],["Q",299.82,138.45,296.15,138.45],["Z"],["M",253.45,66.3],["L",253.45,55.4],["L",307.36,55.4],["L",307.36,66.3],["L",253.45,66.3],["Z"],["M",367.52,137],["Q",366.85,134.27,366.62,130.75],["Q",366.38,127.23,366.38,121.8],["L",365.6,121.8],["L",365.6,82.74],["Q",365.6,73.48,361.34,69.11],["Q",357.09,64.7,347.67,64.7],["Q",338.38,64.7,332.87,68.45],["Q",327.36,72.2,326.7,79.07],["L",314.39,79.07],["Q",315.17,67.23,324.27,60.52],["Q",333.41,53.8,348.14,53.8],["Q",363.34,53.8,370.68,61.02],["Q",378.06,68.21,378.06,82.59],["L",378.06,121.8],["Q",378.06,125.32,378.53,129.11],["Q",379.04,132.86,379.82,137],["L",367.52,137],["Z"],["M",339.51,138.6],["Q",326.85,138.6,319.39,132.47],["Q",311.97,126.3,311.97,115.55],["Q",311.97,104.85,319.31,98.95],["Q",326.7,93.02,340.8,90.59],["L",369.27,85.79],["L",369.27,96.38],["L",342.71,100.52],["Q",333.73,101.96,329.08,105.32],["Q",324.47,108.68,324.47,115.09],["Q",324.47,121.34,328.69,124.54],["Q",332.95,127.7,341.27,127.7],["Q",351.97,127.7,358.77,122.86],["Q",365.6,117.98,365.6,110.13],["L",367.67,121.49],["Q",365.09,129.66,357.63,134.15],["Q",350.21,138.6,339.51,138.6],["Z"],["M",396.33,137],["L",396.33,55.4],["L",408.32,55.4],["L",408.32,76.22],["L",409.1,76.22],["L",409.1,137],["L",396.33,137],["Z"],["M",409.1,94.42],["L",407.03,75.09],["Q",409.92,64.7,417.27,59.27],["Q",424.65,53.8,434.22,53.8],["Q",438.24,53.8,439.69,54.42],["L",439.69,66.77],["Q",438.87,66.45,437.42,66.38],["Q",435.98,66.3,433.91,66.3],["Q",421.76,66.3,415.43,73.56],["Q",409.1,80.83,409.1,94.42],["Z"]],"Closet":[["M",30.73,105.08],["Q",17.99,105.08,12.28,97.06],["Q",6.59,89,6.59,73.77],["Q",6.59,66.44,8.38,58.53],["Q",10.2,50.59,13.62,43.09],["Q",17.05,35.59,21.83,29.62],["Q",26.63,23.61,32.7,20.01],["Q",38.76,16.4,45.85,16.4],["Q",54.23,16.4,61.08,22.03],["Q",62.29,22.99,61.93,24.69],["L",58.33,42.8],["Q",57.95,44.73,56.51,44.73],["Q",55.08,44.73,55.08,42.8],["L",54.96,38.11],["Q",54.73,28.15,52.09,23.96],["Q",49.45,19.77,44.53,19.77],["Q",39.84,19.77,35.51,23.55],["Q",31.2,27.33,27.48,33.63],["Q",23.76,39.93,20.92,47.54],["Q",18.11,55.16,16.55,62.84],["Q",15,70.51,15,77.11],["Q",15,87.92,18.28,94.77],["Q",21.59,101.6,29.27,101.6],["Q",33.84,101.6,37.38,98.32],["Q",40.93,95.01,44.65,86.95],["L",47.29,81.32],["Q",47.87,79.89,49.07,79.89],["Q",51.01,79.89,50.39,82.17],["L",45.59,100.89],["Q",45.12,102.68,43.68,103.03],["Q",41.63,103.77,37.79,104.41],["Q",33.96,105.08,30.73,105.08],["Z"],["M",65.38,105.2],["Q",61.42,105.2,59.72,102.27],["Q",58.05,99.31,59.61,92.6],["L",74.87,27.21],["Q",75.46,25.04,74.9,24.2],["Q",74.37,23.35,72.7,23.23],["L",69.1,22.88],["Q",67.31,22.76,67.54,21.32],["Q",67.78,20.24,69.21,20.01],["Q",73.55,19.27,76.89,18.28],["Q",80.26,17.25,82.31,15.55],["Q",83.25,14.85,84.1,14.85],["Q",85.53,14.85,85.18,16.64],["L",67.43,92.72],["Q",66.81,95.36,67.22,96.85],["Q",67.66,98.35,69.45,98.35],["Q",71.62,98.35,74.2,95.18],["Q",76.77,91.99,80.03,83.11],["Q",80.49,81.56,81.7,81.56],["Q",83.51,81.56,82.66,83.73],["Q",80.14,91.87,77.07,96.62],["Q",74.02,101.36,71,103.3],["Q",68.01,105.2,65.38,105.2],["Z"],["M",103.28,105.08],["Q",95.84,105.08,91.51,98.9],["Q",87.2,92.72,87.2,82.17],["Q",87.2,74.35,89.72,67.17],["Q",92.24,59.97,96.37,54.34],["Q",100.53,48.69,105.63,45.38],["Q",110.72,42.07,115.88,42.07],["Q",123.32,42.07,127.63,48.19],["Q",131.96,54.31,131.96,65.01],["Q",131.96,72.8,129.45,80.01],["Q",126.93,87.21,122.77,92.87],["Q",118.63,98.49,113.54,101.8],["Q",108.44,105.08,103.28,105.08],["Z"],["M",103.05,102.21],["Q",106.89,102.21,110.55,98.49],["Q",114.21,94.77,117.2,88.65],["Q",120.19,82.53,121.97,75.03],["Q",123.79,67.53,123.79,59.97],["Q",123.79,44.97,116,44.97],["Q",112.28,44.97,108.56,48.63],["Q",104.84,52.29,101.88,58.41],["Q",98.95,64.51,97.13,72.01],["Q",95.34,79.51,95.34,87.07],["Q",95.34,102.21,103.05,102.21],["Z"],["M",147.88,105.08],["Q",143.93,105.08,139.54,103.88],["Q",135.17,102.68,132.88,100.89],["Q",132.04,100.16,132.18,98.73],["L",134.82,82.99],["Q",135.05,81.44,136.25,81.44],["Q",137.57,81.44,137.57,83.11],["L",137.81,88.88],["Q",138.04,95.71,141.09,98.9],["Q",144.16,102.07,148.62,102.07],["Q",152.46,102.07,155.21,99.63],["Q",157.96,97.17,157.96,92.37],["Q",157.96,89.59,157.11,87.27],["Q",156.29,84.93,154.48,82.23],["Q",152.69,79.51,149.55,75.67],["Q",145.48,70.4,143.49,66.62],["Q",141.53,62.84,141.53,58.77],["Q",141.53,51.21,146.27,46.64],["Q",151.02,42.07,158.31,42.07],["Q",161.57,42.07,164.61,43.03],["Q",167.69,44,169.74,45.93],["Q",170.79,46.75,170.44,48.07],["L",167.07,64.16],["Q",166.72,65.71,165.64,65.71],["Q",164.55,65.71,164.32,64.04],["L",163.97,58.27],["Q",163.5,51.09,162.09,47.98],["Q",160.72,44.85,156.41,44.85],["Q",152.57,44.85,150.17,47.49],["Q",147.77,50.12,147.77,53.84],["Q",147.77,57.8,149.91,61.11],["Q",152.07,64.39,155.79,69.43],["Q",160.72,75.93,162.45,79.77],["Q",164.2,83.61,164.2,87.56],["Q",164.2,92.6,161.98,96.56],["Q",159.78,100.51,156.06,102.8],["Q",152.34,105.08,147.88,105.08],["Z"],["M",185.19,105.08],["Q",178.83,105.08,174.99,100.1],["Q",171.15,95.12,171.15,86.01],["Q",171.15,78.07,173.97,70.28],["Q",176.81,62.49,181.35,56.13],["Q",185.92,49.77,191.37,45.93],["Q",196.85,42.07,202,42.07],["Q",207.63,42.07,210.09,44.79],["Q",212.55,47.49,212.55,52.03],["Q",212.55,57.45,208.77,62.78],["Q",204.99,68.11,198.2,72.33],["Q",191.43,76.52,182.32,78.57],["Q",179.68,79.16,179.56,81.56],["Q",179.45,82.41,179.45,83.32],["Q",179.45,84.2,179.45,85.04],["Q",179.45,91.87,181.79,95.36],["Q",184.13,98.84,188.21,98.84],["Q",192.75,98.84,196.99,94.65],["Q",201.27,90.44,204.17,82.76],["Q",204.52,81.68,205.61,81.68],["Q",206.31,81.68,206.49,82.29],["Q",206.69,82.88,206.43,83.73],["Q",202.59,94.27,197.14,99.69],["Q",191.69,105.08,185.19,105.08],["Z"],["M",180.76,74],["Q",180.53,74.85,181.06,75.41],["Q",181.61,75.93,182.43,75.67],["Q",189.88,73.65,194.91,69.52],["Q",199.95,65.36,202.53,60.2],["Q",205.11,55.04,205.11,50.12],["Q",205.11,45.08,201.15,45.08],["Q",197.67,45.08,193.6,49.16],["Q",189.52,53.23,186.04,59.85],["Q",182.55,66.44,180.76,74],["Z"],["M",223.21,105.08],["Q",219.14,105.08,216.86,101.86],["Q",214.57,98.61,216.13,91.4],["L",226.09,47.96],["Q",226.44,46.17,224.65,46.17],["L",220.08,46.17],["Q",218.41,46.17,218.41,44.59],["Q",218.41,43.77,219,43.3],["Q",219.61,42.8,220.46,42.8],["L",224.77,42.8],["Q",227.52,42.8,228.02,40.28],["L",230.89,27.45],["Q",231.24,26.13,232.56,26.13],["L",237.48,26.13],["Q",239.18,26.13,238.8,27.68],["L",235.81,41.01],["Q",235.46,42.8,237.25,42.8],["L",244.07,42.8],["Q",246.13,42.8,246.13,44.35],["Q",246.13,46.17,243.61,46.17],["L",237.13,46.17],["Q",234.49,46.17,233.88,48.69],["L",223.8,92.6],["Q",223.21,95.24,223.98,96.73],["Q",224.77,98.23,226.7,98.23],["Q",229.46,98.23,231.8,95.12],["Q",234.14,91.99,236.78,83.23],["Q",237.25,81.68,238.33,81.68],["Q",239.18,81.68,239.42,82.41],["Q",239.65,83.11,239.04,85.04],["Q",236.78,93.19,234.05,97.53],["Q",231.36,101.83,228.61,103.47],["Q",225.85,105.08,223.21,105.08],["Z"]],"*":[["M",31.44,53.84],["Q",29.27,53.61,28.36,52],["Q",27.48,50.36,27.95,48.57],["Q",28.45,46.75,29.5,45.2],["Q",30.59,43.65,31.96,41.74],["Q",33.37,39.81,34.45,36.91],["Q",34.69,36.21,34.25,35.97],["Q",33.84,35.71,33.25,36.09],["Q",29.03,38.49,27.1,40.84],["Q",25.2,43.15,22.56,44.12],["Q",20.89,44.85,19.13,44.26],["Q",17.4,43.65,16.67,41.6],["Q",16.08,39.55,17.08,37.82],["Q",18.11,36.09,19.8,35.36],["Q",21.71,34.65,23.5,34.83],["Q",25.31,35.01,27.54,35.06],["Q",29.77,35.12,32.75,34.27],["Q",34.57,33.92,33.11,32.84],["Q",30.73,31.17,28.56,30.7],["Q",26.4,30.2,24.64,29.85],["Q",22.91,29.47,21.47,28.27],["Q",20.16,27.21,19.92,25.37],["Q",19.69,23.49,21.24,21.68],["Q",22.91,20.01,24.76,19.89],["Q",26.63,19.77,27.83,20.83],["Q",29.27,22.03,30,23.67],["Q",30.73,25.28,31.61,27.27],["Q",32.52,29.23,34.45,31.52],["Q",34.8,31.99,35.21,31.81],["Q",35.65,31.64,35.77,30.93],["Q",36.12,27.8,35.68,25.72],["Q",35.27,23.61,34.92,21.82],["Q",34.57,20.01,34.92,18.19],["Q",35.27,16.4,36.77,15.14],["Q",38.29,13.88,40.55,14.23],["Q",42.71,14.47,43.62,16.11],["Q",44.53,17.72,44.03,19.51],["Q",43.68,21.32,42.54,22.88],["Q",41.4,24.43,40.02,26.3],["Q",38.64,28.15,37.56,31.17],["Q",37.44,31.87,37.73,32.19],["Q",38.03,32.49,38.64,32.13],["Q",41.51,30.55,43.18,29],["Q",44.88,27.45,46.26,26.07],["Q",47.64,24.69,49.45,23.96],["Q",51.12,23.23,52.85,23.84],["Q",54.61,24.43,55.31,26.48],["Q",55.93,28.53,54.9,30.26],["Q",53.88,31.99,52.21,32.72],["Q",50.39,33.31,48.52,33.19],["Q",46.67,33.07,44.44,32.96],["Q",42.25,32.84,39.23,33.8],["Q",37.44,34.16,38.88,35.24],["Q",41.28,36.79,43.42,37.35],["Q",45.59,37.88,47.37,38.26],["Q",49.19,38.61,50.51,39.81],["Q",51.83,40.89,52.06,42.74],["Q",52.32,44.59,50.77,46.4],["Q",49.19,48.07,47.31,48.19],["Q",45.47,48.31,44.15,47.25],["Q",42.83,46.05,42.1,44.5],["Q",41.4,42.92,40.49,40.95],["Q",39.61,38.96,37.68,36.68],["Q",37.21,36.21,36.77,36.32],["Q",36.36,36.44,36.24,37.17],["Q",36.01,40.16,36.36,42.33],["Q",36.71,44.47,37.12,46.23],["Q",37.56,47.96,37.09,49.89],["Q",36.71,51.68,35.21,52.94],["Q",33.72,54.2,31.44,53.84],["Z"]]};
const tones=[['#bbdd99','#cee8ae'],['#9ca9bf','#bac5d7'],['#7bbcec','#a1d6fd']];
const runs=Object.entries(glyphs).map(([word,list],i)=>{
 const [origin,width,cy,height]=[[6.72,385.1,79.325,118.55],[5.74,433.95,80.2,116.8],[6.59,292.46,60.025,90.35],[6.59,292.46,60.025,90.35]][i];
 const x0=[401,1084,1165,1165][i],y0=i<2?364.5:540;
 return list.map(([op,...args])=>{let v=[];for(let j=0;j<args.length;j+=2){
   const x=args[j]+(i===3?243.12:0),y=args[j+1];v.push([x+x0,y+y0,(x-origin)/width,(y-cy)/height])
 }return [op,v]});
});
function sample(f,v,config){
 const s=R.adjust(T.sample(f,v,config)),k=s.returnShot;
 s.style=k.complete?0:s.plate==='prep'?2:s.plate==='ink'?0:1;
 s.tone=tones[s.style];
 if(k.needsBoth){
   const t=k.mix*k.mix*(3-2*k.mix);
   s.tone=tones[2].map((c,i)=>'#'+[1,3,5].map(j=>Math.round(parseInt(c.slice(j,j+2),16)*(1-t)+parseInt(tones[0][i].slice(j,j+2),16)*t).toString(16).padStart(2,'0')).join(''));
 }
 return s;
}
function size(i,f){
 const isArc=i.phase==='arc',dress=i.phase==='dress';
 const progress=dress?Math.min(1,Math.max(0,Math.abs(i.x-(i.slot===0?609:i.slot===1?1346:i.slot===2?600:1359))/(i.slot<2?270:384))):0;
 const t=Math.min(1,Math.max(0,(f-133)/4.8)),land=t*t*(3-2*t);
 const size=isArc?1.07-.439*land:dress?.663+progress*(i.slot<2?.35:.255):i.phase==='anticipate'?.663:.631;
 return {side:i.w*size,disc:i.w*.775,strength:isArc?land:dress?0:1,shadow:isArc?1-land:dress?1:0};
}
function path(i,lens){return runs[i].map(([op,pts])=>op+pts.flatMap(p=>T.titlePoint(i,...p,lens)).map(n=>Math.round(n*1000)/1000).join(' ')).join('')}
return {T,R,runs,path,sample,size};

})();
})();