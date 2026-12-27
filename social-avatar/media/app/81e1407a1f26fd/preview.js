// Explore and the Create preview share one navigation. The middle two
// tabs preview the lens only, then return to the section already open.
(() => {
  'use strict';
  const bar=document.getElementById('sections');
  const track=bar.querySelector('.section-track'), lens=track.querySelector('.section-lens');
  const tabs=[...track.querySelectorAll('button')];
  const booth=document.getElementById('booth'),root=document.getElementById('showcase');
  const hero=[...root.querySelectorAll('#stage,.dock,#fallback')];
  const single=hero.length===0;
  const route=()=>single||location.hash.toLowerCase()==='#create'?3:0;
  const title=document.title;
  let page=-1;
  function show(i){
    if(i===page)return;
    page=i;
    const creating=i===3;
    for(const [j,tab] of tabs.entries()){
      if(j===i)tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
    root.classList.toggle('on-create',creating);
    root.setAttribute('aria-label',creating?'Social Avatar · Create':'Social Avatar Closet Showcase');
    hero.forEach(el=>{el.inert=creating;});
    if(creating){
      const template=booth.querySelector('template');
      if(template){
        template.replaceWith(template.content);
        const curtain=document.createElement('script');
        curtain.src='art/booth/velvet.js';
        curtain.onload=()=>{if(window.BoothVelvet?.current)booth.classList.add('velvet-ready')};
        document.head.append(curtain);
      }
      if(window.BoothVelvet)booth.classList.add('velvet-ready');
    }
    booth.hidden=!creating;
    document.title=creating?'Social Avatar · Photo Booth · Coming soon':title;
    document.querySelector('meta[name="theme-color"]').content=creating?'#f9f8f5':'#ffffff';
    window.dispatchEvent(new Event('closet-section'));
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let selected=0,flight=null,release=0,pointer=null,landed=0;
  const shape=(pos,x=1,y=1)=>'translateX('+(100*pos)+'%) scale('+x+','+y+')';

  function move(to,returning=false){
    clearTimeout(release);
    const duration=returning?420:to===selected?245:315;
    const target=shape(to);
    // Pick up mid-flight if the user taps again before the spring settles.
    const current=new DOMMatrixReadOnly(getComputedStyle(lens).transform);
    const from=current.e/(track.getBoundingClientRect().width/tabs.length);
    flight?.cancel();
    tabs[selected].classList.remove('selected');
    tabs[to].classList.add('selected');
    selected=to;
    lens.style.transform=target;
    bar.classList.add('engaged');
    landed=performance.now()+(reduce.matches?0:duration);
    if(reduce.matches){
      flight=null;
      if(returning||to===page)bar.classList.remove('engaged');
      return;
    }
    const d=to-from;
    const frames=Math.abs(d)<.015?[
      {transform:shape(from,current.a,current.d)},
      {transform:shape(to,.956,1.06),offset:.27,easing:'cubic-bezier(.2,.85,.2,1.35)'},
      {transform:target}
    ]:[
      {transform:shape(from,current.a,current.d),easing:'cubic-bezier(.32,0,.66,.56)'},
      {transform:shape(from+d*.46,1.14+Math.min(.15,Math.abs(d)*.05),.89),offset:.29,easing:'cubic-bezier(.18,.42,.28,1)'},
      {transform:shape(to+Math.sign(d)*.035,.935,1.055),offset:.63,easing:'ease-in-out'},
      {transform:shape(to-Math.sign(d)*.011,1.016,.992),offset:.82,easing:'ease-out'},
      {transform:target}
    ];
    const anim=lens.animate(frames,{duration});
    flight=anim;
    anim.onfinish=()=>{
      if(flight!==anim)return;
      flight=null;
      if(returning||to===page)bar.classList.remove('engaged');
    };
  }
  function releaseLens(){
    clearTimeout(release);
    if(selected===page){
      if(!flight)bar.classList.remove('engaged');
      return;
    }
    // Leave the destination readable for a beat, even after a quick tap.
    release=setTimeout(()=>move(page,true),reduce.matches?460:Math.max(220,landed-performance.now()+305));
  }
  function commit(){
    if((selected===0||selected===3)&&selected!==page){
      if(single){location.assign('index.html'+location.search);return;}
      const hash=selected?'#create':'';
      try{history.pushState(null,'',location.href.split('#')[0]+hash);}
      catch{location.hash=hash;}
      show(selected);
    }
    releaseLens();
  }
  function reset(){
    clearTimeout(release);pointer=null;flight?.cancel();flight=null;
    tabs[selected].classList.remove('selected');tabs[page].classList.add('selected');
    selected=page;lens.style.transform=shape(page);bar.classList.remove('engaged');
  }
  track.addEventListener('pointerdown',e=>{
    const tab=e.target.closest('button');
    if(!tab||e.button!==0||!e.isPrimary)return;
    pointer=e.pointerId;
    tab.setPointerCapture(pointer);
    move(tabs.indexOf(tab));
  });
  track.addEventListener('pointermove',e=>{
    if(e.pointerId!==pointer)return;
    const {left,width}=track.getBoundingClientRect();
    const i=Math.max(0,Math.min(tabs.length-1,Math.floor((e.clientX-left)*tabs.length/width)));
    if(i!==selected)move(i);
  });
  track.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointer)return;
    pointer=null;
    const b=track.getBoundingClientRect();
    if(e.clientX<b.left-5||e.clientX>b.right+5||e.clientY<b.top-10||e.clientY>b.bottom+10)releaseLens();
    else commit();
  });
  track.addEventListener('lostpointercapture',e=>{
    if(e.pointerId===pointer){pointer=null;releaseLens();}
  });
  track.addEventListener('click',e=>{
    const tab=e.target.closest('button');
    if(!tab||e.detail!==0)return; // Keyboard, assistive technology or .click()
    move(tabs.indexOf(tab));commit();
  });
  track.addEventListener('keydown',e=>{
    const i=tabs.indexOf(e.target),n=tabs.length;
    if(i<0||e.metaKey||e.ctrlKey||e.altKey)return;
    const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1,Escape:page}[e.key];
    if(next===undefined)return;
    e.preventDefault();tabs[next].focus({preventScroll:true});
    if(e.key==='Escape'&&selected!==page)move(page,true);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  reduce.addEventListener('change',reset);
  function restore(){show(route());reset();}
  window.addEventListener('hashchange',restore);
  window.addEventListener('popstate',restore);
  restore();
})();
