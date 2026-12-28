// Serve only same-origin, immutable, versioned MOVs from this release.
// HTML, photos, analytics and other routes never use this fetch handler.
'use strict';
const sizes={"fine/017f2d2b17261b/AE.mov":3504300,"fine/23fece5fff2dbc/Y.mov":3361968,"fine/2dfd0bf4a3e1ba/AD.mov":4437738,"fine/38db5f75ccd6dd/Z.mov":3310066,"fine/4affa3bab0a3b6/P.mov":3738005,"fine/587cf9b53857bf/AF.mov":5193782,"fine/59099dd158d367/F.mov":3169648,"fine/5fc7260d51c945/C.mov":2501967,"fine/79cd488c7c00e2/X.mov":2822328,"fine/7c3a5c97562d48/A.mov":2325960,"fine/86c5e9c0be1bf1/AA.mov":2480423,"fine/9587ef623654ed/W.mov":2192057,"fine/9beabe5d0a5692/V.mov":1582612,"fine/a35ff34a5d8b5e/G.mov":4514090,"fine/b1cfa310d74458/AB-mix.mov":1881945,"fine/c1196a28c6c0d6/I.mov":3786772,"fine/e12fcc823f322b/D-look.mov":3565877,"lean/0a4a310bf5e36a/AD.mov":694371,"lean/1e632bc13412ae/C.mov":389830,"lean/1ef1d432e6a942/P.mov":617748,"lean/257e43cb15bba3/V.mov":263007,"lean/36d0c85b406997/Y.mov":486991,"lean/3df1b944ae2a14/AB-mix.mov":326916,"lean/3f0562262864cc/AA.mov":368157,"lean/5212f304043103/D-look.mov":611858,"lean/6b17554fe8a4e2/AE.mov":563525,"lean/72ead9122c30af/AF.mov":902705,"lean/889b3d695d19d8/F.mov":557951,"lean/ac64c37714bf06/W.mov":358159,"lean/b6c86966aff70e/I.mov":565250,"lean/c38bebd51f85d3/G.mov":724052,"lean/cc3bad40b66915/A.mov":363556,"lean/ebf450a79e392a/X.mov":414850,"lean/f232e722e33254/Z.mov":476212,"lite/02094752595c28/Y.mov":199873,"lite/1a970f4b6dd756/Z.mov":198970,"lite/25667989317a78/AA.mov":155081,"lite/340abd0795a71c/AB-mix.mov":150546,"lite/359be029c20747/AF.mov":366706,"lite/5d6abdf170435f/C.mov":171807,"lite/66c7ec7216822e/W.mov":157961,"lite/690de5ecb7e91f/G.mov":289783,"lite/6e28821c7916cf/P.mov":261764,"lite/a4b2dc542be059/F.mov":244980,"lite/af4333c8792fca/X.mov":182822,"lite/b843e8d5b5bd2f/A.mov":164783,"lite/c2a60bdcdabbc4/AD.mov":291901,"lite/c69d451556ce0f/V.mov":122935,"lite/dcecc58d948afa/D-look.mov":263116,"lite/de27384aef77e6/I.mov":229882,"lite/f92d49a85f6446/AE.mov":242861,"save/1edaca539e4ef4/AB-mix.mov":193717,"save/2124802582da82/G.mov":397419,"save/327b11769be6b4/P.mov":348158,"save/3459580bbef338/Y.mov":267802,"save/47823b3c83559e/X.mov":239753,"save/51150b6fa6638a/I.mov":306031,"save/687f9add4be77e/C.mov":222906,"save/725a240ee139bc/F.mov":321849,"save/7a67a72eeb5c36/AF.mov":505030,"save/7b00a98c5a6d78/Z.mov":259939,"save/8217d4cef14248/V.mov":156522,"save/8402b54e5601a5/D-look.mov":347067,"save/9c43d8f548e792/AE.mov":319629,"save/b2481be0e176be/AD.mov":383005,"save/d6da08d3df3c78/W.mov":207013,"save/d96915898e0bb3/AA.mov":207671,"save/ebb5994ab5961f/A.mov":211036,"screen/0e726d641d3554/AD.mov":1693884,"screen/0f0f44c6063ae0/D-look.mov":1490027,"screen/2d41cd96e59ef8/X.mov":1018168,"screen/34e62008770f94/AE.mov":1343198,"screen/356bda2ecafbaf/I.mov":1416719,"screen/5907631254a282/AA.mov":952542,"screen/59aa7ea2fedb46/Z.mov":1200906,"screen/6f3b2e4a061ddc/V.mov":627318,"screen/76f6be970b2026/C.mov":976393,"screen/81853462523ce2/AB-mix.mov":798685,"screen/ab2bfd869426f7/Y.mov":1301246,"screen/b076b66aa263fc/W.mov":913625,"screen/bf2d2545002644/P.mov":1449155,"screen/c043bb15e733bd/AF.mov":2090680,"screen/da6bcb5aed87ee/F.mov":1275212,"screen/deb15108043197/A.mov":885057,"screen/ff531f55a5c7ab/G.mov":1757397};
const base=new URL('media/',self.registration.scope).href;
const bucket='closet-mov:'+base;
const nameOf=url=>url.slice(url.lastIndexOf('/')+1);
const sizeOf=url=>url.startsWith(base)&&Object.hasOwn(sizes,url.slice(base.length))?sizes[url.slice(base.length)]:0;
const headers=length=>({'Content-Type':'video/quicktime','Content-Length':String(length),
  'Cache-Control':'public, max-age=31536000, immutable','Accept-Ranges':'bytes'});
const openStore=async()=>{try{return await caches.open(bucket)}catch{return null}};
let prepared;
function storage(){
  const request=prepared||openStore();
  prepared=null;
  return request;
}
self.addEventListener('message',event=>{
  if(event.data?.type!=='prepare-media-store')return;
  // Hold just the Cache handle for the next read. The worker may be
  // discarded at any time, in which case the normal fetch opens it.
  if(!prepared)prepared=openStore().then(cache=>{
    if(!cache)prepared=null;
    return cache;
  });
  event.waitUntil(prepared);
});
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

