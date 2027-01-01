const cache='abid-today-v2';
const assets=['./','index.html','ui.css','app.js','regular.ttf','bold.ttf','manifest.webmanifest','192.png','512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(cache).then(async c=>{
 const hit=await c.match(e.request,{ignoreSearch:true});
 return hit||fetch(e.request)
 }))
});
