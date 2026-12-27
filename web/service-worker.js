const CACHE="fid-v1",SHELL=["index.html","app.js","style.css","manifest.webmanifest","assets/farmer-id.js","img/hero.jpg","img/logo.jpg","img/banner.jpg"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x))))));
// network first; private pages and /api are never cached
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/"))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
