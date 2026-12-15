const CACHE_NAME = "baktus-elect-pwa-v4";
const BASE = "/baktuselect-serv/";
const APP_SHELL = [
  BASE,
  BASE + "app/",
  BASE + "app/index.html",
  BASE + "app/client.css",
  BASE + "app/client.js",
  BASE + "index.html",
  BASE + "app.css",
  BASE + "app.js",
  BASE + "admin.css",
  BASE + "admin.js",
  BASE + "supabase-config.js",
  BASE + "manifest.webmanifest",
  BASE + "icons/icon-192.png",
  BASE + "icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .catch(() => Promise.resolve())
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;

  const isAppCode = /\/(app\.js|app\.css|admin\.js|admin\.css|client\.js|client\.css|supabase-config\.js|index\.html|sw\.js)$/.test(url.pathname);

  if (request.mode === "navigate" || isAppCode) {
    event.respondWith(
      fetch(request, { cache: "no-store" }).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then(cached => cached || caches.match(BASE + "index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    }))
  );
});
