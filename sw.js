const CACHE_NAME = "baktus-elect-v22-client-admin-v7";
const BASE = "/baktuselect-serv/";
const APP_SHELL = [BASE, BASE+"index.html", BASE+"app/", BASE+"app/index.html", BASE+"app/manifest.webmanifest", BASE+"app/client.css", BASE+"app/client.js", BASE+"admin/", BASE+"admin/index.html", BASE+"admin/manifest.webmanifest", BASE+"admin.css", BASE+"admin.js", BASE+"app.js", BASE+"supabase-config.js", BASE+"manifest.webmanifest", BASE+"icons/icon-192.png", BASE+"icons/icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(APP_SHELL)).catch(()=>{}));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==self.location.origin||!u.pathname.startsWith(BASE))return;e.respondWith(fetch(r).then(res=>{if(res&&res.ok){const copy=res.clone();caches.open(CACHE_NAME).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r).then(c=>c||caches.match(BASE+"index.html"))))});
