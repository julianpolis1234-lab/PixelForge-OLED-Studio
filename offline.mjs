import { readdirSync, writeFileSync } from "node:fs";
const files = [
  "./",
  "./index.html",
  "./192.png",
  "./512.png",
  "./app.webmanifest",
  "./mark.svg",
  ...readdirSync("dist/assets").map((x) => "./assets/" + x),
];
writeFileSync(
  "dist/sw.js",
  `const name='pixelforge-${Date.now()}';
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(files)}))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pixelforge-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(name).then(c=>c.match(e.request,{ignoreSearch:true,ignoreVary:true})).then(r=>r||fetch(e.request)))});
`,
);
