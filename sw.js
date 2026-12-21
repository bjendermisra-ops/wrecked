'use strict';
const VERSION=2026122101;
const SCOPE=self.registration.scope;
const PREFIX='gamehub-'+SCOPE+'-v';
const CACHE=PREFIX+VERSION;
const manifestFile='offline.js';
const absolute=p=>new URL(p,SCOPE).href;
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('offline'):null;
const broadcast=type=>{try{channel?.postMessage({type,version:VERSION});}catch{}};
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    broadcast('downloading-update');
    const response=await fetch(absolute(manifestFile),{cache:'no-store'});
    if(!response.ok)throw Error('Offline manifest unavailable');
    const manifest=await response.json();
    if(manifest.version!==VERSION)throw Error('Release version mismatch');
    const urls=[...new Set(['./','index.html',manifestFile,...manifest.fileList])].map(absolute);
    const cache=await caches.open(CACHE);
    try{
      for(let i=0;i<urls.length;i+=8)await Promise.all(urls.slice(i,i+8).map(async url=>{
        const res=await fetch(url,{cache:'reload'});
        if(!res.ok)throw Error('Asset unavailable: '+url);
        await cache.put(url,res);
      }));
    }catch(error){await caches.delete(CACHE);throw error;}
    broadcast('update-ready');
    // Preserve in-flight sessions; update when the prior game window closes.
    if(!self.registration.active)await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name!==CACHE&&(name.startsWith(PREFIX)||name.startsWith('c3offline-'+SCOPE+'-v')||name.startsWith('c2offline-'+SCOPE+'-v')))await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
async function ranged(response,header){
  const match=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!match||(!match[1]&&!match[2]))return response;
  const blob=await response.blob(),size=blob.size;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  const headers=new Headers(response.headers);
  headers.delete('Content-Encoding');headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  headers.set('Content-Length',String(end-start+1));headers.set('Accept-Ranges','bytes');
  return new Response(blob.slice(start,end+1),{status:206,headers});
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(SCOPE)||new URL(request.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(request,{ignoreSearch:true});
    if(cached){const range=request.headers.get('Range');return range?ranged(cached,range):cached;}
    return fetch(request);
  })());
});
