const CACHE="mdk-v12",SHELL=["index.html","manifest.webmanifest","assets/icons/icon-192.png","assets/icons/icon-512.png","assets/logos/farmer.svg","assets/logos/maha.svg","assets/farmer-id.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x))))));
self.addEventListener("message",e=>{if(e.data==="skip")self.skipWaiting()});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.includes("/api/"))return;
 if(e.request.mode==="navigate")return e.respondWith(fetch(e.request).catch(()=>caches.match("index.html")));
 e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request)));
});
