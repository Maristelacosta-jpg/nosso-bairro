'use strict';
const CACHE='nosso-bairro-v6';
const ASSETS=['/','/style.css','/app.js','/app.js?v=6','/bairro.svg','/icon.svg','/manifest.webmanifest','/icon-192.png','/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);await cache.addAll(ASSETS);
  for(const path of ['/api/offers','/api/stores'])try{const r=await fetch(path);if(r.ok)await cache.put(path,r);}catch{}
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('nosso-bairro-')&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  if(['/api/offers','/api/stores'].includes(url.pathname)){
    e.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{const response=await fetch(req);if(response.ok)await cache.put(url.pathname,response.clone());return response;}
      catch{
        const old=await cache.match(url.pathname);
        if(!old)return new Response(JSON.stringify({error:'Sem dados salvos para uso offline.'}),{status:503,headers:{'Content-Type':'application/json'}});
        const headers=new Headers(old.headers);headers.set('X-Offline-Cache','1');
        return new Response(await old.text(),{status:200,headers});
      }
    })());return;
  }
  if(url.pathname.startsWith('/api/'))return;
  if(req.mode==='navigate'){e.respondWith(fetch(req).catch(()=>caches.match('/')));return;}
  if(ASSETS.includes(url.pathname))e.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(req))||fetch(req);})());
});

