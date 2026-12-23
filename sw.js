const CACHE='isibindi-client-v1.7:'+self.registration.scope;
const FILES=['./','./index.html','./manifest.webmanifest','./profiles.js','./prescription.js','./client-prescription.js','./transfer.js','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&(k.startsWith('isibindi-client-')&&k.endsWith(':'+self.registration.scope)||(false&&k==='isibindi-ios-v1.4'))).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 const reqUrl=new URL(e.request.url),paths=FILES.map(f=>new URL(f,self.registration.scope).pathname);
 if(!paths.includes(reqUrl.pathname))return;
 e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
