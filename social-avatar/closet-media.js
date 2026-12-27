// Serve only same-origin, immutable, versioned MOVs from this release.
// HTML, photos, analytics and other routes never use this fetch handler.
'use strict';
const sizes={"fine/0ef5eca3cf5635/F.mov":3313442,"fine/11602273874f67/Y.mov":3444644,"fine/1c1f16123ec2e7/C.mov":2585245,"fine/225afc3bdf80d5/A.mov":2389285,"fine/27acba6349145e/G.mov":4554577,"fine/48766219f58787/D-look.mov":3645393,"fine/4a6d86b7ac1e47/P.mov":3907865,"fine/4d3aeb9654445b/V.mov":1638884,"fine/5e15b7b4cfd660/X.mov":2906566,"fine/69b4130bf37272/W.mov":2238811,"fine/6d915d9bb3ef5c/AA.mov":2562462,"fine/81836b21c176fd/AD.mov":4487505,"fine/8e3720104e3ff5/AE.mov":3602897,"fine/b1e657c4bfab10/I.mov":3884444,"fine/bbd15a86b35553/Z.mov":3396623,"fine/ce78c8001b3c84/AB-mix.mov":1932612,"fine/e3e3847db126e1/AF.mov":5292053,"lean/2939eaf17f61d4/AE.mov":607883,"lean/405e2d1bc88dc6/W.mov":367388,"lean/571e120502d11d/D-look.mov":651243,"lean/732739facd4777/G.mov":747175,"lean/77636710a7cd9e/Y.mov":523243,"lean/a106c81a197185/X.mov":447838,"lean/a57df99a11f489/AD.mov":710468,"lean/abcd5f11087f41/AB-mix.mov":344939,"lean/b22df83b8eb8ca/V.mov":283543,"lean/b7378adcfc4dd7/A.mov":389649,"lean/ba8473068fab5c/Z.mov":518762,"lean/c5b416bc47d777/C.mov":423926,"lean/c6dc5ffeafcad0/AA.mov":409359,"lean/ca4ef505a57cf7/AF.mov":953139,"lean/d7915f0d04a00a/F.mov":633990,"lean/e2bbbde73caa91/P.mov":679426,"lean/ec6c4bc099e98c/I.mov":608330,"lite/071210d5123db7/AD.mov":298442,"lite/09060dc3fe37f4/V.mov":132851,"lite/09ab07f1393e3e/AE.mov":260893,"lite/114a6f9dfa7906/C.mov":187018,"lite/19ec8f37b1c054/D-look.mov":278084,"lite/25749f7b3df215/A.mov":178649,"lite/3a0e94168894d5/AA.mov":170768,"lite/3a23746690ed34/AF.mov":391596,"lite/460430ab655d09/X.mov":200820,"lite/6438c54c45ff3c/AB-mix.mov":159044,"lite/7cadbbd080b590/F.mov":281262,"lite/8f9216fbd6d1db/G.mov":299554,"lite/aa1828d33be130/W.mov":162265,"lite/b4e9db3df8ead9/I.mov":252509,"lite/cd2d8823a38e64/P.mov":291068,"lite/cf8b694fdb025a/Y.mov":225602,"lite/e24e0f278395a4/Z.mov":217957,"save/051ffab03577ab/AF.mov":535735,"save/157dffd688b2cf/V.mov":170599,"save/1700d926baae0b/AE.mov":356769,"save/1bc80fd7a02fc1/F.mov":369865,"save/364bb23d655d05/G.mov":404363,"save/38c4a6cd41cc6f/P.mov":394490,"save/43fee4cd17f350/W.mov":213075,"save/6048ee79057fc2/A.mov":225503,"save/854ecdea714083/AA.mov":228061,"save/8a2d95dd6b098d/X.mov":267574,"save/8ec95e500a896c/I.mov":339696,"save/9a1e4f0b58bf00/AB-mix.mov":204989,"save/a4095e0d851f1e/C.mov":242066,"save/b82731b12581bc/Z.mov":284308,"save/de677dfa00b7a3/AD.mov":404994,"save/e6602149ac0729/Y.mov":293288,"save/f76764be333ed1/D-look.mov":370978,"screen/0fe234bb678587/AA.mov":1013648,"screen/1d809052ff298f/D-look.mov":1527515,"screen/1f07b9bf461a0b/X.mov":1057744,"screen/20fb3df335c620/V.mov":664508,"screen/22a875d3c81000/P.mov":1545691,"screen/3ab44ba5b5536d/I.mov":1471386,"screen/4c608c0ddf46ee/Z.mov":1264720,"screen/54b142efefa747/AF.mov":2148398,"screen/55b8b2b5023456/AE.mov":1408728,"screen/659dbfca9146ef/AD.mov":1716577,"screen/6c5928c04d9ca9/Y.mov":1356435,"screen/6cc818488964bd/F.mov":1374593,"screen/6ffef1c79ea697/AB-mix.mov":838604,"screen/9ff01a57285b11/A.mov":933776,"screen/c002245ae48fb1/W.mov":930533,"screen/c78c5863d6a55f/G.mov":1769139,"screen/f6779bb8cc673e/C.mov":1032006};
const base=new URL('media/',self.registration.scope).href;
const bucket='closet-mov:'+base;
const nameOf=url=>url.slice(url.lastIndexOf('/')+1);
const sizeOf=url=>url.startsWith(base)&&Object.hasOwn(sizes,url.slice(base.length))?sizes[url.slice(base.length)]:0;
const headers=length=>({'Content-Type':'video/quicktime','Content-Length':String(length),
  'Cache-Control':'public, max-age=31536000, immutable','Accept-Ranges':'bytes'});
