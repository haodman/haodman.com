// Temporary letterpress, metal hardware and the incoming outfit. The original
// type stays in the page as live, selectable text with its original kerning.
(() => {
  'use strict';
  const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
  const title=$('wordmark'),labels=[$('social'),$('avatar')],script=$('closet');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const {shots,catalog}=window.Closet;
  const svg=(tag,attrs,parent)=>{
    const e=document.createElementNS(NS,tag);
    for(const [key,val] of Object.entries(attrs))e.setAttribute(key,val);
    parent.append(e);return e;
  };
  const group=(parent,tf)=>svg('g',tf?{transform:tf}:{},parent);
  const at=(parent,x,y)=>group(parent,'translate('+x+' '+y+')');
  const layer=svg('g',{id:'closet-motion','aria-hidden':'true','pointer-events':'none'},title);
  const defs=svg('defs',{},title.parentElement);
  // Polished metal in studio light. The narrow white bands define the bevels.
  const metal=[[0,'#111114'],[.06,'#6f6e71'],[.13,'#fcfcff'],[.22,'#9c9c9d'],[.29,'#3a3b3e'],[.34,'#171717'],[.41,'#a5a5a7'],[.47,'#fdfdff'],[.6,'#878688'],[.68,'#121214'],[.71,'#494749'],[.78,'#d3d1ce'],[.84,'#fff'],[.94,'#55565b'],[1,'#171717']];
  for(const [name,attrs] of [['foil',{x1:'.12',y1:'0',x2:'.87',y2:'1'}],['bevel',{x1:'.85',y1:'0',x2:'.2',y2:'1'}],['zip',{x1:'0',y1:'0',x2:'1',y2:'.14'}]]){
    const g=svg('linearGradient',{id:'sa-'+name,...attrs},defs);
    for(const [offset,color] of metal)svg('stop',{offset,'stop-color':color},g);
  }
  const shape={
    eyelet:'<ellipse rx="28" ry="30" fill="none" stroke="#323234" stroke-width="11"/><ellipse rx="28" ry="30" fill="none" stroke="url(#sa-foil)" stroke-width="10"/><ellipse rx="28" ry="30" fill="none" stroke="url(#sa-bevel)" stroke-width="6.3"/><ellipse rx="27" ry="29" fill="none" stroke="white" stroke-opacity=".65" stroke-width="1.4"/><path d="M-27-13C-24-22-16-29-8-30M14 25Q23 21 26 12" stroke="white" fill="none" stroke-linecap="round" stroke-width="2.1"/>',
    zip:'<g transform="rotate(9)"><rect x="-6.8" y="-48" width="13.6" height="96" fill="#212122"/>'+
      Array.from({length:13},(_,i)=>'<path d="M-6 '+(i*7-45)+'h7m-2 3.5h7" stroke="#d7d7d9" stroke-width="2.4"/>').join('')+
      '<path d="M-10-20H10L8 3H-8Z" fill="url(#sa-zip)" stroke="#111"/><path d="M-2-13h4V-1h-4Z" fill="#1d1e21"/><g transform="rotate(14 0 -7)"><path fill-rule="evenodd" d="M-6-10H6L9 30H-9ZM-3 4H3V23H-3Z" stroke="#4c4a4b" fill="url(#sa-foil)"/><path d="M-5-4L-7 27" stroke="white" stroke-width="1.5"/></g></g>',
    pin:'<g transform="rotate(18)"><path fill="none" d="M-5 30L-7 -34Q-8-46 0-46Q8-46 7-34L5 30C6 48-6 48-6 34C-6 25 6 25 6 35" stroke="#323235" stroke-width="4.3"/><path d="M-5 30L-7 -34Q-8-46 0-46Q8-46 7-34L5 30C6 48-6 48-6 34C-6 25 6 25 6 35" stroke="url(#sa-bevel)" stroke-width="3" fill="none"/><path d="M-9-23V-40Q0-56 9-40V-27L-3-33V-22Z" fill="url(#sa-foil)" stroke="#333338" stroke-width="1.3"/></g>',
    buckle:'<g transform="rotate(-10)"><path d="M-40-18H40V18H-40Z" fill="#181719"/><path d="M-40-14H40M-40 14H40" stroke="#a5a29f" stroke-width=".9" stroke-dasharray="3 2"/><rect x="-27" y="-24" width="53" height="48" rx="10" fill="none" stroke="#262425" stroke-width="8.5"/><rect x="-27" y="-24" width="53" height="48" rx="10" fill="none" stroke="url(#sa-bevel)" stroke-width="7"/><rect x="-27" y="-24" width="53" height="48" rx="10" fill="none" stroke="url(#sa-foil)" stroke-width="3.5"/><path d="M-29-3H13V3H-29Z" fill="url(#sa-foil)"/><circle cx="12" cy="0" r="4.5" fill="#ddd" stroke="#504d49" stroke-width="1.8"/><circle cx="12" cy="0" r="2.8" fill="#0b0a0a"/></g>',
    bars:'<g transform="skewX(-15)"><path d="M-18-38V38M8-38V38" stroke="#121212" stroke-width="11"/><path d="M-5-38V38" stroke="currentColor" stroke-width="8"/></g>',
    seam:'<g transform="rotate(15)"><path d="M-4-48H4V48H-4Z" fill="currentColor"/><path d="M-9-48V48" stroke="#141414" stroke-width="1.8" stroke-dasharray="5 3"/></g>',
    button:'<circle r="29" fill="url(#sa-foil)" stroke="#242427" stroke-width="1.2"/><circle r="25" fill="#141415" stroke="#fff" stroke-width="1.3"/><circle r="19.8" fill="none" stroke="#716f74" stroke-width="1.6"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3.5" d="M-7-7L7 7M7-7L-7 7"/>'
  };
  for(const [id,ink] of Object.entries(shape))svg('g',{id:'trim-'+id},defs).innerHTML=ink;
  // The accent and the flat lay belong to the actual incoming character.
  const details={
    D:['ink-bag','#cd699e',87], C:['07.01','#a82435',101], B:['11.04','#78405b',122],
    G:['04.03','#8d8146',106], V:['02.06','#79a6ba',108], A:['13.01','#937968',98],
    E:['24.04','#536a89',120], F:['08.01','#ccaa5c',103], I:['04.01','#887347',102],
    P:['07.04','#a42233',94],W:['25.02','#65769a',99], X:['10.05','#70a5cc',103],
    Z:['05.05','#a2724b',109],Y:['17.03','#752635',104],AA:['09.07','#ac9369',99],
    AB:['11.02','#774a60',103],AC:['11.04','#62394c',120],
    AD:['01.04','#8b443d',112],AE:['01.06','#9d5435',107],AF:['curl-bag','#8d3c50',101]
  };
  const typefaces={
    italic:'italic 400 131px "Instrument Serif",serif',
    heavy:'700 120px "Instrument Sans",sans-serif',
    foil:'italic 400 132px "Instrument Serif",serif',
    tag:'italic 400 67px "Instrument Serif",serif'
  };
  // Geometry is read just once after the local fonts are ready. The
  // animation only changes ink and transform, never the flow of the page.
  let grid=[],star,history=[],previous='',events=[],jobs=[],pulse=0;
  function measure(){
    if(labels.some(w=>w.getNumberOfChars()!==6)||script.getNumberOfChars()!==7){grid=[];return;}
    grid=labels.map(word=>{
      const p=[...word.textContent].map((_,i)=>word.getStartPositionOfChar(i).x);
      p.push(word.getEndPositionOfChar(5).x);
      return {p,y:word.getStartPositionOfChar(0).y,label:word.textContent};
    });
    star=script.getStartPositionOfChar(6);
  }
  const ready=Promise.all([document.fonts.load('400 120px "Instrument Sans"','Social Avatar'),document.fonts.load('italic 400 120px "Instrument Serif"','Closet*')]).then(measure,()=>{});
  const changes=new MutationObserver(()=>{reset();measure()});
  for(const word of [...labels,script])changes.observe(word,{subtree:true,childList:true,characterData:true,attributeFilter:['x','y','font-family','font-size','letter-spacing']});
  function reset(){
    cancelAnimationFrame(pulse);pulse=0;
    for(const job of jobs)job.cancel();
    jobs=[];events=[];layer.replaceChildren();
    for(const word of labels)word.style.removeProperty('opacity');
  }
  function ink(node,text,x,y,style,fill,width){
    const res=svg('text',{x,y,fill,style:'font:'+typefaces[style]+';letter-spacing:0px;',
        'text-anchor':'middle',textLength:width,lengthAdjust:'spacingAndGlyphs'},node);
    res.textContent=text;return res;
  }
  // Each score uses one featured accessory or garment. Silhouettes avoid
  // the face. The substitution rolls through the type, then releases in steps.
  const scores={
    hardware:[
      [[0,1,'italic',25,605],[1,2,'eyelet',71,558],[3,4,'zip',103,468],[4,6,'tag',4,386]],
      [[0,1,'heavy',10,348],[2,3,'italic',75,425],[3,4,'seam',106,490],[4,6,'piece',130,688]]
    ],
    tailoring:[
      [[0,1,'foil',105,552],[1,2,'heavy',72,404],[2,4,'piece',40,642],[4,6,'italic',0,520]],
      [[0,1,'italic',0,344],[1,2,'bars',55,466],[2,3,'button',96,518],[4,6,'tag',147,635]]
    ],
    runway:[
      [[0,1,'heavy',28,413],[1,2,'eyelet',78,585],[2,3,'italic',103,507],[3,4,'pin',49,545],[4,6,'buckle',0,394]],
      [[0,1,'foil',41,413],[1,2,'italic',77,504],[2,4,'piece',105,630],[4,6,'italic',178,705]]
    ]
  };
  // In the stacked lockup the middle two letters cross the actor's head.
  // Use an outer initial for the larger cutouts, keeping the original beat.
  const narrow={
    hardware:scores.hardware,
    tailoring:[
      [[0,1,'piece',40,642],[1,2,'heavy',72,404],[2,4,'foil',105,552],[4,6,'italic',0,520]],
      scores.tailoring[1]
    ],
    runway:[
      scores.runway[0],
      [[0,1,'piece',105,630],[1,2,'italic',77,504],[2,4,'foil',41,413],[4,6,'italic',178,705]]
    ]
  };
  function select(opening){
    if(!history.length)history=Object.keys(scores);
    const options=history.filter(x=>x!==previous);
    previous=opening?'hardware':options[Math.floor(Math.random()*options.length)];
    history.splice(history.indexOf(previous),1);return previous;
  }
  function placeMark(node,kind,width,str,accent,piece,size,when,duration){
    let moving=group(node);
    if(kind==='piece'){
      const g=group(moving,'rotate(-9)');
      const src=Delivery.piece(catalog[piece],Delivery.current);
      svg('image',{href:src,x:-size/2,y:-size/2-3,width:size,height:size,'preserveAspectRatio':'xMidYMid meet'},g);
    }else if(kind==='tag'){
      const label=group(moving,'rotate(7)');
      svg('rect',{x:-width*.49,y:-34,width:width*.98,height:68,fill:'#151416'},label);
      svg('path',{d:'M'+(-width*.435)+' -29H'+width*.435+'M'+(-width*.435)+' 29H'+width*.435,
        stroke:'#fff','stroke-dasharray':'3 2','stroke-width':1,opacity:'.85'},label);
      ink(label,str,0,21,'tag','#f9f7f1',width*.66);
    }else if(typefaces[kind]){
      const color=kind==='foil'?'url(#sa-foil)':kind==='italic'?accent:'#0a090a';
      ink(moving,str,kind==='italic'||kind==='foil'?-2:0,33,kind,color,width*(kind==='heavy'?1:.95));
    }else{
      svg('use',{href:'#trim-'+kind,color:accent},moving);
    }
    if(['piece','buckle','zip','pin','tag'].includes(kind)){
      const angle=kind==='piece'?13:7;
      jobs.push(moving.animate([{transform:'rotate('+(-angle)+'deg)'},{transform:'rotate(2deg)',offset:.54},{transform:'rotate(0deg)'}],
        {duration:duration-16,delay:when,easing:'cubic-bezier(.2,.68,.34,1)',fill:'both'}));
    }
  }
  function write(i,score,base,detail){
    const {p,y,label}=grid[i],side=group(layer);
    side.dataset.line=labels[i].id;
    const [part,accent,nativeSize]=detail;
    const size=$('stage').classList.contains('portrait')?Math.min(nativeSize,81):nativeSize;
    for(let k=0;k<6;){
      const spec=score.find(s=>s[0]===k),end=spec?.[1]||k+1;
      const text=svg('text',{x:p[k],y},side);
      text.textContent=label.slice(k,end);
      if(spec){
        const [,,kind,lead,tail]=spec;
        // Keep the attack of the cut. Let the accessories stay legible
        // after the 510–575 ms body movement, then release in a cascade.
        const when=base+lead,stop=base+Math.round(52+1.42*tail);
        const mark=at(side,(p[k]+p[end])/2+1,y-33);
        mark.dataset.mark=kind;
        mark.style.opacity=0;
        placeMark(mark,kind,p[end]-p[k],text.textContent,accent,part,size,when,stop-when);
        events.push([when,text,mark],[stop,mark,text]);
      }
      k=end;
    }
    labels[i].style.opacity=0;
  }
  function glint(when,blue=false){
    const line=group(layer);
    line.dataset.line=script.id;
    const holder=at(line,star.x+26,star.y-73);
    const flare=svg('path',{d:'M0-30L2-3L19 0L2 3L0 30L-2 3L-19 0L-2-3Z',
      fill:blue?'#7dadcf':'url(#sa-bevel)'},holder);
    jobs.push(flare.animate([
      {opacity:0,transform:'translate(-13px,12px) rotate(16deg) scale(.2)'},
      {opacity:1,transform:'translate(0,-2px) rotate(30deg) scale(1.15)',offset:.42},
      {opacity:0,transform:'translate(18px,-13px) rotate(44deg) scale(.1)'}
    ],{delay:when,duration:240,fill:'both',easing:'ease-out'}));
  }
  function align(){
    // A rotation can happen in the middle of a transition. Carry the glyphs
    // with their own baseline without restarting the animation or the video.
    for(const line of layer.children){
      const matrix=$(line.dataset.line).getAttribute('transform');
      if(matrix)line.setAttribute('transform',matrix);
      else line.removeAttribute('transform');
    }
  }
  function run(){
    align();
    events.sort((a,b)=>a[0]-b[0]);
    const end=Math.max(events.at(-1)?.[0]||0,...jobs.map(a=>a.effect.getComputedTiming().endTime))+4;
    const began=performance.now();
    const tick=()=>{
      const time=performance.now()-began;
      if(time>=end-.05||document.hidden||reduced.matches){reset();return;}
      while(events[0]?.[0]<=time){
        const [,off,on]=events.shift();off.style.opacity=0;on.style.opacity=1;
      }
      pulse=requestAnimationFrame(tick);
    };
    tick();
  }
  function enter(dir,lead,opening){
    reset();
    if(!grid.length||reduced.matches||document.hidden)return;
    const key=$('source').dataset.key,id=select(opening);
    const look=shots.find(s=>s.key===key).look;
    const entry=details[key];
    const detail=entry&&catalog[entry[0]]?entry:[window.Closet.looks[look].top[0],'#91687c',98];
    layer.dataset.effect=id;
    const base=opening?48:lead+52;
    const lines=($('stage').classList.contains('portrait')?narrow:scores)[id];
    for(let i=0;i<2;i++)write(i,lines[i],base+((dir>0?i:1-i)*94),detail);
    glint(base+910);run();
  }
  function wink(){
    reset();if(!grid.length||document.hidden||reduced.matches)return;
    layer.dataset.effect='wink';glint(0,true);run();
  }
  window.Lettering={ready,reset,enter,wink,align};
})();
