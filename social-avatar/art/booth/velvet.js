// A gathered cotton velvet curtain, for the 203 × 482 booth aperture.
// No textures, libraries or remote requests. Coordinates in cabinet design units.
(() => {
  'use strict';
  const W=207.2,H=482.48,sin=Math.sin,cos=Math.cos;
  const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(x,max));
  const smooth=x=>(x=clamp(x),x*x*(3-2*x));
  // Positions across the rail, middle and hem of an unevenly gathered fabric.
  // Each pair is (horizontal, depth). Small reversed sections tuck under a
  // larger pleat. Depth testing retains the nearer lip wherever folds overlap.
  const guides=[
    [-16,-5, -19,-4, -22,-2],[-9,6, -8,11, -10,10],
    [-1,8, -3,12, -3,7],[5,3, 3,5, 5,-2],[8,-8, 6,-7, 8,-9],
    [11,-12,6,-11,9,-12],[12,-7,9,-6,12,-8],
    [18,7,13,11,17,8],[26,10,19,15,23,11],[32,4,26,9,27,4],
    [34,-6,27,-10,28,-11],[33,-12,28,-13,29,-14],[36,-15,32,-12,31,-9],
    [40,-7,36,1,33,1],[43,1,41,4,35,7],[46,2,44,0,38,8],
    [49,-3,47,-7,41,2],[51,-7,46,-10,43,-6],[55,-8,49,-9,45,-8],
    [60,7,54,5,49,2],[69,13,62,15,55,11],[79,11,71,13,61,15],
    [84,1,75,6,68,11],[85,-4,76,-3,72,7],[88,-9,81,-8,73,-3],
    [91,-5,84,-5,74,-10],[96,4,87,4,77,-5],[98,5,89,6,80,1],
    [100,2,91,2,83,6],[101,-9,91,-9,86,4],[103,-12,94,-14,87,-4],
    [106,-7,98,-6,89,-8],[111,4,100,5,91,3],[118,8,106,10,94,10],
    [124,4,112,6,99,11],[125,-5,113,-4,103,3],[127,-12,114,-11,103,-7],
    [130,-10,117,-8,105,-12],[135,-1,121,-3,107,-9],
    [140,3,124,3,109,2],[142,2,126,5,112,3],[145,-6,130,1,114,-3],
    [148,-10,131,-6,115,-8],[151,-4,134,2,117,0],
    [156,7,139,10,121,8],[162,11,145,13,126,8],
    [167,4,149,8,129,4],[168,-4,150,-1,128,-3],[166,-10,149,-6,125,-7]
  ];
  const steps=5,C=(guides.length-1)*steps+1,R=61,F=10;
  const spline=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  function geometry(){
    const profile=[],vtx=new Float32Array(R*C*F),faces=new Uint16Array((R-1)*(C-1)*6);
    let u=0;
    for(let i=0;i<C;i++){
      const g=i/steps,j=Math.floor(g),p=guides[j].map((_,k)=>spline(guides[Math.max(0,j-1)][k],guides[j][k],
          guides[Math.min(j+1,guides.length-1)][k],guides[Math.min(j+2,guides.length-1)][k],g-j));
      if(i)u+=Math.hypot(p[2]-profile[i-1][2],p[3]-profile[i-1][3]);
      p.push(u);profile.push(p);
    }
    const span=u;
    for(const p of profile){
      const t=p[6]/span;
      p.push(t,sin(t*12+.7),cos(t*12+.7),sin(t*23),cos(t*23),
        399.8 + p[5]*.19 + 1.9*sin(9*t-.4) + 1.3*sin(25*t+.6) + .45*sin(71*t));
    }
    for(let r=0,n=0;r<R-1;r++)for(let x=0;x<C-1;x++){
      const k=r*C+x;faces[n++]=k;faces[n++]=k+C;faces[n++]=k+1;
      faces[n++]=k+1;faces[n++]=k+C;faces[n++]=k+C+1;
    }
    function update(time){
      const drift=1.18*time,drift2=1.78*time;
      for(let r=0;r<R;r++){
        const v=r/(R-1),q=1-v,a=q*q,b=2*v*q,c=v*v;
        const bend=v*(.2+.8*v),row=F*C*r;
        const w0=bend*(5.1*sin(drift-2.1*v+.4)+1.85*sin(drift2-3.9*v+.65)+.8*cos(.64*time-.8*v));
        const w1=sin(1.71*time-6.8*v+.63),w2=cos(1.71*time-6.8*v+.63);
        const w3=cos(1.12*time-3.5*v),w4=sin(1.12*time-3.5*v);
        const gather=sin(v*13.5+.4)*.44+sin(v*7.2+.5)*.73;
        const arc=4*v*(1-v)*(.7+1.94*sin(time*.98-4.6*v+.67));
        let edge=0;
        for(let x=0,j=row;x<C;x++,j+=F){
          const p=profile[x],u=p[7],swirl=(w1*p[8]+w2*p[9]),draft=(w3*p[10]+w4*p[11]);
          const sway=w0*(.19+.81*u*u)+v*(.72*swirl+.41*draft)+arc*u*u;
          vtx[j]=a*p[0]+b*p[2]+c*p[4]+sway+gather*(p[10]*.65+p[9]*.22);
          vtx[j+1]=-1+(p[12]+1)*v+c*(.39*swirl+.24*draft-.009*w0*w0);
          vtx[j+2]=a*p[1]+b*p[3]+c*p[5]+v*(1.6*draft+.83*swirl)+gather*p[8];
          vtx[j+3]=p[6];vtx[j+4]=v*400;
          edge=Math.max(edge,vtx[j]);
        }
        for(let x=0,j=row;x<C;x++,j+=F)vtx[j+5]=edge-vtx[j];
      }
      for(let r=0;r<R;r++){
        const row=r*C*F;
        for(let x=0,j=row;x<C;x++,j+=F){
          const l=x?j-F:j,h=x<C-1?j+F:j,up=r?j-F*C:j,down=r<R-1?j+F*C:j;
          const dx=vtx[h]-vtx[l],dy=vtx[h+1]-vtx[l+1],dz=vtx[h+2]-vtx[l+2],
                vx=vtx[down]-vtx[up],vy=vtx[down+1]-vtx[up+1],vz=vtx[down+2]-vtx[up+2];
          let nx=dy*vz-dz*vy,ny=dz*vx-dx*vz,nz=dx*vy-dy*vx;
          const inv=(nz<0?-1:1)/Math.sqrt(nx*nx+ny*ny+nz*nz+.00001);
          nx*=inv;ny*=inv;nz*=inv;
          const z=vtx[j+2],X=vtx[j],Y=vtx[j+1];
          let left=0,right=0;
          for(let d=3;d<=25;d+=4){
            const m=j-d*F,n=j+d*F;
            if(x>=d)left=Math.max(left,(vtx[m+2]-z)-.79*Math.abs(X-vtx[m]));
            if(x+d<C)right=Math.max(right,(vtx[n+2]-z)-.79*Math.abs(vtx[n]-X));
          }
          const ao=1/(1+.067*left+.05*right);
          const key=clamp(.69*nz-.56*nx-.46*ny),fill=clamp(.48*nz+.78*nx+.22*ny);
          const exposure=(.27+.73*smooth(Y/52))*(.96+.066*cos(Y*.013-.95))*(1-.23*smooth((Y-328)/72))*(.72+.28*smooth(X/13));
          const velvet=(1-nz)*(1-nz);
          const energy=(.20+key*.72/(1+.07*left)+.26*fill+.12*velvet)*ao*(.89+.013*z)*exposure;
          vtx[j+6]=energy;
          vtx[j+7]=velvet*ao*exposure;
          vtx[j+8]=key*.78+fill*.22;
          vtx[j+9]=smooth((Y-355)/48);
        }
      }
      return vtx;
    }
    return {faces,update};
  }
  const vs=`
    attribute vec3 pos,cloth;
    attribute vec4 light;
    varying highp vec3 uv;
    varying highp vec4 shade;
    uniform float shadow;
    void main() {
      vec2 xy=pos.xy+shadow*vec2(14.,13.);
      gl_Position=vec4(2.*xy.x/207.2-1.,1.-2.*xy.y/482.48,-pos.z/56.+shadow*.58,1.);
      uv=cloth;shade=light;
    }`;
  const fs=`
    precision highp float;
    varying highp vec3 uv;
    varying highp vec4 shade;
    uniform sampler2D pile;
    uniform float shadow;
    void main(){
      float hem=400.-uv.y;
      if (shadow>.5) {
        float a=.59*smoothstep(.0,20.,uv.z)*smoothstep(0.,18.,hem);
        gl_FragColor=vec4(.055,.006,.004,a);
        return;
      }
      vec2 p=uv.xy;
      float fine=texture2D(pile,p*vec2(.011,.007)).r-.5;
      float nap=texture2D(pile,p*vec2(.0016,.00064)).r-.5;
      float cloud=texture2D(pile,p*vec2(.00020,.00010)).r-.5;
      float sheen=shade.y;
      float fibre=texture2D(pile,p*vec2(.0065,.00022)).r-.5;
      float slub=texture2D(pile,p*vec2(.0024,.000034)).r-.5;
      float e=shade.x*(1.+.224*fine+.07*nap+.11*cloud+.051*fibre+.04*slub);
      float welt=exp(-abs(hem-5.5)*1.8),thread=exp(-abs(hem-6.25)*2.2);
      e*=1.-.22*welt+.11*thread-.17*(1.-smoothstep(.0,4.8,hem));
      e+=.044*exp(-abs(hem-1.2)*2.);
      vec3 color=vec3(.102,.009,.019)+vec3(.590,.047,.047)*e+
                 vec3(.074,.023,.012)*sheen+vec3(.033,.05,.025)*e*e;
      color+=vec3(.062,.022,.006)*shade.z*exp(-abs(uv.y-52.)*.013);
      color+=vec3(.030,.008,.003)*shade.w*e;
      gl_FragColor=vec4(color,1.);
    }`;
  function program(gl,mesh){
    const p=gl.createProgram(),compiled=[];
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      gl.attachShader(p,s);compiled.push(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(compiled.map(s=>gl.getShaderInfoLog(s)).join(' ')+gl.getProgramInfoLog(p));
    gl.useProgram(p);
    for(const s of compiled)gl.deleteShader(s);
    const shadow=gl.getUniformLocation(p,'shadow');
    const indices=gl.createBuffer(),buffer=gl.createBuffer(),noise=gl.createTexture();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.faces,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,R*C*F*4,gl.DYNAMIC_DRAW);
    for(const [name,count,offset] of [['pos',3,0],['cloth',3,3],['light',4,6]]){
      const idx=gl.getAttribLocation(p,name);gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,count,gl.FLOAT,false,F*4,offset*4);
    }
    gl.bindTexture(gl.TEXTURE_2D,noise);
    const grain=new Uint8Array(256*256);let seed=53;
    for(let j=0;j<grain.length;j++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;grain[j]=seed>>>24;}
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,grain);
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    return {draw(t){
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.update(t));
      gl.uniform1f(shadow,1);gl.drawElements(gl.TRIANGLES,mesh.faces.length,gl.UNSIGNED_SHORT,0);
      gl.uniform1f(shadow,0);gl.drawElements(gl.TRIANGLES,mesh.faces.length,gl.UNSIGNED_SHORT,0);
    },dispose(){
      gl.deleteTexture(noise);gl.deleteBuffer(indices);gl.deleteBuffer(buffer);gl.deleteProgram(p);
    }};
  }
  // The same lit cloth, rasterised once with a software depth buffer for
  // unavailable or lost WebGL contexts. No bitmap or CSS tube fallback.
  function still(canvas,mesh,t){
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const w=canvas.width,h=canvas.height,img=ctx.createImageData(w,h),dst=img.data;
    const points=mesh.update(t),faces=mesh.faces,zbuf=new Float32Array(w*h).fill(-100);
    const sx=w/W,sy=h/H;
    for(let q=0;q<faces.length;q+=3){
      const a=faces[q]*F,b=faces[q+1]*F,c=faces[q+2]*F;
      const x0=points[a]*sx,y0=points[a+1]*sy,x1=points[b]*sx,y1=points[b+1]*sy,x2=points[c]*sx,y2=points[c+1]*sy;
      const l=Math.max(0,Math.floor(Math.min(x0,x1,x2))),r=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2)));
      const top=Math.max(0,Math.floor(Math.min(y0,y1,y2))),bot=Math.min(h-1,Math.ceil(Math.max(y0,y1,y2)));
      const d=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
      if(Math.abs(d)<.00001)continue;
      for(let y=top;y<=bot;y++)for(let x=l;x<=r;x++){
        const u=((y1-y2)*(x+.5-x2)+(x2-x1)*(y+.5-y2))/d;
        const v=((y2-y0)*(x+.5-x2)+(x0-x2)*(y+.5-y2))/d,s=1-u-v;
        if(Math.min(u,v,s)<-.000001)continue;
        const z=points[a+2]*u+points[b+2]*v+points[c+2]*s,j=y*w+x;
        if(z<zbuf[j])continue;
        zbuf[j]=z;
        const hem=400-(points[a+4]*u+points[b+4]*v+points[c+4]*s);
        const rnd=Math.imul((x*33871+y*1171)^((y<<13)+(x>>2)),1597334677)>>>0;
        const e=(points[a+6]*u+points[b+6]*v+points[c+6]*s)*
          (1+.084*(rnd/4294967296-.5)+.018*sin(x*.036+y*.058)-.2*Math.exp(-Math.abs(hem-5.5)*1.8)-.16*(1-smooth(hem/4.8)));
        const rim=points[a+7]*u+points[b+7]*v+points[c+7]*s;
        const glow=(points[a+8]*u+points[b+8]*v+points[c+8]*s)*Math.exp(-Math.abs(348-hem)*.013);
        dst[j*4]=26+150*e+19*rim+8*e*e+16*glow;
        dst[j*4+1]=2+12*e+6*rim+13*e*e+6*glow;
        dst[j*4+2]=5+12*e+3*rim+6*e*e+2*glow;dst[j*4+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
  }
  const handles=new WeakMap();
  function mount(canvas,options={}){
    if(!canvas)return null;
    if(handles.has(canvas))return handles.get(canvas);
    const mesh=geometry(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const frameMS=1000/clamp(options.fps||30,1,30),canvasID=canvas.id,display=canvas.style.display;
    let gl=null,renderer=null,fallback=null,observer=null,visible=true,disposed=false;
    let frame=0,last=0,t=0,paused=!!options.paused;
    const backup=()=>{
      if(!gl)return canvas;
      if(!fallback){
        fallback=canvas.cloneNode(false);
        canvas.removeAttribute('id');
        canvas.after(fallback);
        if(handles.has(canvas))handles.set(fallback,handles.get(canvas));
      }
      canvas.style.display='none';fallback.style.display='block';return fallback;
    };
    const removeBackup=()=>{
      if(!fallback)return;
      handles.delete(fallback);
      fallback.remove();fallback=null;
      if(canvasID)canvas.id=canvasID;
      canvas.style.display=display;
    };
    const cancel=()=>{cancelAnimationFrame(frame);frame=0;last=0;};
    const paint=()=>{
      if(renderer)renderer.draw(t);
      else{
        const target=backup();target.width=canvas.width;target.height=canvas.height;
        still(target,mesh,t);
      }
    };
    const tick=now=>{
      if(!last)last=now;
      if(now-last>=frameMS-.5){
        t+=Math.min(.085,(now-last)/1000);
        last=now;paint();
      }
      frame=requestAnimationFrame(tick);
    };
    const sync=(draw=false)=>{
      if(disposed)return;
      cancel();
      if(document.hidden||!visible||!canvas.isConnected||canvas.closest('[hidden]'))return;
      const box=(fallback||canvas).getBoundingClientRect();
      if(!box.width||!box.height)return;
      const w=clamp(Math.round(box.width*devicePixelRatio),184,740);
      const h=clamp(Math.round(box.height*devicePixelRatio),454,1826);
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;draw=true;}
      if(draw)paint();
      if(renderer&&!paused&&!reduced.matches)frame=requestAnimationFrame(tick);
    };
    const refresh=()=>sync(true);
    function restore(){
      if(disposed)return;
      removeBackup();
      try{if(gl)renderer=program(gl,mesh);}catch(_){renderer=null;}
      refresh();
    }
    function lost(e){e.preventDefault();renderer=null;refresh();}
    if(!options.software){
      try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,
            depth:true,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'});}catch(_){}
    }
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',restore);
    document.addEventListener('visibilitychange',refresh);
    addEventListener('resize',refresh);
    if(reduced.addEventListener)reduced.addEventListener('change',refresh);else reduced.addListener(refresh);
    if('IntersectionObserver' in window){
      observer=new IntersectionObserver(rows=>{const on=rows[rows.length-1].isIntersecting;if(visible!==on){visible=on;sync(on);}});
      observer.observe(canvas.parentElement||canvas);
    }
    restore();
    const api={pause(){paused=true;cancel();},resume(){paused=false;sync();},refresh,
      seek(seconds){if(Number.isFinite(seconds)){t=seconds;refresh();}},
      get time(){return t;},get animated(){return !!frame;},get mode(){return renderer?'webgl':'still';},
      destroy(){
        if(disposed)return;
        disposed=true;cancel();observer?.disconnect();
        renderer?.dispose();removeBackup();
        document.removeEventListener('visibilitychange',refresh);removeEventListener('resize',refresh);
        canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restore);
        if(reduced.removeEventListener)reduced.removeEventListener('change',refresh);else reduced.removeListener(refresh);
        handles.delete(canvas);if(mounted===api)mounted=null;
      }
    };
    handles.set(canvas,api);if(fallback)handles.set(fallback,api);return api;
  }
  let mounted=null;
  function section(){
    const canvas=document.getElementById('pb-velvet-canvas');
    if(!canvas||canvas.closest('[hidden]')){mounted?.pause();return;}
    if(!mounted)mounted=mount(canvas);
    else mounted.resume();
  }
  window.BoothVelvet={mount,get current(){return mounted;}};
  addEventListener('closet-section',section);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',section,{once:true});else section();
})();