const storage=async()=>{try{return await caches.open(bucket)}catch{return null}};
const flights=new Map();
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([
  self.clients.claim(),
  (async()=>{
    const cache=await storage();
    if(cache)for(const req of await cache.keys())if(!sizeOf(req.url))await cache.delete(req);
  })().catch(()=>{})
])));
function slice(data,n,range){
  if(!range)return new Response(data,{headers:headers(n)});
  const {start,end}=range;
  return new Response(data,{status:206,statusText:'Partial Content',
    headers:{...headers(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+n}});
}
async function replay(cache,url,range,n){
  if(!cache)return;
  const hit=await cache.match(url);
  if(!hit||Number(hit.headers.get('Content-Length'))!==n)return;
  if(!range)return hit;
  const data=await hit.blob();
  if(data.size===n)return slice(data.slice(range.start,range.end+1),n,range);
}
async function keep(cache,url,n,data){
  if(data.size!==n)return;
  await cache.put(url,slice(data,n,null));
  // Free the previous resolution only after the new one is safely stored.
  for(const key of await cache.keys()){
    if(key.url!==url&&nameOf(key.url)===nameOf(url))await cache.delete(key);
  }
}
// WebKit often closes its stream after inspecting the first few frames and
// immediately requests the remainder. Let those ranges share one streaming
// download. The byte history lives only until cache.put or a short idle gap.
function transfer(cache,url,n,live,clientId){
  const reader=live.body.getReader(),parts=[],subscribers=new Set();
  const client=clientId&&self.clients.get(clientId).catch(()=>null);
  const began=performance.now();
  let received=0,last=0,idle=0,stopped=false;
  function detach(sub){
    subscribers.delete(sub);
    if(!subscribers.size&&received<n&&!stopped){
      clearTimeout(idle);
      idle=setTimeout(()=>{
        if(subscribers.size||received===n)return;
        stopped=true;
        if(flights.get(url)===entry)flights.delete(url);
        reader.cancel().catch(()=>{});
      },180);
    }
  }
  function send(sub){
    while(sub.index<parts.length&&sub.offset<=sub.end){
      const chunk=parts[sub.index++],at=sub.offset;
      sub.offset+=chunk.length;
      if(sub.offset>sub.start){
        sub.sink.enqueue(chunk.subarray(Math.max(0,sub.start-at),Math.min(chunk.length,sub.end-at+1)));
      }
    }
    if(sub.offset>sub.end){sub.sink.close();detach(sub)}
  }
  function open(range){
    clearTimeout(idle);
    const sub={index:0,offset:0,start:range?.start||0,end:range?.end??n-1};
    const stream=new ReadableStream({
      start(sink){sub.sink=sink;subscribers.add(sub);send(sub)},
      cancel(){detach(sub)}
    });
    return slice(stream,n,range);
  }
  async function pump(){
    try{
      while(!stopped){
        const {done,value}=await reader.read();
        if(done||stopped)break;
        received+=value.byteLength;
        if(received>n)throw Error('Length mismatch');
        parts.push(value);
        for(const sub of subscribers)send(sub);
        const elapsed=Math.max(1,performance.now()-began);
        if(client&&(received===n||(n>600000&&elapsed-last>=340&&elapsed<4200))){
          last=elapsed;
          client.then(page=>page?.postMessage({movie:url,bytes:n,elapsed,received})).catch(()=>{});
        }
      }
      if(stopped)return;
      if(received!==n)throw Error('Incomplete media');
      await keep(cache,url,n,new Blob(parts,{type:'video/quicktime'}));
    }catch(error){
      for(const sub of subscribers)sub.sink.error(error);
      await reader.cancel().catch(()=>{});
    }finally{
      stopped=true;clearTimeout(idle);
      if(flights.get(url)===entry)flights.delete(url);
    }
  }
  const entry={open,pump};
  return entry;
}
self.addEventListener('fetch',event=>{
  const req=event.request,url=req.url,n=sizeOf(url);
  if(!n||req.method!=='GET'||req.cache==='no-store'||req.cache==='reload')return;
  const hint=req.headers.get('Range');
  const match=hint&&/^bytes=(\d+)-(\d*)$/i.exec(hint);
  if((hint&&!match)||req.headers.has('If-Range'))return;
  const range=match&&{start:Number(match[1]),end:Math.min(n-1,match[2]?Number(match[2]):n-1)};
  if(range&&(range.start>=n||range.end<range.start))return;
  let done;
  event.waitUntil(new Promise(resolve=>{done=resolve}));
  event.respondWith((async()=>{
    let pending=false;
    try{
      const current=flights.get(url);
      if(current)return current.open(range);
      const cache=await storage();
      const prior=await replay(cache,url,range,n).catch(()=>null);
      if(prior)return prior;
      if(flights.has(url))return flights.get(url).open(range);
      const live=await fetch(req);
      const control=live.headers.get('Cache-Control')||'';
      if(!cache||!live.body||live.redirected||live.url!==url||!control.includes('immutable')||
         /private|no-store/i.test(control)||Number(live.headers.get('Content-Length'))!==n||
         !/^video\/(quicktime|mp4)/i.test(live.headers.get('Content-Type')||''))return live;
      if(live.status!==200&&!(live.status===206&&live.headers.get('Content-Range')==='bytes 0-'+(n-1)+'/'+n))return live;
      const entry=transfer(cache,url,n,live,event.clientId);
      const first=entry.open(range);
      flights.set(url,entry);
      pending=true;
      entry.pump().then(done,done);
      return first;
    }finally{if(!pending)done()}
  })());
});

