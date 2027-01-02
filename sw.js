const CACHE_NAME="studytrack-shell-v10";
const SHELL=["./","./index.html","./manifest.json","./icon.svg","./trackpet3d.js?v=1","./trackpet.js?v=2","./trackpet.css?v=2","./pet-art/kuropo-0.webp","./pet-art/kuropo-1.webp","./pet-art/kuropo-2.webp","./pet-art/mokuru-0.webp","./pet-art/mokuru-1.webp","./pet-art/mokuru-2.webp","./pet-art/orika-0.webp","./pet-art/orika-1.webp","./pet-art/orika-2.webp","./pet-art/yurane-0.webp","./pet-art/yurane-1.webp","./pet-art/yurane-2.webp","./pet-art/room-meadow.webp","./pet-art/room-paper.webp","./pet-art/room-night.webp","./pet-art/room-garden.webp"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("studytrack-shell-")&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET")return;
 const url=new URL(req.url);
 if(url.origin===self.location.origin&&url.pathname.startsWith(new URL(self.registration.scope).pathname)){
   if(req.mode==="navigate"){
     event.respondWith(fetch(req).then(async res=>{if(res.ok){const cache=await caches.open(CACHE_NAME);await cache.put(req,res.clone());}return res}).catch(async()=>await caches.match(req)||await caches.match("./index.html")||Response.error()));
   }else{
     event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(async res=>{if(res.ok){const cache=await caches.open(CACHE_NAME);await cache.put(req,res.clone())}return res})));
   }
 }else if(url.hostname==="cdn.jsdelivr.net"){
   event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(async res=>{if(res.ok){const cache=await caches.open(CACHE_NAME);await cache.put(req,res.clone())}return res})));
 }
});
