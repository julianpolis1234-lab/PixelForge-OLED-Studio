const name='pixelforge-1798755317323';
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(["./","./index.html","./192.png","./512.png","./app.webmanifest","./mark.svg","./assets/index-BfTx3fqR.css","./assets/index-BkVWSX8s.js"]))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pixelforge-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(name).then(c=>c.match(e.request,{ignoreSearch:true,ignoreVary:true})).then(r=>r||fetch(e.request)))});
